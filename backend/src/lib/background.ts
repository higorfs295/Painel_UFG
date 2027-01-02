// Trabalho que não deve segurar a resposta (mandar e-mail). Fica registrado para o encerramento
// do servidor esperar o que estava em andamento, e para os testes poderem aguardar.
import type { FastifyBaseLogger } from "fastify";

const pending = new Set<Promise<void>>();

export function inBackground(log: FastifyBaseLogger, what: string, work: () => Promise<unknown>): void {
  const job = work().then(() => undefined, (err) => { log.error({ err }, `falha em segundo plano: ${what}`); });
  pending.add(job);
  void job.finally(() => pending.delete(job));
}

export const backgroundIdle = async () => { while (pending.size) await Promise.all(pending); };
