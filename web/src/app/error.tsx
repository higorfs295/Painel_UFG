"use client";

// Fronteira de erro do App Router: registra a falha (monitoramento opcional) e oferece saída.
import { useEffect } from "react";
import Link from "next/link";
import { Peca } from "@/components/arte/peca";
import { Botao } from "@/components/kit";
import { reportError } from "@/lib/monitoring";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error); }, [error]);
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="max-w-lg">
        <Peca nome="disjuntores" className="h-44 w-auto" />
        <h1 className="mt-6 text-[2.4rem]">Caiu um disjuntor aqui</h1>
        <p className="mt-2 text-tinta2">Esta tela parou por um erro nosso. Seus dados estão salvos no servidor.</p>
        {error.digest && <p className="mt-2 text-sm text-tinta2">Referência para relatar: {error.digest}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <Botao icone="recarregar" onClick={reset}>Tentar de novo</Botao>
          <Botao asChild variante="linha"><Link href="/painel">Voltar ao painel</Link></Botao>
        </div>
      </div>
    </main>
  );
}
