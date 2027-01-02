// Carrega e valida variáveis de ambiente com zod (falha cedo se algo faltar).
import "dotenv/config";
import { z } from "zod";
import { parseTrustProxy } from "./lib/clientIp.js";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32, "JWT_SECRET precisa de ao menos 32 caracteres"),
  JWT_EXPIRES: z.string().default("15m"),
  REFRESH_EXPIRES_DAYS: z.coerce.number().positive().max(365).default(14),
  // Tolerância para o refresh já trocado que volta logo em seguida: a resposta se perdeu na rede
  // ou duas abas renovaram juntas (lib/session). 0 desliga.
  REFRESH_GRACE_SECONDS: z.coerce.number().int().min(0).max(60).default(30),
  INVITE_EXPIRES_HOURS: z.coerce.number().positive().default(72),
  // Link de "esqueci minha senha", pedido pela própria pessoa. Bem mais curto que o convite: é
  // usado na hora, e quem achar o e-mail meses depois não entra na conta.
  RESET_EXPIRES_MINUTES: z.coerce.number().int().min(5).max(1440).default(60),
  APP_URL: z.string().url().default("http://localhost:5173"), // base dos links de convite/reset
  // uma origem ou lista separada por vírgula (ex.: produção + previews da Vercel)
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  // Por conta quando há login válido, por IP quando não há (plugins/security).
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(120),
  RATE_LIMIT_WINDOW: z.string().default("1 minute"),
  // Teto das rotas de segredo (login, convite, redefinição) — bem mais baixo que o geral.
  // Configurável porque a suíte E2E, rodando de um único IP, estoura 10/min sozinha; em
  // produção o padrão vale e não deve ser afrouxado.
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  // Trava de login por conta: senhas erradas do mesmo e-mail, vindas do mesmo IP, em 15 min.
  // Somando todos os IPs o teto é 4x isso (lib/loginGuard).
  LOGIN_MAX_FAILURES: z.coerce.number().int().min(1).max(50).default(5),
  REDIS_URL: z.string().url().optional(), // se definido, store distribuído do rate limit (réplicas)

  // Quantas senhas são calculadas ao mesmo tempo; cada uma ocupa 64 MiB (lib/password).
  PASSWORD_HASH_CONCURRENCY: z.coerce.number().int().min(1).max(32).default(2),
  // Memória da instância, em MB. Só é preciso onde a hospedagem não a informa ao Node
  // (process.constrainedMemory). Define quando a API passa a recusar trabalho com 503.
  MEMORY_LIMIT_MB: z.coerce.number().int().min(128).optional(),
  // Dias de trilha de auditoria guardados (ela tem IP e e-mail). 0 = para sempre.
  AUDIT_RETENTION_DAYS: z.coerce.number().int().min(0).default(365),

  // Cadastro público (RF-17). "false" desliga o POST /auth/register (instâncias fechadas).
  ALLOW_REGISTRATION: z.enum(["true", "false"]).default("true"),

  // Cookies de refresh em deploy cross-site (frontend Vercel + API Render): use "none".
  // Mesma origem (Caddy) ou localhost: "lax". "none" força Secure (exigência dos navegadores).
  COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),

  // Quem está na frente da API, para req.ip ser o do cliente (rate limit, trava de login, auditoria):
  //  - "loopback" (padrão): só um proxy na mesma máquina;
  //  - 1 a 9: quantos proxies há na frente, desde que a conexão chegue pela rede interna;
  //  - lista de IPs ou faixas separada por vírgula;
  //  - "true": confia no cabeçalho inteiro. O cliente pode forjar o endereço se o proxy só
  //    acrescentar o dele no fim;
  //  - "false": ignora o cabeçalho. Atrás de proxy, todo mundo vira um IP só.
  // Como descobrir o seu: docs/SEGURANCA.md §3.1.
  TRUST_PROXY: z.string().trim().min(1).default("loopback"),

  // Namespace duplo: além da raiz, a API responde também sob este prefixo (ex.: /api/auth).
  // Necessário quando frontend e API dividem a MESMA origem (docker-compose atrás do Caddy):
  // as páginas do Next em /admin/* colidem com os endpoints em /admin/*. Em deploy
  // cross-origin (Vercel + Render) o alias é dispensável — use "" para desligar.
  API_ALIAS_PREFIX: z.string().default("/api")
    .refine((v) => v === "" || /^\/[a-z0-9-]+$/.test(v), {
      message: 'API_ALIAS_PREFIX deve ser vazio ou um segmento como "/api"',
    }),

  // E-mail (RF-18) — opcional: sem SMTP_HOST o sistema só registra o link no log e o devolve
  // ao admin (fluxo manual). Com SMTP configurado, convites/resets são enviados de verdade.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  MAIL_FROM: z.string().default("Painel Acadêmico <no-reply@painel.local>"),

  // Ferramentas de desenvolvimento (gerador de alunos fictícios etc.). NUNCA ligue em produção:
  // além da flag, o endpoint também recusa quando NODE_ENV === "production".
  DEV_TOOLS: z.enum(["true", "false"]).default("false"),

  // Documentação OpenAPI em /docs. Fora de produção por padrão (expõe a superfície da API).
  DOCS_ENABLED: z.enum(["true", "false"]).default("true"),

  // Camada extra de criptografia: cifra de campo (AES-256-GCM) para PII em repouso —
  // hoje o nº de matrícula. 32 bytes em base64 ou hex. Ausente = grava em claro (modo
  // transparente, retrocompatível). Gere com:
  //   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
  FIELD_ENCRYPTION_KEY: z.string().optional(),
});
// Os valores de exemplo estão no repositório, que é público: quem sobe em produção com um deles
// deixa qualquer pessoa assinar um token de administração. Melhor não subir.
const SEGREDO_PUBLICO = /troque|exemplo|example|change-?me|placeholder|cole-aqui/i;
export const schemaEnv = schema.superRefine((v, ctx) => {
  if (v.NODE_ENV !== "production") return;
  if (SEGREDO_PUBLICO.test(v.JWT_SECRET) || new Set(v.JWT_SECRET).size < 12)
    ctx.addIssue({ code: "custom", path: ["JWT_SECRET"], message:
      "JWT_SECRET é o valor de exemplo ou previsível demais. Gere outro: node -e \"console.log(require('crypto').randomBytes(48).toString('base64url'))\"" });
});

const lido = schemaEnv.safeParse(process.env);
if (!lido.success) {
  // uma linha por problema, sem despejar o valor das variáveis no log
  console.error("Configuração inválida:\n" + lido.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n"));
  throw new Error("variáveis de ambiente inválidas");
}
export const env = lido.data;
export const isProd = env.NODE_ENV === "production";
export const corsOrigins = env.CORS_ORIGIN.split(",").map(s => s.trim().replace(/\/+$/, "")).filter(Boolean);
export const trustProxy = parseTrustProxy(env.TRUST_PROXY);
export const allowRegistration = env.ALLOW_REGISTRATION === "true";
export const mailerConfigured = Boolean(env.SMTP_HOST);

// Prefixo do namespace alias ("" = desligado). Ver app.ts.
export const API_ALIAS_PREFIX = env.API_ALIAS_PREFIX;
export const devToolsEnabled = env.DEV_TOOLS === "true" && !isProd;
export const docsEnabled = env.DOCS_ENABLED === "true" && !isProd;
