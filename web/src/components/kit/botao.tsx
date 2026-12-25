"use client";

import { Slot, Slottable } from "@radix-ui/react-slot";
import { forwardRef } from "react";
import { cx } from "@/lib/utils";
import { Icone, type NomeIcone } from "./icone";

const VARIANTE = {
  principal: "bg-destaque text-sobre-destaque [--borda:var(--destaque)] border-[1.5px] border-destaque hover:bg-destaque-forte hover:border-destaque-forte",
  linha: "borda bg-plano text-tinta hover:bg-plano2",
  liso: "border-[1.5px] border-transparent text-tinta hover:bg-plano2",
  perigo: "bg-perigo-texto text-plano border-[1.5px] border-perigo-texto [--borda:var(--perigo-texto)] hover:opacity-90",
} as const;
const TAMANHO = { p: "h-8 px-3 text-sm gap-1.5", m: "h-10 px-4 text-[0.95rem] gap-2", g: "h-12 px-6 text-lg gap-2.5" } as const;

export type BotaoProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: keyof typeof VARIANTE; tamanho?: keyof typeof TAMANHO; icone?: NomeIcone; carregando?: boolean; asChild?: boolean;
};

/** Botão de canto chanfrado. Carregando = os três quadrados em passo, sem mudar de largura. */
export const Botao = forwardRef<HTMLButtonElement, BotaoProps>(function Botao(
  { variante = "principal", tamanho = "m", icone, carregando, asChild, className, children, disabled, type, ...resto }, ref,
) {
  const Tag = asChild ? Slot : "button";
  return (
    <Tag ref={ref} disabled={asChild ? undefined : disabled || carregando} aria-busy={carregando || undefined} type={asChild ? undefined : type ?? "button"}
      className={cx("chanfro relative inline-flex shrink-0 items-center justify-center font-placa font-semibold whitespace-nowrap no-underline transition-colors duration-150 ease-seco select-none",
        "disabled:bg-trava-suave disabled:text-tinta2 disabled:border-linha2 disabled:hover:bg-trava-suave", VARIANTE[variante], TAMANHO[tamanho], className)} {...resto}>
      {carregando && <span className="absolute inset-0 grid place-items-center" aria-hidden="true"><span className="passos"><i /><i /><i /></span></span>}
      {icone && <Icone nome={icone} className={cx(tamanho === "g" ? "size-6" : tamanho === "p" ? "size-4" : "size-5", carregando && "invisible")} />}
      {/* o rótulo segue no DOM ao carregar: a largura não muda e o nome acessível também não */}
      <Slottable>{carregando && !asChild ? <span className="opacity-0">{children}</span> : children}</Slottable>
    </Tag>
  );
});

/** Botão quadrado só com ícone: o rótulo é obrigatório. */
export const BotaoIcone = forwardRef<HTMLButtonElement, Omit<BotaoProps, "icone" | "children"> & { icone: NomeIcone; rotulo: string }>(
  function BotaoIcone({ icone, rotulo, className, variante = "liso", tamanho = "m", ...resto }, ref) {
    return (
      <Botao ref={ref} aria-label={rotulo} title={rotulo} variante={variante} tamanho={tamanho}
        className={cx("chanfro-p px-0", tamanho === "p" ? "w-8" : tamanho === "g" ? "w-12" : "w-10", className)} {...resto}>
        <Icone nome={icone} />
      </Botao>
    );
  });
