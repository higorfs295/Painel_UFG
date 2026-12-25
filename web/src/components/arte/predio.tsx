"use client";

// O prédio do curso. Cada janela é UMA disciplina obrigatória, na ordem da matriz, do térreo
// para cima; o estado da janela é a situação da disciplina. Não representa nenhum prédio real.
import { memo } from "react";
import type { Situacao } from "@/lib/cores";

export type Janela = { seq: number; nome: string; situacao: Situacao };

const U = 15;
const P = (x: number, y: number, z: number) => `${((x - y) * U).toFixed(1)},${(((x + y) * U) / 2 - z * U).toFixed(1)}`;
const poli = (...p: [number, number, number][]) => `M${p.map((q) => P(...q)).join(" ")}z`;

const ESQ = 5, DIR = 4, POR_ANDAR = ESQ + DIR;
const PASSO = 1.75, MARGEM = 0.55, PILOTIS = 1.9, PE = 1.75, LAJE = 0.32;
const L = MARGEM * 2 + ESQ * PASSO, D = MARGEM * 2 + DIR * PASSO;

export function medidasDoPredio(n: number) {
  const andares = Math.max(3, Math.ceil(n / POR_ANDAR));
  const topo = PILOTIS + andares * PE + 0.5;
  return { andares, topo, minX: -D * U, maxX: L * U, maxY: ((L + D) * U) / 2, minY: -(topo + 3.4) * U };
}

const COR: Record<Situacao, string> = {
  aprovada: "var(--jan-luz)", cursando: "var(--jan-cursando)", simulada: "var(--jan-simulada)",
  disponivel: "var(--jan-vidro)", co: "var(--jan-co)", bloqueada: "var(--jan-fechada)",
};

/** Uma janela na face esquerda ("e") ou direita ("d"); `a` = posição ao longo da face. */
function Vidro({ face, a, z, j, atraso, onEntrar, onSair, onAbrir, destaque }: {
  face: "e" | "d"; a: number; z: number; j: Janela; atraso: number | null; destaque: boolean;
  onEntrar?: (j: Janela, el: SVGGElement) => void; onSair?: () => void; onAbrir?: (seq: number) => void;
}) {
  const w = PASSO - 0.45, h = PE - LAJE - 0.42;
  const pt = (u: number, v: number): [number, number, number] => face === "e" ? [a + u, D, z + v] : [L, a + w - u, z + v];
  const ret = (u0: number, v0: number, u1: number, v1: number) => poli(pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1));
  const s = j.situacao;
  return (
    <g onPointerEnter={onEntrar && ((e) => onEntrar(j, e.currentTarget))} onPointerLeave={onSair}
      onClick={onAbrir && (() => onAbrir(j.seq))} style={{ cursor: onAbrir ? "pointer" : undefined }}>
      {/* vão: uma sombra fina em volta do vidro */}
      <path d={ret(-0.09, -0.09, w + 0.09, h + 0.09)} style={{ fill: destaque ? "var(--tinta)" : "var(--jan-vao)" }} />
      <path d={ret(0, 0, w, h)} style={{ fill: COR[s], animationDelay: atraso === null ? undefined : `${atraso}ms` }}
        className={s === "cursando" ? "jan-pisca" : s === "aprovada" && atraso !== null ? "jan-acende" : undefined} />
      {s === "bloqueada" && [0.2, 0.4, 0.6, 0.8].map((k) => (
        <path key={k} d={`M${P(...pt(0, h * k))} ${P(...pt(w, h * k))}`} style={{ stroke: "var(--jan-ripa)", fill: "none" }} strokeWidth="1.6" />
      ))}
      {s === "aprovada" && <path d={ret(0, 0, w, h * 0.22)} style={{ fill: "var(--jan-luz2)" }} />}
      {s === "simulada" && <path d={ret(0.14, 0.14, w - 0.14, h - 0.14)} style={{ fill: "none", stroke: "var(--jan-ponto)" }} strokeWidth="1.2" strokeDasharray="3 2.4" />}
      {(s === "disponivel" || s === "co") && <path d={poli(pt(w * 0.12, 0), pt(w * 0.4, 0), pt(w * 0.86, h), pt(w * 0.58, h))} style={{ fill: "var(--jan-reflexo)" }} />}
      {s !== "bloqueada" && <path d={`M${P(...pt(w / 2, 0))} ${P(...pt(w / 2, h))}`} style={{ stroke: "var(--jan-vao)", fill: "none" }} strokeWidth="1.1" />}
    </g>
  );
}

