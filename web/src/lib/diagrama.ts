// Posição das disciplinas no diagrama do Mapa curricular. Coluna = profundidade na cadeia de
// pré-requisitos; dentro da coluna, cada uma fica na altura média de quem ela exige, para os
// fios correrem quase retos.
import type { CurriculumGraph, Edge } from "./curriculum-graph";

export const NO = { largura: 172, altura: 50, coluna: 246, linha: 60, margem: 12 };
export type Posicao = { x: number; y: number };
export type Diagrama = { pos: Map<number, Posicao>; fios: { e: Edge; d: string }[]; soltas: number[]; largura: number; altura: number; colunas: number };

export function montarDiagrama(g: CurriculumGraph, incluir: (seq: number) => boolean): Diagrama {
  const seqs = [...g.bySeq.keys()].filter(incluir).sort((a, b) => a - b), dentro = new Set(seqs);
  const fiosDe = seqs.flatMap((s) => (g.requires.get(s) ?? []).filter((e) => dentro.has(e.from)));
  const ligadas = new Set(fiosDe.flatMap((e) => [e.from, e.to]));
  const soltas = seqs.filter((s) => !ligadas.has(s));

  const colunas: number[][] = [];
  for (const s of seqs) if (ligadas.has(s)) (colunas[g.depth.get(s) ?? 0] ??= []).push(s);
  for (let i = 0; i < colunas.length; i++) colunas[i] ??= [];

  const vizinhos = new Map<number, number[]>();
  for (const e of fiosDe) {
    vizinhos.set(e.from, [...(vizinhos.get(e.from) ?? []), e.to]);
    vizinhos.set(e.to, [...(vizinhos.get(e.to) ?? []), e.from]);
  }
  const y = new Map<number, number>();
  colunas.forEach((c) => c.forEach((s, i) => y.set(s, i * NO.linha)));
  // algumas passadas de ida e volta: cada nó puxa para a média dos vizinhos, sem sobrepor
  for (let volta = 0; volta < 14; volta++) {
    for (const c of volta % 2 ? [...colunas].reverse() : colunas) {
      const alvo = new Map(c.map((s) => { const v = vizinhos.get(s) ?? []; return [s, v.length ? v.reduce((n, k) => n + y.get(k)!, 0) / v.length : y.get(s)!]; }));
      c.sort((a, b) => alvo.get(a)! - alvo.get(b)! || a - b);
      // empurra para baixo o que encosta e recentra o bloco na média desejada
      const ys: number[] = [];
      c.forEach((s, i) => ys.push(i ? Math.max(alvo.get(s)!, ys[i - 1]! + NO.linha) : alvo.get(s)!));
      const desvio = c.length ? c.reduce((n, s, i) => n + alvo.get(s)! - ys[i]!, 0) / c.length : 0;
      c.forEach((s, i) => y.set(s, ys[i]! + desvio));
    }
  }
  const topo = Math.min(0, ...y.values()), pos = new Map<number, Posicao>();
  colunas.forEach((c, i) => c.forEach((s) => pos.set(s, { x: NO.margem + i * NO.coluna, y: Math.round(y.get(s)! - topo) + NO.margem })));

  // cada origem tem a sua descida no vão entre colunas, para dois fios não virarem um
  const fios = fiosDe.map((e) => {
    const a = pos.get(e.from)!, b = pos.get(e.to)!, h = NO.altura / 2;
    const vao = NO.coluna - NO.largura, nivel = colunas[Math.round((a.x - NO.margem) / NO.coluna)]!.indexOf(e.from);
    const x = b.x - vao + 14 + ((nivel * 7) % (vao - 26));
    return { e, d: `M${a.x + NO.largura} ${a.y + h}H${Math.max(x, a.x + NO.largura + 6)}V${b.y + h}H${b.x}` };
  });
  const altura = Math.max(0, ...[...pos.values()].map((p) => p.y)) + NO.altura + NO.margem;
  return { pos, fios, soltas, altura, largura: NO.margem * 2 + Math.max(0, colunas.length - 1) * NO.coluna + NO.largura, colunas: colunas.length };
}
