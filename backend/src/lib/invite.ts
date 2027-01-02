// Convites e reset de senha: token aleatório de uso único, guardado como hash, com expiração.
// O valor puro só é devolvido uma vez (no link). RF-01/02/04, RNF-01.
import type { PrismaClient } from "@prisma/client";
import { generateToken, hashToken } from "./crypto.js";
import { env } from "../env.js";

export type InvitePurpose = "SET_PASSWORD" | "RESET_PASSWORD";
export type IssuedInvite = { token: string; link: string; expiresAt: Date };

const INVITE_MS = env.INVITE_EXPIRES_HOURS * 60 * 60 * 1000;
/** Redefinição pedida pela própria pessoa: o link chega por e-mail e é usado na hora. */
export const SELF_RESET_MS = env.RESET_EXPIRES_MINUTES * 60 * 1000;

// Cria o token e devolve o link pronto para o admin repassar (ou para o e-mail de reset).
export async function issueInvite(
  prisma: PrismaClient, userId: string, purpose: InvitePurpose = "SET_PASSWORD", ttlMs = INVITE_MS,
): Promise<IssuedInvite> {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + ttlMs);
  await prisma.inviteToken.create({
    data: { userId, tokenHash: hashToken(token), purpose, expiresAt },
  });
  const path = purpose === "RESET_PASSWORD" ? "reset" : "convite";
  return { token, link: `${env.APP_URL}/${path}/${token}`, expiresAt };
}

/** Quantos links a própria pessoa (ou alguém em nome dela) já pediu na última hora. */
const SELF_SERVICE_PER_HOUR = 3;
export async function tooManyLinks(prisma: PrismaClient, userId: string): Promise<boolean> {
  const recent = await prisma.inviteToken.count({
    where: { userId, createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
  });
  return recent >= SELF_SERVICE_PER_HOUR;
}

// Valida um token de convite/reset: existe, não usado, não expirado. Retorna a linha ou null.
export async function findInvite(prisma: PrismaClient, token: string) {
  const row = await prisma.inviteToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) return null;
  return row;
}

/** Usa o link e grava a senha. Devolve false se outro pedido usou o mesmo link antes. */
export async function redeemInvite(
  prisma: PrismaClient, invite: { id: string; userId: string }, passwordHash: string,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    // reivindicação atômica: conferir antes e marcar depois deixava dois pedidos simultâneos
    // com o mesmo link definirem cada um a sua senha
    const claim = await tx.inviteToken.updateMany({
      where: { id: invite.id, usedAt: null, expiresAt: { gt: now } }, data: { usedAt: now },
    });
    if (claim.count === 0) return false;
    await tx.user.update({ where: { id: invite.userId }, data: { passwordHash } });
    // senha nova vale para tudo: os outros links pendentes e as sessões abertas morrem junto.
    // Quem redefine porque a conta foi invadida precisa tirar o invasor de lá.
    await tx.inviteToken.updateMany({ where: { userId: invite.userId, usedAt: null }, data: { usedAt: now } });
    await tx.refreshToken.updateMany({ where: { userId: invite.userId, revokedAt: null }, data: { revokedAt: now } });
    return true;
  });
}

/** Apaga links usados ou vencidos há mais de 30 dias. */
export async function pruneInvites(prisma: PrismaClient, olderThanDays = 30): Promise<number> {
  const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
  const res = await prisma.inviteToken.deleteMany({
    where: { OR: [{ expiresAt: { lt: cutoff } }, { usedAt: { lt: cutoff } }] },
  });
  return res.count;
}
