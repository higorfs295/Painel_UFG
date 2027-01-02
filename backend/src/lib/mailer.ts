// RF-18 — envio de e-mail (convite/reset). Opcional: sem SMTP_HOST configurado, o sistema
// funciona no modo manual (o link é devolvido ao admin, na tela, para repasse).
//
// O link NUNCA vai para o log em produção: ele troca a senha da conta, e quem lê o log da
// hospedagem poderia pedir "esqueci minha senha" em nome de um admin e pegar o link ali.
// SMTP grátis para uso pessoal: Gmail com "senha de app", Resend, Brevo, Mailtrap etc.
import { env, isProd, mailerConfigured } from "../env.js";
import type { FastifyBaseLogger } from "fastify";

type Transporter = import("nodemailer").Transporter;
let transporter: Transporter | null = null;

async function getTransporter(): Promise<Transporter | null> {
  if (!mailerConfigured) return null;
  if (!transporter) {
    const { default: nodemailer } = await import("nodemailer");
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465, // 465 = TLS implícito; 587/2525 = STARTTLS
      // Sem isto o STARTTLS é oportunista: um servidor que não anuncia a extensão faria
      // a sessão seguir em texto claro. Com requireTLS a conexão falha em vez de degradar.
      requireTLS: env.SMTP_PORT !== 465,
      // O padrão do nodemailer é 2 MINUTOS para conectar. Se a porta estiver bloqueada
      // (o free do Render bloqueia 25/465/587), o POST /users ficaria pendurado esse tempo
      // todo antes de responder. Falhar rápido e cair no modo manual é melhor.
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
      ...(env.SMTP_USER ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } } : {}),
    });
  }
  return transporter;
}

const TEMPLATES = {
  SET_PASSWORD: {
    subject: "Convite — Painel Acadêmico",
    lead: "Você foi convidado(a) para o Painel Acadêmico.",
    cta: "Definir minha senha",
    foot: "Se você não esperava este convite, ignore este e-mail.",
    text: (link: string, prazo: string) =>
      `Você foi convidado(a) para o Painel Acadêmico.\n\n` +
      `Defina sua senha pelo link (expira em ${prazo}):\n${link}\n\n` +
      `Se você não esperava este convite, ignore este e-mail.`,
  },
  RESET_PASSWORD: {
    subject: "Redefinição de senha — Painel Acadêmico",
    lead: "Recebemos um pedido de redefinição de senha da sua conta.",
    cta: "Redefinir minha senha",
    foot: "Se não foi você, ignore este e-mail — sua senha continua a mesma.",
    text: (link: string, prazo: string) =>
      `Recebemos um pedido de redefinição de senha da sua conta.\n\n` +
      `Redefina pelo link (expira em ${prazo}):\n${link}\n\n` +
      `Se não foi você, ignore este e-mail — sua senha continua a mesma.`,
  },
} as const;

/** "72 horas", "60 minutos": o prazo que aparece no e-mail é o do link, não uma constante. */
function validity(expiresAt: Date): string {
  const min = Math.round((expiresAt.getTime() - Date.now()) / 60_000);
  if (min >= 120) return `${Math.round(min / 60)} horas`;
  return `${min} minutos`;
}

// Layout HTML simples e com a marca (pôr-do-sol do cerrado), inline-CSS p/ clientes de e-mail.
function htmlShell(lead: string, cta: string, link: string, foot: string, prazo?: string): string {
  return `<!doctype html><html><body style="margin:0;background:#151009;padding:28px 0;font-family:Segoe UI,Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
    <table role="presentation" width="440" cellpadding="0" cellspacing="0" style="max-width:440px;background:#221812;border:1px solid #3B2C22;border-radius:20px;overflow:hidden">
      <tr><td style="height:6px;background:linear-gradient(90deg,#8C63B0,#D25440,#DB6B33,#F0A83C)"></td></tr>
      <tr><td style="padding:30px 32px 8px">
        <div style="font-size:17px;font-weight:700;color:#F5EADB">Painel Acadêmico</div>
        <p style="color:#C0A68E;font-size:15px;line-height:1.6;margin:16px 0 22px">${lead}</p>
        <a href="${link}" style="display:inline-block;background:linear-gradient(135deg,#F0A83C,#DB6B33);color:#1B1109;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:14px">${cta}</a>
        <p style="color:#8B715C;font-size:12px;line-height:1.6;margin:22px 0 0">${prazo ? `O link expira em ${prazo}. ` : ""}Se o botão não funcionar, copie e cole:<br><span style="color:#C0A68E;word-break:break-all">${link}</span></p>
      </td></tr>
      <tr><td style="padding:16px 32px 26px;border-top:1px solid #3B2C22"><p style="color:#8B715C;font-size:12px;margin:12px 0 0">${foot}</p></td></tr>
    </table>
  </td></tr></table></body></html>`;
}

// Envia o e-mail de convite/reset. Nunca lança: falha de SMTP não pode quebrar o fluxo
// (o link continua disponível para repasse manual). Retorna se foi enviado.
// O log leva o id da conta, não o e-mail: log costuma ir parar em serviço de terceiro.
export async function sendInviteEmail(
  log: FastifyBaseLogger,
  user: { id: string; email: string },
  invite: { link: string; expiresAt: Date },
  purpose: keyof typeof TEMPLATES,
): Promise<boolean> {
  const t = await getTransporter();
  if (!t) {
    log.info({ userId: user.id, ...(isProd ? {} : { convite: invite.link }) },
      `SMTP não configurado — o admin repassa o link de ${purpose} pela tela de usuários`);
    return false;
  }
  try {
    const tpl = TEMPLATES[purpose], prazo = validity(invite.expiresAt);
    await t.sendMail({
      from: env.MAIL_FROM, to: user.email, subject: tpl.subject,
      text: tpl.text(invite.link, prazo), html: htmlShell(tpl.lead, tpl.cta, invite.link, tpl.foot, prazo),
    });
    log.info({ userId: user.id }, `e-mail de ${purpose} enviado`);
    return true;
  } catch (err) {
    log.warn({ err, userId: user.id }, `falha ao enviar e-mail de ${purpose}`);
    return false;
  }
}

// Envio de teste (usado pelo admin para validar o SMTP). Lança em caso de erro para a rota
// devolver o motivo — diferente do fluxo de convite, aqui o admin QUER saber se falhou.
export async function sendTestEmail(to: string): Promise<void> {
  const t = await getTransporter();
  if (!t) throw new Error("SMTP não configurado (defina SMTP_HOST).");
  await t.sendMail({
    from: env.MAIL_FROM, to,
    subject: "Teste de e-mail — Painel Acadêmico",
    text: "Este é um e-mail de teste do Painel Acadêmico. Se você recebeu, o SMTP está funcionando. ✅",
    html: htmlShell("Este é um e-mail de teste do Painel Acadêmico.", "Abrir o painel",
      env.APP_URL, "Se você recebeu esta mensagem, o SMTP da instância está funcionando. ✅"),
  });
}
