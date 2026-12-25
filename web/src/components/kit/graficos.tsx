"use client";

// Gráficos desenhados à mão em SVG/HTML (saiu o Recharts). Regras em docs/DESIGN.md: um eixo só,
// grade discreta, rótulos com tinta de texto e detalhe ao passar o ponteiro ou focar.
import { useEffect, useId, useRef, useState } from "react";
import { cx } from "@/lib/utils";

function useLargura<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e!.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Escala "redonda": 4 divisões de 1, 2 ou 5 × 10ⁿ (inteiras quando os dados são contagens). */
function escala(max: number, inteiro = true) {
  if (max <= 0) return { topo: 4, passo: 1 };
  const bruto = max / 4, mag = 10 ** Math.floor(Math.log10(bruto));
  let passo = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((m) => m >= bruto)!;
  if (inteiro) passo = Math.max(1, Math.ceil(passo));
  return { topo: Math.ceil(max / passo) * passo, passo };
}

export type Serie = { chave: string; rotulo: string; cor: string };
export type Linha = { x: string; valores: Record<string, number>; detalhe?: string };

const Legenda = ({ series }: { series: Serie[] }) => (
  <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
    {series.map((s) => <li key={s.chave} className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5" style={{ background: s.cor }} />{s.rotulo}</li>)}
  </ul>
);

/** Barras verticais (empilhadas se houver mais de uma série) ou linha, com leitura por ponteiro e setas. */
export function Grafico({ dados, series, tipo = "barras", altura = 200, rotulo, formato = (n) => n.toLocaleString("pt-BR"), rotulosX = 7, inteiro = true, className }: {
  dados: Linha[]; series: Serie[]; tipo?: "barras" | "linha"; altura?: number; rotulo: string;
  formato?: (n: number) => string; rotulosX?: number; inteiro?: boolean; className?: string;
}) {
  const [ref, w] = useLargura<HTMLDivElement>();
  const [ativo, setAtivo] = useState<number | null>(null);
  const id = useId();
  const soma = (d: Linha) => tipo === "barras" ? series.reduce((s, q) => s + (d.valores[q.chave] ?? 0), 0) : Math.max(...series.map((q) => d.valores[q.chave] ?? 0));
  const { topo, passo } = escala(Math.max(0, ...dados.map(soma)), inteiro);
  const eixo = Math.max(28, formato(topo).length * 8 + 10), base = altura - 24, alt = base - 10;
  const util = Math.max(1, w - eixo - 4), vao = util / Math.max(1, dados.length);
  const X = (i: number) => eixo + vao * (i + 0.5), Y = (v: number) => base - (v / topo) * alt;
  const cada = Math.max(1, Math.ceil(dados.length / Math.max(2, Math.min(rotulosX, Math.floor(util / 56)))));
  const barra = Math.max(2, Math.min(24, vao * 0.66));
  const d = ativo === null ? null : dados[ativo];

  return (
    <div className={className}>
      {series.length > 1 && <Legenda series={series} />}
      <div ref={ref} className="relative" style={{ height: altura }}>
        {w > 0 && dados.length > 0 && (
          <svg role="img" aria-label={rotulo} aria-describedby={id} width={w} height={altura} tabIndex={0} className="block"
            onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAtivo(Math.min(dados.length - 1, Math.max(0, Math.floor((e.clientX - r.left - eixo) / vao)))); }}
            onPointerLeave={() => setAtivo(null)} onBlur={() => setAtivo(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); setAtivo((a) => Math.min(dados.length - 1, Math.max(0, (a ?? (e.key === "ArrowRight" ? -1 : dados.length)) + (e.key === "ArrowRight" ? 1 : -1)))); }
              if (e.key === "Escape") setAtivo(null);
            }}>
            {Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => i * passo).map((v) => (
              <g key={v}>
                <line x1={eixo} x2={w} y1={Y(v)} y2={Y(v)} style={{ stroke: v === 0 ? "var(--linha)" : "var(--linha2)" }} strokeWidth={v === 0 ? 1.5 : 1} />
                <text x={eixo - 8} y={Y(v) + 4} textAnchor="end" fontSize="13" style={{ fill: "var(--tinta2)" }}>{formato(v)}</text>
              </g>
            ))}
            {ativo !== null && <rect x={X(ativo) - vao / 2} width={vao} y={4} height={base - 4} style={{ fill: "var(--plano2)" }} />}
            {tipo === "barras" && dados.map((l, i) => {
              let y = base;
              return (
                <g key={i}>
                  {series.map((s) => {
                    const v = l.valores[s.chave] ?? 0;
                    if (!v) return null;
                    const h = (v / topo) * alt;
                    y -= h;
                    return <rect key={s.chave} x={X(i) - barra / 2} width={barra} y={y} height={Math.max(1.5, h - (series.length > 1 ? 2 : 0))} style={{ fill: s.cor }} />;
                  })}
                </g>
              );
            })}
            {tipo === "linha" && series.map((s) => {
              const p = dados.map((l, i) => `${X(i).toFixed(1)},${Y(l.valores[s.chave] ?? 0).toFixed(1)}`);
              return (
                <g key={s.chave}>
                  {series.length === 1 && <path d={`M${X(0)},${base} ${p.join(" ")} ${X(dados.length - 1)},${base}z`} style={{ fill: s.cor }} opacity="0.12" />}
                  <path d={`M${p.join(" ")}`} style={{ fill: "none", stroke: s.cor }} strokeWidth="2" strokeLinejoin="round" />
                  {(dados.length <= 16 || ativo !== null) && dados.map((l, i) => (dados.length <= 16 || i === ativo) && (
                    <rect key={i} x={X(i) - 4} y={Y(l.valores[s.chave] ?? 0) - 4} width="8" height="8" transform={`rotate(45 ${X(i)} ${Y(l.valores[s.chave] ?? 0)})`} style={{ fill: s.cor, stroke: "var(--plano)" }} strokeWidth="2" />
                  ))}
                </g>
              );
            })}
            {dados.map((l, i) => i % cada === 0 && <text key={i} x={X(i)} y={altura - 6} textAnchor="middle" fontSize="13" style={{ fill: "var(--tinta2)" }}>{l.x}</text>)}
          </svg>
        )}
        {d && (
          <div className="borda chanfro-p pointer-events-none absolute top-0 z-10 w-max max-w-56 bg-plano px-3 py-1.5 text-sm" style={ativo! < dados.length / 2 ? { left: X(ativo!) + vao / 2 + 6 } : { right: w - X(ativo!) + vao / 2 + 6 }}>
            <b className="block">{d.detalhe ?? d.x}</b>
            {series.map((s) => <span key={s.chave} className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2" style={{ background: s.cor }} />{s.rotulo}: <b className="tabular-nums">{formato(d.valores[s.chave] ?? 0)}</b></span>)}
          </div>
        )}
        <p id={id} className="sr-only" aria-live="polite">{d ? `${d.detalhe ?? d.x}: ${series.map((s) => `${s.rotulo} ${formato(d.valores[s.chave] ?? 0)}`).join(", ")}` : "Use as setas para ler os valores."}</p>
      </div>
    </div>
  );
}

