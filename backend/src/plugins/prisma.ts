import fp from "fastify-plugin";
import { PrismaClient } from "@prisma/client";
import { setTimeout as sleep } from "node:timers/promises";
declare module "fastify" { interface FastifyInstance { prisma: PrismaClient } }

// O banco gratuito (Neon) dorme sem uso e pode demorar a aceitar a primeira conexão. Uma tentativa
// só fazia a API cair na partida por causa disso.
const WAITS_MS = [500, 1000, 2000, 4000];

export const prismaPlugin = fp(async (app) => {
  const prisma = new PrismaClient();
  for (let attempt = 0; ; attempt++) {
    try { await prisma.$connect(); break; }
    catch (err) {
      const wait = WAITS_MS[attempt];
      if (wait === undefined) throw err;
      app.log.warn({ tentativa: attempt + 1 }, `banco não respondeu; nova tentativa em ${wait} ms`);
      await sleep(wait);
    }
  }
  app.decorate("prisma", prisma);
  app.addHook("onClose", async () => prisma.$disconnect());
}, { name: "prisma" });
