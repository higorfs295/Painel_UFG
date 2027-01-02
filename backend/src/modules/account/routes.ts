// RF-15/16 — conta do próprio usuário: perfil, tema e backup JSON. Tudo escopado a req.user.sub.
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { exportUser, importUser } from "../../lib/backup.js";
import { stripUndefined } from "../../lib/strip.js";
import { resolvePeriod } from "../../domain/period.js";
import { REFRESH_COOKIE, refreshCookieOptions } from "../../plugins/auth.js";
import { strictByAccount } from "../../plugins/security.js";
import { listSessions, replaceAllSessions, revokeSessions } from "../../lib/session.js";
import { hashPassword, newPassword, typedPassword, verifyPassword } from "../../lib/password.js";
import { deleteAccount } from "../../lib/accounts.js";
import { audit } from "../../lib/audit.js";
import { publicUserSelect, toPublicUser } from "../../lib/userView.js";
import { encryptField } from "../../lib/fieldCrypto.js";
import { notFound } from "../../lib/errors.js";
import { accentSchema, sidebarSchema, themeSchema } from "../../lib/prefs.js";

export async function accountRoutes(app: FastifyInstance) {
  /** Derruba todas as sessões e entrega um refresh novo a este aparelho, pelo caminho dele:
   *  cookie no site, corpo no aplicativo (ver modules/auth). */
  async function renewOnlyThisSession(req: FastifyRequest, reply: FastifyReply) {
    const s = await replaceAllSessions(app.prisma, req.user.sub, req.user.sid);
    if (s.client === "MOBILE") return { revoked: s.revoked, tokens: { refreshToken: s.plain, refreshExpiresAt: s.expiresAt } };
    reply.setCookie(REFRESH_COOKIE, s.plain, refreshCookieOptions(req));
    return { revoked: s.revoked, tokens: {} };
  }

  /** A senha digitada confere com a da conta logada? */
  async function passwordMatches(userId: string, typed: string): Promise<boolean> {
    const user = await app.prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    return !!user?.passwordHash && verifyPassword(user.passwordHash, typed);
  }

  // Perfil do usuário autenticado (o frontend usa após login/refresh).
  // Inclui o período letivo GLOBAL (RF-20 v2): resolvido pelo calendário acadêmico agendado
  // pelos admins; sem calendário, cai na heurística de meses como sugestão.
  app.get("/", { preHandler: app.requireAuth }, async (req) => {
    const [user, calendar] = await Promise.all([
      app.prisma.user.findUnique({ where: { id: req.user.sub }, select: publicUserSelect }),
      app.prisma.academicPeriod.findMany({ orderBy: { startsAt: "asc" } }),
    ]);
    if (!user) throw notFound("usuário não encontrado");
    return { ...toPublicUser(user), period: resolvePeriod(calendar) };
  });

  // Troca de senha autenticada (exige a senha atual; encerra as outras sessões por segurança).
  // Aceita segredo, então tem o mesmo teto curto do login: com um access token roubado em mãos,
  // o limite geral daria 120 palpites de senha por minuto.
  app.post("/password", { preHandler: app.requireAuth, ...strictByAccount }, async (req, reply) => {
    const { current, next } = z.object({ current: typedPassword, next: newPassword }).parse(req.body);
    if (!(await passwordMatches(req.user.sub, current)))
      return reply.code(401).send({ error: "senha atual incorreta" });
    await app.prisma.user.update({ where: { id: req.user.sub }, data: { passwordHash: await hashPassword(next) } });
    const { revoked, tokens } = await renewOnlyThisSession(req, reply);
    await audit(app.prisma, { userId: req.user.sub, action: "auth.password_set", ip: req.ip });
    return { revoked, ...tokens };
  });

  // Excluir a própria conta: apaga matrículas, notas, agenda e cenários. Sem lixeira, por isso a
  // senha. Até a v14 só um admin conseguia, e as lojas de aplicativo exigem que a pessoa possa.
  app.delete("/", { preHandler: app.requireAuth, ...strictByAccount }, async (req, reply) => {
    const { password } = z.object({ password: typedPassword }).parse(req.body);
    if (!(await passwordMatches(req.user.sub, password)))
      return reply.code(401).send({ error: "senha incorreta" });
    await deleteAccount(app.prisma, req.user.sub);
    await audit(app.prisma, { action: "user.self_delete", entity: "User", entityId: req.user.sub });
    reply.clearCookie(REFRESH_COOKIE, { path: refreshCookieOptions(req).path });
    return reply.code(204).send();
  });

  // RF-15: perfil por usuário, persistido — aparência (tema, cor de destaque e barra lateral, v12),
  // nome e dados acadêmicos (matrícula/turno).
  // `null` limpa o campo opcional; chave ausente não toca (semântica de PATCH via stripUndefined).
  app.patch("/settings", { preHandler: app.requireAuth }, async (req) => {
    const patch = z.object({
      theme: themeSchema.optional(),
      accent: accentSchema.optional(),
      sidebar: sidebarSchema.optional(),
      name: z.string().trim().min(2).max(120).optional(),
      matricula: z.string().trim().max(30).transform((v) => v || null).nullable().optional(),
      shift: z.enum(["matutino", "vespertino", "noturno", "integral"]).nullable().optional(),
    }).strict().parse(req.body);
    // a matrícula é PII: vai CIFRADA para o banco (AES-256-GCM) e volta decifrada pelo mapper
    const data = stripUndefined({
      ...patch,
      ...(patch.matricula !== undefined ? { matricula: encryptField(patch.matricula) } : {}),
    });
    const saved = await app.prisma.user.update({
      where: { id: req.user.sub }, data, select: publicUserSelect,
    });
    return toPublicUser(saved);
  });

  // RF-16: exportar backup JSON dos próprios dados (download).
  app.get("/export", { preHandler: app.requireAuth }, async (req, reply) => {
    const data = await exportUser(app.prisma, req.user.sub);
    return reply
      .header("Content-Disposition", `attachment; filename="painel-backup-${Date.now()}.json"`)
      .send(data);
  });

  // RF-16: importar/reconstruir a partir de um backup JSON.
  app.post("/import", { preHandler: app.requireAuth }, async (req) => {
    return importUser(app.prisma, req.user.sub, req.body);
  });

  // Segurança: sessões abertas, uma por aparelho. Nunca devolve o token nem o hash — só o que
  // ajuda a pessoa a reconhecer e encerrar o que não for dela. `current` marca a deste pedido.
  app.get("/sessions", { preHandler: app.requireAuth }, async (req) => {
    const rows = await listSessions(app.prisma, req.user.sub);
    return { sessions: rows.map((r) => ({ ...r, current: r.id === req.user.sid })), count: rows.length };
  });

  // Encerra UMA sessão (o celular que ficou no ônibus). Id de outra pessoa dá 404, não 403.
  app.delete("/sessions/:id", { preHandler: app.requireAuth }, async (req, reply) => {
    const { id } = z.object({ id: z.string().min(1).max(64) }).parse(req.params);
    if (!(await revokeSessions(app.prisma, req.user.sub, id))) throw notFound("sessão não encontrada");
    await audit(app.prisma, { userId: req.user.sub, action: "auth.session_revoke", entity: "Session", entityId: id, ip: req.ip });
    return reply.code(204).send();
  });

  // Encerra TODAS as outras sessões (mantém a atual viva). Útil após suspeita de vazamento.
  app.post("/sessions/revoke-others", { preHandler: app.requireAuth }, async (req, reply) => {
    const { revoked, tokens } = await renewOnlyThisSession(req, reply);
    await audit(app.prisma, {
      userId: req.user.sub, action: "auth.revoke_others", meta: { revoked }, ip: req.ip,
    });
    return { revoked, ...tokens };
  });
}
