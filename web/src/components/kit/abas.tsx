"use client";

import * as Rx from "@radix-ui/react-tabs";
import { cx } from "@/lib/utils";
import { Icone, type NomeIcone } from "./icone";

export const Abas = Rx.Root;
export const AbasLista = ({ className, ...p }: React.ComponentProps<typeof Rx.List>) => (
  <Rx.List className={cx("flex gap-1 overflow-x-auto border-b-[1.5px] border-linha", className)} {...p} />
);
/** Divisória de pasta: a escolhida encosta no conteúdo e ganha um losango. */
export const Aba = ({ className, children, icone, ...p }: React.ComponentProps<typeof Rx.Trigger> & { icone?: NomeIcone }) => (
  <Rx.Trigger className={cx("chanfro-topo group inline-flex h-11 items-center gap-2 border-[1.5px] border-b-0 border-transparent px-4 font-placa font-semibold whitespace-nowrap text-tinta2 -outline-offset-3 hover:text-tinta data-[state=active]:border-linha data-[state=active]:bg-plano data-[state=active]:text-tinta", className)} {...p}>
    {icone && <Icone nome={icone} />}{children}
    <span aria-hidden="true" className="size-2 rotate-45 bg-destaque opacity-0 group-data-[state=active]:opacity-100" />
  </Rx.Trigger>
);
export const AbaConteudo = ({ className, ...p }: React.ComponentProps<typeof Rx.Content>) => (
  <Rx.Content className={cx("pt-6 outline-none", className)} {...p} />
);
