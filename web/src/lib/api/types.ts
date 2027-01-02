// Tipos das respostas da API (espelham o backend).
export type Role = "ADMIN" | "USER";
export type Theme = "dark" | "light" | "system";
/** v12: cor de destaque e estilo da barra lateral (backend: src/lib/prefs.ts) */
export type Accent = "orange" | "blue" | "violet" | "emerald" | "rose";
export type SidebarStyle = "light" | "dark" | "color";
export type SubjectState = "APPROVED" | "SIMULATED" | "ENROLLED";
export type GraphStatus = "done" | "avail" | "co" | "lock";
export type ExtraCategory = "NC" | "NE" | "OPT" | "NL" | "AC" | "NONE";
export type ExtraStatus = "PLANNED" | "IN_PROGRESS" | "DONE";

// RF-20 v2 — período letivo GLOBAL resolvido pelo servidor a partir do calendário
// acadêmico agendado pelos admins (fallback: heurística de meses).
export type PeriodInfo = {
  term: string | null; onBreak: boolean; label: string; nextTerm: string;
  source: "calendar" | "heuristic"; nextStartsAt?: string;
};

// Entrada agendada do calendário acadêmico (admin).
export type AcademicPeriodEntry = {
  id: string; type: "TERM" | "BREAK"; term: string | null; startsAt: string; createdAt: string;
};

export type Shift = "matutino" | "vespertino" | "noturno" | "integral";

export type User = {
  id: string; name: string; email: string; role: Role; theme: Theme;
  accent?: Accent; sidebar?: SidebarStyle;
  matricula?: string | null; shift?: Shift | null;
  createdAt?: string; period?: PeriodInfo;
};

export type Enrollment = {
  id: string; userId: string; courseId: string;
  startTerm: string | null;
  course: { slug: string; name: string; totalHours: number };
};

export type SubjectProgress = {
  seq: number; code: string; name: string; hours: number;
  nucleus: "NC" | "NE"; groupOpt: number;
  state: SubjectState | null; status: GraphStatus;
};
export type Composition = { key: string; label: string; required: number; hours: number; pct: number; over: number };
export type MilestoneProgress = { key: string; hours: number; description: string; reached: boolean };

export type Progress = {
  enrollment: { id: string; courseId: string };
  subjects: SubjectProgress[];
  compositions: Composition[];
  totals: { hours: number; required: number; pct: number };
  milestones: MilestoneProgress[];
  projected: {
    compositions: Composition[];
    totals: { hours: number; required: number };
    milestones: Record<string, boolean>;
  };
};

export type Recommendation = { seq: number; code: string; name: string; hours: number; ob: number; tot: number };

export type Extra = {
  id: string; enrollmentId: string; name: string; code: string | null;
  hours: number; category: ExtraCategory; status: ExtraStatus; createdAt: string;
};

export type CourseSummary = { id: string; slug: string; name: string; totalHours: number };

export type ScenarioDiscipline = {
  id: string; scenarioId: string; name: string; sigla: string;
  hours: number; docente: string | null; sigaaCode: string; color: string;
};
export type ScenarioPaint = { id: string; scenarioId: string; cellKey: string; category: string };
export type Scenario = { id: string; enrollmentId: string; name: string; disciplines: ScenarioDiscipline[]; paints: ScenarioPaint[] };

export type AdminUser = {
  id: string; name: string; email: string; role: Role; createdAt: string;
  matricula: string | null; shift: Shift | null;
  active: boolean; courses: { enrollmentId: string; slug: string; name: string }[];
  /** v12: último login (trilha de auditoria) e sessões vivas */
  lastLoginAt: string | null; sessions: number;
};

export type AdminStats = {
  users: { total: number; admins: number; pendingInvites: number; newUsers30d: number };
  courses: number;
  enrollments: number;
  byCourse: { slug: string; name: string; count: number }[];
  activity: { subjectStatuses: number; extras: number; scenarios: number };
};

export type AdminConfig = {
  registration: { allowed: boolean; envDefault: boolean; source: "settings" | "env" };
  invite: { expiresHours: number; resetMinutes: number };
  appUrl: string;
  env: string;
  devTools: boolean;
  mail: { configured: boolean; host: string | null; port: number; from: string; user: string | null };
  security: {
    fieldEncryption: boolean;
    unverifiedDomains: boolean;
    /** como a API enxerga quem está pedindo: serve para acertar o TRUST_PROXY */
    network: { trustProxy: string; ip: string; peer: string | null; forwardedFor: string | null };
  };
};

// ═══ Gestão acadêmica ampliada (RF-22..27) ═══

export type TermSummary = { term: string; hours: number; count: number; avg: number | null };
export type HistoryRecord = {
  seq: number; code: string; name: string; hours: number;
  state: SubjectState; term: string | null; grade: number | null; absences: number | null;
};
export type History = {
  terms: TermSummary[];
  noTerm: { hours: number; count: number };
  mga: number | null;
  pace: { avgHoursPerTerm: number | null; estTermsLeft: number | null };
  totals: { integralized: number; required: number; remaining: number };
  records: HistoryRecord[];
};

