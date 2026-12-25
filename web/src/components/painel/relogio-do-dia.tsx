"use client";

// O dia de aula como um mostrador: régua de tiques de 7h às 22h, um arco por bloco ocupado e o
// ponteiro na hora de agora.
import { useEffect, useState } from "react";
import { SLOTS } from "@/lib/sigaa";

const INI = 7 * 60, FIM = 22 * 60, CX = 160, CY = 150, R = 118;
const min = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const ang = (m: number) => Math.PI * (1 + (Math.min(FIM, Math.max(INI, m)) - INI) / (FIM - INI));
const pt = (m: number, r: number) => `${(CX + r * Math.cos(ang(m))).toFixed(1)} ${(CY + r * Math.sin(ang(m))).toFixed(1)}`;
const arco = (a: number, b: number, r: number) => `M${pt(a, r)}A${r} ${r} 0 0 1 ${pt(b, r)}`;
const HORARIO = new Map<string, readonly [number, number]>(SLOTS.map((s) => [s.id, [min(s.lab.slice(0, 5)), min(s.lab.slice(6))]]));
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

export function RelogioDoDia({ ocupacao }: { ocupacao: Map<string, { sigla: string; color: string }> }) {
  const [agora, setAgora] = useState<Date | null>(null);
  useEffect(() => { setAgora(new Date()); const t = setInterval(() => setAgora(new Date()), 30_000); return () => clearInterval(t); }, []);
  if (!agora) return <div className="h-44" />;
  const dia = agora.getDay() + 1, m = agora.getHours() * 60 + agora.getMinutes();
  const aulas = SLOTS.flatMap((s) => { const o = ocupacao.get(`${dia}-${s.id}`), h = HORARIO.get(s.id)!; return o ? [{ ...o, ini: h[0], fim: h[1], lab: s.lab }] : []; });
  const atual = aulas.find((a) => m >= a.ini && m <= a.fim), proxima = aulas.find((a) => a.ini > m);
  return (
    <div className="text-center">
      <svg viewBox="0 0 320 164" className="w-full" role="img" aria-label={`Hoje, ${DIAS[dia - 1]}: ${aulas.length} aulas`}>
        {Array.from({ length: 61 }, (_, i) => { const t = INI + i * 15, h = i % 4 === 0; return <path key={i} d={`M${pt(t, R + 6)}L${pt(t, R + (h ? 16 : 11))}`} style={{ stroke: "var(--tinta2)" }} strokeWidth={h ? 1.75 : 1} />; })}
        {[7, 10, 13, 16, 19, 22].map((h) => { const [x, y] = pt(h * 60, R + 27).split(" "); return <text key={h} x={x} y={Number(y) + 4} textAnchor="middle" fontSize="12.5" style={{ fill: "var(--tinta2)" }}>{h}h</text>; })}
        <path d={arco(INI, FIM, R - 8)} fill="none" strokeWidth="20" style={{ stroke: "var(--trava-suave)" }} />
        {aulas.map((a) => <path key={a.lab} d={arco(a.ini, a.fim, R - 8)} fill="none" strokeWidth="20" stroke={a.color} />)}
        {m >= INI && m <= FIM && <path d={`M${pt(m, 34)}L${pt(m, R + 4)}`} style={{ stroke: "var(--tinta)" }} strokeWidth="3" />}
        <text x={CX} y={CY - 2} textAnchor="middle" fontSize="27" fontWeight="700" className="font-placa tabular-nums" style={{ fill: "var(--tinta)" }}>{agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</text>
      </svg>
      <p className="mt-1">{atual ? <>Agora: <b>{atual.sigla}</b>, até {atual.lab.slice(6)}</> : proxima ? <>Próxima: <b>{proxima.sigla}</b>, às {proxima.lab.slice(0, 5)}</> : aulas.length ? "Sem mais aulas hoje" : `Sem aula ${dia === 1 || dia === 7 ? "neste" : "nesta"} ${DIAS[dia - 1]}`}</p>
    </div>
  );
}
