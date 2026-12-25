import { cx } from "@/lib/utils";

/**
 * Barra de segmentos inclinados. Cada segmento vale a mesma fração do total; o último aceso pode
 * ficar pela metade. É um `meter`: o valor também chega a quem não vê a barra.
 */
export function Medidor({ pct, projetado, cor = "var(--destaque)", rotulo, segmentos = 20, className, altura = "h-4" }: {
  pct: number; /** até onde vai com as simuladas (desenhado tracejado) */ projetado?: number;
  cor?: string; rotulo: string; segmentos?: number; className?: string; altura?: string;
}) {
  const v = Math.min(100, Math.max(0, pct)), p = Math.min(100, Math.max(v, projetado ?? 0));
  return (
    <div role="meter" aria-label={rotulo} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}
      className={cx("flex gap-[3px]", altura, className)}>
      {Array.from({ length: segmentos }, (_, i) => {
        const ini = (i / segmentos) * 100, larg = 100 / segmentos;
        const cheio = Math.min(1, Math.max(0, (v - ini) / larg)), proj = Math.min(1, Math.max(0, (p - ini) / larg));
        return (
          <span key={i} aria-hidden="true" className="relative min-w-0 flex-1 -skew-x-[18deg] overflow-hidden bg-trava-suave">
            {proj > cheio && <span className="absolute inset-y-0 left-0 opacity-45" style={{ width: `${proj * 100}%`, background: `repeating-linear-gradient(90deg, ${cor} 0 2px, transparent 2px 4px)` }} />}
            {cheio > 0 && <span className="absolute inset-y-0 left-0" style={{ width: `${cheio * 100}%`, background: cor }} />}
          </span>
        );
      })}
    </div>
  );
}
