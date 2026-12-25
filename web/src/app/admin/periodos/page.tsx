"use client";

// Períodos (RF-20): calendário acadêmico global e agendável. Cada entrada é uma VIRADA: naquela
// data começa um período letivo (TERM) ou as férias (BREAK). Vale para todos.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, BotaoIcone, Campo, Carregando, Entrada, Etiqueta, Falha, Icone, Losangos, Vazio } from "@/components/kit";
import { admin } from "@/lib/api/endpoints";
import type { AcademicPeriodEntry } from "@/lib/api/types";
import { cx, fmtDate } from "@/lib/utils";

const TERM_RE = /^\d{4}\.[12]$/, DIA = 86_400_000;
const mes = new Intl.DateTimeFormat("pt-BR", { month: "short" });
const nome = (e: AcademicPeriodEntry) => (e.type === "TERM" ? e.term : "férias");

/** Rolo do ano: cada virada vira um trecho até a próxima; a haste marca hoje. */
function Rolo({ entradas }: { entradas: AcademicPeriodEntry[] }) {
  const agora = Date.now(), ini = entradas.map((e) => new Date(e.startsAt).getTime());
  // as mais antigas ficam só na lista: aqui interessa o ano em volta de hoje
  const comeco = Math.max(Math.min(ini[0]!, agora - 30 * DIA), agora - 300 * DIA), fim = Math.min(Math.max(ini.at(-1)! + 120 * DIA, agora + 90 * DIA), agora + 540 * DIA);
  const x = (t: number) => ((Math.min(fim, Math.max(comeco, t)) - comeco) / (fim - comeco)) * 100;
  const meses: Date[] = [];
  for (let d = new Date(new Date(comeco).getFullYear(), new Date(comeco).getMonth() + 1, 1); d.getTime() < fim; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) meses.push(d);
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Linha do tempo do calendário">
      <div className="relative min-w-[44rem] pt-8 pb-7">
        <div className="relative h-14 border-[1.5px] border-linha bg-plano2">
          {entradas.map((e, i) => {
            const de = x(ini[i]!), ate = x(ini[i + 1] ?? fim);
            return ate > de && (
              <div key={e.id} title={`${nome(e)}, a partir de ${fmtDate.format(new Date(e.startsAt))}`} className={cx("absolute inset-y-0 flex items-center overflow-hidden border-l-[1.5px] border-linha first:border-l-0", e.type === "TERM" ? "bg-ok-suave text-ok-texto" : "hachura")} style={{ left: `${de}%`, width: `${ate - de}%` }}>
                <span className={cx("px-2 font-placa font-semibold whitespace-nowrap", e.type === "BREAK" && "bg-plano text-tinta2")}>{nome(e)}</span>
              </div>
            );
          })}
        </div>
        <div className="absolute top-0 bottom-7 border-l-2 border-tinta" style={{ left: `${x(agora)}%` }}><span className="absolute top-0 left-0 bg-tinta px-2 text-sm leading-6 font-semibold text-plano">hoje</span></div>
        {meses.map((d) => <span key={d.getTime()} aria-hidden="true" className="absolute bottom-0 h-6 border-l border-linha2 pl-1 text-sm leading-6 whitespace-nowrap text-tinta2" style={{ left: `${x(d.getTime())}%` }}>{mes.format(d).replace(".", "")}{d.getMonth() === 0 && ` ${d.getFullYear()}`}</span>)}
      </div>
    </div>
  );
}

