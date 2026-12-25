"use client";

// Ajustes > Aparência: cor de destaque e pele do trilho. A escolha vale na hora (o <html>
// troca de data-accent/data-sidebar) e é salva na conta, como o tema.
import toast from "react-hot-toast";
import { Botao, Etiqueta, Icone, Losangos, Medidor } from "@/components/kit";
import { me } from "@/lib/api/endpoints";
import type { Accent, SidebarStyle } from "@/lib/api/types";
import { ACCENTS, SIDEBARS, applyAppearance, useAppearance } from "@/lib/appearance";
import { useAuth } from "@/lib/auth-store";
import { reportError } from "@/lib/monitoring";
import { cx } from "@/lib/utils";

function useSalvar() {
  const patchUser = useAuth((s) => s.patchUser);
  return (patch: { accent?: Accent; sidebar?: SidebarStyle }) => {
    applyAppearance(patch);
    patchUser(patch);
    me.updateSettings(patch).then(() => toast.success("Aparência salva na sua conta.")).catch((e) => {
      reportError(e);
      toast.error("Não salvou na conta. Por enquanto, a escolha vale só neste navegador.");
    });
  };
}

/** Uma flor de ipê vista de frente: cinco pétalas iguais em volta do miolo. */
function Flor({ cor }: { cor: string }) {
  return (
    <svg viewBox="-20 -20 40 40" aria-hidden="true" className="size-12">
      {[0, 72, 144, 216, 288].map((g) => <path key={g} transform={`rotate(${g})`} d="M0-3C-9-6-10-17-4-18-2-18.5-1-17 0-15.5 1-17 2-18.5 4-18 10-17 9-6 0-3z" style={{ fill: cor, stroke: "var(--linha)" }} strokeWidth="1.2" />)}
      <circle r="3.6" fill="#7a4a12" />
    </svg>
  );
}

export function AccentPicker() {
  const { accent } = useAppearance();
  const salvar = useSalvar();
  return (
    <div role="radiogroup" aria-label="Cor de destaque" className="flex flex-wrap gap-2">
      {ACCENTS.map((a) => {
        const atual = accent === a.value;
        return (
          <button key={a.value} type="button" role="radio" aria-checked={atual} aria-label={a.label} onClick={() => salvar({ accent: a.value })}
            className={cx("chanfro flex w-22 flex-col items-center gap-1.5 border-[1.5px] px-2 pt-3 pb-2 font-medium transition-colors", atual ? "border-linha bg-destaque-suave" : "border-transparent hover:bg-plano2")}>
            <Flor cor={a.amostra} />
            <span className="flex items-center gap-1">{atual && <Icone nome="certo" className="size-4" />}{a.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Miniatura do trilho, pintada com as mesmas variáveis do trilho de verdade. */
function Miniatura({ pele }: { pele: SidebarStyle }) {
  const clara = pele === "light" ? { "--trilho": "var(--plano)", "--trilho-tinta": "var(--tinta2)", "--trilho-ativo": "var(--destaque)", "--trilho-linha": "var(--linha)" } as React.CSSProperties : undefined;
  return (
    <span aria-hidden="true" data-sidebar={pele} style={clara} className="flex h-14 w-20 shrink-0 border-[1.5px] border-linha bg-fundo">
      <span className="flex w-5 flex-col items-center gap-1 border-r-[1.5px] border-(--trilho-linha) bg-(--trilho) py-1.5">
        <i className="h-2 w-3.5 bg-(--trilho-ativo)" /><i className="h-1 w-2.5 bg-(--trilho-tinta)" /><i className="h-1 w-2.5 bg-(--trilho-tinta)" /><i className="h-1 w-2.5 bg-(--trilho-tinta)" />
      </span>
      <span className="flex-1 space-y-1 p-1.5"><i className="block h-4 bg-plano" /><i className="block h-1.5 w-2/3 bg-linha2" /><i className="block h-1.5 bg-linha2" /></span>
    </span>
  );
}

export function SidebarPicker() {
  const { sidebar } = useAppearance();
  const salvar = useSalvar();
  return <Losangos rotulo="Barra lateral" valor={sidebar} onChange={(v) => salvar({ sidebar: v })} opcoes={SIDEBARS.map((s) => ({ v: s.value, rotulo: s.label, dica: s.hint, antes: <Miniatura pele={s.value} /> }))} />;
}

/** O que muda com o destaque, ao vivo. */
export function AppearancePreview() {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-linha2 pt-5">
      <Botao>Botão principal</Botao>
      <Botao variante="linha">Secundário</Botao>
      <Etiqueta tom="destaque">Etiqueta</Etiqueta>
      <a href="#aparencia" className="text-destaque-texto hover:underline">Um link</a>
      <Medidor rotulo="Exemplo de medidor" pct={62} className="min-w-48 flex-1" />
    </div>
  );
}
