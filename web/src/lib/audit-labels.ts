// Rótulos legíveis para as ações da trilha de auditoria, usados na Visão do sistema, na gaveta
// de cada conta e na tela de Auditoria. Ação desconhecida aparece com o código cru.
import type { NomeIcone } from "@/components/kit/icones";
import type { AuditEntry } from "./api/types";
import type { Tom } from "./cores";

type Rotulo = { texto: (e: AuditEntry) => string; icone: NomeIcone; tom: Tom; grupo: string };

const alvo = (e: AuditEntry) => {
  const m = (e.meta ?? {}) as Record<string, unknown>;
  return typeof m.target === "string" ? m.target : typeof m.slug === "string" ? m.slug : typeof m.title === "string" ? `“${m.title}”` : e.entityId ?? "";
};
const curso = (e: AuditEntry) => ((e.meta ?? {}) as { course?: string }).course ?? "um curso";
const criadas = (e: AuditEntry) => ((e.meta ?? {}) as { created?: number }).created;

const ROTULOS: Record<string, Rotulo> = {
  "auth.login": { texto: () => "entrou no sistema", icone: "entrar", tom: "co", grupo: "Acesso" },
  "auth.login_failed": { texto: () => "errou a senha", icone: "alerta", tom: "perigo", grupo: "Acesso" },
  "auth.password_set": { texto: () => "definiu uma senha nova", icone: "chave", tom: "ok", grupo: "Acesso" },
  "auth.register": { texto: () => "criou a conta", icone: "pessoa-mais", tom: "ok", grupo: "Acesso" },
  "auth.refresh_reuse": { texto: () => "teve uma sessão derrubada: o token dela apareceu duas vezes", icone: "escudo", tom: "perigo", grupo: "Acesso" },
  "auth.session_revoke": { texto: () => "encerrou uma sessão", icone: "sair", tom: "neutro", grupo: "Acesso" },
  "auth.revoke_others": { texto: () => "encerrou as outras sessões", icone: "sair", tom: "neutro", grupo: "Acesso" },
  "user.role": { texto: (e) => `mudou o papel de ${alvo(e)}`, icone: "cracha", tom: "simulada", grupo: "Usuários" },
  "user.update": { texto: (e) => `editou o cadastro de ${alvo(e)}`, icone: "lapis", tom: "simulada", grupo: "Usuários" },
  "user.create": { texto: (e) => `criou a conta ${alvo(e)}`, icone: "pessoa-mais", tom: "ok", grupo: "Usuários" },
  "user.invite": { texto: (e) => `gerou um link de senha para ${alvo(e)}`, icone: "link", tom: "aviso", grupo: "Usuários" },
  "user.enroll": { texto: (e) => `matriculou ${alvo(e)} em ${curso(e)}`, icone: "mochila", tom: "ok", grupo: "Usuários" },
  "user.unenroll": { texto: (e) => `tirou ${alvo(e)} de ${curso(e)}`, icone: "mochila", tom: "aviso", grupo: "Usuários" },
  "user.self_delete": { texto: () => "excluiu a própria conta", icone: "pessoa-x", tom: "neutro", grupo: "Usuários" },
  "user.import": { texto: (e) => criadas(e) === 1 ? "importou uma conta" : `importou ${criadas(e) ?? "várias"} contas`, icone: "pessoa-mais", tom: "ok", grupo: "Usuários" },
  "user.delete": { texto: (e) => `removeu a conta ${alvo(e)}`, icone: "pessoa-x", tom: "perigo", grupo: "Usuários" },
  "user.sessions_revoke": { texto: (e) => `encerrou as sessões de ${alvo(e)}`, icone: "sair", tom: "aviso", grupo: "Usuários" },
  "course.import": { texto: (e) => `importou a matriz ${e.entityId ?? ""}`, icone: "subir", tom: "ok", grupo: "Cursos" },
  "course.update": { texto: (e) => `editou o curso ${e.entityId ?? ""}`, icone: "livro", tom: "co", grupo: "Cursos" },
  "course.trash": { texto: (e) => `mandou ${alvo(e)} para a lixeira`, icone: "lixo", tom: "aviso", grupo: "Cursos" },
  "course.restore": { texto: (e) => `restaurou ${alvo(e)}`, icone: "desfazer", tom: "ok", grupo: "Cursos" },
  "course.purge": { texto: (e) => `apagou ${alvo(e)} de vez`, icone: "lixo", tom: "perigo", grupo: "Cursos" },
  "period.schedule": { texto: () => "agendou uma virada de período", icone: "calendario", tom: "cursando", grupo: "Calendário" },
  "period.delete": { texto: () => "removeu uma virada de período", icone: "calendario", tom: "neutro", grupo: "Calendário" },
  "announcement.create": { texto: (e) => `publicou ${alvo(e)}`, icone: "megafone", tom: "destaque", grupo: "Avisos" },
  "announcement.update": { texto: () => "editou um aviso", icone: "megafone", tom: "destaque", grupo: "Avisos" },
  "announcement.delete": { texto: () => "removeu um aviso", icone: "megafone", tom: "neutro", grupo: "Avisos" },
  "settings.update": { texto: () => "mudou as configurações da instância", icone: "ajustes", tom: "simulada", grupo: "Configurações" },
  "dev.seed_students": { texto: () => "gerou alunos de demonstração", icone: "ferramentas", tom: "neutro", grupo: "Demonstração" },
  "dev.purge_students": { texto: () => "apagou os alunos de demonstração", icone: "ferramentas", tom: "neutro", grupo: "Demonstração" },
  "report.course": { texto: (e) => `abriu o relatório de ${e.entityId ?? "um curso"}`, icone: "barras", tom: "cursando", grupo: "Relatórios" },
};

export function auditLabel(e: AuditEntry): Rotulo & { linha: string } {
  const r = ROTULOS[e.action] ?? { texto: () => e.action, icone: "duvida" as const, tom: "neutro" as const, grupo: "Outros" };
  return { ...r, linha: r.texto(e) };
}

/** Grupos para o filtro rápido (prefixo da ação). */
export const AUDIT_GROUPS = [
  { v: "", rotulo: "Tudo" }, { v: "auth.", rotulo: "Acesso" }, { v: "user.", rotulo: "Usuários" }, { v: "course.", rotulo: "Cursos" },
  { v: "announcement.", rotulo: "Avisos" }, { v: "period.", rotulo: "Calendário" }, { v: "settings.", rotulo: "Configurações" }, { v: "report.", rotulo: "Relatórios" },
] as const;

/** Quem fez: a conta; "conta removida" quando ela já não existe (a trilha guarda o registro). */
export function actorName(e: AuditEntry) {
  if (e.user?.name) return e.user.name;
  return e.action === "auth.login_failed" ? "Alguém sem conta" : "Conta removida";
}