/** Ranking em barras horizontais: o rótulo em cima da barra, o número à direita. */
export function Ranking({ itens, cor = "var(--serie-nc)", formato = (n) => n.toLocaleString("pt-BR"), max }: {
  itens: { chave: string; rotulo: React.ReactNode; valor: number; nota?: string; href?: string }[]; cor?: string; formato?: (n: number) => string; max?: number;
}) {
  const topo = max ?? Math.max(1, ...itens.map((i) => i.valor));
  return (
    <ul className="space-y-3">
      {itens.map((i) => (
        <li key={i.chave}>
          <div className="flex items-baseline justify-between gap-3 text-[0.95rem]">
            <span className="min-w-0 truncate">{i.href ? <a href={i.href} className="font-medium underline-offset-4 hover:underline">{i.rotulo}</a> : i.rotulo}</span>
            <span className="shrink-0 tabular-nums"><b>{formato(i.valor)}</b>{i.nota && <span className="ml-1.5 text-sm text-tinta2">{i.nota}</span>}</span>
          </div>
          <div aria-hidden="true" className="mt-1 h-2 bg-trava-suave"><div className="h-full" style={{ width: `${Math.max(i.valor ? 1.5 : 0, (i.valor / topo) * 100)}%`, background: cor }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Calendário de atividade: uma coluna por semana, tom mais cheio = mais ocorrências. */
export function Calor({ dados, rotulo, unidade }: { dados: { date: string; count: number }[]; rotulo: string; unidade: (n: number) => string }) {
  const [ativo, setAtivo] = useState<{ date: string; count: number } | null>(null);
  const max = Math.max(1, ...dados.map((d) => d.count));
  const nivel = (n: number) => n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4));
  const cel = [0, 0.3, 0.52, 0.76, 1];
  const fmt = (s: string) => new Date(`${s.slice(0, 10)}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
  const primeira = dados[0] ? new Date(`${dados[0].date.slice(0, 10)}T12:00:00`).getDay() : 0;
  return (
    <div>
      <div role="img" aria-label={rotulo} className="grid grid-flow-col grid-rows-7 gap-[3px] overflow-x-auto pb-1" style={{ gridAutoColumns: "minmax(10px, 1fr)" }} onPointerLeave={() => setAtivo(null)}>
        {Array.from({ length: primeira }, (_, i) => <span key={`v${i}`} />)}
        {dados.map((d) => (
          <span key={d.date} onPointerEnter={() => setAtivo(d)} title={`${fmt(d.date)}: ${unidade(d.count)}`} className="aspect-square min-h-2.5 bg-trava-suave"
            style={nivel(d.count) ? { background: `color-mix(in srgb, var(--serie-nc) ${cel[nivel(d.count)]! * 100}%, var(--trava-suave))` } : undefined} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-tinta2">
        <span aria-hidden="true">{ativo ? <><b className="text-tinta">{unidade(ativo.count)}</b> em {fmt(ativo.date)}</> : `${dados.length} dias`}</span>
        <span className="flex items-center gap-1" aria-hidden="true">menos {cel.map((c, i) => <i key={i} className="size-3 bg-trava-suave" style={i ? { background: `color-mix(in srgb, var(--serie-nc) ${c * 100}%, var(--trava-suave))` } : undefined} />)} mais</span>
      </div>
    </div>
  );
}

/** Miniatura sem eixo, para acompanhar um número. */
export function Faisca({ valores, cor = "var(--serie-nc)", className }: { valores: number[]; cor?: string; className?: string }) {
  if (valores.length < 2) return null;
  const max = Math.max(1, ...valores), n = valores.length;
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${n * 4} 20`} preserveAspectRatio="none" className={cx("h-6 w-full", className)} shapeRendering="crispEdges">
      <path style={{ fill: cor }} d={valores.map((v, i) => { const h = Math.max(1, (v / max) * 20); return `M${i * 4} ${20 - h}h3v${h}h-3z`; }).join("")} />
    </svg>
  );
}
