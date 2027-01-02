// E-mail é comparado sem diferença de maiúsculas em todas as entradas: cadastro, login, convite,
// importação e redefinição. Antes a comparação era exata, e o teclado do celular, que começa a
// palavra com maiúscula, bastava para "credenciais inválidas" ou para criar uma conta repetida.
import type { PrismaClient, User } from "@prisma/client";
import { z } from "zod";

/** Campo de e-mail das rotas: apara, baixa para minúsculas e valida. */
export const emailField = z.string().trim().toLowerCase().max(254).pipe(z.email("e-mail inválido"));

/**
 * Conta de um e-mail. `body` é o corpo cru da requisição: bases antigas podem ter "Ana@x" e "ana@x"
 * como contas distintas (a migração da v15 não mescla), e a grafia exata vence, para cada pessoa
 * continuar entrando na sua.
 *
 * Duas igualdades, e não `mode: "insensitive"`: o Prisma traduz aquilo para ILIKE, onde `_` e `%`
 * digitados no e-mail valem como curinga.
 */
export async function findUserByEmail(prisma: PrismaClient, email: string, body?: unknown): Promise<User | null> {
  const raw = (body as { email?: unknown } | undefined)?.email;
  const typed = typeof raw === "string" ? raw.trim() : email;
  const rows = await prisma.user.findMany({ where: { email: { in: [...new Set([typed, email])] } } });
  return rows.find((u) => u.email === typed) ?? rows[0] ?? null;
}
