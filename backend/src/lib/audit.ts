// RF-27 — trilha de auditoria: registra ações sensíveis (login, papéis, imports, calendário).
// NUNCA lança: auditoria indisponível não pode derrubar o fluxo principal (best-effort).
// Nunca grave segredos em `meta` (senhas, tokens) — apenas identificadores e contexto.
import type { PrismaClient, Prisma } from "@prisma/client";
import { env } from "../env.js";

export type AuditEntry = {
  userId?: string | null;
  action: string;                // "auth.login", "auth.login_failed", "user.role", "course.import"...
  entity?: string;
  entityId?: string;
  meta?: Prisma.InputJsonValue;
  ip?: string;
};

export async function audit(prisma: PrismaClient, entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: entry.userId ?? null,
        action: entry.action,
        entity: entry.entity ?? null,
        entityId: entry.entityId ?? null,
        ip: entry.ip ?? null,
        // `meta` é Json opcional: com exactOptionalPropertyTypes a chave só pode existir se definida
        ...(entry.meta !== undefined ? { meta: entry.meta } : {}),
      },
    });
  } catch {
    /* best-effort: nunca propaga */
  }
}

/** Apaga eventos além de AUDIT_RETENTION_DAYS (0 = guarda para sempre). A trilha tem IP e e-mail:
 *  guardar sem prazo é acumular dado pessoal sem motivo. */
export async function pruneAudit(prisma: PrismaClient): Promise<number> {
  if (env.AUDIT_RETENTION_DAYS === 0) return 0;
  const cutoff = new Date(Date.now() - env.AUDIT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  return (await prisma.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } })).count;
}
