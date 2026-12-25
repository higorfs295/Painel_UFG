import { ICONES, type NomeIcone } from "./icones";
import { cx } from "@/lib/utils";

export type { NomeIcone };

/** Ícone de 24×24 pixels. Fica nítido em 24 px e múltiplos; 20 px serve para texto corrido. */
export function Icone({ nome, className, rotulo }: { nome: NomeIcone; className?: string; rotulo?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={cx("size-5 shrink-0", className)}
      {...(rotulo ? { role: "img", "aria-label": rotulo } : { "aria-hidden": true })}>
      <path d={ICONES[nome]} />
    </svg>
  );
}
