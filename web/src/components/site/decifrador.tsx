"use client";

// Decodificador de horário do SIGAA, o mesmo parser do Cronograma.
import { useMemo, useState } from "react";
import { Campo, Entrada } from "@/components/kit";
import { SLOTS, parseSIGAA } from "@/lib/sigaa";
import { cx } from "@/lib/utils";

const DIAS = [["2", "Seg"], ["3", "Ter"], ["4", "Qua"], ["5", "Qui"], ["6", "Sex"], ["7", "Sáb"]] as const;

export function Decifrador() {
  const [codigo, setCodigo] = useState("24M12 35T34");
  const { slots, errs } = useMemo(() => parseSIGAA(codigo), [codigo]);
  const acesos = new Set(slots);
  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1.25fr]">
      <div>
        <h2 className="text-[2rem]">24M12 é segunda e quarta, 7h10 às 8h50</h2>
        <p className="mt-3 max-w-[46ch] text-tinta2">O código de horário do SIGAA vira grade na hora. No Cronograma dá para montar vários cenários, ver choques e pintar o tempo de estudo.</p>
        <Campo rotulo="Digite um código" className="mt-6 max-w-xs" erro={errs.length ? `Não reconheci: ${errs.join(", ")}` : undefined} ajuda="Dias 2 a 7, turno M, T ou N, aulas 1 a 6.">
          <Entrada value={codigo} onChange={(e) => setCodigo(e.target.value)} spellCheck={false} autoComplete="off" className="font-placa text-xl uppercase" />
        </Campo>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[22rem] border-collapse text-center" aria-label={`${slots.length} aulas por semana`}>
          <thead><tr><th className="w-24" />{DIAS.map(([d, n]) => <th key={d} scope="col" className="pb-1.5 text-sm font-semibold">{n}</th>)}</tr></thead>
          <tbody>
            {SLOTS.map((s) => (
              <tr key={s.id} className={s.id.endsWith("1") && s.id !== "M1" ? "border-t-[1.5px] border-linha" : undefined}>
                <th scope="row" className="pr-3 text-right text-[0.8rem] leading-none font-normal whitespace-nowrap text-tinta2 tabular-nums">{s.lab}</th>
                {DIAS.map(([d]) => { const on = acesos.has(`${d}-${s.id}`); return <td key={d} className="h-5 border border-linha2 p-0"><span className={cx("block h-full transition-colors", on ? "bg-destaque" : "bg-plano")}>{on && <span className="sr-only">{s.id}</span>}</span></td>; })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
