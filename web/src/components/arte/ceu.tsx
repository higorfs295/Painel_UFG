"use client";

// Canvas do céu, encaixado atrás de uma cena. A fase do dia só é lida depois de montar (o
// servidor não sabe a hora de quem visita): até lá fica o degradê CSS da fase "dia".
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { prefersReducedMotion } from "@/lib/movimento";
import { PALETAS, faseDaHora, pintarCeu, type Fase } from "./pintar-ceu";

const PIXEL = 4;

export function useFase(forcada?: Fase) {
  const { resolvedTheme } = useTheme();
  const [m, setM] = useState<{ fase: Fase; hora: number } | null>(null);
  useEffect(() => {
    const ler = () => { const d = new Date(); const hora = d.getHours() + d.getMinutes() / 60; setM({ fase: faseDaHora(hora), hora }); };
    ler();
    const t = setInterval(ler, 5 * 60_000);
    return () => clearInterval(t);
  }, []);
  const fase = forcada ?? m?.fase ?? "dia";
  const tema = m && resolvedTheme === "dark" ? "escuro" as const : "claro" as const;
  return { fase, tema, hora: m?.hora ?? 11, pronto: m !== null, paleta: PALETAS[tema][fase] };
}

export function Ceu({ nome, animado = false, chao, ceu, calmo = 0 }: {
  nome: string; animado?: boolean; chao?: number; /** faixa à esquerda, em px, onde há texto: ali as estrelas ficam apagadas */ calmo?: number; ceu: ReturnType<typeof useFase>;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { fase, tema, hora, pronto, paleta } = ceu;

  useEffect(() => {
    const canvas = ref.current, dono = canvas?.parentElement;
    if (!canvas || !dono || !pronto) return;
    let visivel = true, quadro = 0;
    const inicio = performance.now();
    const pintar = () => pintarCeu(canvas, {
      largura: Math.ceil(dono.clientWidth / PIXEL), altura: Math.ceil(dono.clientHeight / PIXEL),
      tema, fase, hora, nome, chao, calmo: Math.min(calmo, dono.clientWidth * 0.72) / PIXEL, tempo: (performance.now() - inicio) / 1000,
    });
    pintar();
    const ro = new ResizeObserver(pintar);
    ro.observe(dono);
    const io = new IntersectionObserver(([e]) => { visivel = !!e?.isIntersecting; });
    io.observe(dono);
    // 4 quadros por segundo bastam: a nuvem anda um pixel grande por vez
    if (animado && !prefersReducedMotion()) quadro = window.setInterval(() => { if (visivel && !document.hidden) pintar(); }, 250);
    return () => { ro.disconnect(); io.disconnect(); clearInterval(quadro); };
  }, [nome, animado, chao, calmo, tema, fase, hora, pronto]);

  return (
    <canvas ref={ref} aria-hidden="true" className="pixelado pointer-events-none absolute inset-0 h-full w-full"
      style={{ background: `linear-gradient(${paleta.ceu.join(",")})` }} />
  );
}
