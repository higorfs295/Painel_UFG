// Mapa de navegação declarativo: o trilho, a barra do celular e a paleta de comandos leem a
// MESMA fonte, então nunca divergem.
import type { NomeIcone } from "@/components/kit/icones";

export type NavItem = {
  href: string; label: string; icone: NomeIcone;
  /** rótulo que cabe numa linha na barra do celular */ curto?: string;
  /** frase curta para a paleta de comandos */ hint?: string;
  /** só casa exatamente (evita a raiz ficar sempre ativa) */ exact?: boolean;
  /** mostra a contagem de avisos não lidos */ badge?: "avisos";
};
/** `label` vazio = grupo principal, sem título. */
export type NavSection = { label: string; items: NavItem[] };

const CONTA: NavSection = {
  label: "Conta",
  items: [
    { href: "/config", label: "Ajustes", icone: "maleta", hint: "perfil, tema, senha, cursos e backup" },
    { href: "/ajuda", label: "Ajuda", icone: "duvida", hint: "como o cálculo funciona" },
  ],
};

export const STUDENT_NAV: NavSection[] = [
  {
    label: "",
    items: [
      { href: "/painel", label: "Visão geral", icone: "predio", exact: true, hint: "integralização, marcos e ritmo" },
      { href: "/painel/disciplinas", label: "Disciplinas", icone: "livro", hint: "matriz, situação, notas e anotações" },
      { href: "/painel/mapa", label: "Mapa curricular", icone: "circuito", hint: "cadeia de pré-requisitos" },
      { href: "/painel/extras", label: "Extras", icone: "folha", hint: "optativas, núcleo livre e complementares" },
      { href: "/painel/historico", label: "Histórico", icone: "arquivo", hint: "notas por período, MGA e ritmo" },
    ],
  },
  {
    label: "Semestre",
    items: [
      { href: "/painel/recomendacoes", label: "Recomendações", icone: "placa", hint: "o que mais destrava" },
      { href: "/painel/cronograma", label: "Cronograma", icone: "semana", hint: "cenários de grade com códigos SIGAA" },
      { href: "/painel/agenda", label: "Agenda", icone: "prancheta", hint: "provas, trabalhos e entregas" },
      { href: "/painel/avisos", label: "Avisos", icone: "megafone", hint: "comunicados da coordenação", badge: "avisos" },
    ],
  },
  CONTA,
];

export const ADMIN_NAV: NavSection[] = [
  {
    label: "",
    items: [
      { href: "/admin", label: "Visão do sistema", curto: "Sistema", icone: "monitor", exact: true, hint: "cadastros, acessos e atividade" },
      { href: "/admin/usuarios", label: "Usuários", icone: "pessoas", hint: "convites, lote, papéis e sessões" },
      { href: "/admin/cursos", label: "Cursos", icone: "biblioteca", hint: "matrizes, importação e lixeira" },
      { href: "/admin/relatorios", label: "Relatórios", icone: "barras", hint: "agregados por curso, sem dado individual" },
    ],
  },
  {
    label: "Comunicação",
    items: [
      { href: "/admin/avisos", label: "Avisos", icone: "megafone", hint: "publicar, agendar e fixar comunicados" },
      { href: "/admin/periodos", label: "Períodos", icone: "periodo", hint: "calendário acadêmico global" },
    ],
  },
  {
    label: "Operação",
    items: [
      { href: "/admin/monitor", label: "Monitor", icone: "servidor", hint: "tráfego ao vivo e saúde" },
      { href: "/admin/auditoria", label: "Auditoria", icone: "escudo", hint: "quem fez o quê, com busca" },
      { href: "/admin/config", label: "Configurações", icone: "ajustes", hint: "cadastro, faixa de aviso, e-mail" },
    ],
  },
  CONTA,
];

/** O admin que também cursa ganha o atalho para a outra área no fim da lista. */
const TO_STUDENT: NavSection = {
  label: "Pessoal",
  items: [{ href: "/painel", label: "Meu painel", icone: "mochila", exact: true, hint: "acompanhar o seu próprio curso" }],
};
const TO_ADMIN: NavSection = {
  label: "Gestão",
  items: [{ href: "/admin", label: "Administração", icone: "escudo", exact: true, hint: "voltar para a gestão" }],
};

/** Rota atual é da área do aluno? (o admin alterna entre as duas) */
export const inStudentArea = (pathname: string) => pathname === "/painel" || pathname.startsWith("/painel/");

/** Navegação da área atual. O aluno só tem a dele; o admin alterna entre a de aluno e a de gestão. */
export function navFor(role: string | undefined, pathname = "") {
  if (role !== "ADMIN") return STUDENT_NAV;
  return inStudentArea(pathname) ? [...STUDENT_NAV.slice(0, -1), TO_ADMIN, CONTA] : [...ADMIN_NAV.slice(0, -1), TO_STUDENT, CONTA];
}

/** Para a paleta de comandos: o admin alcança as duas áreas de qualquer lugar. */
export function allNavFor(role: string | undefined) {
  if (role !== "ADMIN") return STUDENT_NAV;
  return [...ADMIN_NAV.slice(0, -1), ...STUDENT_NAV.slice(0, -1).map((s) => ({ ...s, label: s.label ? `Meu painel, ${s.label.toLowerCase()}` : "Meu painel" })), CONTA];
}

/** Casa a rota atual com um item; `exact` evita que a raiz do grupo fique sempre ativa. */
export const isActive = (pathname: string, item: NavItem) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
