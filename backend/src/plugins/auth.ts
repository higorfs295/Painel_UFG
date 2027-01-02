// JWT de acesso curto + refresh token opaco (ver ESPECIFICACAO.md §8): em cookie httpOnly no site,
// no corpo da resposta para o aplicativo (modules/auth).
import fp from "fastify-plugin";
import jwt from "@fastify/jwt";
import cookie from "@fastify/cookie";
import type { FastifyRequest, preHandlerHookHandler } from "fastify";
import { env, isProd, corsOrigins, API_ALIAS_PREFIX } from "../env.js";
import { isSessionAlive } from "../lib/session.js";

// claims que colocamos no access token
// `sid` é a sessão (família do refresh). Opcional só por causa dos tokens emitidos antes da v15,
// que vencem sozinhos em JWT_EXPIRES.
export type AccessClaims = { sub: string; role: "ADMIN" | "USER"; sid?: string };

declare module "fastify" {
  interface FastifyInstance {
    requireAuth: preHandlerHookHandler;
    requireAdmin: preHandlerHookHandler;
    requireKnownOrigin: preHandlerHookHandler;
  }
}
declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AccessClaims;
    user: AccessClaims;
  }
}

export const REFRESH_COOKIE = "rt";

export const authPlugin = fp(async (app) => {
  await app.register(cookie);
  // Access token trafega só no header Authorization (em memória no cliente).
  // O refresh opaco vai em cookie httpOnly, lido manualmente na rota /auth/refresh.
  await app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: { algorithm: "HS256", expiresIn: env.JWT_EXPIRES },
    verify: { algorithms: ["HS256"] }, // só o algoritmo que assinamos
  });

  // Assinatura válida E sessão ainda aberta: sair, trocar a senha ou encerrar a sessão em Ajustes
  // vale na hora, e não quando o JWT vencer.
  async function authenticated(req: FastifyRequest): Promise<boolean> {
    try { await req.jwtVerify(); } catch { return false; }
    const { sub, sid } = req.user;
    return sid === undefined || isSessionAlive(app.prisma, sub, sid);
  }

  app.decorate("requireAuth", async (req, reply) => {
    if (!(await authenticated(req))) return reply.code(401).send({ error: "não autenticado" });
  });

  app.decorate("requireAdmin", async (req, reply) => {
    if (!(await authenticated(req))) return reply.code(401).send({ error: "não autenticado" });
    // O papel vem do BANCO, não do token: quem perde o cargo (ou a conta) perde o acesso na
    // hora, e não quando o access token de 15 min vencer.
    const user = await app.prisma.user.findUnique({ where: { id: req.user.sub }, select: { role: true } });
    if (!user) return reply.code(401).send({ error: "não autenticado" });
    if (user.role !== "ADMIN") return reply.code(403).send({ error: "requer admin" });
  });

  // Só para as rotas autenticadas pelo COOKIE (/auth/refresh e /auth/logout). As demais exigem o
  // header Authorization, que outro site não consegue mandar; o cookie o navegador anexa sozinho,
  // e com COOKIE_SAMESITE=none ele vai junto até de um site alheio. Sem Origin é cliente que não
  // é navegador (curl, testes), onde esse ataque não existe.
  app.decorate("requireKnownOrigin", async (req, reply) => {
    const origin = req.headers.origin;
    if (!origin || corsOrigins.includes(origin)) return;
    try { if (new URL(origin).host === req.host) return; } catch { /* "null" e afins */ }
    return reply.code(403).send({ error: "origem não permitida" });
  });
});

// Opções do cookie de refresh — httpOnly sempre. sameSite vem do ambiente:
//  - "lax" (padrão): mesma origem (Caddy) ou dev local;
//  - "none": deploy cross-site (ex.: frontend na Vercel + API no Render) — navegadores
//    exigem Secure junto, então secure é forçado nesse modo.
//
// O `path` NÃO é fixo: com o alias de namespace (ver app.ts) a mesma rota atende em
// `/auth/...` e em `/api/auth/...`. Um cookie gravado com path=/auth simplesmente não é
// enviado pelo navegador para /api/auth/refresh — a sessão morreria no primeiro refresh.
//
// `req.url` aqui já vem REESCRITO (sem o alias); o caminho original fica em
// `req.raw.originalUrl`, guardado pelo `rewriteUrl`. É de lá que sai a decisão.
type ReqComUrl = { url: string; raw?: unknown };

export function refreshCookiePath(req: ReqComUrl): string {
  const alias = API_ALIAS_PREFIX;
  if (!alias) return "/auth";
  const entrada = (req.raw as { originalUrl?: string } | undefined)?.originalUrl ?? req.url;
  // vale para qualquer rota: /me/password e /me/sessions também emitem o cookie
  return entrada.startsWith(`${alias}/`) ? `${alias}/auth` : "/auth";
}

export function refreshCookieOptions(req: ReqComUrl) {
  const sameSite = env.COOKIE_SAMESITE;
  return {
    httpOnly: true,
    secure: sameSite === "none" ? true : isProd,
    sameSite,
    path: refreshCookiePath(req),
    maxAge: env.REFRESH_EXPIRES_DAYS * 24 * 60 * 60, // segundos
  };
}
