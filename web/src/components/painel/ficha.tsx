"use client";

// Ficha de uma disciplina, numa gaveta: situação, o que ela exige, o que ela libera, as
// marcações e a anotação pessoal (RF-26). Abre da Visão geral, de Disciplinas e do Mapa.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Area, Botao, Codigo, EtiquetaSituacao, GavetaPainel, Icone, Janela, Janelinha } from "@/components/kit";
import { useCourseDetail, useNotes, useProgress, useSaveNote, useSetSubject } from "@/hooks/use-progress";
import type { SubjectProgress, SubjectState } from "@/lib/api/types";
import { SITUACAO, situacaoDe } from "@/lib/cores";
import { buildGraph, closure } from "@/lib/curriculum-graph";
import { cx, fmtDate } from "@/lib/utils";

const NUCLEO = { NC: "Núcleo Comum", NE: "Núcleo Específico" } as const;
const MARCAS: { st: SubjectState; rotulo: string }[] = [
  { st: "APPROVED", rotulo: "Aprovada" }, { st: "ENROLLED", rotulo: "Cursando" }, { st: "SIMULATED", rotulo: "Simular" },
];

function Ligada({ s, co, onIr }: { s: SubjectProgress | undefined; co?: boolean; onIr?: (seq: number) => void }) {
  if (!s) return null;
  const sit = situacaoDe(s.state, s.status);
  return (
    <li>
      <button type="button" onClick={() => onIr?.(s.seq)} className="flex w-full items-center gap-3 py-2 text-left hover:bg-plano2">
        <Janelinha s={sit} />
        <span className="min-w-0 flex-1 leading-tight">{s.name}{co && <span className="text-tinta2"> (junto)</span>}</span>
        <span className="text-sm text-tinta2">{SITUACAO[sit].rotulo}</span>
      </button>
    </li>
  );
}

