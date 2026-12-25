"use client";

import * as RxCaixa from "@radix-ui/react-checkbox";
import * as RxInterruptor from "@radix-ui/react-switch";
import * as RxRadio from "@radix-ui/react-radio-group";
import { cx } from "@/lib/utils";

/** Chave liga/desliga de cantos retos: a posição e o traço dizem o estado, não só a cor. */
export function Interruptor({ className, ...p }: React.ComponentProps<typeof RxInterruptor.Root>) {
  return (
    <RxInterruptor.Root className={cx("borda group chanfro-p relative h-7 w-13 shrink-0 bg-plano2 transition-colors duration-150 data-[state=checked]:bg-destaque disabled:opacity-50", className)} {...p}>
      <span aria-hidden="true" className="absolute top-1/2 left-2.5 h-2.5 w-0.5 -translate-y-1/2 bg-sobre-destaque opacity-0 group-data-[state=checked]:opacity-100" />
      <RxInterruptor.Thumb className="block h-full w-5.5 translate-x-0 bg-linha transition-transform duration-150 ease-seco data-[state=checked]:translate-x-7.5 data-[state=checked]:bg-plano" />
    </RxInterruptor.Root>
  );
}

/** Caixa quadrada; marcada = um quadrado cheio, como nos formulários de papel. */
export function Caixa({ className, ...p }: React.ComponentProps<typeof RxCaixa.Root>) {
  return (
    <RxCaixa.Root className={cx("grid size-5 shrink-0 place-items-center border-[1.5px] border-linha bg-plano data-[state=checked]:bg-destaque data-[state=indeterminate]:bg-destaque disabled:opacity-50", className)} {...p}>
      <RxCaixa.Indicator className="group text-sobre-destaque">
        <svg viewBox="0 0 12 12" className="size-3" aria-hidden="true" shapeRendering="crispEdges" fill="currentColor">
          <path className="group-data-[state=indeterminate]:hidden" d="M0 6h2v2h2v2h2v-2h2v-2h2v-2h2v-2h-2v2h-2v2h-2v2h-2v-2h-2v-2h-2z" />
          <path className="hidden group-data-[state=indeterminate]:block" d="M1 5h10v2h-10z" />
        </svg>
      </RxCaixa.Indicator>
    </RxCaixa.Root>
  );
}

/** Escolha única com marcador em losango. */
export function Losangos<T extends string>({ valor, onChange, opcoes, rotulo, className }: {
  valor: T; onChange: (v: T) => void; rotulo: string; className?: string;
  opcoes: { v: T; rotulo: string; dica?: string; antes?: React.ReactNode }[];
}) {
  return (
    <RxRadio.Root value={valor} onValueChange={(v) => onChange(v as T)} aria-label={rotulo} className={cx("flex flex-wrap gap-2", className)}>
      {opcoes.map((o) => (
        <RxRadio.Item key={o.v} value={o.v}
          className="borda chanfro group flex min-h-11 items-center gap-2.5 bg-plano px-3.5 py-2 text-left transition-colors hover:bg-plano2 data-[state=checked]:bg-destaque-suave">
          <span aria-hidden="true" className="grid size-3.5 shrink-0 rotate-45 place-items-center border-[1.5px] border-linha bg-plano">
            <span className="size-1.5 bg-transparent group-data-[state=checked]:bg-tinta" />
          </span>
          {o.antes}
          <span className="min-w-0"><span className="block leading-tight font-semibold">{o.rotulo}</span>{o.dica && <span className="block text-sm leading-tight text-tinta2">{o.dica}</span>}</span>
        </RxRadio.Item>
      ))}
    </RxRadio.Root>
  );
}

/** Abas de pasta para filtrar uma lista. Expõe papéis de tab: uma escolhida, o resto recuado. */
export function Filtros<T extends string>({ valor, onChange, opcoes, rotulo, className }: {
  valor: T; onChange: (v: T) => void; opcoes: { v: T; rotulo: string; n?: number; antes?: React.ReactNode }[]; rotulo: string; className?: string;
}) {
  return (
    <div role="tablist" aria-label={rotulo} className={cx("flex max-w-full gap-1 overflow-x-auto", className)}>
      {opcoes.map((o) => (
        <button key={o.v} type="button" role="tab" aria-selected={valor === o.v} onClick={() => onChange(o.v)}
          className={cx("chanfro-topo inline-flex h-9 items-center gap-2 border-b-3 px-3 font-placa text-[0.95rem] font-medium whitespace-nowrap transition-colors -outline-offset-3",
            valor === o.v ? "border-destaque bg-plano text-tinta" : "border-linha2 bg-transparent text-tinta2 hover:bg-plano hover:text-tinta")}>
          {o.antes}{o.rotulo}{o.n !== undefined && <span className="text-sm text-tinta2 tabular-nums">{o.n}</span>}
        </button>
      ))}
    </div>
  );
}
