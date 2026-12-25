import { SITUACAO, TOM, type Situacao } from "@/lib/cores";
import { cx } from "@/lib/utils";

/** O estado de uma disciplina em miniatura: a mesma janela do prédio, vista de frente. */
export function Janelinha({ s, className }: { s: Situacao; className?: string }) {
  const cor = { aprovada: "var(--jan-luz)", cursando: "var(--jan-cursando)", simulada: "var(--jan-simulada)", disponivel: "var(--plano)", co: "var(--co)", bloqueada: "var(--jan-fechada)" }[s];
  return (
    <svg viewBox="0 0 14 16" aria-hidden="true" className={cx("h-4 w-3.5 shrink-0", className)} shapeRendering="crispEdges">
      <rect x="0" y="0" width="14" height="16" style={{ fill: "var(--linha)" }} />
      <rect x="2" y="2" width="10" height="12" style={{ fill: cor }} />
      {s === "aprovada" && <rect x="2" y="2" width="10" height="3" style={{ fill: "var(--jan-luz2)" }} />}
      {s === "cursando" && <rect x="2" y="8" width="10" height="6" style={{ fill: "var(--plano)" }} />}
      {s === "simulada" && <path d="M4 4h2v2h-2zM8 4h2v2h-2zM4 10h2v2h-2zM8 10h2v2h-2zM6 7h2v2h-2z" style={{ fill: "var(--jan-ponto)" }} />}
      {s === "co" && <rect x="6" y="2" width="2" height="12" style={{ fill: "var(--plano)" }} />}
      {s === "bloqueada" && <path d="M2 4h10v2h-10zM2 8h10v2h-10zM2 12h10v2h-10z" style={{ fill: "var(--jan-ripa)" }} />}
    </svg>
  );
}

export function EtiquetaSituacao({ s, className }: { s: Situacao; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap", s === "disponivel" ? "text-tinta" : TOM[SITUACAO[s].tom].texto, className)}>
      <Janelinha s={s} />{SITUACAO[s].rotulo}
    </span>
  );
}