const Solido = ({ x, y, z, w, d, h, m }: { x: number; y: number; z: number; w: number; d: number; h: number; m: string }) => (
  <>
    <path d={poli([x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h])} style={{ fill: `var(--m-${m}-1)` }} />
    <path d={poli([x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h])} style={{ fill: `var(--m-${m}-2)` }} />
    <path d={poli([x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h])} style={{ fill: `var(--m-${m}-3)` }} />
  </>
);

/** Desenhado com o canto da frente em (0, maxY); sem <svg> próprio: entra numa cena. */
export const Predio = memo(function Predio({ janelas, animar = false, focada, onEntrar, onSair, onAbrir }: {
  janelas: Janela[]; animar?: boolean; focada?: number | null;
  onEntrar?: (j: Janela, el: SVGGElement) => void; onSair?: () => void; onAbrir?: (seq: number) => void;
}) {
  const { andares, topo } = medidasDoPredio(janelas.length);
  let acesas = 0;
  return (
    <g>
      <path d={poli([-0.8, 1.2, 0], [L + 3.4, 1.2, 0], [L + 3.4, D + 1.6, 0], [-0.8, D + 1.6, 0])} style={{ fill: "var(--m-sombra)" }} />
      {/* calçada, recuo do térreo e pilotis */}
      <Solido x={-0.7} y={-0.7} z={0} w={L + 1.4} d={D + 1.4} h={0.22} m="conc" />
      <Solido x={1.1} y={1.1} z={0.22} w={L - 2.2} d={D - 2.2} h={PILOTIS} m="esc" />
      <path d={poli([L * 0.42, D - 1.1, 0.22], [L * 0.62, D - 1.1, 0.22], [L * 0.62, D - 1.1, 1.75], [L * 0.42, D - 1.1, 1.75])} style={{ fill: "var(--m-dest-1)" }} />
      {[0.1, 0.36, 0.64, 0.9].map((k) => <Solido key={`e${k}`} x={L * k - 0.22} y={D - 0.62} z={0.22} w={0.44} d={0.5} h={PILOTIS} m="conc" />)}
      {[0.86, 0.5, 0.14].map((k) => <Solido key={`d${k}`} x={L - 0.62} y={D * k - 0.22} z={0.22} w={0.5} d={0.44} h={PILOTIS} m="conc" />)}
      {/* corpo */}
      <Solido x={0} y={0} z={PILOTIS} w={L} d={D} h={topo - PILOTIS} m="conc" />
      {Array.from({ length: andares }, (_, i) => {
        const z = PILOTIS + i * PE;
        return (
          <g key={i}>
            <path d={poli([0, D, z], [L, D, z], [L, D, z + LAJE], [0, D, z + LAJE])} style={{ fill: "var(--m-conc-1)" }} />
            <path d={poli([L, 0, z], [L, D, z], [L, D, z + LAJE], [L, 0, z + LAJE])} style={{ fill: "var(--m-conc-2)" }} />
          </g>
        );
      })}
      {janelas.map((j, i) => {
        const andar = Math.floor(i / POR_ANDAR), k = i % POR_ANDAR;
        const z = PILOTIS + andar * PE + LAJE + 0.22;
        const e = k < ESQ;
        const a = e ? MARGEM + k * PASSO + 0.22 : D - MARGEM - (k - ESQ + 1) * PASSO + 0.22;
        const atraso = animar ? (j.situacao === "aprovada" ? 250 + 38 * acesas++ : 0) : null;
        return <Vidro key={j.seq} face={e ? "e" : "d"} a={a} z={z} j={j} atraso={atraso} destaque={focada === j.seq} onEntrar={onEntrar} onSair={onSair} onAbrir={onAbrir} />;
      })}
      {/* cobertura: platibanda, caixa d'água e antena */}
      <path d={poli([0.35, 0.35, topo], [L - 0.35, 0.35, topo], [L - 0.35, D - 0.35, topo], [0.35, D - 0.35, topo])} style={{ fill: "var(--m-conc-2)" }} />
      <Solido x={1} y={1} z={topo} w={2.8} d={2.6} h={1.5} m="conc" />
      <Solido x={5.6} y={1.6} z={topo} w={1.2} d={1.2} h={0.7} m="metal" />
      <path d={`M${P(2.2, 2, topo + 1.5)} ${P(2.2, 2, topo + 3.1)}`} style={{ stroke: "var(--m-metal-3)" }} strokeWidth="2" />
      <circle cx={(0.2 * U)} cy={((4.2 * U) / 2) - (topo + 3.2) * U} r="2.6" style={{ fill: "var(--m-rubro-1)" }} className="jan-pisca" />
    </g>
  );
});
