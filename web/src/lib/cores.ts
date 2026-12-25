// Cores com SIGNIFICADO. Situação de disciplina, composição da carga horária, tipo de tarefa e
// público de aviso têm cor fixa em qualquer tema e com qualquer cor de destaque. Nenhuma delas
// anda sozinha: sempre há um desenho (a janelinha, um ícone) ou um rótulo junto.
import type { Audience, GraphStatus, SubjectState, TaskKind } from "./api/types";

export type Tom = "destaque" | "luz" | "cursando" | "simulada" | "co" | "trava" | "ok" | "aviso" | "perigo" | "neutro";

/** marca = elemento gráfico; texto = tinta sobre o plano; suave = etiqueta (fundo + tinta). */
export const TOM: Record<Tom, { marca: string; texto: string; suave: string }> = {
  destaque: { marca: "bg-destaque", texto: "text-destaque-texto", suave: "bg-destaque-suave text-destaque-texto" },
  luz: { marca: "bg-luz", texto: "text-luz-texto", suave: "bg-luz-suave text-luz-texto" },
  cursando: { marca: "bg-cursando", texto: "text-cursando-texto", suave: "bg-cursando-suave text-cursando-texto" },
  simulada: { marca: "bg-simulada", texto: "text-simulada-texto", suave: "bg-simulada-suave text-simulada-texto" },
  co: { marca: "bg-co", texto: "text-co-texto", suave: "bg-co-suave text-co-texto" },
  trava: { marca: "bg-trava", texto: "text-trava-texto", suave: "bg-trava-suave text-trava-texto" },
  ok: { marca: "bg-ok", texto: "text-ok-texto", suave: "bg-ok-suave text-ok-texto" },
  aviso: { marca: "bg-aviso", texto: "text-aviso-texto", suave: "bg-aviso-suave text-aviso-texto" },
  perigo: { marca: "bg-perigo", texto: "text-perigo-texto", suave: "bg-perigo-suave text-perigo-texto" },
  neutro: { marca: "bg-tinta2", texto: "text-tinta2", suave: "bg-plano2 text-tinta" },
};

/** Situação da disciplina: o que a pessoa marcou ou, na falta, o que o grafo permite. */
export type Situacao = "aprovada" | "cursando" | "simulada" | "disponivel" | "co" | "bloqueada";
export const SITUACAO: Record<Situacao, { rotulo: string; tom: Tom; explica: string }> = {
  aprovada: { rotulo: "Aprovada", tom: "luz", explica: "janela acesa: já conta na integralização" },
  cursando: { rotulo: "Cursando", tom: "cursando", explica: "luz oscilando: em andamento neste período" },
  simulada: { rotulo: "Simulada", tom: "simulada", explica: "ensaio seu: entra só na projeção" },
  disponivel: { rotulo: "Disponível", tom: "neutro", explica: "vidro aberto: os pré-requisitos estão cumpridos" },
  co: { rotulo: "Com correquisito", tom: "co", explica: "dá para cursar junto com outra disciplina" },
  bloqueada: { rotulo: "Bloqueada", tom: "trava", explica: "veneziana fechada: falta pré-requisito ou marco de horas" },
};
export const ORDEM_SITUACAO: Situacao[] = ["aprovada", "cursando", "simulada", "disponivel", "co", "bloqueada"];

export function situacaoDe(state: SubjectState | null, status: GraphStatus): Situacao {
  if (state === "APPROVED") return "aprovada";
  if (state === "ENROLLED") return "cursando";
  if (state === "SIMULATED") return "simulada";
  return ({ done: "aprovada", avail: "disponivel", co: "co", lock: "bloqueada" } as const)[status];
}

/** Composição da carga horária (chaves do JSON da matriz) → variável CSS da série. */
const SERIES: Record<string, string> = { NC: "nc", NEO: "neo", OPT: "opt", NL: "nl", AC: "ac" };
const RESERVA = ["nc", "neo", "opt", "nl", "ac"];
export const corDaComposicao = (chave: string, i = 0) => `var(--serie-${SERIES[chave] ?? RESERVA[i % RESERVA.length]})`;

export const TAREFA: Record<TaskKind, { rotulo: string; tom: Tom }> = {
  PROVA: { rotulo: "Prova", tom: "perigo" },
  TRABALHO: { rotulo: "Trabalho", tom: "co" },
  ENTREGA: { rotulo: "Entrega", tom: "aviso" },
  OUTRO: { rotulo: "Outro", tom: "neutro" },
};
export const PUBLICO: Record<Audience, { rotulo: string; tom: Tom }> = {
  ALL: { rotulo: "Todos", tom: "destaque" },
  STUDENTS: { rotulo: "Alunos", tom: "ok" },
  ADMINS: { rotulo: "Administração", tom: "simulada" },
};

/** Tom estável para um texto qualquer (crachá, curso): mesma entrada, mesma cor. */
const CRACHA: Tom[] = ["co", "ok", "simulada", "luz", "cursando", "aviso", "perigo"];
export function tomDe(texto: string): Tom {
  let h = 0;
  for (let i = 0; i < texto.length; i += 1) h = (h * 31 + texto.charCodeAt(i)) >>> 0;
  return CRACHA[h % CRACHA.length]!;
}
