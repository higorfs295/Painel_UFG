// Limites de conteúdo por matrícula: tamanho de cada campo e quantidade de itens. As rotas e a
// importação de backup usam os MESMOS, senão o backup vira a porta dos fundos. Folgados para quem
// usa de verdade; existem para uma conta sozinha não encher o banco do plano gratuito.
import { z } from "zod";
import { AppError } from "./errors.js";

export const MAX = { extras: 200, scenarios: 20, disciplines: 40, paints: 200, tasks: 500 } as const;
const LABEL: Record<keyof typeof MAX, string> = {
  extras: "componentes extras", scenarios: "cenários", disciplines: "disciplinas no cenário",
  paints: "células pintadas", tasks: "tarefas",
};

/** Lança 409 se já houver MAX itens. `adding` para inserção em lote. */
export async function assertRoom(what: keyof typeof MAX, count: () => Promise<number>, adding = 1): Promise<void> {
  if ((await count()) + adding > MAX[what])
    throw new AppError(409, `limite de ${MAX[what]} ${LABEL[what]} atingido`);
}

export const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
export const hoursField = z.number().int().min(0).max(5_000);
export const fields = {
  extraName: text(160, 2), code: z.string().trim().max(20),
  scenarioName: text(80), sigla: text(12), docente: z.string().trim().max(120),
  sigaaCode: z.string().trim().max(120),
  // só #rrggbb: a cor vai para um atributo style no site
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "cor no formato #rrggbb"),
  // "2-M1" (aula) ou "D-X3" (faixa livre da grade)
  cellKey: z.string().regex(/^[A-Z0-9]-[A-Z]\d{1,2}$/, "célula inválida"),
  category: z.string().trim().max(40),
};
