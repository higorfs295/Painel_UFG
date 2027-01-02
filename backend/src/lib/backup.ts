// RF-16 — export/import do backup JSON do próprio usuário. Portável por curso: as disciplinas
// são referenciadas por `seq` (não por id), então o backup sobrevive a re-seed/reimportação da matriz.
//
// O arquivo volta pela mão do usuário, então é entrada não confiável como qualquer outra: passa
// pelos mesmos limites das rotas (lib/quota).
import type { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { stripUndefined } from "./strip.js";
import { accentSchema, sidebarSchema, themeSchema, type Accent, type Sidebar, type Theme } from "./prefs.js";
import { fields, hoursField, MAX, text } from "./quota.js";
import { termString } from "./schemas.js";
import { parseSIGAA } from "../domain/sigaa.js";

// 2 (v15): agenda e anotações, que ficavam de fora. Arquivos da versão 1 continuam entrando.
export const BACKUP_VERSION = 2;

const sigaa = fields.sigaaCode.refine((c) => parseSIGAA(c).errs.length === 0, "código SIGAA inválido");

export const backupSchema = z.object({
  version: z.number().int().min(1).max(BACKUP_VERSION, "backup de uma versão mais nova do Painel"),
  exportedAt: z.string().max(40).optional(),
  user: z.object({
    name: z.string().max(200).optional(),
    email: z.string().max(254).optional(),
    theme: themeSchema.optional(),
    accent: accentSchema.optional(),
    sidebar: sidebarSchema.optional(),
  }),
  enrollments: z.array(z.object({
    courseSlug: z.string().min(1).max(120),
    startTerm: termString.nullish(),
    currentTerm: termString.nullish(),
    subjects: z.array(z.object({
      seq: z.number().int(),
      state: z.enum(["APPROVED", "SIMULATED", "ENROLLED"]),
      // RF-22 — histórico: opcionais para manter compatibilidade com backups antigos
      term: termString.nullish(),
      grade: z.number().min(0).max(10).nullish(),
      absences: z.number().int().min(0).max(1000).nullish(),
    })).max(1000).default([]),
    extras: z.array(z.object({
      name: fields.extraName, code: fields.code.nullish(),
      hours: hoursField, category: z.enum(["NC", "NE", "OPT", "NL", "AC", "NONE"]),
      status: z.enum(["PLANNED", "IN_PROGRESS", "DONE"]).optional(),
      done: z.boolean().optional(), // legado: backups antigos traziam done em vez de status
    })).max(MAX.extras).default([]),
    scenarios: z.array(z.object({
      name: fields.scenarioName,
      disciplines: z.array(z.object({
        name: text(160), sigla: fields.sigla, hours: hoursField,
        docente: fields.docente.nullish(), sigaaCode: sigaa.default(""), color: fields.color,
      })).max(MAX.disciplines).default([]),
      paints: z.array(z.object({ cellKey: fields.cellKey, category: fields.category.min(1) })).max(MAX.paints).default([]),
    })).max(MAX.scenarios).default([]),
    tasks: z.array(z.object({
      title: text(160, 2), kind: z.enum(["PROVA", "TRABALHO", "ENTREGA", "OUTRO"]),
      dueAt: z.coerce.date().nullish(), done: z.boolean().default(false),
      notes: z.string().max(2000).nullish(), subjectCode: z.string().max(20).nullish(),
    })).max(MAX.tasks).optional(),       // ausente (backup v1) = não mexe na agenda que já existe
    notes: z.array(z.object({ seq: z.number().int(), text: z.string().trim().min(1).max(4000) })).max(1000).optional(),
  })).max(20).default([]),
});
export type Backup = z.infer<typeof backupSchema>;

// Monta o backup completo dos dados do usuário.
export async function exportUser(prisma: PrismaClient, userId: string): Promise<Backup> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId }, select: { name: true, email: true, theme: true, accent: true, sidebar: true },
  });
  const enrollments = await prisma.enrollment.findMany({
    where: { userId },
    include: {
      course: { select: { slug: true } },
      statuses: { include: { subject: { select: { seq: true } } } },
      extras: true,
      scenarios: { include: { disciplines: true, paints: true } },
      tasks: { orderBy: { createdAt: "asc" } },
      notes: { include: { subject: { select: { seq: true } } } },
    },
  });
  return {
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    user: {
      name: user.name, email: user.email,
      theme: user.theme as Theme, accent: user.accent as Accent, sidebar: user.sidebar as Sidebar,
    },
    enrollments: enrollments.map(e => ({
      courseSlug: e.course.slug,
      startTerm: e.startTerm,
      currentTerm: e.currentTerm,
      subjects: e.statuses.map(s => ({
        seq: s.subject.seq, state: s.state, term: s.term, grade: s.grade, absences: s.absences,
      })),
      extras: e.extras.map(x => ({
        name: x.name, code: x.code, hours: x.hours, category: x.category, status: x.status,
      })),
      scenarios: e.scenarios.map(sc => ({
        name: sc.name,
        disciplines: sc.disciplines.map(d => ({
          name: d.name, sigla: d.sigla, hours: d.hours, docente: d.docente,
          sigaaCode: d.sigaaCode, color: d.color,
        })),
        paints: sc.paints.map(p => ({ cellKey: p.cellKey, category: p.category })),
      })),
      tasks: e.tasks.map(t => ({
        title: t.title, kind: t.kind, dueAt: t.dueAt, done: t.done, notes: t.notes, subjectCode: t.subjectCode,
      })),
      notes: e.notes.map(n => ({ seq: n.subject.seq, text: n.text })),
    })),
  };
}

