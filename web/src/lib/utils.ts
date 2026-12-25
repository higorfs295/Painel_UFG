import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Junta classes condicionais e resolve conflitos do Tailwind (a última vence).
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Formata número no padrão pt-BR (separador de milhar). */
export const num = (n: number) => n.toLocaleString("pt-BR");

/** Nota/decimal em pt-BR; devolve travessão quando não há valor. */
export const dec = (n: number | null | undefined, digits = 2) =>
  n === null || n === undefined ? "—" : n.toFixed(digits).replace(".", ",");

/** Iniciais para avatares (no máximo duas). */
export const initials = (name: string | undefined) =>
  (name ?? "?").split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

export const fmtDate = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit", month: "short", year: "numeric",
});

/** Apelido curto de `cn`, usado nos componentes do kit. */
export const cx = cn;

/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias" — e a data, depois de uma semana. */
export function timeAgo(iso: string | Date, now = Date.now()) {
  const t = typeof iso === "string" ? new Date(iso).getTime() : iso.getTime();
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return "agora";
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.round(h / 24);
  if (d === 1) return "ontem";
  if (d < 7) return `há ${d} dias`;
  return fmtDate.format(new Date(t));
}
