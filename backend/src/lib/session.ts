// Sessões: refresh tokens opacos, rotativos, guardados só como hash (RF-03, RNF-01).
//
// Cada login abre uma FAMÍLIA (`familyId`), que é a sessão daquele aparelho; renovar troca o token
// e mantém a família. O access token carrega a família no claim `sid`, então dá para saber qual é
// a sessão atual, encerrar só uma e derrubar o acesso sem esperar os 15 min do JWT.
import type { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { generateToken, hashToken } from "./crypto.js";
import { env } from "../env.js";

export type ClientKind = "WEB" | "MOBILE";
export type SessionInfo = { client: ClientKind; device?: string | null };
export type IssuedToken = { plain: string; familyId: string; expiresAt: Date };

const expiryDate = () => new Date(Date.now() + env.REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

type NewToken = SessionInfo & { familyId?: string; startedAt?: Date };
function newToken(userId: string, s: NewToken) {
  const plain = generateToken(), familyId = s.familyId ?? randomUUID(), expiresAt = expiryDate();
  return {
    issued: { plain, familyId, expiresAt } satisfies IssuedToken,
    data: {
      userId, tokenHash: hashToken(plain), expiresAt, familyId, client: s.client, device: s.device ?? null,
      ...(s.startedAt ? { startedAt: s.startedAt } : {}),
    },
  };
}

/** Abre uma sessão nova. O token puro vai para o cookie (site) ou para o corpo (aplicativo). */
export async function openSession(prisma: PrismaClient, userId: string, s: SessionInfo): Promise<IssuedToken> {
  const { issued, data } = newToken(userId, s);
  await prisma.refreshToken.create({ data });
  return issued;
}

/**
 * Derruba TODAS as sessões da conta e devolve um token novo para o aparelho que pediu. Ele mantém
 * a família (`keep`), para o access token em uso continuar valendo; o refresh antigo morre junto.
 */
export async function replaceAllSessions(
  prisma: PrismaClient, userId: string, keep: string | undefined,
): Promise<IssuedToken & { client: ClientKind; revoked: number }> {
  const current = keep
    ? await prisma.refreshToken.findFirst({ where: { userId, familyId: keep, revokedAt: null }, orderBy: { createdAt: "desc" } })
    : null;
  const others = await prisma.refreshToken.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() }, ...(current ? { familyId: { not: current.familyId } } : {}) },
    distinct: ["familyId"], select: { familyId: true },
  });
  const client: ClientKind = current?.client === "MOBILE" ? "MOBILE" : "WEB";
  const { issued, data } = newToken(userId, {
    client, device: current?.device ?? null,
    ...(current ? { familyId: current.familyId, startedAt: current.startedAt } : {}),
  });
  await prisma.$transaction([
    prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.refreshToken.create({ data }),
  ]);
  forgetSessions();
  // sem `sid` (token de antes da v15) a sessão de quem pediu está entre as "outras"
  return { ...issued, client, revoked: Math.max(0, others.length - (current ? 0 : 1)) };
}

/** Encerra sessões: todas da conta, ou só uma. Devolve quantas sessões (não tokens) caíram. */
export async function revokeSessions(prisma: PrismaClient, userId: string, familyId?: string): Promise<number> {
  const where = { userId, revokedAt: null, ...(familyId ? { familyId } : {}) };
  const families = await prisma.refreshToken.findMany({
    where: { ...where, expiresAt: { gt: new Date() } }, distinct: ["familyId"], select: { familyId: true },
  });
  await prisma.refreshToken.updateMany({ where, data: { revokedAt: new Date() } });
  forgetSessions();
  return families.length;
}

export type SessionRow = {
  id: string; client: ClientKind; device: string | null; startedAt: Date; lastUsedAt: Date; expiresAt: Date;
};

/** Sessões abertas da conta, uma por aparelho, da usada mais recentemente para a mais antiga. */
export async function listSessions(prisma: PrismaClient, userId: string): Promise<SessionRow[]> {
  const rows = await prisma.refreshToken.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" }, distinct: ["familyId"],
    select: { familyId: true, client: true, device: true, startedAt: true, createdAt: true, expiresAt: true },
  });
  return rows.map((r) => ({
    id: r.familyId, client: r.client === "MOBILE" ? "MOBILE" : "WEB", device: r.device,
    startedAt: r.startedAt, lastUsedAt: r.createdAt, expiresAt: r.expiresAt,
  }));
}

