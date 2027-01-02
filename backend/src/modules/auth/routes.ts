// RF-02/03/04 — convite, definição de senha, login, refresh, logout, reset.
// Tokens de convite/refresh armazenados só como hash (RNF-01); senhas em lib/password.
//
// O refresh token viaja de dois jeitos, e nunca dos dois ao mesmo tempo:
//  - SITE: cookie httpOnly, que nenhum script da página lê;
//  - APLICATIVO (`client: "mobile"`): no corpo, para o cofre do aparelho guardar.
// O modo de corpo recusa navegador (requisição com Origin) e não aceita token nascido em cookie.
// Sem isso, um script injetado no site pediria o modo de corpo e leria o token que o httpOnly esconde.
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { findInvite, issueInvite, redeemInvite, SELF_RESET_MS, tooManyLinks } from "../../lib/invite.js";
import {
  forgetSessions, openSession, revokeByToken, rotateRefreshToken, type IssuedToken, type SessionInfo,
} from "../../lib/session.js";
import { sendInviteEmail } from "../../lib/mailer.js";
import { isProd, mailerConfigured } from "../../env.js";
import { confirmsEmail, emailDomainAllowed, getSettings } from "../../lib/settings.js";
import { REFRESH_COOKIE, refreshCookieOptions, refreshCookiePath, type AccessClaims } from "../../plugins/auth.js";
import { strictByIp } from "../../plugins/security.js";
import { toPublicUser } from "../../lib/userView.js";
import { audit } from "../../lib/audit.js";
import { loginWait, oneAtATime } from "../../lib/loginGuard.js";
import { emailField, findUserByEmail } from "../../lib/email.js";
import { hashPassword, isOutdated, newPassword, typedPassword, verifyPassword } from "../../lib/password.js";
import { cleanDevice, deviceFromUserAgent } from "../../lib/device.js";
import { inBackground } from "../../lib/background.js";
import { AppError } from "../../lib/errors.js";

const clientFields = { client: z.enum(["web", "mobile"]).default("web"), device: z.string().max(200).optional() };
const tokenField = z.string().min(20).max(200);
const refreshBody = z.object({ refreshToken: tokenField }).nullish();

/** De onde veio o pedido. Aplicativo que manda Origin é navegador fingindo: recusa. */
function sessionInfo(req: FastifyRequest, body: { client: "web" | "mobile"; device?: string | undefined }): SessionInfo {
  if (body.client === "web") return { client: "WEB", device: deviceFromUserAgent(req.headers["user-agent"]) };
  refuseBrowser(req);
  return { client: "MOBILE", device: cleanDevice(body.device) ?? "Aplicativo" };
}
function refuseBrowser(req: FastifyRequest) {
  if (req.headers.origin !== undefined) throw new AppError(403, "este modo é só para o aplicativo");
}

