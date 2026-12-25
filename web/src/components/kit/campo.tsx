"use client";

import { cloneElement, forwardRef, isValidElement, useId, useState } from "react";
import { cx } from "@/lib/utils";
import { Icone } from "./icone";

const CAIXA = "borda chanfro-p block w-full bg-plano text-tinta placeholder:text-tinta2 focus:border-destaque-texto focus:[--borda:var(--destaque-texto)] focus:outline-3 focus:-outline-offset-1 focus:outline-destaque-texto disabled:bg-trava-suave disabled:text-tinta2 aria-invalid:border-perigo";

export const Entrada = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Entrada({ className, ...p }, ref) {
  return <input ref={ref} className={cx(CAIXA, "h-10 px-3 text-base", className)} {...p} />;
});

export const Area = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Area({ className, ...p }, ref) {
  return <textarea ref={ref} className={cx(CAIXA, "min-h-20 px-3 py-2 text-base", className)} {...p} />;
});

/** Seletor nativo: abre a lista do próprio aparelho, que é melhor no celular e no teclado. */
export const Selecao = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Selecao({ className, children, ...p }, ref) {
  return (
    <span className={cx("relative block", className)}>
      <select ref={ref} className={cx(CAIXA, "h-10 appearance-none pr-9 pl-3 text-base")} {...p}>{children}</select>
      <Icone nome="baixo" className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2" />
    </span>
  );
});

export const Busca = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Busca({ className, ...p }, ref) {
  return (
    <span className={cx("relative block", className)}>
      <Icone nome="busca" className="pointer-events-none absolute top-1/2 left-3 z-1 -translate-y-1/2 text-tinta2" />
      <Entrada ref={ref} type="search" className="pl-10" {...p} />
    </span>
  );
});

export const Senha = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Senha(p, ref) {
  const [ver, setVer] = useState(false);
  return (
    <span className="relative block">
      <Entrada ref={ref} {...p} type={ver ? "text" : "password"} className="pr-11" />
      <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? "Ocultar o que foi digitado" : "Mostrar o que foi digitado"} aria-pressed={ver}
        className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center text-tinta2 hover:text-tinta">
        <Icone nome={ver ? "olho-fechado" : "olho"} />
      </button>
    </span>
  );
});

/**
 * Rótulo + controle + ajuda. A ligação é explícita (htmlFor/id): só aninhar um <select> no
 * <label> faria o nome acessível virar o texto da opção escolhida.
 */
export function Campo({ rotulo, ajuda, erro, children, className }: { rotulo: React.ReactNode; ajuda?: React.ReactNode; erro?: React.ReactNode; children: React.ReactNode; className?: string }) {
  const auto = useId();
  const el = isValidElement<{ id?: string; "aria-describedby"?: string }>(children) ? children : null;
  const id = el?.props.id ?? auto;
  const nota = ajuda || erro ? `${id}-nota` : undefined;
  return (
    <div className={cx("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{rotulo}</label>
      {el ? cloneElement(el, { id, "aria-describedby": nota }) : children}
      {(ajuda || erro) && <p id={nota} className={cx("mt-1.5 text-sm", erro ? "text-perigo-texto" : "text-tinta2")}>{erro ?? ajuda}</p>}
    </div>
  );
}
