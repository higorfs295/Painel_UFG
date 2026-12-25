"use client";

// Visão geral. A cena do topo É o resumo: cada janela do prédio é uma obrigatória da matriz do
// aluno e o ipê floresce com optativas, núcleo livre e complementares. Cada bloco abaixo
// carrega e falha sozinho.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Campus, descreverJanelas, type Janela } from "@/components/arte/campus";
import { fireConfetti } from "@/components/arte/petalas";
import { Bloco, Botao, Carregando, Falha, Grafico, Janelinha, Medidor, Vazio } from "@/components/kit";
import { FichaDaDisciplina } from "@/components/painel/ficha";
import { Sinal, diasAte, quando, urgencia } from "@/components/painel/prazo";
import { ReguaDeHoras } from "@/components/painel/regua-de-horas";
import { shortCourse } from "@/components/layout/topo";
import { useHistory, useProgress, useRecommendations, useTasks } from "@/hooks/use-progress";
import { me } from "@/lib/api/endpoints";
import type { Progress } from "@/lib/api/types";
import { useApp } from "@/lib/auth-store";
import { ORDEM_SITUACAO, SITUACAO, TAREFA, corDaComposicao, situacaoDe, type Situacao } from "@/lib/cores";
import { cx, dec, num } from "@/lib/utils";

/** Soma N períodos a "AAAA.S" (S = 1 ou 2). */
function somarPeriodos(term: string, n: number) {
  let [ano, s] = term.split(".").map(Number) as [number, number];
  for (let i = 0; i < n; i++) { if (s === 1) s = 2; else { s = 1; ano++; } }
  return `${ano}.${s}`;
}

export default function VisaoGeralPage() {
  const { data: prog, isError, refetch } = useProgress();
  const enrollmentId = useApp((s) => s.enrollmentId);
  const { data: enrollments } = useQuery({ queryKey: ["enrollments"], queryFn: me.enrollments });
  const curso = enrollments?.find((e) => e.id === enrollmentId)?.course;
  const [aberta, setAberta] = useState<number | null>(null);
  usePetalasDeMarco(prog?.milestones, prog?.compositions);

  if (!prog) {
    return isError ? <><h1 className="mb-4 text-[2.4rem]">Visão geral</h1><Falha tentar={() => refetch()}>O progresso não carregou.</Falha></>
      : <div className="space-y-6"><Carregando className="h-96" /><Carregando className="h-40" /></div>;
  }

  return (
    <>
      <Cabeca prog={prog} curso={curso ? shortCourse(curso.name) : ""} onAbrir={setAberta} />

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.15fr_1fr]">
        <Bloco titulo="Carga por núcleo" descricao="Cada núcleo conta só até o mínimo da matriz." acao={<Link href="/ajuda" className="text-destaque-texto hover:underline">Como é a conta</Link>}>
          <ul className="space-y-5">
            {prog.compositions.map((c, i) => {
              const proj = prog.projected.compositions.find((x) => x.key === c.key);
              return (
                <li key={c.key}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="font-medium">{c.label}</span>
                    <span className="text-tinta2 tabular-nums">{num(c.hours)} de {num(c.required)} h{c.over > 0 && `, ${num(c.over)} h além`}</span>
                  </div>
                  <Medidor className="mt-1.5" rotulo={c.label} pct={c.pct} projetado={proj?.pct} cor={corDaComposicao(c.key, i)} />
                </li>
              );
            })}
          </ul>
        </Bloco>
        <Destravam onAbrir={setAberta} />
      </div>

      <Bloco className="mt-6" titulo="Marcos de horas" acao={<Link href="/painel/mapa" className="text-destaque-texto hover:underline">Ver no mapa</Link>}>
        <ReguaDeHoras feitas={prog.totals.hours} projetadas={prog.projected.totals.hours} total={prog.totals.required} marcos={prog.milestones} />
      </Bloco>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.15fr_1fr]">
        <Ritmo />
        <Prazos />
      </div>

      <FichaDaDisciplina seq={aberta} onClose={() => setAberta(null)} onNavigate={setAberta} />
    </>
  );
}

