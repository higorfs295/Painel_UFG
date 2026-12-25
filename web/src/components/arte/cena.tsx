"use client";

// Topo de cada página: um trecho do campus, com o céu da hora em que a pessoa abriu e uma peça
// que diz que lugar é aquele. O <h1> mora aqui.
import { Ceu, useFase } from "./ceu";
import { Peca } from "./peca";
import type { NomePeca } from "./pecas-indice";
import { cx } from "@/lib/utils";

export function Cena({ peca, titulo, descricao, acoes, lateral, className }: {
  peca: NomePeca; titulo: React.ReactNode; descricao?: React.ReactNode;
  /** botões, na faixa logo abaixo da cena */ acoes?: React.ReactNode;
  /** número ou medidor ao lado das ações */ lateral?: React.ReactNode;
  className?: string;
}) {
  const ceu = useFase();
  return (
    <header className={cx("borda chanfro-g overflow-hidden bg-plano", className)}>
      <div className="relative isolate flex min-h-44 overflow-hidden" style={{ color: ceu.paleta.tinta }}>
        <Ceu nome={peca} ceu={ceu} chao={0.84} calmo={560} />
        <div className="relative min-w-0 flex-1 px-5 pt-6 pb-12 sm:px-7">
          <h1 className="text-[2rem] sm:text-[2.4rem]">{titulo}</h1>
          {descricao && <div className="mt-2 max-w-[52ch] text-[0.95rem] leading-snug">{descricao}</div>}
        </div>
        <Peca nome={peca} className="relative mt-auto mr-3 mb-1 h-28 w-auto shrink-0 self-end sm:mr-8 sm:mb-2 sm:h-40" />
      </div>
      {(acoes || lateral) && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t-[1.5px] border-linha px-5 py-3 sm:px-7">
          {acoes && <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">{acoes}</div>}
          {lateral && <div className="min-w-0">{lateral}</div>}
        </div>
      )}
    </header>
  );
}
