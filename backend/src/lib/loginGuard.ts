// Trava de login POR CONTA (RNF-03). O rate limit do plugin conta por IP; quem troca de endereço
// a cada tentativa passa por ele. Aqui a contagem é das senhas erradas de cada e-mail.
//
// A memória é a própria trilha de auditoria (`auth.login_failed`): sobrevive a reinício, vale
// para todas as réplicas e não pede tabela nova.
//
// Dois tetos na mesma janela:
//  - e-mail + IP: LOGIN_MAX_FAILURES. Entrar com sucesso zera.
//  - e-mail, somando todos os IPs: 4x isso. Não vale para um IP de onde a própria conta já
//    entrou nos últimos 30 dias: senão qualquer um trancaria a conta alheia errando de propósito.
//
// E-mail sem conta trava igual, para a trava não virar um jeito de descobrir quem tem cadastro.
import type { PrismaClient } from "@prisma/client";
import { env } from "../env.js";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const KNOWN_IP_MS = 30 * 24 * 60 * 60 * 1000;
export const ACCOUNT_FACTOR = 4;

/** Segundos que faltam para liberar, ou 0 se pode tentar. */
export async function loginWait(
  prisma: PrismaClient, who: { email: string; userId: string | undefined; ip: string }, now = Date.now(),
): Promise<number> {
  const { email, ip } = who;
  const perIp = env.LOGIN_MAX_FAILURES;
  const perAccount = perIp * ACCOUNT_FACTOR;
  const since = new Date(now - LOGIN_WINDOW_MS);
  // sem conta, consulta com um id que não existe: mesmo número de idas ao banco nos dois casos
  const userId = who.userId ?? "-";

  const [failures, lastOk, lastReset, known] = await Promise.all([
    prisma.auditLog.findMany({
      where: { action: "auth.login_failed", createdAt: { gte: since }, meta: { path: ["email"], equals: email } },
      orderBy: { createdAt: "desc" }, take: 200, select: { createdAt: true, ip: true },
    }),
    prisma.auditLog.findFirst({
      where: { action: "auth.login", userId, ip, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" }, select: { createdAt: true },
    }),
    // trocar a senha pelo link do e-mail destrava a conta na hora
    prisma.auditLog.findFirst({
      where: { action: "auth.password_set", userId, createdAt: { gte: since } },
      orderBy: { createdAt: "desc" }, select: { createdAt: true },
    }),
    prisma.auditLog.findFirst({
      where: { action: "auth.login", userId, ip, createdAt: { gte: new Date(now - KNOWN_IP_MS) } },
      select: { id: true },
    }),
  ]);

  const reset = lastReset?.createdAt.getTime() ?? 0;
  const ok = Math.max(reset, lastOk?.createdAt.getTime() ?? 0);
  const all = failures.map((f) => ({ at: f.createdAt.getTime(), ip: f.ip })).filter((f) => f.at > reset);
  const here = all.filter((f) => f.ip === ip && f.at > ok);

  // da mais nova para a mais velha: a trava solta quando a de número N sai da janela
  const freeAt = Math.max(
    here[perIp - 1]?.at ?? 0,
    known ? 0 : all[perAccount - 1]?.at ?? 0,
  ) + LOGIN_WINDOW_MS;
  return freeAt > now ? Math.ceil((freeAt - now) / 1000) : 0;
}

// Uma tentativa por e-mail de cada vez (por processo). Sem a fila, cem pedidos simultâneos leriam
// "zero falhas" antes de qualquer uma ser gravada, e todos passariam.
const queues = new Map<string, Promise<unknown>>();
export async function oneAtATime<T>(key: string, run: () => Promise<T>): Promise<T> {
  const before = queues.get(key) ?? Promise.resolve();
  const mine = before.catch(() => undefined).then(run);
  queues.set(key, mine);
  try { return await mine; }
  finally { if (queues.get(key) === mine) queues.delete(key); }
}