export function FichaDaDisciplina({ seq, onClose, onNavigate }: {
  seq: number | null; onClose: () => void;
  /** clicar num requisito ou liberada troca a disciplina exibida */ onNavigate?: (seq: number) => void;
}) {
  const { data: prog } = useProgress();
  const { data: course } = useCourseDetail();
  const { data: notes } = useNotes();
  const setSubject = useSetSubject(), saveNote = useSaveNote();

  const graph = useMemo(() => (course ? buildGraph(course) : null), [course]);
  const porSeq = useMemo(() => new Map(prog?.subjects.map((s) => [s.seq, s]) ?? []), [prog]);

  const d = seq != null ? graph?.bySeq.get(seq) : undefined;
  const sp = seq != null ? porSeq.get(seq) : undefined;
  const nota = notes?.find((n) => n.subjectId === d?.id);
  const [rascunho, setRascunho] = useState("");
  useEffect(() => { setRascunho(nota?.text ?? ""); }, [nota?.text, seq]);

  const exige = seq != null ? graph?.requires.get(seq) ?? [] : [];
  const libera = seq != null ? graph?.unlocks.get(seq) ?? [] : [];
  const marcos = seq != null ? graph?.milestones.get(seq) ?? [] : [];
  const antes = graph && seq != null ? closure(graph, seq, "up").size : 0;
  const depois = graph && seq != null ? closure(graph, seq, "down").size : 0;
  const sit = sp ? situacaoDe(sp.state, sp.status) : null;

  function marcar(state: SubjectState | null) {
    if (d) setSubject.mutate({ subjectId: d.id, state }, { onError: () => toast.error("A marcação não foi salva. Tente de novo.") });
  }
  function salvarNota() {
    if (d) saveNote.mutate({ subjectId: d.id, text: rascunho }, {
      onSuccess: () => toast.success(rascunho.trim() ? "Anotação salva." : "Anotação removida."),
      onError: () => toast.error("A anotação não foi salva. O limite é de 4.000 caracteres."),
    });
  }

  return (
    <Janela open={seq != null} onOpenChange={(v) => { if (!v) onClose(); }}>
      <GavetaPainel titulo={d?.name ?? sp?.name ?? "Disciplina"}
        subtitulo={<span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          {sit && <EtiquetaSituacao s={sit} />}
          {d && <span>{d.hours} h</span>}
          {d && <span>{d.groupOpt > 0 ? `Optativa, grupo ${d.groupOpt}` : NUCLEO[d.nucleus]}</span>}
          {d?.code && <Codigo>{d.code}</Codigo>}
        </span>}>
        <section aria-label="Marcar">
          {sit && <p className="text-tinta2 first-letter:uppercase">{SITUACAO[sit].explica}.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {MARCAS.map(({ st, rotulo }) => (
              <Botao key={st} tamanho="p" disabled={setSubject.isPending || !d} aria-pressed={sp?.state === st}
                variante={sp?.state === st ? "principal" : "linha"} onClick={() => marcar(st)}>{rotulo}</Botao>
            ))}
            <Botao tamanho="p" variante="liso" disabled={setSubject.isPending || !sp?.state} onClick={() => marcar(null)}>Limpar</Botao>
          </div>
        </section>

        <section className="mt-8">
          <h3 className="flex items-baseline justify-between text-lg">Exige<span className="font-sans text-sm font-normal text-tinta2 tabular-nums">{antes} na cadeia inteira</span></h3>
          {exige.length === 0 && marcos.length === 0 ? <p className="mt-1 text-tinta2">Nada. Pode ser cursada a qualquer momento.</p> : (
            <ul className="mt-1 divide-y divide-linha2">
              {marcos.map((m) => {
                const x = prog?.milestones.find((k) => k.key === m);
                return (
                  <li key={m} className="flex items-center gap-3 py-2">
                    <Icone nome={x?.reached ? "certo" : "cadeado"} className={cx("size-4", x?.reached ? "text-ok-texto" : "text-trava-texto")} />
                    <span className="flex-1">{x ? `${x.hours.toLocaleString("pt-BR")} h integralizadas` : "Marco de horas"} ({m})</span>
                    <span className="text-sm text-tinta2">{x?.reached ? "alcançado" : "pendente"}</span>
                  </li>
                );
              })}
              {exige.map((e) => <Ligada key={`${e.from}-${e.type}`} s={porSeq.get(e.from)} co={e.type === "CO"} onIr={onNavigate} />)}
            </ul>
          )}
        </section>

        <section className="mt-8">
          <h3 className="flex items-baseline justify-between text-lg">Libera<span className="font-sans text-sm font-normal text-tinta2 tabular-nums">{depois} adiante, no total</span></h3>
          {libera.length === 0 ? <p className="mt-1 text-tinta2">Nenhuma disciplina depende diretamente desta.</p>
            : <ul className="mt-1 divide-y divide-linha2">{libera.map((e) => <Ligada key={`${e.to}-${e.type}`} s={porSeq.get(e.to)} co={e.type === "CO"} onIr={onNavigate} />)}</ul>}
        </section>

        <section className="mt-8">
          <label htmlFor="nota-disciplina" className="font-placa text-lg font-semibold">Anotação</label>
          <p className="text-sm text-tinta2">Só você vê.{nota && ` Editada em ${fmtDate.format(new Date(nota.updatedAt))}.`}</p>
          <Area id="nota-disciplina" value={rascunho} onChange={(e) => setRascunho(e.target.value)} maxLength={4000} rows={5} placeholder="Professor, bibliografia, dica da monitoria" className="mt-2" />
          <div className="mt-2 flex items-center justify-between gap-3">
            <span className="text-sm text-tinta2 tabular-nums">{rascunho.length} de 4.000</span>
            <Botao tamanho="p" onClick={salvarNota} disabled={!d || rascunho === (nota?.text ?? "")} carregando={saveNote.isPending}>Salvar anotação</Botao>
          </div>
        </section>
      </GavetaPainel>
    </Janela>
  );
}
