"use client";

import { useEffect, useRef } from "react";
import { Botao } from "./botao";
import type { NomeIcone } from "./icone";

export type Comando = { rotulo: string; tecla: string; icone?: NomeIcone; perigo?: boolean; acao: () => void };

/** Barra das seleções em lote: aparece embaixo quando há linhas marcadas e aceita atalhos. */
export function BarraDeComandos({ quantos, comandos, onLimpar, ocupado }: { quantos: number; comandos: Comando[]; onLimpar: () => void; ocupado?: boolean }) {
  const ref = useRef({ comandos, onLimpar, ocupado });
  ref.current = { comandos, onLimpar, ocupado };
  const aberta = quantos > 0;
  useEffect(() => {
    if (!aberta) return;
    const tecla = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || alvo.closest("input:not([type=checkbox]),textarea,select,[role=dialog],[role=menu]")) return;
      if (e.key === "Escape") { ref.current.onLimpar(); return; }
      const c = ref.current.comandos.find((x) => x.tecla === e.key.toLowerCase());
      if (c && !ref.current.ocupado) { e.preventDefault(); c.acao(); }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberta]);
  if (!aberta) return null;
  return (
    <div role="toolbar" aria-label="Ações em lote" className="borda chanfro fixed bottom-20 left-1/2 z-40 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 animate-folha flex-wrap items-center gap-1 bg-plano px-3 py-2 lg:bottom-6">
      <span className="px-2 font-semibold tabular-nums" aria-live="polite">{quantos} na seleção</span>
      {comandos.map((c) => (
        <Botao key={c.tecla} variante="liso" tamanho="p" icone={c.icone} disabled={ocupado} onClick={c.acao} aria-keyshortcuts={c.tecla} title={`Atalho: ${c.tecla.toUpperCase()}`}
          className={c.perigo ? "text-perigo-texto" : undefined}>{c.rotulo}</Botao>
      ))}
      <Botao variante="liso" tamanho="p" icone="fechar" onClick={onLimpar} title="Atalho: Esc">Desmarcar</Botao>
    </div>
  );
}