export type Achievement = { key: string; icon: string; label: string; desc: string; earned: boolean };
export type Achievements = { achievements: Achievement[]; earned: number; total: number };

export type TaskKind = "PROVA" | "TRABALHO" | "ENTREGA" | "OUTRO";
export type StudyTask = {
  id: string; enrollmentId: string; title: string; kind: TaskKind;
  dueAt: string | null; done: boolean; notes: string | null; subjectCode: string | null; createdAt: string;
};

export type SubjectNote = {
  subjectId: string; seq: number; code: string; name: string; text: string; updatedAt: string;
};

export type Audience = "ALL" | "STUDENTS" | "ADMINS";
export type Announcement = {
  id: string; title: string; body: string; audience: Audience; pinned: boolean;
  createdAt: string; author?: { name: string } | null;
  /** v12: curso-alvo (null = todos), agendamento e validade; status calculado no servidor */
  courseId?: string | null; course?: { slug: string; name: string } | null;
  publishAt: string; expiresAt: string | null;
  status: "scheduled" | "live" | "expired";
};

export type Metrics = {
  startedAt: string; uptimeSec: number;
  process: { node: string; rssMb: number; heapUsedMb: number };
  http: {
    total: number;
    status: { s2xx: number; s3xx: number; s4xx: number; s5xx: number };
    latencyMs: { p50: number | null; p95: number | null; p99: number | null };
    topRoutes: { route: string; count: number; avgMs: number; maxMs: number; errors5xx: number }[];
    slowestRoutes: { route: string; count: number; avgMs: number; maxMs: number; errors5xx: number }[];
    /** v12: últimos 60 minutos, um ponto por minuto */
    timeline: TimelinePoint[];
  };
  db: { ok: boolean; pingMs: number };
};

export type AuditEntry = {
  id: string; userId: string | null; action: string; entity: string | null; entityId: string | null;
  meta: unknown; ip: string | null; createdAt: string; user?: { name: string; email: string } | null;
};

/** Uma por aparelho (v15). `current` é a desta aba. */
export type SessionInfo = {
  id: string; client: "WEB" | "MOBILE"; device: string | null;
  startedAt: string; lastUsedAt: string; expiresAt: string; current: boolean;
};

export type TimelinePoint = { at: string; count: number; errors5xx: number; errors4xx: number; avgMs: number; maxMs: number };

// ---- v12: administração ----
export type SeriesPoint = { date: string; count: number };
export type AdminAnalytics = {
  generatedAt: string;
  users: {
    total: number; admins: number; students: number; pendingInvites: number;
    new7d: number; new30d: number; withoutCourse: number; active7d: number; active30d: number;
  };
  signupsByWeek: SeriesPoint[];
  loginsByDay: SeriesPoint[];
  courses: { slug: string; name: string; totalHours: number; subjects: number; enrollments: number }[];
  announcements: { live: number; scheduled: number };
  activity: { subjectStatuses: number; extras: number; scenarios: number; tasks: number };
  recent: AuditEntry[];
};

export type ReportSubject = {
  seq: number; code: string; name: string; hours: number; nucleus: "NC" | "NE"; groupOpt: number;
  approved: number; enrolled: number; apt: number; pending: number; unlocks: number;
};
type ReportBase = { course: { slug: string; name: string; totalHours: number }; students: number; minGroup: number };
export type CourseReport =
  | (ReportBase & { suppressed: true })
  | (ReportBase & {
      suppressed: false;
      generatedAt: string;
      progress: { avgPct: number; medianPct: number; histogram: { from: number; to: number; count: number }[] };
      compositions: { key: string; label: string; required: number; avgPct: number; completedPct: number }[];
      milestones: { key: string; hours: number; description: string; reachedPct: number }[];
      cohorts: { term: string; count: number }[];
      subjects: ReportSubject[];
    });

export type Banner = { message: string; tone: "info" | "warning" | "success" };
export type InstanceSettings = { registrationOpen: boolean; registrationDomains: string[]; banner: Banner | null };
/** `confirmEmail`: o cadastro não pede senha, ela nasce no link que chega no e-mail. */
export type PublicSettings = InstanceSettings & { confirmEmail: boolean; emailEnabled: boolean };

export type ImportPreview =
  | { valid: false; errors: { path: string; message: string }[] }
  | {
      valid: true; slug: string; name: string; exists: boolean; totalHours: number;
      counts: { subjects: number; requirements: number; milestones: number; requisites: number };
      added: number[]; changed: number[]; missing: number[];
      orphans: { seq: number; ref: number | string }[];
      warnings: string[];
    };

export type UserImportResult = {
  created: number; total: number;
  results: { row: number; email: string; status: "created" | "exists" | "error"; error?: string; invite?: { link: string; emailed: boolean } }[];
};
