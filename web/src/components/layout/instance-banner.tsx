"use client";

// Faixa de aviso da instância: escrita pelo admin em Configurações e mostrada no topo das telas
// logadas e das de entrada. Fechar vale só para AQUELA mensagem; texto novo, faixa nova.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Icone, type NomeIcone } from "@/components/kit";
import { instance } from "@/lib/api/endpoints";
import type { Banner } from "@/lib/api/types";
import { TOM, type Tom } from "@/lib/cores";
import { cx } from "@/lib/utils";

const KEY = "painel-faixa-fechada";
const TONS: Record<Banner["tone"], { icone: NomeIcone; tom: Tom }> = {
  info: { icone: "info", tom: "co" }, warning: { icone: "alerta", tom: "aviso" }, success: { icone: "certo", tom: "ok" },
};

/** `preview` desenha uma faixa ainda não salva (Configurações), sem buscar nem permitir fechar. */
export function InstanceBanner({ className, preview }: { className?: string; preview?: Banner }) {
  const { data } = useQuery({ queryKey: ["public-settings"], queryFn: instance.publicSettings, staleTime: 60_000, enabled: !preview });
  const [fechada, setFechada] = useState<string | null>(null);
  useEffect(() => { try { setFechada(localStorage.getItem(KEY)); } catch { /* sem storage */ } }, []);

  const b = preview ?? data?.banner;
  if (!b || (!preview && fechada === b.message)) return null;
  const t = TONS[b.tone] ?? TONS.info;
  return (
    <div role={preview ? undefined : "status"} className={cx("flex items-start gap-3 px-4 py-2.5 sm:px-6 lg:px-8", TOM[t.tom].suave, className)}>
      <Icone nome={t.icone} className="mt-0.5" />
      <p className="min-w-0 flex-1">{b.message}</p>
      {!preview && (
        <button type="button" aria-label="Fechar aviso" className="-m-1 p-1"
          onClick={() => { try { localStorage.setItem(KEY, b.message); } catch { /* ok */ } setFechada(b.message); }}>
          <Icone nome="fechar" />
        </button>
      )}
    </div>
  );
}
