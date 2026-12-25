"use client";

// Importar matriz (RF-13): arquivo ou JSON colado → PRÉVIA (o servidor valida e compara com o
// que existe, sem gravar) → importar. A prévia mostra o que entra, o que muda, o que o arquivo
// deixou de fora e os requisitos que apontam para lugar nenhum.
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Area, Botao, Campo, Codigo, Etiqueta, Icone, Janela, JanelaFechar, JanelaPainel, Numero } from "@/components/kit";
import { courses } from "@/lib/api/endpoints";
import type { ImportPreview } from "@/lib/api/types";
import { cx } from "@/lib/utils";

export function JanelaImportarMatriz({ aberta, onAberta }: { aberta: boolean; onAberta: (v: boolean) => void }) {
  const qc = useQueryClient();
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [previa, setPrevia] = useState<ImportPreview | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);

  const conferir = useMutation({ mutationFn: (m: unknown) => courses.previewImport(m), onSuccess: setPrevia, onError: () => toast.error("A matriz não foi conferida. Tente de novo.") });
  const importar = useMutation({
    mutationFn: (m: unknown) => courses.import(m),
    onSuccess: (r) => {
      toast.success(`Matriz ${r.slug} importada, com ${r.subjects} disciplinas.`);
      for (const k of [["courses"], ["course", r.slug], ["admin-analytics"]]) qc.invalidateQueries({ queryKey: k });
      onAberta(false); setTexto(""); setPrevia(null);
    },
    onError: () => toast.error("A importação falhou. Nada foi alterado."),
  });
  const mudar = (t: string) => { setTexto(t); setPrevia(null); setErro(""); };
  const carregar = (f: File) => void f.text().then(mudar);
  function com(fn: (m: unknown) => void) {
    try { const m: unknown = JSON.parse(texto); setErro(""); fn(m); } catch (e) { setErro(`Isto não é um JSON válido: ${e instanceof Error ? e.message : "erro de leitura"}`); }
  }

  return (
    <Janela open={aberta} onOpenChange={(v) => { onAberta(v); if (!v) setPrevia(null); }}>
      <JanelaPainel largura="max-w-2xl" titulo="Importar matriz" descricao="Um arquivo JSON no formato da pasta matrizes do projeto. Se o curso já existir, a matriz é atualizada e o progresso dos alunos fica."
        rodape={<><JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar>{previa?.valid
          ? <Botao icone="subir" carregando={importar.isPending} onClick={() => com((m) => importar.mutate(m))}>Importar agora</Botao>
          : <Botao disabled={!texto.trim()} carregando={conferir.isPending} onClick={() => com((m) => conferir.mutate(m))}>Conferir antes</Botao>}</>}>
        <div onDragOver={(e) => { e.preventDefault(); setArrastando(true); }} onDragLeave={() => setArrastando(false)}
          onDrop={(e) => { e.preventDefault(); setArrastando(false); const f = e.dataTransfer.files[0]; if (f) carregar(f); }}
          className={cx("flex flex-wrap items-center gap-4 border-2 border-dashed px-5 py-5", arrastando ? "border-destaque-texto bg-destaque-suave" : "border-trava")}>
          <Icone nome="script" className="size-8 text-tinta2" />
          <p className="min-w-40 flex-1">{arrastando ? "Pode soltar" : "Arraste o arquivo .json para cá"}</p>
          <input ref={arquivo} type="file" accept=".json,application/json" className="hidden" aria-label="Arquivo da matriz" onChange={(e) => { const f = e.target.files?.[0]; if (f) carregar(f); e.target.value = ""; }} />
          <Botao variante="linha" onClick={() => arquivo.current?.click()}>Escolher arquivo</Botao>
        </div>
        <Campo rotulo="Ou cole o conteúdo" className="mt-4" erro={erro || undefined}><Area rows={previa?.valid ? 3 : 7} value={texto} onChange={(e) => mudar(e.target.value)} spellCheck={false} placeholder='{ "course": { "slug": "engcomp-2021", "name": "…" }, … }' /></Campo>

        {previa && !previa.valid && (
          <div role="alert" className="mt-4 bg-perigo-suave px-4 py-3 text-perigo-texto">
            <p className="flex items-center gap-2 font-semibold"><Icone nome="alerta" />A matriz tem {previa.errors.length === 1 ? "um erro" : `${previa.errors.length} erros`}</p>
            <ul className="mt-2 space-y-1">{previa.errors.map((e, i) => <li key={i}><b>{e.path || "arquivo"}</b>: {e.message}</li>)}</ul>
          </div>
        )}
        {previa?.valid && (
          <div className="mt-5">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="font-placa text-lg font-semibold">{previa.name}</b><Codigo>{previa.slug}</Codigo><Etiqueta tom={previa.exists ? "co" : "ok"}>{previa.exists ? "atualiza um curso que já existe" : "curso novo"}</Etiqueta></p>
            <div className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-4">
              <Numero valor={previa.counts.subjects} rotulo="disciplinas" /><Numero valor={previa.counts.requirements} rotulo="núcleos" /><Numero valor={previa.counts.milestones} rotulo="marcos de horas" /><Numero valor={previa.counts.requisites} rotulo="requisitos" />
            </div>
            {previa.exists && <p className="mt-4">Em relação ao que está no ar: <b>{previa.added.length}</b> novas, <b>{previa.changed.length}</b> alteradas e <b>{previa.missing.length}</b> que não estão neste arquivo.</p>}
            {(previa.warnings.length > 0 || previa.orphans.length > 0) && (
              <div className="mt-4 bg-aviso-suave px-4 py-3 text-aviso-texto">
                <p className="flex items-center gap-2 font-semibold"><Icone nome="alerta" />Vale conferir antes de importar</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {previa.warnings.map((w) => <li key={w}>{w}</li>)}
                  {previa.orphans.length > 0 && <li>{previa.orphans.length === 1 ? "Um requisito aponta" : `${previa.orphans.length} requisitos apontam`} para algo que não existe e {previa.orphans.length === 1 ? "será ignorado" : "serão ignorados"}. O primeiro: disciplina {previa.orphans[0]!.seq} pede {String(previa.orphans[0]!.ref)}.</li>}
                </ul>
              </div>
            )}
          </div>
        )}
      </JanelaPainel>
    </Janela>
  );
}
