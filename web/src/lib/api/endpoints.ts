"use client";

// Funções de acesso à API, agrupadas por domínio. Usam o cliente com refresh automático.
import { api, ApiError, renovarSessao } from "./client";
import type {
  User, Enrollment, Progress, Recommendation, Extra, CourseSummary, Scenario, AdminUser,
  AdminStats, SubjectState, ExtraCategory, Theme, AcademicPeriodEntry, PeriodInfo, Shift, AdminConfig,
  History, Achievements, StudyTask, TaskKind, SubjectNote, Announcement, Audience,
  Metrics, AuditEntry, SessionInfo, Accent, SidebarStyle, AdminAnalytics, CourseReport,
  InstanceSettings, PublicSettings, ImportPreview, UserImportResult,
} from "./types";

// ---- auth ----
export const auth = {
  login: (email: string, password: string) =>
    api<{ accessToken: string; user: User }>("/auth/login", {
      method: "POST", body: JSON.stringify({ email, password }),
    }),
  /** `pending`: a instância confirma o e-mail antes, e a senha é criada pelo link. */
  register: (name: string, email: string, password?: string) =>
    api<{ accessToken: string; user: User } | { pending: true }>("/auth/register", {
      method: "POST", body: JSON.stringify({ name, email, password }),
    }),
  logout: () => api<void>("/auth/logout", { method: "POST" }),
  acceptInvite: (token: string, password: string) =>
    api<void>("/auth/invite/accept", { method: "POST", body: JSON.stringify({ token, password }) }),
  forgot: (email: string) =>
    api<{ ok: boolean; emailEnabled: boolean }>("/auth/password/forgot", { method: "POST", body: JSON.stringify({ email }) }),
  /**
   * Restaura a sessão pelo cookie httpOnly, no boot do app. `null` = não há sessão (ou ela
   * expirou). Se o servidor não puder responder agora, lança SessaoIndisponivel: quem chama
   * mantém a pista de sessão e tenta de novo, em vez de mandar a pessoa para o login.
   */
  bootstrap: async (): Promise<User | null> => {
    const r = await renovarSessao();
    if (r.tipo === "expirada") return null;
    if (r.tipo === "indisponivel") throw new SessaoIndisponivel(r.esperar);
    try {
      return await api<User>("/me");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return null;
      throw new SessaoIndisponivel(15);
    }
  },
};

export class SessaoIndisponivel extends Error {
  constructor(public esperar: number) {
    super("O servidor não respondeu à renovação da sessão.");
    this.name = "SessaoIndisponivel";
  }
}

// ---- conta ----
export const me = {
  profile: () => api<User>("/me"),
  updateSettings: (patch: {
    theme?: Theme; accent?: Accent; sidebar?: SidebarStyle;
    name?: string; matricula?: string | null; shift?: Shift | null;
  }) =>
    api<User>("/me/settings", { method: "PATCH", body: JSON.stringify(patch) }),
  changePassword: (current: string, next: string) =>
    api<{ revoked: number }>("/me/password", { method: "POST", body: JSON.stringify({ current, next }) }),
  deleteAccount: (password: string) =>
    api<void>("/me", { method: "DELETE", body: JSON.stringify({ password }) }),
  enrollments: () => api<Enrollment[]>("/me/enrollments"),
  selfEnroll: (courseSlug: string) =>
    api<Enrollment>("/me/enrollments", { method: "POST", body: JSON.stringify({ courseSlug }) }),
  updateEnrollment: (enrollmentId: string, patch: { startTerm?: string | null }) =>
    api<Enrollment>(`/me/enrollments/${enrollmentId}`, { method: "PATCH", body: JSON.stringify(patch) }),
  progress: (enrollmentId: string) => api<Progress>(`/me/enrollments/${enrollmentId}/progress`),
  recommendations: (enrollmentId: string, limit = 12) =>
    api<Recommendation[]>(`/me/enrollments/${enrollmentId}/recommendations?limit=${limit}`),
  // RF-06/22: estado + (opcional) nota, faltas e período em que cursou
  setSubject: (
    enrollmentId: string, subjectId: string, state: SubjectState | null,
    detail?: { grade?: number | null; absences?: number | null; term?: string | null },
  ) =>
    api<unknown>(`/me/enrollments/${enrollmentId}/subjects/${subjectId}`, {
      method: "PUT", body: JSON.stringify({ state, ...detail }),
    }),
  history: (enrollmentId: string) => api<History>(`/me/enrollments/${enrollmentId}/history`),
  achievements: (enrollmentId: string) => api<Achievements>(`/me/enrollments/${enrollmentId}/achievements`),
  sessions: () => api<{ sessions: SessionInfo[]; count: number }>("/me/sessions"),
  revokeSession: (id: string) => api<void>(`/me/sessions/${id}`, { method: "DELETE" }),
  revokeOtherSessions: () => api<{ revoked: number }>("/me/sessions/revoke-others", { method: "POST" }),
  exportBackup: () => api<unknown>("/me/export"),
  importBackup: (data: unknown) => api<{ restored: number; skippedCourses: string[] }>("/me/import", {
    method: "POST", body: JSON.stringify(data),
  }),
};