export async function authRoutes(app: FastifyInstance) {
  const signAccess = (u: { id: string; role: "ADMIN" | "USER" }, sid: string) =>
    app.jwt.sign({ sub: u.id, role: u.role, sid } satisfies AccessClaims);

  /** Entrega o refresh pelo caminho do cliente e devolve o que vai no corpo. */
  function deliver(req: FastifyRequest, reply: FastifyReply, client: SessionInfo["client"], t: IssuedToken) {
    if (client === "MOBILE") return { refreshToken: t.plain, refreshExpiresAt: t.expiresAt };
    reply.setCookie(REFRESH_COOKIE, t.plain, refreshCookieOptions(req));
    return {};
  }

  // RF-02: usuário define a própria senha via token de convite (uso único).
  app.post("/invite/accept", strictByIp, async (req, reply) => {
    const { token, password } = z.object({ token: z.string().min(10).max(200), password: newPassword }).parse(req.body);

    const invite = await findInvite(app.prisma, token);
    // o hash custa caro: só depois de saber que o link vale
    const used = invite && await redeemInvite(app.prisma, invite, await hashPassword(password));
    if (!used) return reply.code(400).send({ error: "convite inválido ou expirado" });

    forgetSessions();
    await audit(app.prisma, { userId: invite.userId, action: "auth.password_set", ip: req.ip });
    return reply.code(204).send();
  });

  // RF-17: cadastro público (auto-registro). Desligável por instância — na v12 pela tela de
  // Configurações (banco), com ALLOW_REGISTRATION valendo como padrão; e restringível a domínios
  // de e-mail (ex.: só @discente.ufg.br). Já autentica na resposta (mesmo shape do login).
  app.post("/register", strictByIp, async (req, reply) => {
    const settings = await getSettings(app.prisma);
    if (!settings.registrationOpen)
      return reply.code(403).send({ error: "cadastro público desabilitado nesta instância" });
    const confirm = confirmsEmail(settings);
    const body = z.object({
      name: z.string().trim().min(2).max(120),
      email: emailField,
      // com confirmação por e-mail a senha nasce no link, não aqui
      password: confirm ? z.unknown().optional() : newPassword,
      ...clientFields,
    }).parse(req.body);
    const info = sessionInfo(req, body);
    if (!emailDomainAllowed(body.email, settings.registrationDomains))
      return reply.code(403).send({
        error: `cadastro restrito a e-mails de: ${settings.registrationDomains.join(", ")}`,
        domains: settings.registrationDomains,
      });

    const exists = await findUserByEmail(app.prisma, body.email, req.body);

    // Restrito a domínios: digitar "fulano@ufg.br" não prova nada. A conta só abre pelo link que
    // chega na caixa de entrada. A resposta é a mesma se o e-mail já tiver conta.
    if (confirm) {
      inBackground(req.log, "confirmação de cadastro", async () => {
        const user = exists ?? await app.prisma.user.create({
          data: { name: body.name, email: body.email, role: "USER", passwordHash: null },
        });
        if (!exists) await audit(app.prisma, { userId: user.id, action: "auth.register", ip: req.ip });
        await mailLink(req, user);
      });
      return reply.code(202).send({ pending: true });
    }

    if (exists) return reply.code(409).send({ error: "e-mail já cadastrado" });
    const user = await app.prisma.user.create({
      data: { name: body.name, email: body.email, role: "USER", passwordHash: await hashPassword(body.password as string) },
    });
    await audit(app.prisma, { userId: user.id, action: "auth.register", ip: req.ip });
    const session = await openSession(app.prisma, user.id, info);
    return reply.code(201).send({
      accessToken: signAccess(user, session.familyId), ...deliver(req, reply, info.client, session),
      user: toPublicUser(user),
    });
  });

  // RF-03: login -> access JWT (curto) + refresh opaco (cookie no site, corpo no aplicativo).
  app.post("/login", strictByIp, async (req, reply) => {
    const { email, password, ...origin } = z.object({
      email: emailField, password: typedPassword, ...clientFields,
    }).parse(req.body);
    const info = sessionInfo(req, origin);

    return oneAtATime(email, async () => {
      const user = await findUserByEmail(app.prisma, email, req.body);
      // trava por conta, antes de gastar argon2 com a tentativa
      const wait = await loginWait(app.prisma, { email, userId: user?.id, ip: req.ip });
      if (wait > 0)
        return reply.code(429).header("retry-after", wait)
          .send({ error: "muitas senhas erradas nesta conta; espere ou redefina a senha" });
      // resposta uniforme: não revela se o e-mail existe nem se a senha ainda não foi definida.
      // Quando não há usuário/senha, gastamos ~o mesmo tempo de um verify para não vazar a
      // existência da conta por timing (enumeração).
      const ok = user?.passwordHash
        ? await verifyPassword(user.passwordHash, password)
        : (await hashPassword(password), false);
      if (!user || !ok) {
        // auditoria sem vazar existência: guarda só o e-mail tentado (nunca a senha)
        await audit(app.prisma, {
          ...(user?.passwordHash ? { userId: user.id } : {}), action: "auth.login_failed", meta: { email }, ip: req.ip,
        });
        return reply.code(401).send({ error: "credenciais inválidas" });
      }
      await audit(app.prisma, { userId: user.id, action: "auth.login", ip: req.ip });
      if (isOutdated(user.passwordHash!))
        await app.prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });

      const session = await openSession(app.prisma, user.id, info);
      return reply.send({
        accessToken: signAccess(user, session.familyId), ...deliver(req, reply, info.client, session),
        user: toPublicUser(user),
      });
    });
  });

  // RF-03: rotação de refresh. Reuso fora da tolerância derruba a sessão e força novo login.
  // Token no corpo = aplicativo; cookie = site. Com os dois, vale o corpo, e o cookie nem é lido.
  app.post("/refresh", { preHandler: app.requireKnownOrigin, bodyLimit: 8 * 1024 }, async (req, reply) => {
    const body = refreshBody.parse(req.body);
    if (body) refuseBrowser(req);
    const client = body ? "MOBILE" : "WEB";
    const result = await rotateRefreshToken(app.prisma, body?.refreshToken ?? req.cookies[REFRESH_COOKIE], client);
    const user = result.ok ? await app.prisma.user.findUnique({ where: { id: result.userId } }) : null;
    if (!result.ok || !user) {
      if (!result.ok && result.reason === "reuse") {
        req.log.warn({ userId: result.userId }, "refresh token reapresentado depois de trocado: sessão encerrada");
        await audit(app.prisma, { userId: result.userId, action: "auth.refresh_reuse", ip: req.ip });
      }
      if (client === "WEB") reply.clearCookie(REFRESH_COOKIE, { path: refreshCookiePath(req) });
      return reply.code(401).send({ error: "sessão expirada", ...(result.ok ? {} : { reason: result.reason }) });
    }
    return reply.send({ accessToken: signAccess(user, result.familyId), ...deliver(req, reply, client, result) });
  });

  // Logout: encerra a sessão deste aparelho e limpa o cookie.
  app.post("/logout", { preHandler: app.requireKnownOrigin, bodyLimit: 8 * 1024 }, async (req, reply) => {
    const body = refreshBody.parse(req.body);
    await revokeByToken(app.prisma, body?.refreshToken ?? req.cookies[REFRESH_COOKIE]);
    if (!body) reply.clearCookie(REFRESH_COOKIE, { path: refreshCookiePath(req) });
    return reply.code(204).send();
  });

  /** Manda o link certo para a conta, com teto por hora para ninguém encher a caixa de outra pessoa. */
  async function mailLink(req: FastifyRequest, user: { id: string; email: string; passwordHash: string | null }) {
    if (!mailerConfigured && isProd) return; // ninguém veria o link; o admin gera um pela tela
    const purpose = user.passwordHash ? "RESET_PASSWORD" as const : "SET_PASSWORD" as const;
    // em fila por conta: pedidos simultâneos contariam os links antes de qualquer um ser gravado
    const invite = await oneAtATime(`link:${user.id}`, async () =>
      await tooManyLinks(app.prisma, user.id) ? null
        : issueInvite(app.prisma, user.id, purpose, purpose === "RESET_PASSWORD" ? SELF_RESET_MS : undefined));
    if (invite) await sendInviteEmail(req.log, user, invite, purpose);
  }

  // RF-04: solicita reset. Resposta uniforme (não revela existência do e-mail), também no TEMPO:
  // o envio pelo SMTP leva segundos e só acontece se a conta existir, então não segura a resposta.
  app.post("/password/forgot", strictByIp, async (req, reply) => {
    const { email } = z.object({ email: emailField }).parse(req.body);
    inBackground(req.log, "link de redefinição", async () => {
      const user = await findUserByEmail(app.prisma, email, req.body);
      if (user) await mailLink(req, user);
    });
    return reply.send({ ok: true, emailEnabled: mailerConfigured });
  });
}
