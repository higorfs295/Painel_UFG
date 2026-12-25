"use client";

// Agenda (RF-25): provas, trabalhos e entregas. Os prazos aparecem como linhas de alarme, por
// urgência, com uma faixa dos próximos 28 dias por cima.
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, BotaoIcone, Campo, Carregando, Entrada, Etiqueta, Falha, Filtros, Selecao, Vazio } from "@/components/kit";
import { Exportar } from "@/components/painel/exportar";
import { Sinal, diasAte, quando, urgencia } from "@/components/painel/prazo";
import { keys, useEnrollmentId, useTasks } from "@/hooks/use-progress";
import { planner } from "@/lib/api/endpoints";
import type { StudyTask, TaskKind } from "@/lib/api/types";
import { TAREFA, TOM } from "@/lib/cores";
import { cx, fmtDate } from "@/lib/utils";

type Grupo = "atrasadas" | "semana" | "depois" | "feitas";
const GRUPOS: { v: Grupo; rotulo: string }[] = [
  { v: "atrasadas", rotulo: "Atrasadas" }, { v: "semana", rotulo: "Próximos 7 dias" }, { v: "depois", rotulo: "Mais adiante" }, { v: "feitas", rotulo: "Concluídas" },
];
const TIPOS = Object.keys(TAREFA) as TaskKind[];
const VAZIO = { title: "", kind: "PROVA" as TaskKind, dueAt: "", subjectCode: "" };
function grupoDe(t: StudyTask): Grupo {
  if (t.done) return "feitas";
  if (!t.dueAt) return "depois";
  const d = diasAte(t.dueAt);
  return d < 0 ? "atrasadas" : d <= 7 ? "semana" : "depois";
}

