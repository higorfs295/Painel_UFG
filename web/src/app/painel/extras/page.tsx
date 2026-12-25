"use client";

// Extras (RF-08/09): optativas de fora, Núcleo Livre, Atividades Complementares e registros.
// Concluído soma no oficial, em andamento só na projeção, planejado não soma. A categoria é
// reclassificável: um Núcleo Livre pode virar optativa e passar a somar em outro lugar.
import { useState } from "react";
import toast from "react-hot-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, BotaoIcone, Cab, Campo, Carregando, Codigo, Entrada, Falha, Medidor, Selecao, Tabela, Td, Th, Tr, Vazio } from "@/components/kit";
import { Exportar } from "@/components/painel/exportar";
import { keys, useEnrollmentId, useExtras, useProgress } from "@/hooks/use-progress";
import { extras as api } from "@/lib/api/endpoints";
import type { ExtraCategory, ExtraStatus } from "@/lib/api/types";
import { corDaComposicao } from "@/lib/cores";
import { num } from "@/lib/utils";

const CATEGORIA: Record<ExtraCategory, string> = {
  NL: "Núcleo Livre", OPT: "Específico optativo", AC: "Atividade Complementar", NC: "Núcleo Comum", NE: "Núcleo Específico", NONE: "Só registro, não soma",
};
const SITUACAO: Record<ExtraStatus, string> = { PLANNED: "Planejado", IN_PROGRESS: "Em andamento", DONE: "Concluído" };
const opcoes = (o: Record<string, string>) => Object.entries(o).map(([v, r]) => <option key={v} value={v}>{r}</option>);
const VAZIO = { name: "", code: "", hours: 0, category: "NL" as ExtraCategory, status: "DONE" as ExtraStatus };

export default function ExtrasPage() {
  const id = useEnrollmentId();
  const qc = useQueryClient();
  const { data: lista, isError, refetch } = useExtras();
  const { data: prog } = useProgress();
  const [f, setF] = useState(VAZIO);
  const atualizar = () => { qc.invalidateQueries({ queryKey: keys.extras(id!) }); qc.invalidateQueries({ queryKey: keys.progress(id!) }); };

  const criar = useMutation({
    mutationFn: () => api.create(id!, { ...f, code: f.code || undefined }),
    onSuccess: () => { atualizar(); setF(VAZIO); toast.success("Componente adicionado."); },
    onError: () => toast.error("O componente não foi salvo. Confira os campos."),
  });
  const mudar = useMutation({
    mutationFn: (v: { id: string; patch: { status?: ExtraStatus; category?: ExtraCategory } }) => api.update(v.id, v.patch),
    onSuccess: atualizar, onError: () => toast.error("A mudança não foi salva."),
  });
  const remover = useMutation({ mutationFn: (x: string) => api.remove(x), onSuccess: () => { atualizar(); toast.success("Componente removido."); }, onError: () => toast.error("O componente não foi removido.") });

  return (
    <>
      <Cena peca="canteiro" titulo="Componentes extras" descricao="O que você faz além da matriz: Núcleo Livre, optativas de fora, atividades complementares, liga, iniciação científica. É o que faz o ipê florir."
        acoes={<Exportar nome="extras" linhas={lista ?? []} colunas={[
          { header: "Nome", value: (x) => x.name }, { header: "Código", value: (x) => x.code ?? "" }, { header: "CH", value: (x) => x.hours },
          { header: "Categoria", value: (x) => CATEGORIA[x.category] }, { header: "Situação", value: (x) => SITUACAO[x.status] },
        ]} />} />

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Bloco titulo="Adicionar">
          <form className="grid gap-4 sm:grid-cols-6" onSubmit={(e) => { e.preventDefault(); if (f.name.trim().length >= 2) criar.mutate(); }}>
            <Campo rotulo="Nome" className="sm:col-span-6"><Entrada value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} /></Campo>
            <Campo rotulo="Código" className="sm:col-span-2"><Entrada value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="opcional" /></Campo>
            <Campo rotulo="CH" className="sm:col-span-1"><Entrada type="number" min={0} value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) })} /></Campo>
            <Campo rotulo="Situação" className="sm:col-span-3"><Selecao value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ExtraStatus })}>{opcoes(SITUACAO)}</Selecao></Campo>
            <Campo rotulo="Categoria" className="sm:col-span-4" ajuda={f.category === "OPT" ? "A equivalência depende da coordenação." : undefined}>
              <Selecao value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as ExtraCategory })}>{opcoes(CATEGORIA)}</Selecao>
            </Campo>
            <div className="flex items-start sm:col-span-2 sm:justify-end sm:pt-[1.7rem]"><Botao type="submit" icone="mais" carregando={criar.isPending}>Adicionar</Botao></div>
          </form>
        </Bloco>
        <Bloco titulo="Quanto falta">
          {!prog ? <Carregando /> : (
            <ul className="space-y-4">
              {prog.compositions.filter((c) => ["OPT", "NL", "AC"].includes(c.key)).map((c, i) => (
                <li key={c.key}>
                  <div className="flex justify-between gap-3"><span className="font-medium">{c.label}</span><span className="text-tinta2 tabular-nums">{c.hours >= c.required ? "completo" : `faltam ${num(c.required - c.hours)} h`}</span></div>
                  <Medidor className="mt-1.5" rotulo={c.label} pct={c.pct} projetado={prog.projected.compositions.find((x) => x.key === c.key)?.pct} cor={corDaComposicao(c.key, i)} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm text-tinta2">Concluído soma agora. Em andamento entra só na projeção. Planejado não soma.</p>
        </Bloco>
      </div>

      <Bloco className="mt-6" titulo="Cadastrados" corpo="p-0">
        {isError ? <div className="p-5"><Falha tentar={() => refetch()}>Os extras não carregaram.</Falha></div> : !lista ? <Carregando className="h-40" /> : lista.length === 0 ? (
          <Vazio className="px-5" titulo="Nenhum componente ainda">Comece por um certificado ou uma disciplina de Núcleo Livre.</Vazio>
        ) : (
          <Tabela rotulo="Componentes extras">
            <Cab><tr><Th>Nome</Th><Th>Código</Th><Th>Horas</Th><Th>Categoria</Th><Th>Situação</Th><Th className="w-12"><span className="sr-only">Remover</span></Th></tr></Cab>
            <tbody>
              {lista.map((x) => (
                <Tr key={x.id}>
                  <Td className="min-w-48 font-medium">{x.name}</Td>
                  <Td>{x.code ? <Codigo>{x.code}</Codigo> : <span className="text-tinta2">sem código</span>}</Td>
                  <Td className="tabular-nums">{x.hours}</Td>
                  <Td><Selecao aria-label={`Categoria de ${x.name}`} value={x.category} className="w-56" onChange={(e) => mudar.mutate({ id: x.id, patch: { category: e.target.value as ExtraCategory } })}>{opcoes(CATEGORIA)}</Selecao></Td>
                  <Td><Selecao aria-label={`Situação de ${x.name}`} value={x.status} className="w-40" onChange={(e) => mudar.mutate({ id: x.id, patch: { status: e.target.value as ExtraStatus } })}>{opcoes(SITUACAO)}</Selecao></Td>
                  <Td><BotaoIcone icone="lixo" rotulo={`Remover ${x.name}`} variante="liso" tamanho="p" onClick={() => remover.mutate(x.id)} /></Td>
                </Tr>
              ))}
            </tbody>
          </Tabela>
        )}
      </Bloco>
    </>
  );
}
