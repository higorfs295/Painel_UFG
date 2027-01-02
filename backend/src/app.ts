// Fábrica da aplicação Fastify: plugins de segurança + módulos de rotas + erro centralizado.
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { securityPlugin } from "./plugins/security.js";
import { prismaPlugin } from "./plugins/prisma.js";
import { authPlugin } from "./plugins/auth.js";
import { authRoutes } from "./modules/auth/routes.js";
import { userRoutes } from "./modules/users/routes.js";
import { courseRoutes } from "./modules/courses/routes.js";
import { progressRoutes } from "./modules/progress/routes.js";
import { extraRoutes } from "./modules/extras/routes.js";
import { scheduleRoutes, SigaaError } from "./modules/schedules/routes.js";
import { accountRoutes } from "./modules/account/routes.js";
import { OwnershipError } from "./lib/ownership.js";
import { AppError } from "./lib/errors.js";
import { randomUUID } from "node:crypto";
import { backgroundIdle } from "./lib/background.js";
import { trustProxy, isProd, docsEnabled, API_ALIAS_PREFIX } from "./env.js";
import { performancePlugin } from "./plugins/performance.js";
import { docsPlugin } from "./plugins/docs.js";
import { adminRoutes } from "./modules/admin/routes.js";
import { metricsPlugin } from "./plugins/metrics.js";
import { observabilityRoutes } from "./modules/observability/routes.js";
import { plannerRoutes } from "./modules/planner/routes.js";
import { announcementRoutes } from "./modules/announcements/routes.js";
import { settingsRoutes } from "./modules/settings/routes.js";
import { devToolsRoutes } from "./modules/devtools/routes.js";

