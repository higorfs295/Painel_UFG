"use client";

// Mapa curricular como diagrama unifilar: cada disciplina é um módulo, cada pré-requisito é um
// fio, e o que já foi aprovado está energizado. Escolher uma acende a cadeia inteira que ela
// exige e a que ela libera; a ficha abre para marcar e anotar.
import { useMemo, useRef, useState } from "react";
import { Cena } from "@/components/arte/cena";
import { Botao, Busca, Carregando, Falha, Filtros, Icone, Janelinha, Vazio } from "@/components/kit";
import { FichaDaDisciplina } from "@/components/painel/ficha";
import { useCourseDetail, useProgress } from "@/hooks/use-progress";
import { ORDEM_SITUACAO, SITUACAO, situacaoDe, type Situacao } from "@/lib/cores";
import { buildGraph, closure } from "@/lib/curriculum-graph";
import { montarDiagrama } from "@/lib/diagrama";
import { cx } from "@/lib/utils";

const HEX = "M4.5 0h13L22 11l-4.5 11h-13L0 11z";
const PREENCHE: Record<Situacao, { fundo: string; traco: string }> = {
  aprovada: { fundo: "var(--jan-luz)", traco: "var(--linha)" }, cursando: { fundo: "var(--cursando)", traco: "var(--linha)" }, simulada: { fundo: "var(--simulada)", traco: "var(--linha)" },
  disponivel: { fundo: "var(--plano)", traco: "var(--linha)" }, co: { fundo: "var(--co-suave)", traco: "var(--co)" }, bloqueada: { fundo: "var(--trava-suave)", traco: "var(--trava)" },
};

function Modulo({ nome, s, marcos, ativo, apagado, papel, onClick, style }: {
  nome: string; s: Situacao; marcos: string[]; ativo: boolean; apagado: boolean; papel?: "exige" | "libera"; onClick: () => void; style?: React.CSSProperties;
}) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo} style={style}
      aria-label={`${nome}, ${SITUACAO[s].rotulo.toLowerCase()}${papel ? `, ${papel === "exige" ? "vem antes" : "vem depois"}` : ""}`}
      className={cx("chanfro-p flex h-[50px] w-[172px] items-center gap-2 border-[1.5px] bg-plano px-2 text-left transition-opacity duration-150 hover:bg-plano2",
        ativo ? "border-linha bg-destaque-suave outline-3 outline-destaque" : papel === "exige" ? "border-destaque-texto" : papel === "libera" ? "border-co" : "border-linha2", apagado && "opacity-25")}>
      <svg viewBox="-1.5 -1.5 25 25" aria-hidden="true" className="size-7 shrink-0">
        <path d={HEX} style={{ fill: PREENCHE[s].fundo, stroke: PREENCHE[s].traco }} strokeWidth="1.75" strokeDasharray={s === "simulada" ? "4 2" : undefined} />
        {s === "bloqueada" && <path d="M6 8h10M6 11h10M6 14h10" style={{ stroke: "var(--trava)" }} strokeWidth="1.75" />}
        {s === "aprovada" && <path d="M6.5 11.5l3 3 6-6.5" fill="none" stroke="#01172f" strokeWidth="2.25" />}
      </svg>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-[0.82rem] leading-[1.12] font-medium">{nome}</span>
        {marcos.length > 0 && <span className="flex items-center gap-1 text-[0.72rem] leading-none text-tinta2"><Icone nome="relogio" className="size-3" />{marcos.join(", ")}</span>}
      </span>
    </button>
  );
}

