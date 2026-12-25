/**
 * A matriz vista de frente: um prédio com uma janela por disciplina. Cursos maiores viram
 * prédios mais largos, na mesma escala, então dá para comparar dois de relance.
 */
export function Fachada({ disciplinas, className }: { disciplinas: number; className?: string }) {
  const ANDARES = 8, colunas = Math.max(1, Math.ceil(disciplinas / ANDARES));
  const w = colunas * 7 + 5, h = ANDARES * 7 + 12;
  return (
    <svg viewBox={`-1 -3 176 ${h + 3}`} preserveAspectRatio="xMinYMax meet" aria-hidden="true" className={className} shapeRendering="crispEdges">
      <path d={`M4 0h12v-2h2v4H4z`} style={{ fill: "var(--trava)" }} />
      <path d={`M0 2h${w}v${h - 8}H0z`} style={{ fill: "var(--trava-suave)", stroke: "var(--linha)" }} />
      {Array.from({ length: disciplinas }, (_, i) => {
        const andar = Math.floor(i / colunas), c = i % colunas;
        return <rect key={i} x={4 + c * 7} y={h - 14 - andar * 7} width="4" height="4" style={{ fill: "var(--luz)", stroke: "var(--linha)", strokeWidth: 0.6 }} />;
      })}
      {/* pilotis */}
      <path d={Array.from({ length: Math.ceil(w / 12) + 1 }, (_, i) => `M${Math.min(w - 2, i * 12)} ${h - 6}h2v6h-2z`).join("")} style={{ fill: "var(--trava)" }} />
    </svg>
  );
}
