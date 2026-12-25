import { FLORES, GALHOS, PETALAS } from "./ipe-dados";

const FORMA = [
  "M0-8C4-11 9-7 7-3C12-3 12 4 7 5C8 10 1 12-1 7C-5 11-11 7-8 3C-12 1-10-6-5-5C-6-9-2-11 0-8z",
  "M-1-7C3-12 9-8 7-3C11-1 11 5 6 5C5 11-2 10-3 6C-8 9-12 3-8 0C-11-5-6-10-1-7z",
  "M0-9C5-10 8-6 6-2C11 0 9 7 4 6C2 11-5 10-5 5C-10 5-11-2-7-4C-7-9-3-11 0-9z",
];

/**
 * O ipê (sem <svg> próprio: entra numa cena). `flor` vai de 0 (galhos nus, como o ipê de
 * verdade fica antes de florir) a 1 (copa cheia). As flores estão em ordem de abertura.
 */
export function Ipe({ flor, animar = false }: { flor: number; animar?: boolean }) {
  const p = Math.min(1, Math.max(0, flor));
  const abertas = p === 0 ? 0 : Math.max(3, Math.round(FLORES.length * p));
  const caidas = Math.round(PETALAS.length * p * p);
  return (
    <g>
      <ellipse cx="6" cy="5" rx="74" ry="9" style={{ fill: "var(--m-sombra)" }} />
      <path d={GALHOS} style={{ fill: "var(--m-madeira-3)" }} />
      {PETALAS.slice(0, caidas).map(([x, y, r, tom], i) => (
        <ellipse key={i} cx={x} cy={y} rx={r} ry={+(r * 0.45).toFixed(2)} style={{ fill: `var(--m-dest-${tom})` }} />
      ))}
      {FLORES.slice(0, abertas).map(([x, y, r, tom, forma, giro], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${giro}) scale(${(r / 8).toFixed(2)})`}>
          <path d={FORMA[forma]} className={animar ? "flor-abre" : undefined}
            style={{ fill: `var(--m-dest-${tom})`, animationDelay: animar ? `${300 + i * (1400 / abertas)}ms` : undefined }} />
        </g>
      ))}
    </g>
  );
}
