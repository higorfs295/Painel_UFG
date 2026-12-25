"use client";

import { Botao, type BotaoProps } from "@/components/kit";
import { downloadCSV, type Column } from "@/lib/csv";

/** Baixa as linhas que estão na tela (já filtradas) em CSV. */
export function Exportar<T>({ nome, linhas, colunas, ...p }: { nome: string; linhas: T[]; colunas: Column<T>[] } & Omit<BotaoProps, "onClick">) {
  return <Botao variante="linha" tamanho="p" icone="baixar" disabled={linhas.length === 0} onClick={() => downloadCSV(nome, linhas, colunas)} {...p}>Baixar CSV</Botao>;
}