function Cabeca({ prog, curso, onAbrir }: { prog: Progress; curso: string; onAbrir: (seq: number) => void }) {
  const { janelas, flor, conta } = useMemo(() => {
    const janelas: Janela[] = prog.subjects.filter((s) => s.groupOpt === 0).sort((a, b) => a.seq - b.seq)
      .map((s) => ({ seq: s.seq, nome: s.name, situacao: situacaoDe(s.state, s.status) }));
    const alem = prog.compositions.filter((c) => ["OPT", "NL", "AC"].includes(c.key));
    const req = alem.reduce((n, c) => n + c.required, 0);
    const conta = Object.fromEntries(ORDEM_SITUACAO.map((s) => [s, 0])) as Record<Situacao, number>;
    for (const s of prog.subjects) conta[situacaoDe(s.state, s.status)]++;
    return { janelas, conta, flor: req ? Math.min(1, alem.reduce((n, c) => n + Math.min(c.hours, c.required), 0) / req) : 0 };
  }, [prog]);
  const projeta = prog.projected.totals.hours !== prog.totals.hours;
  return (
    <header className="borda chanfro-g overflow-hidden bg-plano">
      <Campus janelas={janelas} flor={flor} rotulo={descreverJanelas(janelas)} onAbrir={onAbrir} className="flex flex-col sm:block sm:h-[25rem]">
        <div className="px-5 pt-6 sm:px-8 sm:pt-8">
          <h1 className="text-[2rem] sm:text-[2.4rem]">Visão geral</h1>
          <p className="max-w-[30ch] leading-snug">{curso}</p>
          <p className="mt-4 font-placa text-[4.2rem] leading-none font-bold tabular-nums sm:mt-7">{dec(prog.totals.pct, 1)}%</p>
          <p className="mt-1.5 tabular-nums">{num(prog.totals.hours)} h de {num(prog.totals.required)} h{projeta && <><br />com as marcadas: {num(prog.projected.totals.hours)} h</>}</p>
        </div>
      </Campus>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t-[1.5px] border-linha px-5 py-3 sm:px-8">
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
          {ORDEM_SITUACAO.filter((s) => conta[s] > 0).map((s) => (
            <li key={s} className="flex items-center gap-2" title={SITUACAO[s].explica}><Janelinha s={s} />{SITUACAO[s].rotulo}<b className="tabular-nums">{conta[s]}</b></li>
          ))}
        </ul>
        <Botao asChild icone="lapis"><Link href="/painel/disciplinas">Marcar disciplinas</Link></Botao>
      </div>
    </header>
  );
}

/**
 * Pétalas quando um marco é alcançado ou uma composição fecha DURANTE a sessão (comparando com
 * o valor anterior), nunca ao simplesmente abrir a página.
 */
function usePetalasDeMarco(marcos: Progress["milestones"] | undefined, comps: Progress["compositions"] | undefined) {
  const antes = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!marcos || !comps) return;
    const agora = new Set([...marcos.filter((m) => m.reached).map((m) => `m:${m.key}`), ...comps.filter((c) => c.pct >= 100).map((c) => `c:${c.key}`)]);
    if (antes.current && [...agora].some((k) => !antes.current!.has(k))) fireConfetti();
    antes.current = agora;
  }, [marcos, comps]);
}

function Prazos() {
  const { data: tasks, isError, refetch } = useTasks();
  const lista = (tasks ?? []).filter((t) => !t.done && t.dueAt).sort((a, b) => a.dueAt!.localeCompare(b.dueAt!)).slice(0, 6);
  return (
    <Bloco titulo="Próximos prazos" acao={<Link href="/painel/agenda" className="text-destaque-texto hover:underline">Agenda</Link>} corpo="p-0">
      {isError ? <div className="p-5"><Falha tentar={() => refetch()}>Os prazos não carregaram.</Falha></div> : !tasks ? <Carregando className="h-48" /> : lista.length === 0 ? (
        <Vazio compacto className="px-5 pb-5" titulo="Nenhum prazo em aberto" acao={<Botao asChild variante="linha" tamanho="p"><Link href="/painel/agenda">Anotar uma prova</Link></Botao>} />
      ) : (
        <ul className="divide-y divide-linha2">
          {lista.map((t) => {
            const dias = diasAte(t.dueAt!), u = urgencia(dias);
            return (
              <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
                <Sinal u={u} />
                <span className="min-w-0 flex-1 truncate">{t.title}<span className="text-tinta2">, {TAREFA[t.kind].rotulo.toLowerCase()}{t.subjectCode && ` de ${t.subjectCode}`}</span></span>
                <b className={cx("whitespace-nowrap", u === "vencido" && "text-perigo-texto")}>{quando(dias)}</b>
              </li>
            );
          })}
        </ul>
      )}
    </Bloco>
  );
}