// Restaura um backup no usuário. Para cada enrollment presente (casado por courseSlug), SUBSTITUI
// o que há pelo que está no backup. Cursos inexistentes ou na lixeira são ignorados (reportados).
export async function importUser(prisma: PrismaClient, userId: string, raw: unknown) {
  const data = backupSchema.parse(raw);
  const skippedCourses: string[] = [];
  let restored = 0;

  await prisma.$transaction(async (tx) => {
    // aparência: só as chaves presentes no backup (backups da v11 não têm accent/sidebar)
    const look = stripUndefined({ theme: data.user.theme, accent: data.user.accent, sidebar: data.user.sidebar });
    if (Object.keys(look).length) await tx.user.update({ where: { id: userId }, data: look });

    for (const enr of data.enrollments) {
      const course = await tx.course.findFirst({ where: { slug: enr.courseSlug }, select: { id: true, deletedAt: true } });
      const where = course && { userId_courseId: { userId, courseId: course.id } };
      // curso na lixeira não aceita matrícula nova (RF-28); quem já era aluno dele pode restaurar
      if (!where || (course.deletedAt && !(await tx.enrollment.findUnique({ where })))) {
        skippedCourses.push(enr.courseSlug);
        continue;
      }
      const terms = { startTerm: enr.startTerm ?? null, currentTerm: enr.currentTerm ?? null };
      const { id: enrollmentId } = await tx.enrollment.upsert({
        where, update: terms, create: { userId, courseId: course.id, ...terms },
      });

      const subs = await tx.subject.findMany({ where: { courseId: course.id }, select: { id: true, seq: true } });
      const idBySeq = new Map(subs.map(s => [s.seq, s.id]));
      // uma linha por disciplina, mesmo que o arquivo repita o `seq` (a última vale)
      const bySubject = <T extends { seq: number }>(rows: T[]) =>
        [...new Map(rows.flatMap((r) => { const id = idBySeq.get(r.seq); return id ? [[id, r] as const] : []; }))];

      // tudo em lote: um INSERT por linha estourava os 5 s da transação num histórico completo
      await tx.subjectStatus.deleteMany({ where: { enrollmentId } });
      await tx.subjectStatus.createMany({
        data: bySubject(enr.subjects).map(([subjectId, st]) => ({
          enrollmentId, subjectId, state: st.state,
          term: st.term ?? null, grade: st.grade ?? null, absences: st.absences ?? null,
        })),
      });

      await tx.extraComponent.deleteMany({ where: { enrollmentId } });
      await tx.extraComponent.createMany({
        data: enr.extras.map((x) => ({
          enrollmentId, name: x.name, code: x.code ?? null, hours: x.hours, category: x.category,
          // status novo; se vier de backup legado, deriva de `done`
          status: x.status ?? (x.done === false ? "PLANNED" as const : "DONE" as const),
        })),
      });

      // cenários (cascade remove disciplinas/pinturas antigas); o id nasce aqui para inserir em lote
      await tx.scenario.deleteMany({ where: { enrollmentId } });
      const scenarios = enr.scenarios.map((sc) => ({ ...sc, id: randomUUID() }));
      await tx.scenario.createMany({ data: scenarios.map(({ id, name }) => ({ id, enrollmentId, name })) });
      await tx.scenarioDiscipline.createMany({
        data: scenarios.flatMap((sc) => sc.disciplines.map((d) => ({ ...d, docente: d.docente ?? null, scenarioId: sc.id }))),
      });
      await tx.scenarioPaint.createMany({
        data: scenarios.flatMap((sc) => [...new Map(sc.paints.map((p) => [p.cellKey, p])).values()]
          .map((p) => ({ ...p, scenarioId: sc.id }))),
      });

      if (enr.tasks) {
        await tx.studyTask.deleteMany({ where: { enrollmentId } });
        await tx.studyTask.createMany({
          data: enr.tasks.map((t) => ({
            enrollmentId, title: t.title, kind: t.kind, done: t.done,
            dueAt: t.dueAt ?? null, notes: t.notes ?? null, subjectCode: t.subjectCode ?? null,
          })),
        });
      }
      if (enr.notes) {
        await tx.subjectNote.deleteMany({ where: { enrollmentId } });
        await tx.subjectNote.createMany({
          data: bySubject(enr.notes).map(([subjectId, n]) => ({ enrollmentId, subjectId, text: n.text })),
        });
      }
      restored++;
    }
  }, { timeout: 20_000 });

  return { restored, skippedCourses };
}
