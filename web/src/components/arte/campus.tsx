"use client";

// A cena grande: céu, ipê e prédio, todos desenhados a partir dos dados do aluno.
import { useCallback, useRef, useState } from "react";
import { SITUACAO, type Situacao } from "@/lib/cores";
import { cx } from "@/lib/utils";
import { Ceu, useFase } from "./ceu";
import { Ipe } from "./ipe";
import { Peca } from "./peca";
import { Predio, medidasDoPredio, type Janela } from "./predio";
import type { Fase } from "./pintar-ceu";

export type { Janela };

export function Campus({ janelas, flor, rotulo, fase, onAbrir, animar = true, className, children }: {
  janelas: Janela[];
  /** 0 a 1: fração das horas de optativas, núcleo livre e complementares */
  flor: number;
  /** descrição para leitores de tela (a cena é uma imagem) */
  rotulo: string;
  fase?: Fase; onAbrir?: (seq: number) => void; animar?: boolean; className?: string; children?: React.ReactNode;
}) {
  const ceu = useFase(fase);
  const raiz = useRef<HTMLDivElement>(null);
  const [dica, setDica] = useState<{ j: Janela; x: number; y: number } | null>(null);

  const entrar = useCallback((j: Janela, el: SVGGElement) => {
    const a = el.getBoundingClientRect(), b = raiz.current!.getBoundingClientRect();
    setDica({ j, x: a.left + a.width / 2 - b.left, y: a.top - b.top });
  }, []);
  const sair = useCallback(() => setDica(null), []);

  const m = medidasDoPredio(janelas.length);
  // o canto da frente do prédio fica em (0,0); o ipê vem à esquerda, um pouco à frente
  const x0 = m.minX - 205, y0 = m.minY - 8, w = m.maxX + 40 - x0, h = m.maxY + 26 - y0;

  return (
    <div ref={raiz} className={cx("relative isolate overflow-hidden", className)} style={{ color: ceu.paleta.tinta }}>
      <Ceu nome="campus" animado ceu={ceu} chao={0.8} calmo={320} />
      <div className="relative">{children}</div>
      <svg role="img" aria-label={rotulo} viewBox={`${x0} ${y0} ${w} ${h}`} preserveAspectRatio="xMaxYMax meet"
        className="relative mt-auto block h-[21rem] w-full sm:absolute sm:inset-y-3 sm:right-2 sm:h-[calc(100%-1.5rem)] sm:w-[62%]">
        <Predio janelas={janelas} animar={animar} focada={dica?.j.seq} onEntrar={entrar} onSair={sair} onAbrir={onAbrir} />
        <g transform={`translate(${m.minX - 70} ${m.maxY - 4}) scale(1.05)`}><Ipe flor={flor} animar={animar} /></g>
      </svg>
      <div aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-4 hidden sm:block" style={{ animation: "passear 46s linear infinite", ["--ate" as string]: "min(26vw, 300px)" }}>
        <Peca nome="capivara" className="pixelado h-[28px] w-[48px]" style={{ animation: "trotar 700ms steps(2) infinite" }} />
      </div>
      {dica && (
        <div aria-hidden="true" className="borda chanfro-p pointer-events-none absolute z-10 w-max max-w-60 -translate-x-1/2 -translate-y-full bg-plano px-3 py-1.5 text-sm text-tinta"
          style={{ left: `clamp(7.5rem, ${dica.x}px, calc(100% - 7.5rem))`, top: Math.max(52, dica.y - 6) }}>
          <b className="block leading-tight">{dica.j.nome}</b>
          <span className="text-tinta2">{SITUACAO[dica.j.situacao].rotulo}</span>
        </div>
      )}
    </div>
  );
}

/** Uma frase com a contagem por situação, para o rótulo da imagem. */
export function descreverJanelas(janelas: Janela[]) {
  const n = (s: Situacao) => janelas.filter((j) => j.situacao === s).length;
  return `Prédio com ${janelas.length} janelas, uma por disciplina obrigatória: ${n("aprovada")} acesas (aprovadas), ${n("cursando")} em andamento, ${n("simulada")} simuladas, ${n("disponivel") + n("co")} disponíveis e ${n("bloqueada")} bloqueadas.`;
}