export type RotationResult =
  | ({ ok: true; userId: string } & IssuedToken)
  | { ok: false; reason: "invalid" | "expired" | "revoked" }
  | { ok: false; reason: "reuse"; userId: string };

/**
 * Valida e troca o token. A reivindicação é ATÔMICA (update condicional em `revokedAt: null`): com
 * dois pedidos simultâneos, um só vence a troca.
 *
 * Token já trocado apresentado de novo:
 *  - há menos de REFRESH_GRACE_SECONDS: é a resposta que se perdeu (celular sem sinal, aba fechada
 *    no meio) ou duas abas renovando juntas. Recebe outro token da MESMA sessão. Sem isso, uma
 *    oscilação de rede deslogava a pessoa.
 *  - depois disso: é tratado como vazamento, e a sessão inteira cai.
 * Token de sessão encerrada (sair, trocar a senha) é só recusado: o aparelho não tinha como saber.
 * O custo da tolerância: um token roubado e usado dentro dela passa sem alarme. Por isso é curta.
 */
export async function rotateRefreshToken(
  prisma: PrismaClient, plain: string | undefined, client: ClientKind,
): Promise<RotationResult> {
  if (!plain) return { ok: false, reason: "invalid" };
  const row = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(plain) } });
  // token do site não serve no aplicativo nem o contrário: cada um só vale pelo caminho em que nasceu
  if (!row || row.client !== client) return { ok: false, reason: "invalid" };
  if (row.expiresAt < new Date()) return { ok: false, reason: "expired" };
  if (row.revokedAt && !row.rotatedAt) return { ok: false, reason: "revoked" };

  const { issued, data } = newToken(row.userId, {
    client, device: row.device, familyId: row.familyId, startedAt: row.startedAt,
  });
  const done = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const claim = await tx.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null }, data: { revokedAt: now, rotatedAt: now },
    });
    if (claim.count === 0) {
      const again = await tx.refreshToken.findUnique({ where: { id: row.id }, select: { rotatedAt: true } });
      const graceMs = env.REFRESH_GRACE_SECONDS * 1000;
      if (!again?.rotatedAt || now.getTime() - again.rotatedAt.getTime() > graceMs) return false;
      // a tolerância só vale para sessão viva: encerrada ou revogada não volta por aqui
      const alive = await tx.refreshToken.count({ where: { familyId: row.familyId, revokedAt: null, expiresAt: { gt: now } } });
      if (alive === 0) return false;
    }
    await tx.refreshToken.create({ data });
    return true;
  });
  if (done) return { ok: true, userId: row.userId, ...issued };

  await revokeSessions(prisma, row.userId, row.familyId);
  return { ok: false, reason: "reuse", userId: row.userId };
}

/** Encerra a sessão dona deste token (logout). Silencioso se não existir. */
export async function revokeByToken(prisma: PrismaClient, plain: string | undefined): Promise<void> {
  if (!plain) return;
  const row = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashToken(plain) }, select: { userId: true, familyId: true },
  });
  if (row) await revokeSessions(prisma, row.userId, row.familyId);
}

// ── a sessão do access token ainda está aberta? ─────────────────────────────────────────────
// Sem esta conferência, trocar a senha ou encerrar uma sessão deixava o JWT valendo por até 15 min.
// A resposta fica em memória por pouco tempo: uma consulta por sessão a cada ALIVE_MS, e não por
// requisição. Quem revoga limpa a memória, então no mesmo processo o efeito é imediato; com várias
// réplicas, as outras levam até ALIVE_MS.
const ALIVE_MS = 30_000;
const MAX_CACHED = 5_000;
const alive = new Map<string, number>();
export const forgetSessions = () => alive.clear();

export async function isSessionAlive(prisma: PrismaClient, userId: string, familyId: string): Promise<boolean> {
  const key = `${userId}:${familyId}`, now = Date.now();
  if ((alive.get(key) ?? 0) > now) return true;
  const row = await prisma.refreshToken.findFirst({
    where: { familyId, userId, revokedAt: null, expiresAt: { gt: new Date(now) } }, select: { id: true },
  });
  if (!row) return false;
  if (alive.size >= MAX_CACHED) alive.clear();
  alive.set(key, now + ALIVE_MS);
  return true;
}

/** Expurgo de tokens vencidos ou revogados há tempo (a tabela cresce a cada login e renovação). */
export async function pruneRefreshTokens(prisma: PrismaClient, olderThanDays = 30): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
  const res = await prisma.refreshToken.deleteMany({
    where: { OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: cutoff } }] },
  });
  return res.count;
}
