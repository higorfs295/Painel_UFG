// Senhas: uma política e um lugar só para o argon2.
//
// O argon2id reserva 64 MiB por hash. Sem freio, 10 logins ao mesmo tempo pedem 640 MiB, mais que
// a memória inteira do plano gratuito do Render (512 MB): bastava uma rajada de logins para
// derrubar a API. A fila limita quantos rodam juntos e, se ela encher, responde 503.
import argon2 from "argon2";
import { z } from "zod";
import { env } from "../env.js";
import { AppError } from "./errors.js";

// Os valores padrão do pacote, escritos aqui para uma atualização dele não mudar a força em
// silêncio. Estão acima do mínimo do OWASP para argon2id (19 MiB, 2 iterações, 1 thread).
const PARAMS = { type: argon2.argon2id, memoryCost: 65_536, timeCost: 3, parallelism: 4 } as const;
const MAX_WAITING = 64;

let running = 0;
const waiting: (() => void)[] = [];

async function slot<T>(work: () => Promise<T>): Promise<T> {
  if (running >= env.PASSWORD_HASH_CONCURRENCY) {
    if (waiting.length >= MAX_WAITING)
      throw new AppError(503, "servidor ocupado — tente novamente em instantes");
    await new Promise<void>((go) => waiting.push(go)); // quem sai passa a vaga adiante
  } else running += 1;
  try { return await work(); }
  finally {
    const next = waiting.shift();
    if (next) next(); else running -= 1;
  }
}

export const hashPassword = (plain: string) => slot(() => argon2.hash(plain, PARAMS));
export const verifyPassword = (hash: string, plain: string) => slot(() => argon2.verify(hash, plain));
/** O hash foi feito com parâmetros antigos? No login, com a senha em mãos, dá para refazê-lo. */
export const isOutdated = (hash: string) => argon2.needsRehash(hash, PARAMS);

// Sequências e palavras que abrem qualquer lista de ataque e passam no mínimo de 10 caracteres.
const OBVIOUS = new Set([
  "1234567890", "0123456789", "0987654321", "12345678910", "123456789a", "1q2w3e4r5t", "qwertyuiop",
  "asdfghjkl1", "password12", "password123", "senhasenha", "senha12345", "senha123456", "minhasenha",
  "minhasenha123", "administrador", "admin12345", "iloveyou123", "universidade", "estudante123",
]);

/** Senha NOVA (cadastro, convite, redefinição, troca). O login não passa por aqui. */
export const newPassword = z.string()
  .min(10, "a senha precisa de pelo menos 10 caracteres")
  .max(128, "a senha pode ter até 128 caracteres")
  .refine((p) => new Set(p).size > 2 && !OBVIOUS.has(p.toLowerCase()),
    "essa senha está entre as primeiras que um ataque tenta; escolha outra");

/** Senha digitada para conferir com a guardada: só o teto, para não hashear um texto enorme. */
export const typedPassword = z.string().max(1024);
