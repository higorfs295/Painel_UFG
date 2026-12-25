// Pétalas de ipê para marcos de verdade (um marco de horas alcançado, um núcleo fechado), nunca
// para cliques comuns. Canvas temporário, sem biblioteca; não roda com movimento reduzido.
import { prefersReducedMotion } from "@/lib/movimento";

type Petala = { x: number; y: number; vx: number; vy: number; r: number; giro: number; vg: number; balanco: number; cor: string };

export function fireConfetti({ quantas = 90 }: { quantas?: number } = {}) {
  if (typeof window === "undefined" || prefersReducedMotion()) return;
  const tela = document.createElement("canvas");
  tela.setAttribute("aria-hidden", "true");
  Object.assign(tela.style, { position: "fixed", inset: "0", width: "100vw", height: "100vh", pointerEvents: "none", zIndex: "100" });
  const L = window.innerWidth, A = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  tela.width = L * dpr; tela.height = A * dpr;
  const ctx = tela.getContext("2d");
  if (!ctx) return;
  document.body.appendChild(tela);
  ctx.scale(dpr, dpr);

  const css = getComputedStyle(document.documentElement);
  const cores = ["--m-dest-1", "--m-dest-2", "--m-dest-3"].map((v) => css.getPropertyValue(v).trim() || "#eba928");
  // caem do alto como numa rajada: entram em tempos diferentes e balançam
  const petalas: Petala[] = Array.from({ length: quantas }, (_, i) => ({
    x: Math.random() * L, y: -20 - Math.random() * A * 0.7, vx: 0.4 + Math.random() * 1.2, vy: 1.8 + Math.random() * 2.2,
    r: 5 + Math.random() * 6, giro: Math.random() * 6, vg: (Math.random() - 0.5) * 0.12, balanco: Math.random() * 6, cor: cores[i % cores.length]!,
  }));
  const inicio = performance.now(), vida = 4200;
  const quadro = (agora: number) => {
    const t = agora - inicio;
    ctx.clearRect(0, 0, L, A);
    ctx.globalAlpha = Math.min(1, Math.max(0, (vida - t) / 700));
    for (const p of petalas) {
      p.x += p.vx + Math.sin(t / 420 + p.balanco) * 1.1; p.y += p.vy; p.giro += p.vg;
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(p.giro); ctx.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(t / 300 + p.balanco)));
      ctx.fillStyle = p.cor;
      ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.bezierCurveTo(p.r, -p.r, p.r, p.r * 0.6, 0, p.r); ctx.bezierCurveTo(-p.r, p.r * 0.6, -p.r, -p.r, 0, -p.r); ctx.fill();
      ctx.restore();
    }
    if (t < vida) requestAnimationFrame(quadro); else tela.remove();
  };
  requestAnimationFrame(quadro);
}