function Ritmo() {
  const { data, isError, refetch } = useHistory();
  const { data: perfil } = useQuery({ queryKey: ["me"], queryFn: me.profile, staleTime: 5 * 60_000 });
  const faltam = data?.pace.estTermsLeft ?? null;
  const base = perfil?.period?.term ?? perfil?.period?.nextTerm ?? null;
  const formatura = faltam != null && base ? somarPeriodos(base, Math.max(0, faltam - (perfil?.period?.onBreak ? 1 : 0))) : null;
  return (
    <Bloco titulo="Ritmo" descricao={data?.pace.avgHoursPerTerm ? `Média de ${num(data.pace.avgHoursPerTerm)} h aprovadas por período.` : undefined}
      acao={<Link href="/painel/historico" className="text-destaque-texto hover:underline">Histórico</Link>}>
      {isError ? <Falha tentar={() => refetch()}>O ritmo não carregou.</Falha> : !data ? <Carregando className="h-56" /> : data.terms.length === 0 ? (
        <Vazio compacto titulo="Ainda sem períodos">Ao lançar a nota de uma aprovada, informe o período (2024.1). Daí saem o gráfico e a previsão de formatura.</Vazio>
      ) : (
        <>
          <Grafico rotulo="Horas aprovadas por período" altura={210} formato={(n) => `${num(n)} h`} series={[{ chave: "h", rotulo: "Horas aprovadas", cor: "var(--serie-nc)" }]}
            dados={data.terms.map((t) => ({ x: t.term, valores: { h: t.hours }, detalhe: `${t.count} ${t.count === 1 ? "disciplina" : "disciplinas"}${t.avg != null ? `, média ${dec(t.avg)}` : ""}` }))} />
          {formatura && <p className="mt-4 border-t border-linha2 pt-3">Nesse ritmo, a formatura cairia por volta de <b className="tabular-nums">{formatura}</b>. <span className="text-tinta2">Não considera oferta de turmas nem trancamento.</span></p>}
        </>
      )}
    </Bloco>
  );
}

function Destravam({ onAbrir }: { onAbrir: (seq: number) => void }) {
  const { data: recs, isError, refetch } = useRecommendations(8);
  const max = Math.max(1, ...(recs ?? []).map((r) => r.ob));
  return (
    <Bloco titulo="O que mais destrava" descricao="Disponíveis agora, pelo número de obrigatórias que cada uma libera." acao={<Link href="/painel/recomendacoes" className="text-destaque-texto hover:underline">Ver todas</Link>} corpo="p-0">
      {isError ? <div className="p-5"><Falha tentar={() => refetch()}>As recomendações não carregaram.</Falha></div> : !recs ? <Carregando className="h-56" /> : recs.length === 0 ? <Vazio compacto className="px-5 pb-5" titulo="Nada disponível no momento" /> : (
        <ol className="divide-y divide-linha2">
          {recs.slice(0, 6).map((r) => (
            <li key={r.seq}>
              <button type="button" onClick={() => onAbrir(r.seq)} className="grid w-full grid-cols-[1fr_6rem_1.5rem] items-center gap-3 px-5 py-2.5 text-left hover:bg-plano2">
                <span className="truncate">{r.name}</span>
                <span className="h-2 bg-trava-suave"><span className="block h-full bg-destaque" style={{ width: `${(r.ob / max) * 100}%` }} /></span>
                <b className="text-right tabular-nums">{r.ob}</b>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Bloco>
  );
}