// ---- extras ----
export const extras = {
  list: (enrollmentId: string) => api<Extra[]>(`/me/enrollments/${enrollmentId}/extras`),
  create: (enrollmentId: string, data: Partial<Extra> & { name: string; hours: number; category: ExtraCategory }) =>
    api<Extra>(`/me/enrollments/${enrollmentId}/extras`, { method: "POST", body: JSON.stringify(data) }),
  update: (extraId: string, patch: Partial<Extra>) =>
    api<Extra>(`/me/extras/${extraId}`, { method: "PATCH", body: JSON.stringify(patch) }),
  remove: (extraId: string) => api<void>(`/me/extras/${extraId}`, { method: "DELETE" }),
};

// ---- agenda e anotações (RF-25/26) ----
export const planner = {
  tasks: (enrollmentId: string) => api<StudyTask[]>(`/me/enrollments/${enrollmentId}/tasks`),
  addTask: (enrollmentId: string, data: { title: string; kind?: TaskKind; dueAt?: string | null; subjectCode?: string | null; notes?: string | null }) =>
    api<StudyTask>(`/me/enrollments/${enrollmentId}/tasks`, { method: "POST", body: JSON.stringify(data) }),
  patchTask: (taskId: string, patch: Partial<Pick<StudyTask, "title" | "kind" | "dueAt" | "done" | "notes" | "subjectCode">>) =>
    api<StudyTask>(`/me/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify(patch) }),
  removeTask: (taskId: string) => api<void>(`/me/tasks/${taskId}`, { method: "DELETE" }),
  notes: (enrollmentId: string) => api<SubjectNote[]>(`/me/enrollments/${enrollmentId}/notes`),
  saveNote: (enrollmentId: string, subjectId: string, text: string) =>
    api<unknown>(`/me/enrollments/${enrollmentId}/subjects/${subjectId}/note`, {
      method: "PUT", body: JSON.stringify({ text }),
    }),
};

// ---- avisos (RF-24) ----
export type AnnouncementInput = {
  title: string; body: string; audience?: Audience; pinned?: boolean;
  /** v12: null = todos os cursos */
  courseSlug?: string | null; publishAt?: string; expiresAt?: string | null;
};
export const announcements = {
  feed: () => api<Announcement[]>("/announcements"),
  listAll: () => api<Announcement[]>("/admin/announcements"),
  create: (data: AnnouncementInput) =>
    api<Announcement>("/admin/announcements", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, patch: Partial<AnnouncementInput>) =>
    api<Announcement>(`/admin/announcements/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  remove: (id: string) => api<void>(`/admin/announcements/${id}`, { method: "DELETE" }),
};

// ---- cursos ----
export type CourseRequisite = {
  id: string; subjectId: string; requiresSubjectId: string | null; milestoneKey: string | null; type: "PRE" | "CO";
};
export type CourseSubject = {
  id: string; seq: number; code: string; name: string; hours: number; nucleus: "NC" | "NE"; groupOpt: number;
  /** requisitos desta disciplina (disciplina ou marco de horas) */
  requires: CourseRequisite[];
};
export type CourseDetail = {
  id: string; slug: string; name: string; totalHours: number;
  subjects: CourseSubject[];
  requirements: { key: string; label: string; hours: number }[];
  milestones: { key: string; hours: number; description: string }[];
};
// RF-28 — lixeira
export type CourseImpact = { retentionDays: number; enrollments: number; subjects: number; statuses: number };
export type TrashedCourse = {
  id: string; slug: string; name: string; totalHours: number;
  deletedAt: string; enrollments: number;
  /** Tem alunos: fica guardado, sem prazo, e o servidor recusa apagar. */
  protected: boolean;
  purgeAt: string | null; daysLeft: number | null; expired: boolean;
};
export const courses = {
  list: () => api<CourseSummary[]>("/courses"),
  detail: (slug: string) => api<CourseDetail>(`/courses/${slug}`),
  import: (matriz: unknown) => api<{ slug: string; subjects: number }>("/courses/import", {
    method: "POST", body: JSON.stringify(matriz),
  }),
  // v12: valida e compara sem gravar
  previewImport: (matriz: unknown) => api<ImportPreview>("/courses/import?dryRun=1", {
    method: "POST", body: JSON.stringify(matriz),
  }),
  exportMatrix: (slug: string) => api<unknown>(`/courses/${slug}/export`),
  patch: (slug: string, patch: { name?: string; totalHours?: number }) =>
    api<{ id: string; slug: string; name: string; totalHours: number }>(`/courses/${slug}`, {
      method: "PATCH", body: JSON.stringify(patch),
    }),
  // prévia do estrago, mostrada na 1ª confirmação
  impact: (slug: string) => api<CourseImpact>(`/courses/${slug}/impact`),
  // `confirm` = o slug redigitado; o servidor recusa qualquer outra coisa
  trash: (slug: string, confirm: string) =>
    api<{ slug: string; retentionDays: number }>(`/courses/${slug}`, {
      method: "DELETE", body: JSON.stringify({ confirm }),
    }),
  trashList: () => api<{ retentionDays: number; items: TrashedCourse[] }>("/courses/trash"),
  restore: (id: string) => api<{ slug: string }>(`/courses/trash/${id}/restore`, { method: "POST" }),
  purge: (id: string, confirm: string) =>
    api<{ purged: true; slug: string }>(`/courses/trash/${id}`, {
      method: "DELETE", body: JSON.stringify({ confirm }),
    }),
};

// ---- cronograma ----
export const schedules = {
  list: (enrollmentId: string) => api<Scenario[]>(`/me/enrollments/${enrollmentId}/scenarios`),
  create: (enrollmentId: string, name: string, copyFrom?: string) =>
    api<Scenario>(`/me/enrollments/${enrollmentId}/scenarios`, { method: "POST", body: JSON.stringify({ name, copyFrom }) }),
  rename: (sid: string, name: string) => api<Scenario>(`/me/scenarios/${sid}`, { method: "PATCH", body: JSON.stringify({ name }) }),
  remove: (sid: string) => api<void>(`/me/scenarios/${sid}`, { method: "DELETE" }),
  addDiscipline: (sid: string, d: Record<string, unknown>) =>
    api<unknown>(`/me/scenarios/${sid}/disciplines`, { method: "POST", body: JSON.stringify(d) }),
  removeDiscipline: (sid: string, did: string) =>
    api<void>(`/me/scenarios/${sid}/disciplines/${did}`, { method: "DELETE" }),
  paint: (sid: string, cellKey: string, category: string) =>
    api<unknown>(`/me/scenarios/${sid}/paint`, { method: "PUT", body: JSON.stringify({ cellKey, category }) }),
  // RF-29 — o que dá para puxar de "cursando"/"simulada" para dentro do cenário
  candidates: (sid: string) => api<{ items: ScenarioCandidate[] }>(`/me/scenarios/${sid}/candidates`),
  bulkAdd: (sid: string, items: { subjectId: string; sigaaCode?: string; sigla?: string; color?: string }[]) =>
    api<{ added: number; skipped: string[] }>(`/me/scenarios/${sid}/disciplines/bulk`, {
      method: "POST", body: JSON.stringify({ items }),
    }),
};

export type ScenarioCandidate = {
  subjectId: string; code: string; name: string; hours: number;
  state: "ENROLLED" | "SIMULATED"; term: string | null;
  sigla: string; color: string; alreadyInScenario: boolean;
};

// ---- admin (RF-01/21) ----
export const admin = {
  listUsers: () => api<AdminUser[]>("/users"),
  createUser: (data: { name: string; email: string; role?: "ADMIN" | "USER"; courseSlug?: string }) =>
    api<{ user: User; invite: { link: string; expiresAt: string; emailed: boolean } }>("/users", { method: "POST", body: JSON.stringify(data) }),
  reinvite: (id: string) =>
    api<{ invite: { link: string; expiresAt: string; purpose: string; emailed: boolean } }>(`/users/${id}/invite`, { method: "POST" }),
  patchUser: (id: string, patch: { role?: "ADMIN" | "USER"; name?: string; matricula?: string | null; shift?: Shift | null }) =>
    api<{ id: string; role: "ADMIN" | "USER" }>(`/users/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  enrollUser: (id: string, courseSlug: string) =>
    api<{ enrollmentId: string }>(`/users/${id}/enrollments`, { method: "POST", body: JSON.stringify({ courseSlug }) }),
  unenrollUser: (id: string, enrollmentId: string) =>
    api<void>(`/users/${id}/enrollments/${enrollmentId}`, { method: "DELETE" }),
  removeUser: (id: string) => api<void>(`/users/${id}`, { method: "DELETE" }),
  // v12
  importUsers: (users: { name: string; email: string; role?: "ADMIN" | "USER"; courseSlug?: string }[]) =>
    api<UserImportResult>("/users/import", { method: "POST", body: JSON.stringify({ users }) }),
  revokeSessions: (id: string) => api<{ revoked: number }>(`/users/${id}/sessions/revoke`, { method: "POST" }),
  analytics: () => api<AdminAnalytics>("/admin/analytics"),
  courseReport: (slug: string) => api<CourseReport>(`/admin/reports/courses/${slug}`),
  settings: () => api<{ settings: InstanceSettings; stored: (keyof InstanceSettings)[] }>("/admin/settings"),
  updateSettings: (patch: Partial<InstanceSettings>) =>
    api<{ settings: InstanceSettings; stored: (keyof InstanceSettings)[] }>("/admin/settings", {
      method: "PATCH", body: JSON.stringify(patch),
    }),
  auditActions: () => api<{ actions: { action: string; count: number }[] }>("/admin/audit/actions"),
  stats: () => api<AdminStats>("/admin/stats"),
  config: () => api<AdminConfig>("/admin/config"),
  testMail: () => api<{ sent: boolean; to?: string; error?: string }>("/admin/mail/test", { method: "POST" }),
  // observabilidade (RF-27)
  metrics: () => api<Metrics>("/admin/metrics"),
  audit: (q: { limit?: number; action?: string; userId?: string; q?: string; from?: string; to?: string; before?: string } = {}) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "") p.set(k, String(v));
    return api<{ entries: AuditEntry[]; nextBefore: string | null }>(`/admin/audit${p.toString() ? `?${p}` : ""}`);
  },
  // ferramentas de desenvolvimento (só com DEV_TOOLS=true)
  seedStudents: (data: { count: number; courseSlug: string; progress?: number }) =>
    api<{ created: number; emails: string[]; password: string }>("/admin/dev/students", {
      method: "POST", body: JSON.stringify(data),
    }),
  purgeDevStudents: () => api<{ removed: number }>("/admin/dev/students", { method: "DELETE" }),
  seedAnnouncements: () => api<{ created: number }>("/admin/dev/announcements", { method: "POST" }),
  // calendário acadêmico global (RF-20 v2)
  periods: () => api<{ entries: AcademicPeriodEntry[]; current: PeriodInfo }>("/admin/periods"),
  addPeriod: (data: { type: "TERM" | "BREAK"; term?: string | null; startsAt: string }) =>
    api<AcademicPeriodEntry>("/admin/periods", { method: "POST", body: JSON.stringify(data) }),
  removePeriod: (id: string) => api<void>(`/admin/periods/${id}`, { method: "DELETE" }),
};

// ---- v12: configurações públicas da instância (cadastro e faixa de aviso) ----
export const instance = {
  publicSettings: () => api<PublicSettings>("/settings/public"),
};
