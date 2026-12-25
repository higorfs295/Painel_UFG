"use client";

// Recomendações (RF-07): o que já pode ser cursado, ordenado pelo quanto cada disciplina libera
// adiante (obrigatórias primeiro, depois o total transitivo).
import { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, Carregando, Codigo, Falha, Vazio } from "@/components/kit";
import { Exportar } from "@/components/painel/exportar";
import { FichaDaDisciplina } from "@/components/painel/ficha";
import { useCourseDetail, useRecommendations, useSetSubject } from "@/hooks/use-progress";
import type { Recommendation } from "@/lib/api/types";

export default function RecomendacoesPage() {
  const { data: recs, isError, refetch } = useRecommendations(24);
  const { data: course } = useCourseDetail();
  const setSubject = useSetSubject();
  const [aberta, setAberta] = useState<number | null>(null);
  const idDe = new Map(course?.subjects.map((s) => [s.seq, s.id]) ?? []);
  const max = Math.max(1, ...(recs ?? []).map((r) => r.tot));

  function cursar(r: Recommendation) {
    const id = idDe.get(r.seq);
    if (id) setSubject.mutate({ subjectId: id, state: "ENROLLED" }, { onSuccess: () => toast.success(`${r.name} marcada como cursando.`), onError: () => toast.error("A marcação não foi salva.") });
  }

  return (
    <>
      <Cena peca="placas" titulo="Recomendações" descricao="Tudo aqui já tem os pré-requisitos cumpridos. A ordem é por quantas disciplinas cada uma libera, com as obrigatórias na frente."
        acoes={<Exportar nome="recomendacoes" linhas={recs ?? []} colunas={[{ header: "Código", value: (r) => r.code }, { header: "Disciplina", value: (r) => r.name }, { header: "CH", value: (r) => r.hours }, { header: "Libera", value: (r) => r.tot }, { header: "Libera (obrigatórias)", value: (r) => r.ob }]} />} />
      {isError ? <div className="mt-6"><Falha tentar={() => refetch()}>As recomendações não carregaram.</Falha></div> : !recs ? <Carregando className="mt-6 h-96" /> : recs.length === 0 ? (
        <Bloco className="mt-6"><Vazio titulo="Nada disponível no momento" acao={<Botao asChild><Link href="/painel/disciplinas">Marcar o que já cursei</Link></Botao>} /></Bloco>
      ) : (
        <>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {recs.slice(0, 3).map((r, i) => (
              <li key={r.seq} className="borda chanfro-g flex flex-col bg-plano p-5">
                <Ramos total={r.tot} obrig={r.ob} />
                <h2 className="mt-4 text-xl">{r.name}</h2>
                <p className="mt-1 text-tinta2">{r.tot === 0 ? "Não libera outras." : `Libera ${r.tot} ${r.tot === 1 ? "disciplina" : "disciplinas"}, ${r.ob} ${r.ob === 1 ? "obrigatória" : "obrigatórias"}.`} São {r.hours}&nbsp;h.</p>
                <div className="mt-auto flex flex-wrap gap-2 pt-5">
                  <Botao variante={i === 0 ? "principal" : "linha"} tamanho="p" disabled={!idDe.get(r.seq) || setSubject.isPending} onClick={() => cursar(r)}>Marcar como cursando</Botao>
                  <Botao variante="liso" tamanho="p" onClick={() => setAberta(r.seq)}>Ver ficha</Botao>
                </div>
              </li>
            ))}
          </ol>
          {recs.length > 3 && (
            <Bloco className="mt-6" titulo="Também disponíveis" corpo="p-0">
              <ol className="divide-y divide-linha2">
                {recs.slice(3).map((r) => (
                  <li key={r.seq} className="grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-1 px-5 py-2.5 sm:grid-cols-[1fr_14rem_auto]">
                    <span className="min-w-0"><button type="button" onClick={() => setAberta(r.seq)} className="text-left font-medium hover:underline">{r.name}</button> <Codigo>{r.code}</Codigo> <span className="text-sm text-tinta2">{r.hours} h</span></span>
                    <span className="flex items-center gap-3"><span className="hidden h-2.5 flex-1 bg-trava-suave sm:block"><span className="block h-full bg-destaque" style={{ width: `${(r.tot / max) * 100}%` }} /></span><span className="min-w-16 text-right text-sm whitespace-nowrap tabular-nums">libera {r.tot}</span></span>
                    <Botao variante="linha" tamanho="p" className="col-span-2 sm:col-span-1" disabled={!idDe.get(r.seq) || setSubject.isPending} onClick={() => cursar(r)}>Cursando<span className="sr-only">: {r.name}</span></Botao>
                  </li>
                ))}
              </ol>
            </Bloco>
          )}
        </>
      )}
      <FichaDaDisciplina seq={aberta} onClose={() => setAberta(null)} onNavigate={setAberta} />
    </>
  );
}

/** Um nó que alimenta os outros: cheios = obrigatórias, vazados = optativas. */
function Ramos({ total, obrig }: { total: number; obrig: number }) {
  const n = Math.min(total, 24), col = 8, hex = (x: number, y: number, r: number) => `M${x - r} ${y}l${r / 2} ${-r * 0.87}h${r}l${r / 2} ${r * 0.87}-${r / 2} ${r * 0.87}h${-r}z`;
  return (
    <svg viewBox="0 0 260 74" aria-hidden="true" className="w-full max-w-80">
      {n > 0 && <path d={`M37 37H56V${n > 16 ? 13 : n > 8 ? 25 : 37}M56 37V${n > 16 ? 61 : n > 8 ? 49 : 37}`} fill="none" style={{ stroke: "var(--destaque)" }} strokeWidth="3" />}
      {Array.from({ length: Math.ceil(n / col) }, (_, l) => { const y = 37 + (l - (Math.ceil(n / col) - 1) / 2) * 24, q = Math.min(col, n - l * col); return <path key={l} d={`M56 ${y}H${76 + (q - 1) * 24}`} style={{ stroke: "var(--destaque)" }} strokeWidth="3" />; })}
      {Array.from({ length: n }, (_, i) => { const l = Math.floor(i / col), y = 37 + (l - (Math.ceil(n / col) - 1) / 2) * 24; return <path key={i} d={hex(76 + (i % col) * 24, y, 9)} style={{ fill: i < obrig ? "var(--destaque)" : "var(--plano)", stroke: "var(--linha)" }} strokeWidth="1.5" />; })}
      <path d={hex(20, 37, 17)} style={{ fill: "var(--jan-luz)", stroke: "var(--linha)" }} strokeWidth="2" />
    </svg>
  );
}
