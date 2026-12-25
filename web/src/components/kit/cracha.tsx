import { TOM, tomDe } from "@/lib/cores";
import { cx, initials } from "@/lib/utils";

/** Foto de crachá sem foto: as iniciais sobre um tom fixo por pessoa. */
export function Iniciais({ nome, className }: { nome: string; className?: string }) {
  return <span aria-hidden="true" className={cx("chanfro-p grid size-9 shrink-0 place-items-center font-placa text-sm font-bold", TOM[tomDe(nome)].suave, className)}>{initials(nome)}</span>;
}

/** Código de barras decorativo: as larguras saem do texto, então cada crachá tem o seu. */
export function Barras({ texto, className }: { texto: string; className?: string }) {
  const barras: { x: number; w: number }[] = [];
  let x = 0;
  for (const c of (texto + texto).slice(0, 22)) {
    const n = c.charCodeAt(0);
    barras.push({ x, w: 1 + (n % 3) });
    x += 2 + (n % 3) + ((n >> 2) % 3);
    barras.push({ x, w: 1 });
    x += 2 + ((n >> 3) % 2);
  }
  return <svg aria-hidden="true" viewBox={`0 0 ${x} 20`} preserveAspectRatio="none" className={className} shapeRendering="crispEdges" fill="currentColor"><path d={barras.map((b) => `M${b.x} 0h${b.w}v20h-${b.w}z`).join("")} /></svg>;
}
