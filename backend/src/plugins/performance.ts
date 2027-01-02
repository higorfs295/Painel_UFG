// Desempenho e resiliência de borda. Três camadas independentes:
//
//  1. compressão (gzip/brotli): as respostas do painel são JSON grande e repetitivo
//     (matriz com 148 disciplinas, histórico, auditoria) — comprime muito bem;
//  2. ETag + 304: o grafo do curso quase não muda, então revalidação condicional evita
//     retransmitir o corpo inteiro a cada navegação;
//  3. under-pressure: sob fila de eventos travada ou memória estourando, devolve 503 com
//     Retry-After em vez de degradar em silêncio — e alimenta /health com o estado real.
import fp from "fastify-plugin";
import compress from "@fastify/compress";
import etag from "@fastify/etag";
import underPressure from "@fastify/under-pressure";
import { totalmem } from "node:os";
import { env } from "../env.js";

const MB = 1024 * 1024;

/** Memória que a instância tem de verdade: a variável, o limite do contêiner ou a da máquina. */
export function memoryLimit(): number {
  if (env.MEMORY_LIMIT_MB) return env.MEMORY_LIMIT_MB * MB;
  const container = process.constrainedMemory?.() ?? 0; // 0 = sem limite informado
  return container > 0 ? Math.min(container, totalmem()) : totalmem();
}

export const performancePlugin = fp(async (app) => {
  // threshold: abaixo de ~1KB o overhead de comprimir não compensa.
  await app.register(compress, { global: true, threshold: 1024, encodings: ["br", "gzip", "deflate"] });

  // ETag fraco: barato de calcular e suficiente para revalidação de JSON.
  await app.register(etag, { weak: true });

  await app.register(underPressure, {
    maxEventLoopDelay: 1000,          // ms de atraso do event loop
    // Proporcional à instância. O teto fixo de 768 MB nunca disparava no plano de 512 MB: o
    // sistema matava o processo antes. Com folga: 90% da memória, e no máximo 1,5 GB.
    maxHeapUsedBytes: Math.round(Math.min(memoryLimit() * 0.75, 1024 * MB)),
    maxRssBytes: Math.round(Math.min(memoryLimit() * 0.9, 1536 * MB)),
    retryAfter: 15,
    message: "servidor sob carga — tente novamente em instantes",
    // expõe o estado (event loop, heap, RSS) para o painel de monitor
    exposeStatusRoute: {
      routeOpts: { logLevel: "warn" },
      url: "/health/pressure",
    },
  });
});
