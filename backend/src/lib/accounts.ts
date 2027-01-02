// Exclusão de conta, pelo admin ou pela própria pessoa: um caminho só, para as duas garantias
// valerem nos dois — a instância nunca fica sem administrador, e o que identifica a pessoa na
// trilha de auditoria sai junto com ela. (Quando é o admin que remove, a rota registra depois o
// e-mail removido, para a trilha dizer quem foi; some com AUDIT_RETENTION_DAYS.)
import type { Prisma, PrismaClient } from "@prisma/client";
import { badRequest, notFound } from "./errors.js";
import { forgetSessions } from "./session.js";

/** Lança se a conta for a última com papel de admin. Rodar dentro da transação que a altera. */
export async function assertNotLastAdmin(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  // trava as linhas dos admins: dois deles se removendo ao mesmo tempo passariam os dois
  const admins = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "User" WHERE "role" = 'ADMIN' FOR UPDATE`;
  if (admins.length === 1 && admins[0]!.id === userId)
    throw badRequest("esta é a única conta de administração; promova outra pessoa antes");
}

export async function deleteAccount(prisma: PrismaClient, userId: string): Promise<{ email: string }> {
  const removed = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) throw notFound("usuário não encontrado");
    await assertNotLastAdmin(tx, userId);
    // Os eventos ficam (a trilha conta o que aconteceu), sem o IP nem o e-mail de quem saiu.
    await tx.$executeRaw`
      UPDATE "AuditLog" SET "ip" = CASE WHEN "userId" = ${userId} OR "meta"->>'email' = ${user.email} THEN NULL ELSE "ip" END,
                            "meta" = "meta" - 'email' - 'target'
      WHERE "userId" = ${userId} OR "meta"->>'email' = ${user.email} OR "meta"->>'target' = ${user.email}`;
    await tx.user.delete({ where: { id: userId } }); // matrículas, notas e sessões caem em cascata
    return user;
  });
  forgetSessions();
  return removed;
}
