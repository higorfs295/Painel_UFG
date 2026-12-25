"use client";

// Um trecho real da matriz desenhado como diagrama unifilar: aprovar uma disciplina "fecha" o
// circuito e energiza as que dependem dela.
import { useState } from "react";
import { OBRIGATORIAS } from "./matriz-demo";

const POS: Record<string, [number, number]> = {
  "Cálculo 1A": [70, 80], "Álgebra Linear": [70, 215], "Cálculo 2A": [230, 80], "Equações Diferenciais Ordinárias": [230, 215],
  "Cálculo 3A": [390, 40], "Física III": [390, 130], "Eletromagnetismo": [560, 40], "Materiais Elétricos": [560, 130],
  "Circuitos Elétricos 1": [560, 225], "Eletrônica 1": [720, 175],
};
const NOMES = Object.keys(POS);
const trecho = OBRIGATORIAS.filter((d) => NOMES.includes(d[1]));
const seqs = new Set(trecho.map((d) => d[0]));
export const hexagono = (x: number, y: number, r: number) =>
  "M" + Array.from({ length: 6 }, (_, i) => `${(x + r * Math.cos((Math.PI / 3) * i)).toFixed(1)},${(y + r * Math.sin((Math.PI / 3) * i)).toFixed(1)}`).join(" ") + "z";

export function Cadeia() {
  const [ok, setOk] = useState<ReadonlySet<number>>(() => new Set(trecho.filter((d) => ["Cálculo 1A", "Álgebra Linear"].includes(d[1])).map((d) => d[0])));
  const pode = (pre: readonly number[]) => pre.filter((p) => seqs.has(p)).every((p) => ok.has(p));
  function alternar(seq: number) {
    setOk((s) => {
      const n = new Set(s);
      if (n.has(seq)) {
        // desligar uma derruba tudo o que vinha depois dela
        const cair = [seq];
        while (cair.length) { const c = cair.pop()!; n.delete(c); for (const d of trecho) if (n.has(d[0]) && d[3].includes(c)) cair.push(d[0]); }
      } else n.add(seq);
      return n;
    });
  }
  return (
    <div className="overflow-x-auto">
      <svg viewBox="0 0 800 285" className="block w-full min-w-[44rem]" role="group" aria-label="Trecho da cadeia de pré-requisitos de Engenharia de Computação">
        {trecho.flatMap((d) => d[3].filter((p) => seqs.has(p)).map((p) => {
          const de = trecho.find((t) => t[0] === p)!, [x0, y0] = POS[de[1]]!, [x1, y1] = POS[d[1]]!, m = x1 - 62, vivo = ok.has(p);
          return <path key={`${p}-${d[0]}`} d={`M${x0} ${y0}H${m}V${y1}H${x1}`} className={vivo ? "fio-vivo" : undefined} style={{ fill: "none", stroke: vivo ? "var(--destaque)" : "var(--trava)" }} strokeWidth={vivo ? 3.5 : 2} />;
        }))}
        {trecho.map((d) => {
          const [x, y] = POS[d[1]]!, feito = ok.has(d[0]), aberta = pode(d[3]);
          return (
            <g key={d[0]} role="button" tabIndex={aberta ? 0 : -1} aria-pressed={feito} aria-disabled={!aberta} aria-label={`${d[1]}: ${feito ? "aprovada" : aberta ? "disponível" : "bloqueada"}`}
              onClick={() => aberta && alternar(d[0])} onKeyDown={(e) => { if (aberta && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); alternar(d[0]); } }}
              style={{ cursor: aberta ? "pointer" : "not-allowed" }}>
              <path d={hexagono(x, y, 25)} strokeWidth="2" style={{ fill: feito ? "var(--destaque)" : aberta ? "var(--plano)" : "var(--trava-suave)", stroke: aberta ? "var(--linha)" : "var(--trava)" }} />
              {!aberta && <path d={`M${x - 9} ${y - 6}h18M${x - 9} ${y}h18M${x - 9} ${y + 6}h18`} style={{ stroke: "var(--trava)" }} strokeWidth="2" />}
              {feito && <path d={`M${x - 9} ${y}l6 6 12-12`} style={{ stroke: "var(--sobre-destaque)", fill: "none" }} strokeWidth="3" />}
              <text x={x} y={y + 43} textAnchor="middle" fontSize="14.5" fontWeight="500" style={{ fill: "var(--tinta)", paintOrder: "stroke", stroke: "var(--plano)", strokeWidth: 5 }}>{d[1] === "Equações Diferenciais Ordinárias" ? "EDO" : d[1]}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