export async function buildApp() {
  const app = Fastify({
    // atrás de proxy/CDN (Render, Caddy): respeita X-Forwarded-For para req.ip
    // (rate limit por IP correto) e X-Forwarded-Proto (cookies Secure).
    trustProxy,
    // Um cliente que abre a conexão e manda o corpo a conta-gotas prendia o soquete para sempre:
    // o padrão do Fastify é não ter prazo.
    requestTimeout: 30_000,
    bodyLimit: 1024 * 1024,       // 1 MiB: cabe uma matriz ou um backup; login e afins têm 8 KiB
    pluginTimeout: 60_000,        // plugins/prisma insiste alguns segundos enquanto o banco acorda
    // id imprevisível e igual no log e na resposta de erro: a pessoa informa o código, você acha a linha
    genReqId: () => randomUUID(),
    // ---- Namespace alias (RNF-11) ------------------------------------------------
    // A API atende no caminho normal (`/auth`, `/me`, `/admin`…) E sob um alias
    // (`/api/auth`, `/api/me`…). Necessário quando frontend e API dividem a MESMA
    // origem — a topologia do docker-compose com o Caddy: o Next tem uma PÁGINA em
    // `/admin/config` e a API tem um ENDPOINT `GET /admin/config`; mesmo método, mesmo
    // caminho, impossível desambiguar. O alias dá à API um espaço só dela.
    //
    // Implementado por REESCRITA, e não montando as rotas duas vezes, por um motivo de
    // segurança concreto: o rate limit do Fastify mantém um balde por ROTA registrada.
    // Duas montagens = dois baldes = o teto de tentativas de login dobra (medido: 10 na
    // raiz + 10 no alias). Reescrevendo antes do roteamento existe uma tabela só, um
    // balde só, e as métricas não se dividem entre dois caminhos.
    rewriteUrl(req) {
      const url = req.url ?? "/";
      if (!API_ALIAS_PREFIX || !url.startsWith(`${API_ALIAS_PREFIX}/`)) return url;
      // guarda o caminho de entrada: o cookie de refresh precisa dele para gravar o
      // `path` certo (ver refreshCookiePath em plugins/auth.ts)
      (req as { originalUrl?: string }).originalUrl = url;
      return url.slice(API_ALIAS_PREFIX.length);
    },
    logger: {
      level: isProd ? "info" : "debug",
      // RNF-10: nunca registrar segredos (Authorization, cookies, senhas, tokens) nos logs.
      redact: {
        paths: [
          "req.headers.authorization", "req.headers.cookie", "res.headers[\"set-cookie\"]",
          "*.password", "*.passwordHash", "*.token", "*.tokenHash", "*.accessToken", "*.refreshToken",
          "*.link",  // link de convite/redefinição troca a senha da conta: é segredo também
        ],
        remove: true,
      },
    },
  });
  await app.register(securityPlugin);    // helmet + cors + rate limit (RNF-01..03)
  await app.register(performancePlugin); // compressão + ETag + backpressure
  await app.register(prismaPlugin);
  await app.register(authPlugin);        // jwt + decorators requireAuth/requireAdmin
  await app.register(metricsPlugin);     // observabilidade: contadores/latências em memória
  if (docsEnabled) await app.register(docsPlugin); // OpenAPI em /docs (fora de produção)

  // Erro centralizado: validação, posse e conflitos viram status claros; nada de stack trace (RNF-04).
  app.setErrorHandler((err: FastifyError, req, reply) => {
    if (err instanceof ZodError)
      return reply.code(400).send({ error: "payload inválido", issues: err.issues });
    if (err instanceof OwnershipError || err instanceof AppError)
      return reply.code(err.status).send({ error: err.message });
    if (err instanceof SigaaError)
      return reply.code(400).send({ error: "código SIGAA inválido", tokens: err.errs });
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      if (err.code === "P2002") return reply.code(409).send({ error: "registro duplicado" });
      if (err.code === "P2025") return reply.code(404).send({ error: "registro não encontrado" });
    }
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: err.message });
    req.log.error(err);
    return reply.code(500).send({ error: "erro interno", requestId: req.id });
  });

  // Caminho inexistente também conta no limite: sem isso, varrer a API atrás de rotas era de graça.
  // (Não dá para usar app.rateLimit antes do registro dos plugins; aqui eles já subiram.)
  app.setNotFoundHandler({ preHandler: app.rateLimit() }, (_req, reply) =>
    reply.code(404).send({ error: "rota não encontrada" }));

  // Rotas registradas UMA vez; o alias chega até aqui já reescrito (ver `rewriteUrl` acima).
  // /health: o processo está de pé. Não toca no banco, para a sonda da hospedagem não manter o
  // Neon acordado o mês inteiro. /health/ready: está de pé E o banco responde.
  app.get("/health", async () => ({ ok: true }));
  app.get("/health/ready", async (req, reply) => {
    try { await app.prisma.$queryRaw`SELECT 1`; return { ok: true }; }
    catch (err) { req.log.warn({ err }, "banco não respondeu à sonda"); return reply.code(503).send({ ok: false }); }
  });
  await app.register(authRoutes,    { prefix: "/auth" });
  await app.register(userRoutes,    { prefix: "/users" });      // admin (RF-01)
  await app.register(courseRoutes,  { prefix: "/courses" });
  await app.register(progressRoutes,{ prefix: "/me" });
  await app.register(extraRoutes,   { prefix: "/me" });
  await app.register(scheduleRoutes,{ prefix: "/me" });
  await app.register(accountRoutes, { prefix: "/me" });      // perfil, tema, backup (RF-15/16)
  await app.register(plannerRoutes, { prefix: "/me" });      // agenda + anotações (RF-25/26)
  await app.register(announcementRoutes);                    // avisos (RF-24): /announcements + /admin/announcements
  await app.register(settingsRoutes);                        // v12: /settings/public + /admin/settings
  await app.register(adminRoutes,   { prefix: "/admin" });   // estatísticas e visão geral (RF-21)
  await app.register(observabilityRoutes, { prefix: "/admin" }); // métricas + auditoria (RF-27)
  await app.register(devToolsRoutes, { prefix: "/admin/dev" });  // gerador de massa (só DEV_TOOLS)

  // ao encerrar, espera os e-mails que estavam saindo (roda antes de o banco desconectar)
  app.addHook("preClose", backgroundIdle);

  return app;
}
