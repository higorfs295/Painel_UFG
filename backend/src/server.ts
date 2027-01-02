import { buildApp } from "./app.js";
import { env } from "./env.js";
import { pruneAudit } from "./lib/audit.js";
import { pruneInvites } from "./lib/invite.js";
import { pruneRefreshTokens } from "./lib/session.js";
import { RETENTION_DAYS, purgeExpiredCourses } from "./modules/courses/service.js";

const app = await buildApp();
const port = Number(process.env.PORT ?? 3333);

try {
  await app.listen({ port, host: "0.0.0.0" });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

// Limpeza diária. Simples por processo; são apagamentos idempotentes, então duas réplicas
// rodando juntas não se atrapalham.
const prune = (what: string, run: () => Promise<number>) =>
  run()
    .then((n) => n && app.log.info(`limpeza: ${n} ${what}`))
    .catch((err) => app.log.warn({ err }, `falha na limpeza: ${what}`));
// Lixeira de cursos (RF-28): quem passou de RETENTION_DAYS dias é apagado de vez.
const runCoursePurge = () =>
  purgeExpiredCourses(app.prisma)
    .then((slugs) => slugs.length &&
      app.log.warn(`lixeira: ${slugs.length} curso(s) expurgado(s) após ${RETENTION_DAYS} dias — ${slugs.join(", ")}`))
    .catch((err) => app.log.warn({ err }, "falha no expurgo da lixeira de cursos"));

const runDaily = () => {
  void prune("refresh tokens vencidos", () => pruneRefreshTokens(app.prisma));
  void prune("links de convite antigos", () => pruneInvites(app.prisma));
  void prune(`eventos de auditoria com mais de ${env.AUDIT_RETENTION_DAYS} dias`, () => pruneAudit(app.prisma));
  void runCoursePurge();
};
runDaily();
const pruneTimer = setInterval(runDaily, 24 * 60 * 60 * 1000);
pruneTimer.unref(); // não segura o event loop no shutdown

// Encerramento gracioso: fecha o servidor (drena requests em voo) e desconecta o Prisma
// via hook onClose. Importante sob orquestradores (docker stop / k8s enviam SIGTERM).
let closing = false;
for (const sig of ["SIGINT", "SIGTERM"] as const) {
  process.on(sig, async () => {
    if (closing) return;
    closing = true;
    app.log.info(`recebido ${sig}, encerrando graciosamente…`);
    // uma conexão presa não pode segurar o deploy: depois disso a hospedagem mataria o processo
    setTimeout(() => { app.log.warn("encerramento demorou demais; saindo"); process.exit(1); }, 10_000).unref();
    try { await app.close(); process.exit(0); }
    catch (err) { app.log.error(err); process.exit(1); }
  });
}
