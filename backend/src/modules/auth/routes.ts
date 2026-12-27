// RF-02/03/04 — convite, definição de senha, login, refresh, logout, reset.
// Hash de senha com argon2; tokens de convite/refresh armazenados só como hash (RNF-01).
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import argon2 from "argon2";
import { consumeInvite, issueInvite } from "../../lib/invite.js";
import { issueRefreshToken, rotateRefreshToken, revokeRefreshToken } from "../../lib/session.js";
import { sendInviteEmail } from "../../lib/mailer.js";
import { env } from "../../env.js";
import { emailDomainAllowed, getSettings } from "../../lib/settings.js";
import { REFRESH_COOKIE, refreshCookieOptions, refreshCookiePath, type AccessClaims } from "../../plugins/auth.js";
import { toPublicUser } from "../../lib/userView.js";
import { audit } from "../../lib/audit.js";
import { loginWait, oneAtATime } from "../../lib/loginGuard.js";

export async function authRoutes(app: FastifyInstance) {
  const signAccess = (u: { id: string; role: "ADMIN" | "USER" }) =>
    app.jwt.sign({ sub: u.id, role: u.role } satisfies AccessClaims);

  // RNF-03: limite agressivo nas rotas que aceitam segredo (mitiga força bruta).
  // O teto é por IP — ver a ressalva sobre NAT compartilhado em docs/SEGURANCA.md §3.
  const strict = { config: { rateLimit: { max: env.AUTH_RATE_LIMIT_MAX, timeWindow: "1 minute" } } };

  // RF-02: usuário define a própria senha via token de convite (uso único).
  app.post("/invite/accept", strict, async (req, reply) => {
    const { token, password } = z.object({
      token: z.string().min(10), password: z.string().min(10),
    }).parse(req.body);

    const invite = await consumeInvite(app.prisma, token);
    if (!invite) return reply.code(400).send({ error: "convite inválido ou expirado" });

    const now = new Date();
    const [user] = await app.prisma.$transaction([
      app.prisma.user.update({
        where: { id: invite.userId },
        data: { passwordHash: await argon2.hash(password) },
        select: { id: true },
      }),
      // senha nova vale para tudo: os outros links pendentes e as sessões abertas morrem junto.
      // Quem redefine porque a conta foi invadida precisa tirar o invasor de lá.
      app.prisma.inviteToken.updateMany({ where: { userId: invite.userId, usedAt: null }, data: { usedAt: now } }),
      app.prisma.refreshToken.updateMany({ where: { userId: invite.userId, revokedAt: null }, data: { revokedAt: now } }),
    ]);
    await audit(app.prisma, { userId: user.id, action: "auth.password_set", ip: req.ip });
    return reply.code(204).send();
  });

  // RF-17: cadastro público (auto-registro). Desligável por instância — na v12 pela tela de
  // Configurações (banco), com ALLOW_REGISTRATION valendo como padrão; e restringível a domínios
  // de e-mail (ex.: só @discente.ufg.br). Já autentica na resposta (mesmo shape do login).
  app.post("/register", strict, async (req, reply) => {
    const settings = await getSettings(app.prisma);
    if (!settings.registrationOpen)
      return reply.code(403).send({ error: "cadastro público desabilitado nesta instância" });
    const body = z.object({
      name: z.string().min(2).max(120),
      email: z.string().email(),
      password: z.string().min(10),
    }).parse(req.body);
    if (!emailDomainAllowed(body.email, settings.registrationDomains))
      return reply.code(403).send({
        error: `cadastro restrito a e-mails de: ${settings.registrationDomains.join(", ")}`,
        domains: settings.registrationDomains,
      });

    const exists = await app.prisma.user.findUnique({ where: { email: body.email } });
    if (exists) return reply.code(409).send({ error: "e-mail já cadastrado" });

    const user = await app.prisma.user.create({
      data: { name: body.name, email: body.email, role: "USER", passwordHash: await argon2.hash(body.password) },
    });
    const refresh = await issueRefreshToken(app.prisma, user.id);
    reply.setCookie(REFRESH_COOKIE, refresh, refreshCookieOptions(req));
    return reply.code(201).send({
      accessToken: signAccess(user),
      user: toPublicUser(user),
    });
  });

  // RF-03: login -> access JWT (curto) + refresh opaco em cookie httpOnly.
  app.post("/login", strict, async (req, reply) => {
    const { email, password } = z.object({
      email: z.string().email().max(254), password: z.string().max(1024),
    }).parse(req.body);

    return oneAtATime(email, async () => {
      const user = await app.prisma.user.findUnique({ where: { email } });
      // trava por conta, antes de gastar argon2 com a tentativa
      const wait = await loginWait(app.prisma, { email, userId: user?.id, ip: req.ip });
      if (wait > 0)
        return reply.code(429).header("retry-after", wait)
          .send({ error: "muitas senhas erradas nesta conta; espere ou redefina a senha" });
      // resposta uniforme: não revela se o e-mail existe nem se a senha ainda não foi definida.
      // Quando não há usuário/senha, gastamos ~o mesmo tempo de um verify (argon2.hash) para não
      // vazar a existência da conta por timing (enumeração).
      if (!user || !user.passwordHash) {
        await argon2.hash(password);
        // auditoria sem vazar existência: guarda só o e-mail tentado (nunca a senha)
        await audit(app.prisma, { action: "auth.login_failed", meta: { email }, ip: req.ip });
        return reply.code(401).send({ error: "credenciais inválidas" });
      }
      if (!(await argon2.verify(user.passwordHash, password))) {
        await audit(app.prisma, {
          userId: user.id, action: "auth.login_failed", meta: { email }, ip: req.ip,
        });
        return reply.code(401).send({ error: "credenciais inválidas" });
      }
      await audit(app.prisma, { userId: user.id, action: "auth.login", ip: req.ip });

      const refresh = await issueRefreshToken(app.prisma, user.id);
      reply.setCookie(REFRESH_COOKIE, refresh, refreshCookieOptions(req));
      return reply.send({
        accessToken: signAccess(user),
        user: toPublicUser(user),
      });
    });
  });

  // RF-03: rotação de refresh. Reuso detectado revoga a família e força novo login.
  app.post("/refresh", { preHandler: app.requireKnownOrigin }, async (req, reply) => {
    const current = req.cookies[REFRESH_COOKIE];
    const result = await rotateRefreshToken(app.prisma, current);
    if (!result.ok) {
      reply.clearCookie(REFRESH_COOKIE, { path: refreshCookiePath(req) });
      return reply.code(401).send({ error: "sessão expirada", reason: result.reason });
    }
    const user = await app.prisma.user.findUnique({ where: { id: result.userId } });
    if (!user) return reply.code(401).send({ error: "sessão expirada" });
    reply.setCookie(REFRESH_COOKIE, result.plain, refreshCookieOptions(req));
    return reply.send({ accessToken: signAccess(user) });
  });

  // Logout: revoga o refresh atual e limpa o cookie.
  app.post("/logout", { preHandler: app.requireKnownOrigin }, async (req, reply) => {
    await revokeRefreshToken(app.prisma, req.cookies[REFRESH_COOKIE]);
    reply.clearCookie(REFRESH_COOKIE, { path: refreshCookiePath(req) });
    return reply.code(204).send();
  });

  // RF-04: solicita reset. Resposta uniforme (não revela existência do e-mail).
  app.post("/password/forgot", strict, async (req, reply) => {
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const user = await app.prisma.user.findUnique({ where: { email } });
    if (user) {
      const { link } = await issueInvite(app.prisma, user.id, "RESET_PASSWORD");
      // RF-18: envia por e-mail quando SMTP está configurado; senão o link fica no log.
      await sendInviteEmail(req.log, user.email, link, "RESET_PASSWORD");
    }
    return reply.send({ ok: true });
  });
}
