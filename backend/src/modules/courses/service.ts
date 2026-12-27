// Catálogo de cursos e a LIXEIRA (RF-28).
//
// A exclusão tem duas etapas:
//
//   1. mover para a lixeira (`deletedAt`) — reversível, invisível no catálogo, dados intactos;
//   2. expurgo definitivo — manual pelo admin ou automático depois de RETENTION_DAYS.
//
// CURSO COM ALUNOS NUNCA É EXPURGADO (decisão do dono do projeto): levaria junto notas, histórico
// e cenários de gente que não pediu isso. Ele fica guardado na lixeira até ser restaurado. A regra
// vale aqui e, por baixo, no banco: a chave de Enrollment para Course é `onDelete: Restrict`.
//
// A confirmação dupla é exigida no SERVIDOR (o cliente precisa reenviar o slug), não só na UI:
// um clique acidental, um script ou um `curl` distraído não apagam nada.
import { Prisma, type PrismaClient } from "@prisma/client";
import { badRequest, conflict, notFound } from "../../lib/errors.js";
import { invalidateCourseGraph } from "../../domain/loadCourse.js";

/** Janela de arrependimento antes do expurgo automático. */
export const RETENTION_DAYS = 7;

const cutoff = () => new Date(Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000);

/** Catálogo visível: nunca inclui cursos na lixeira. */
export function listActiveCourses(prisma: PrismaClient) {
  return prisma.course.findMany({
    where: { deletedAt: null },
    select: { id: true, slug: true, name: true, totalHours: true },
    orderBy: { name: "asc" },
  });
}

/** O que um expurgo levaria junto — mostrado ao admin ANTES de confirmar. */
export async function courseImpact(prisma: PrismaClient, courseId: string) {
  const [enrollments, subjects] = await Promise.all([
    prisma.enrollment.count({ where: { courseId } }),
    prisma.subject.count({ where: { courseId } }),
  ]);
  const statuses = enrollments === 0 ? 0 : await prisma.subjectStatus.count({
    where: { enrollment: { courseId } },
  });
  return { enrollments, subjects, statuses };
}

/**
 * Etapa 1 — move para a lixeira. Exige `confirmSlug` idêntico ao slug do curso.
 * Idempotente: mover um curso já na lixeira não muda a data original (não reinicia o prazo).
 */
export async function trashCourse(prisma: PrismaClient, slug: string, confirmSlug: string) {
  const course = await prisma.course.findUnique({
    where: { slug }, select: { id: true, slug: true, name: true, deletedAt: true },
  });
  if (!course) throw notFound("curso não encontrado");
  if (confirmSlug !== slug)
    throw badRequest("confirmação inválida: reenvie o slug exato do curso para confirmar");

  if (course.deletedAt) return { ...course, alreadyTrashed: true };

  const impact = await courseImpact(prisma, course.id);
  const updated = await prisma.course.update({
    where: { id: course.id },
    data: { deletedAt: new Date() },
    select: { id: true, slug: true, name: true, deletedAt: true },
  });
  invalidateCourseGraph(course.id); // some do cache de grafo imediatamente
  return { ...updated, alreadyTrashed: false, impact };
}

/** Lista a lixeira. Curso com alunos vem `protected`, sem prazo: ele não é apagado. */
export async function listTrash(prisma: PrismaClient) {
  const rows = await prisma.course.findMany({
    where: { deletedAt: { not: null } },
    select: {
      id: true, slug: true, name: true, totalHours: true, deletedAt: true,
      _count: { select: { enrollments: true } },
    },
    orderBy: { deletedAt: "asc" },
  });
  const limit = cutoff().getTime();
  return rows.map(({ _count, ...c }) => {
    const isProtected = _count.enrollments > 0;
    const deletedMs = c.deletedAt!.getTime();
    const msLeft = deletedMs - limit;               // quanto falta para cruzar o corte
    return {
      ...c,
      enrollments: _count.enrollments,
      protected: isProtected,
      purgeAt: isProtected ? null : new Date(deletedMs + RETENTION_DAYS * 864e5).toISOString(),
      daysLeft: isProtected ? null : Math.max(0, Math.ceil(msLeft / 864e5)),
      expired: !isProtected && msLeft <= 0,          // já passou do prazo; o próximo job leva
    };
  });
}

/** Restaura da lixeira. */
export async function restoreCourse(prisma: PrismaClient, id: string) {
  const course = await prisma.course.findUnique({ where: { id }, select: { id: true, deletedAt: true } });
  if (!course) throw notFound("curso não encontrado");
  if (!course.deletedAt) throw badRequest("este curso não está na lixeira");
  const restored = await prisma.course.update({
    where: { id }, data: { deletedAt: null },
    select: { id: true, slug: true, name: true },
  });
  invalidateCourseGraph(id);
  return restored;
}

/**
 * Apaga só se o curso está na lixeira E não tem nenhum aluno, tudo na mesma instrução. Se alguém
 * for matriculado no mesmo instante, a chave estrangeira recusa (P2003). Nos dois casos, `false`.
 */
async function deleteIfEmpty(prisma: PrismaClient, id: string): Promise<boolean> {
  try {
    const res = await prisma.course.deleteMany({
      where: { id, deletedAt: { not: null }, enrollments: { none: {} } },
    });
    if (res.count > 0) invalidateCourseGraph(id);
    return res.count > 0;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") return false;
    throw err;
  }
}

/**
 * Etapa 2 — expurgo definitivo. Só vale para curso JÁ na lixeira (não há atalho de um passo)
 * sem alunos, e exige a confirmação do slug de novo.
 */
export async function purgeCourse(prisma: PrismaClient, id: string, confirmSlug: string) {
  const course = await prisma.course.findUnique({
    where: { id }, select: { id: true, slug: true, name: true, deletedAt: true },
  });
  if (!course) throw notFound("curso não encontrado");
  if (!course.deletedAt)
    throw badRequest("mova o curso para a lixeira antes de apagar definitivamente");
  if (confirmSlug !== course.slug)
    throw badRequest("confirmação inválida: reenvie o slug exato do curso para confirmar");

  const impact = await courseImpact(prisma, id);
  if (!(await deleteIfEmpty(prisma, id))) // cascade: disciplinas, requisitos e marcos
    throw conflict("este curso tem alunos e não pode ser apagado; ele fica guardado na lixeira");
  return { slug: course.slug, name: course.name, impact };
}

/**
 * Expurgo automático dos cursos que passaram do prazo e não têm alunos. Chamado pelo agendador do
 * servidor. Devolve os slugs removidos para o log.
 */
export async function purgeExpiredCourses(prisma: PrismaClient): Promise<string[]> {
  const expired = await prisma.course.findMany({
    where: { deletedAt: { lt: cutoff() }, enrollments: { none: {} } },
    select: { id: true, slug: true },
  });
  const purged: string[] = [];
  for (const c of expired) if (await deleteIfEmpty(prisma, c.id)) purged.push(c.slug);
  return purged;
}
