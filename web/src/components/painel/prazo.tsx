// Prazos como linhas de alarme de uma sala de controle: a prioridade tem FORMA além de cor
// (triângulo = vencido, losango = até 3 dias, quadrado = até 10, círculo = com folga).
import { cx } from "@/lib/utils";
import { TOM, type Tom } from "@/lib/cores";

export type Urgencia = "vencido" | "ja" | "breve" | "folga";
const SINAL: Record<Urgencia, { tom: Tom; d: string; diz: string }> = {
  vencido: { tom: "perigo", d: "M10 1 19 18H1z", diz: "vencido" },
  ja: { tom: "aviso", d: "M10 0l10 10-10 10L0 10z", diz: "urgente" },
  breve: { tom: "co", d: "M2 2h16v16H2z", diz: "em breve" },
  folga: { tom: "trava", d: "M10 1.5a8.5 8.5 0 1 0 .01 0z", diz: "com folga" },
};

/** Dias de calendário até a data (hoje = 0, ontem = -1), no fuso da pessoa. */
export function diasAte(iso: string, agora = new Date()) {
  const d = new Date(iso);
  return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() - new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime()) / 86_400_000);
}
export const urgencia = (dias: number): Urgencia => (dias < 0 ? "vencido" : dias <= 3 ? "ja" : dias <= 10 ? "breve" : "folga");
export const quando = (dias: number) =>
  dias === 0 ? "hoje" : dias === 1 ? "amanhã" : dias === -1 ? "ontem" : dias < 0 ? `há ${-dias} dias` : `em ${dias} dias`;

export function Sinal({ u, className }: { u: Urgencia; className?: string }) {
  const s = SINAL[u];
  return <svg viewBox="0 0 20 20" role="img" aria-label={s.diz} className={cx("size-4 shrink-0", TOM[s.tom].texto, className)}><path d={s.d} fill="currentColor" /></svg>;
}
