// RNF-01 (headers), RNF-02 (CORS restrito), RNF-03 (rate limit).
import fp from "fastify-plugin";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import type { FastifyRequest } from "fastify";
import { env, corsOrigins } from "../env.js";
import { ipKey } from "../lib/clientIp.js";

/** Rotas que aceitam segredo sem login: teto curto e sempre por IP. Se contassem por conta, um
 *  atacante com várias contas ganharia um contador por conta para atacar a mesma vítima. */
export const strictByIp = {
  config: {
    rateLimit: {
      max: env.AUTH_RATE_LIMIT_MAX, timeWindow: "1 minute",
      keyGenerator: (req: FastifyRequest) => `ip:${ipKey(req.ip)}`,
    },
  },
  bodyLimit: 8 * 1024, // e-mail, senha e nome cabem com folga
};
/** Rotas logadas que pedem a senha de novo: mesmo teto, contado pela conta (troque de IP à vontade). */
export const strictByAccount = {
  config: { rateLimit: { max: env.AUTH_RATE_LIMIT_MAX, timeWindow: "1 minute" } },
  bodyLimit: 8 * 1024,
};

export const securityPlugin = fp(async (app) => {
  await app.register(helmet);
  // CORS_ORIGIN aceita lista separada por vírgula (produção + previews do frontend).
  await app.register(cors, {
    origin: corsOrigins.length === 1 ? corsOrigins[0]! : corsOrigins,
    credentials: true,
    // sem isto o navegador esconde o Retry-After do 429, e o frontend não sabe quanto esperar
    exposedHeaders: ["retry-after"],
    // Com o site e a API em origens diferentes, todo GET com Authorization é precedido de um
    // OPTIONS. Sem max-age o navegador só guarda a resposta por 5 s e repete a ida a cada página.
    // 2 h é o teto do Chromium; os outros navegadores cortam no limite deles.
    maxAge: 7200,
  });

  // Store do rate limit: em memória por padrão; com REDIS_URL, usa Redis (compartilhado entre
  // réplicas — sem isso o limite efetivo vira N×max e a proteção de brute-force enfraquece, RNF-07).
  let redis: import("ioredis").Redis | undefined;
  if (env.REDIS_URL) {
    const { Redis } = await import("ioredis"); // export nomeado: o default CJS não é construível sob nodenext
    redis = new Redis(env.REDIS_URL, { connectTimeout: 800, maxRetriesPerRequest: 1, lazyConnect: false });
    // sem ouvinte, o ioredis escreve cada queda no stderr; com o servidor fora, são várias por segundo
    redis.on("error", (err) => app.log.warn({ err: err.message }, "rate limit: Redis indisponível"));
    app.addHook("onClose", async () => { redis?.disconnect(); });
    app.log.info("rate limit: usando store Redis");
  }
  // Com login válido, o teto é da CONTA. Só por IP, uma turma inteira atrás do NAT do campus (ou
  // do CGNAT da operadora, no celular) dividia as 120 requisições por minuto.
  const bearer = /^Bearer (.+)$/i;
  function accountOf(req: FastifyRequest): string | undefined {
    const token = bearer.exec(req.headers.authorization ?? "")?.[1];
    if (!token) return undefined;
    try { return app.jwt.verify<{ sub: string }>(token).sub; } catch { return undefined; }
  }
  await app.register(rateLimit, {
    max: env.RATE_LIMIT_MAX,
    timeWindow: env.RATE_LIMIT_WINDOW,
    keyGenerator: (req) => { const id = accountOf(req); return id ? `conta:${id}` : `ip:${ipKey(req.ip)}`; },
    // Redis fora do ar: atende sem contar em vez de derrubar a API inteira. A trava de login por
    // conta (lib/loginGuard) usa o banco e continua valendo.
    skipOnError: true,
    // a mensagem aparece na tela; a do plugin é em inglês
    errorResponseBuilder: (_req, ctx) => Object.assign(
      new Error(`muitas requisições seguidas; tente de novo em ${Math.ceil(ctx.ttl / 1000)} s`), { statusCode: ctx.statusCode }),
    ...(redis ? { redis } : {}),
  });
  // Limite por rota mais agressivo (login/convite/reset): `strictByIp`, acima.
});