export default function AgendaPage() {
  const id = useEnrollmentId();
  const qc = useQueryClient();
  const { data: lista, isError, refetch } = useTasks();
  const [f, setF] = useState(VAZIO);
  const [so, setSo] = useState<Grupo | "abertas">("abertas");
  const [tipo, setTipo] = useState<TaskKind | "todos">("todos");
  const atualizar = () => qc.invalidateQueries({ queryKey: keys.tasks(id!) });

  const criar = useMutation({
    mutationFn: () => planner.addTask(id!, {
      title: f.title.trim(), kind: f.kind, subjectCode: f.subjectCode.trim() || null,
      // 12:00 evita que o fuso empurre o item para o dia anterior
      dueAt: f.dueAt ? new Date(`${f.dueAt}T12:00:00`).toISOString() : null,
    }),
    onSuccess: () => { atualizar(); setF(VAZIO); toast.success("Anotado na agenda."); }, onError: () => toast.error("O item não foi salvo. Confira os campos."),
  });
  const alternar = useMutation({ mutationFn: (t: StudyTask) => planner.patchTask(t.id, { done: !t.done }), onSuccess: atualizar, onError: () => toast.error("A mudança não foi salva.") });
  const remover = useMutation({ mutationFn: (x: string) => planner.removeTask(x), onSuccess: atualizar, onError: () => toast.error("O item não foi removido.") });

  const visiveis = useMemo(() => (lista ?? [])
    .filter((t) => (tipo === "todos" || t.kind === tipo) && (so === "abertas" ? !t.done : grupoDe(t) === so))
    .sort((a, b) => (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9")), [lista, tipo, so]);
  // as contagens ignoram os filtros: atraso é um alerta, não um resultado de busca
  const n = (g: Grupo) => (lista ?? []).filter((t) => grupoDe(t) === g).length;

  return (
    <>
      <Cena peca="mural" titulo="Agenda" descricao={!lista ? undefined : n("atrasadas") > 0 ? `${n("atrasadas")} ${n("atrasadas") === 1 ? "prazo passou" : "prazos passaram"} e ${n("semana")} ${n("semana") === 1 ? "vence" : "vencem"} nos próximos 7 dias.` : n("semana") > 0 ? `${n("semana")} ${n("semana") === 1 ? "prazo" : "prazos"} nos próximos 7 dias.` : "Nada vence nos próximos 7 dias."}
        acoes={<Exportar nome="agenda" linhas={visiveis} colunas={[
          { header: "Título", value: (t) => t.title }, { header: "Tipo", value: (t) => TAREFA[t.kind].rotulo }, { header: "Prazo", value: (t) => (t.dueAt ? fmtDate.format(new Date(t.dueAt)) : "") },
          { header: "Disciplina", value: (t) => t.subjectCode ?? "" }, { header: "Situação", value: (t) => (t.done ? "Concluída" : grupoDe(t) === "atrasadas" ? "Atrasada" : "Pendente") },
        ]} />} />

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          {lista && <Faixa lista={lista} />}
          <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
            <Filtros rotulo="Filtrar por urgência" valor={so} onChange={setSo} opcoes={[{ v: "abertas", rotulo: "Em aberto", n: (lista ?? []).filter((t) => !t.done).length }, ...GRUPOS.map((g) => ({ ...g, n: n(g.v) }))]} />
            <Selecao aria-label="Filtrar por tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TaskKind | "todos")} className="w-44">
              <option value="todos">Todos os tipos</option>{TIPOS.map((k) => <option key={k} value={k}>{TAREFA[k].rotulo}</option>)}
            </Selecao>
          </div>
          <div className="borda mt-3 bg-plano">
            {isError ? <div className="p-5"><Falha tentar={() => refetch()}>A agenda não carregou.</Falha></div> : !lista ? <Carregando className="h-56" /> : visiveis.length === 0 ? (
              <Vazio className="px-5" titulo={lista.length === 0 ? "A agenda está vazia" : "Nenhum item com esse filtro"}>{lista.length === 0 && "Anote a próxima prova ao lado. Ela aparece aqui e na Visão geral."}</Vazio>
            ) : (
              <ul className="divide-y divide-linha2">
                {visiveis.map((t) => {
                  const dias = t.dueAt ? diasAte(t.dueAt) : null, u = dias == null || t.done ? "folga" : urgencia(dias);
                  return (
                    <li key={t.id} className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3 sm:grid-cols-[auto_1fr_9rem_auto]">
                      <Sinal u={u} className="size-5" />
                      <div className="min-w-0">
                        <p className={cx("font-medium", t.done && "text-tinta2 line-through")}>{t.title}</p>
                        <p className="flex flex-wrap items-center gap-2 text-sm"><Etiqueta tom={TAREFA[t.kind].tom}>{TAREFA[t.kind].rotulo}</Etiqueta>{t.subjectCode}</p>
                      </div>
                      <p className="col-start-2 leading-tight sm:col-start-3">
                        {dias == null ? <span className="text-tinta2">sem data</span> : <><b className={cx("block", u === "vencido" && "text-perigo-texto")}>{quando(dias)}</b><span className="text-sm text-tinta2">{fmtDate.format(new Date(t.dueAt!))}</span></>}
                      </p>
                      <div className="col-start-3 row-span-2 row-start-1 flex items-center gap-1 sm:col-start-4 sm:row-span-1">
                        <Botao tamanho="p" variante="linha" onClick={() => alternar.mutate(t)}>{t.done ? "Reabrir" : "Concluir"}</Botao>
                        <BotaoIcone icone="lixo" rotulo={`Remover ${t.title}`} variante="liso" tamanho="p" onClick={() => remover.mutate(t.id)} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <Bloco titulo="Anotar prazo">
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (f.title.trim().length >= 2) criar.mutate(); }}>
            <Campo rotulo="Título"><Entrada value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required minLength={2} placeholder="Prova 1 de Cálculo" /></Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo rotulo="Tipo"><Selecao value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as TaskKind })}>{TIPOS.map((k) => <option key={k} value={k}>{TAREFA[k].rotulo}</option>)}</Selecao></Campo>
              <Campo rotulo="Disciplina"><Entrada value={f.subjectCode} onChange={(e) => setF({ ...f, subjectCode: e.target.value })} placeholder="opcional" /></Campo>
            </div>
            <Campo rotulo="Prazo"><Entrada type="date" value={f.dueAt} onChange={(e) => setF({ ...f, dueAt: e.target.value })} /></Campo>
            <Botao type="submit" icone="mais" carregando={criar.isPending}>Adicionar</Botao>
          </form>
        </Bloco>
      </div>
    </>
  );
}

/** Quatro semanas a partir de hoje, um quadradinho por dia, com os prazos empilhados. */
function Faixa({ lista }: { lista: StudyTask[] }) {
  const hoje = new Date();
  const porDia = new Map<number, StudyTask[]>();
  for (const t of lista) if (!t.done && t.dueAt) { const d = diasAte(t.dueAt); if (d >= 0 && d < 28) porDia.set(d, [...(porDia.get(d) ?? []), t]); }
  return (
    <section aria-label="Próximas quatro semanas" className="borda chanfro overflow-hidden bg-plano">
      <ol className="grid grid-cols-[repeat(7,minmax(0,1fr))] lg:grid-cols-[repeat(28,minmax(0,1fr))]">
        {Array.from({ length: 28 }, (_, i) => {
          const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + i), ts = porDia.get(i) ?? [], fds = d.getDay() % 6 === 0;
          return (
            <li key={i} title={ts.map((t) => t.title).join("\n") || undefined} className={cx("flex h-20 flex-col items-center gap-1 border-r border-b border-linha2 pt-1.5", fds && "bg-plano2", i === 0 && "bg-destaque-suave")}>
              <span className="text-[0.72rem] leading-none text-tinta2">{["dom", "seg", "ter", "qua", "qui", "sex", "sáb"][d.getDay()]}</span>
              <span className={cx("leading-none tabular-nums", i === 0 && "font-bold", d.getDate() === 1 && "text-sm font-bold")}>{d.getDate() === 1 ? `1/${d.getMonth() + 1}` : d.getDate()}</span>
              <span className="mt-auto flex w-full flex-col gap-px">{ts.slice(0, 3).map((t) => <span key={t.id} className={cx("h-2 w-full", TOM[TAREFA[t.kind].tom].marca)}><span className="sr-only">{t.title}</span></span>)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