export default function MapaPage() {
  const { data: prog, isError, refetch } = useProgress();
  const { data: course } = useCourseDetail();
  const [escolhida, setEscolhida] = useState<number | null>(null);
  const [aberta, setAberta] = useState<number | null>(null);
  const [escopo, setEscopo] = useState<"obrig" | "todas">("obrig");
  const [q, setQ] = useState("");
  const rolagem = useRef<HTMLDivElement>(null);

  const g = useMemo(() => (course ? buildGraph(course) : null), [course]);
  const porSeq = useMemo(() => new Map(prog?.subjects.map((s) => [s.seq, s]) ?? []), [prog]);
  const dia = useMemo(() => (g ? montarDiagrama(g, (s) => escopo === "todas" || g.bySeq.get(s)!.groupOpt === 0) : null), [g, escopo]);
  const antes = useMemo(() => (g && escolhida != null ? closure(g, escolhida, "up") : new Set<number>()), [g, escolhida]);
  const depois = useMemo(() => (g && escolhida != null ? closure(g, escolhida, "down") : new Set<number>()), [g, escolhida]);

  const sit = (seq: number): Situacao => { const p = porSeq.get(seq); return p ? situacaoDe(p.state, p.status) : "bloqueada"; };
  const agulha = q.trim().toLowerCase();
  const casa = (seq: number) => { const s = g?.bySeq.get(seq); return !agulha || (!!s && (s.name.toLowerCase().includes(agulha) || s.code.toLowerCase().includes(agulha))); };
  const naCadeia = (seq: number) => escolhida == null || seq === escolhida || antes.has(seq) || depois.has(seq);

  function escolher(seq: number) { if (escolhida === seq) setAberta(seq); else setEscolhida(seq); }
  function irPara() {
    const seq = dia && [...dia.pos.keys()].find(casa);
    if (seq == null || !dia) return;
    const p = dia.pos.get(seq)!;
    setEscolhida(seq);
    rolagem.current?.scrollTo({ left: p.x - 80, behavior: "smooth" });
  }
  const modulo = (seq: number, style?: React.CSSProperties) => {
    const d = g!.bySeq.get(seq)!;
    return <Modulo key={seq} nome={d.name} s={sit(seq)} marcos={g!.milestones.get(seq) ?? []} style={style} ativo={escolhida === seq} apagado={!naCadeia(seq) || !casa(seq)}
      papel={antes.has(seq) ? "exige" : depois.has(seq) ? "libera" : undefined} onClick={() => escolher(seq)} />;
  };
  const alvo = escolhida != null ? g?.bySeq.get(escolhida) : undefined;

  return (
    <>
      <Cena peca="quadro" titulo="Mapa curricular" descricao="A matriz como um quadro elétrico: o que você aprovou energiza o que vem depois. Toque numa disciplina para seguir os fios; toque de novo para abrir a ficha." />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <Filtros rotulo="Escopo do mapa" valor={escopo} onChange={(v) => { setEscopo(v); setEscolhida(null); }} opcoes={[{ v: "obrig", rotulo: "Obrigatórias" }, { v: "todas", rotulo: "Com optativas" }]} />
        <form onSubmit={(e) => { e.preventDefault(); irPara(); }} className="w-full sm:w-72"><Busca aria-label="Localizar disciplina no mapa" placeholder="Localizar no mapa" value={q} onChange={(e) => setQ(e.target.value)} /></form>
      </div>

      <section aria-label="Diagrama de pré-requisitos" className="borda bg-plano">
        <div className="flex min-h-14 flex-wrap items-center gap-x-5 gap-y-2 border-b-[1.5px] border-linha px-4 py-2">
          {alvo ? (
            <>
              <p className="min-w-0 flex-1" aria-live="polite"><b>{alvo.name}</b> exige {antes.size} {antes.size === 1 ? "disciplina" : "disciplinas"} e libera {depois.size}.</p>
              <span className="flex gap-2"><Botao tamanho="p" onClick={() => setAberta(alvo.seq)}>Abrir ficha</Botao><Botao tamanho="p" variante="liso" onClick={() => setEscolhida(null)}>Soltar</Botao></span>
            </>
          ) : <ul className="flex flex-wrap gap-x-5 gap-y-1">{ORDEM_SITUACAO.map((s) => <li key={s} className="flex items-center gap-2" title={SITUACAO[s].explica}><Janelinha s={s} />{SITUACAO[s].rotulo}</li>)}</ul>}
        </div>
        {isError ? <div className="p-5"><Falha tentar={() => refetch()}>O mapa não carregou.</Falha></div> : !dia || !g || !prog ? <Carregando className="h-[30rem]" /> : dia.pos.size + dia.soltas.length === 0 ? <Vazio className="px-5" titulo="A matriz deste curso ainda não tem disciplinas" /> : (
          <>
            <div ref={rolagem} className="overflow-x-auto" tabIndex={0} role="group" aria-label="Diagrama, role para o lado">
              <div className="relative" style={{ width: dia.largura, height: dia.altura }}>
                <svg aria-hidden="true" className="absolute inset-0" width={dia.largura} height={dia.altura} fill="none">
                  {/* os energizados e os da cadeia escolhida por último, por cima */}
                  {[...dia.fios].map((f) => {
                    const vivo = sit(f.e.from) === "aprovada";
                    const sobe = escolhida != null && (f.e.to === escolhida || antes.has(f.e.to)) && antes.has(f.e.from);
                    const desce = escolhida != null && (f.e.from === escolhida || depois.has(f.e.from)) && depois.has(f.e.to);
                    return { ...f, vivo, sobe, desce, peso: sobe || desce ? 2 : vivo ? 1 : 0 };
                  }).sort((a, b) => a.peso - b.peso).map(({ e, d, vivo, sobe, desce }) => (
                    <path key={`${e.from}-${e.to}-${e.type}`} d={d} className={sobe || desce ? "fio-vivo" : undefined}
                      stroke={sobe ? "var(--destaque-texto)" : desce ? "var(--co)" : vivo ? "var(--destaque)" : "var(--trava)"}
                      strokeWidth={sobe || desce ? 3 : vivo ? 2.25 : 1.25} opacity={escolhida != null && !sobe && !desce ? 0.15 : vivo || sobe || desce ? 1 : 0.55} strokeDasharray={e.type === "CO" && !sobe && !desce ? "3 4" : undefined} />
                  ))}
                </svg>
                {[...dia.pos].map(([seq, p]) => modulo(seq, { position: "absolute", left: p.x, top: p.y }))}
              </div>
            </div>
            {dia.soltas.length > 0 && (
              <div className="border-t-[1.5px] border-linha p-4">
                <h2 className="text-lg">Fora de cadeia</h2>
                <p className="text-tinta2">Não exigem nem liberam outra disciplina. As que têm relógio esperam um marco de horas.</p>
                <div className="mt-3 flex flex-wrap gap-2">{dia.soltas.map((s) => modulo(s))}</div>
              </div>
            )}
          </>
        )}
      </section>
      <p className="mt-2 text-sm text-tinta2">Fio cheio é pré-requisito; fio pontilhado é correquisito. Colunas da esquerda para a direita: quantos pré-requisitos encadeados vêm antes.</p>

      <FichaDaDisciplina seq={aberta} onClose={() => setAberta(null)} onNavigate={(s) => { setEscolhida(s); setAberta(s); }} />
    </>
  );
}
