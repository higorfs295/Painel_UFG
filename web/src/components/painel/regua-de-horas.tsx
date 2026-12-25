// Régua de horas: a carga do curso inteiro numa escala só, com os marcos que destravam
// disciplinas fincados nela.
import type { MilestoneProgress } from "@/lib/api/types";
import { Icone } from "@/components/kit";
import { cx, num } from "@/lib/utils";

export function ReguaDeHoras({ feitas, projetadas, total, marcos }: { feitas: number; projetadas: number; total: number; marcos: MilestoneProgress[] }) {
  const p = (h: number) => `${Math.min(100, (h / total) * 100)}%`;
  const proximo = marcos.find((m) => !m.reached);
  return (
    <div>
      <div className="relative pt-19" role="img" aria-label={`${num(feitas)} de ${num(total)} horas. ${marcos.map((m) => `${m.key} em ${num(m.hours)} h, ${m.reached ? "alcançado" : "pendente"}`).join("; ")}.`}>
        {marcos.map((m, i) => (
          <span key={m.key} className="absolute bottom-0 border-l-2 border-linha" style={{ left: p(m.hours), top: i % 2 ? "2rem" : 0 }}>
            {/* marcos vizinhos alternam a altura da bandeira para os nomes não se cobrirem */}
            <span className={cx("absolute top-0 flex h-7 items-center gap-1 px-2 text-sm font-semibold whitespace-nowrap", m.hours / total > 0.8 ? "right-0" : "left-0", m.reached ? "bg-destaque text-sobre-destaque" : "bg-trava-suave text-trava-texto")}>
              <Icone nome={m.reached ? "certo" : "cadeado"} className="size-4" />{m.key}
            </span>
          </span>
        ))}
        <div className="relative h-9 border-[1.5px] border-linha bg-plano2">
          {projetadas > feitas && <span className="hachura absolute inset-y-0 left-0 text-simulada" style={{ width: p(projetadas) }} />}
          <span className="absolute inset-y-0 left-0 bg-destaque" style={{ width: p(feitas) }} />
          <span className="regua absolute inset-x-0 bottom-0 h-2.5" style={{ backgroundSize: `${(100 / total) * 100}% 100%` }} />
        </div>
      </div>
      <div className="mt-1.5 flex justify-between text-sm text-tinta2 tabular-nums"><span>0 h</span><span>um traço a cada 100 h</span><span>{num(total)} h</span></div>
      <p className="mt-2">
        {proximo ? <>Faltam <b className="tabular-nums">{num(Math.max(0, proximo.hours - feitas))} h</b> para o marco {proximo.key} ({num(proximo.hours)} h). {proximo.description}{/[.!?]$/.test(proximo.description) ? "" : "."}</> : "Todos os marcos de horas foram alcançados."}
      </p>
    </div>
  );
}