export default function AdminPeriodosPage() {
  const qc = useQueryClient();
  const [f, setF] = useState({ type: "TERM" as "TERM" | "BREAK", term: "", date: "" });
  const { data, isError, refetch } = useQuery({ queryKey: ["admin-periods"], queryFn: admin.periods });
  const atualizar = () => { qc.invalidateQueries({ queryKey: ["admin-periods"] }); qc.invalidateQueries({ queryKey: ["me"] }); };
  const agendar = useMutation({
    mutationFn: () => admin.addPeriod({ type: f.type, term: f.type === "TERM" ? f.term.trim() : null, startsAt: new Date(`${f.date}T00:00:00`).toISOString() /* meia-noite local */ }),
    onSuccess: () => { setF({ type: "TERM", term: "", date: "" }); atualizar(); toast.success("Virada agendada."); }, onError: () => toast.error("A virada não foi agendada. Confira o rótulo e a data."),
  });
  const remover = useMutation({ mutationFn: (id: string) => admin.removePeriod(id), onSuccess: () => { atualizar(); toast.success("Virada removida."); }, onError: () => toast.error("A virada não foi removida.") });
  const rotuloRuim = f.type === "TERM" && f.term.trim() !== "" && !TERM_RE.test(f.term.trim());

  const agora = Date.now(), entradas = data?.entries ?? [], atual = data?.current;
  const vigente = [...entradas].reverse().find((e) => new Date(e.startsAt).getTime() <= agora)?.id;
  const faltam = atual?.nextStartsAt ? Math.max(0, Math.ceil((new Date(atual.nextStartsAt).getTime() - agora) / DIA)) : null;

  return (
    <>
      <Cena peca="cancela" titulo="Períodos letivos" descricao="O calendário vale para todos: é dele que sai o período no topo do painel e o que conta como “cursando agora”."
        acoes={atual && <p><b className="font-placa text-2xl font-semibold">{atual.onBreak ? "Férias" : atual.label}</b> <span className="text-tinta2">{atual.source === "calendar" ? "pelo calendário" : "sugerido pelo mês, porque não há virada cadastrada"}</span></p>}
        lateral={faltam !== null && <p>{atual!.nextTerm} começa em <b className="tabular-nums">{faltam === 1 ? "1 dia" : `${faltam} dias`}</b></p>} />

      {isError ? <div className="mt-6"><Falha tentar={() => refetch()}>O calendário não carregou.</Falha></div> : !data ? <Carregando className="mt-6 h-48" /> : (
        <>
          {entradas.length > 0 && <Bloco className="mt-6" titulo="Linha do tempo"><Rolo entradas={entradas} /></Bloco>}
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-[1fr_1.5fr]">
            <Bloco titulo="Agendar virada" descricao="Datas passadas valem: é assim que se fixa o período atual. Agendar na mesma data substitui a virada que estava lá.">
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!rotuloRuim) agendar.mutate(); }}>
                <Losangos rotulo="Tipo de virada" valor={f.type} onChange={(type) => setF({ ...f, type })} opcoes={[{ v: "TERM", rotulo: "Começa um período" }, { v: "BREAK", rotulo: "Começam as férias" }]} />
                {f.type === "TERM" && <Campo rotulo="Rótulo" ajuda="Ano, ponto, 1 ou 2." erro={rotuloRuim ? "O formato é 2027.1: ano, ponto, 1 ou 2." : undefined}><Entrada required placeholder="2027.1" value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} /></Campo>}
                <Campo rotulo="Começa em"><Entrada type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Campo>
                <Botao type="submit" icone="calendario" carregando={agendar.isPending}>Agendar</Botao>
              </form>
            </Bloco>
            <Bloco titulo="Viradas" corpo="p-0">
              {entradas.length === 0 ? <Vazio className="px-5" titulo="Nenhuma virada cadastrada">Por enquanto o período é sugerido pelo mês: de março a julho é o primeiro, de agosto a dezembro é o segundo.</Vazio> : (
                <ul className="divide-y divide-linha2 border-t border-linha2">
                  {[...entradas].reverse().map((e) => {
                    const passou = new Date(e.startsAt).getTime() <= agora, data = fmtDate.format(new Date(e.startsAt));
                    return (
                      <li key={e.id} className={cx("flex items-center gap-3 px-5 py-2.5", e.id === vigente && "bg-destaque-suave")}>
                        <Icone nome={e.type === "TERM" ? "livro" : "sol"} className="size-6 text-tinta2" />
                        <span className="min-w-0 flex-1 leading-tight"><b className="font-medium">{e.type === "TERM" ? `Começa ${e.term}` : "Começam as férias"}</b><span className="block text-sm text-tinta2">{data}</span></span>
                        {e.id === vigente ? <Etiqueta tom="destaque" icone="certo">em vigor</Etiqueta> : <span className="text-sm text-tinta2">{passou ? "já passou" : "agendada"}</span>}
                        <BotaoIcone icone="lixo" tamanho="p" rotulo={`Remover virada de ${data}`} onClick={() => remover.mutate(e.id)} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </Bloco>
          </div>
        </>
      )}
    </>
  );
}
