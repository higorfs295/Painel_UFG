"use client";

// Convite individual e importação em lote por CSV. Os dois devolvem o LINK do convite na tela:
// sem SMTP configurado, é assim que ele chega à pessoa (RF-18).
import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Area, Botao, BotaoIcone, Cab, Campo, Codigo, Entrada, Etiqueta, Janela, JanelaFechar, JanelaPainel, Selecao, Tabela, Td, Th, Tr } from "@/components/kit";
import { admin, courses } from "@/lib/api/endpoints";
import type { UserImportResult } from "@/lib/api/types";
import { parseCSV, rowsToUsers } from "@/lib/csv-parse";

export function LinkDeConvite({ link, emailed }: { link: string; emailed: boolean }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = () => navigator.clipboard.writeText(link).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1500); }).catch(() => toast.error("O navegador não deixou copiar. Selecione o link e copie."));
  return (
    <div className="bg-ok-suave px-4 py-3">
      <p className="font-medium text-ok-texto">{emailed ? "O convite foi por e-mail. Se precisar, o link é este:" : "O servidor não tem e-mail configurado. Mande este link para a pessoa:"}</p>
      <div className="mt-2 flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate bg-plano px-3 py-2 text-sm select-all">{link}</span>
        <BotaoIcone variante="linha" icone={copiado ? "certo" : "copiar"} rotulo={copiado ? "Copiado" : "Copiar link"} onClick={copiar} />
      </div>
    </div>
  );
}

const VAZIO = { name: "", email: "", role: "USER" as "USER" | "ADMIN", courseSlug: "" };

export function JanelaConvidar({ aberta, onAberta }: { aberta: boolean; onAberta: (v: boolean) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState(VAZIO);
  const [feito, setFeito] = useState<{ link: string; emailed: boolean; name: string } | null>(null);
  const { data: lista } = useQuery({ queryKey: ["courses"], queryFn: courses.list, enabled: aberta });
  const criar = useMutation({
    mutationFn: () => admin.createUser({ ...f, courseSlug: f.courseSlug || undefined }),
    onSuccess: (r) => {
      setFeito({ ...r.invite, name: r.user.name });
      setF(VAZIO);
      qc.invalidateQueries({ queryKey: ["admin-users"] });
      qc.invalidateQueries({ queryKey: ["admin-analytics"] });
    },
    onError: (e) => toast.error(e instanceof Error && /409|cadastrado/.test(e.message) ? "Esse e-mail já tem conta." : "A conta não foi criada. Confira o e-mail e tente de novo."),
  });
  return (
    <Janela open={aberta} onOpenChange={(v) => { onAberta(v); if (!v) setFeito(null); }}>
      <JanelaPainel titulo={feito ? `Conta de ${feito.name} criada` : "Convidar usuário"} descricao={feito ? undefined : "A conta nasce sem senha. A pessoa cria a dela pelo link do convite."}
        rodape={feito ? <><Botao variante="linha" onClick={() => setFeito(null)}>Convidar outra pessoa</Botao><JanelaFechar asChild><Botao>Concluir</Botao></JanelaFechar></>
          : <><JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar><Botao type="submit" form="convite" carregando={criar.isPending}>Criar e convidar</Botao></>}>
        {feito ? <LinkDeConvite link={feito.link} emailed={feito.emailed} /> : (
          <form id="convite" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); criar.mutate(); }}>
            <Campo rotulo="Nome" className="sm:col-span-2"><Entrada required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Campo>
            <Campo rotulo="E-mail" className="sm:col-span-2"><Entrada type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Campo>
            <Campo rotulo="Papel"><Selecao value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as "USER" | "ADMIN" })}><option value="USER">Aluno</option><option value="ADMIN">Administrador</option></Selecao></Campo>
            <Campo rotulo="Curso inicial"><Selecao value={f.courseSlug} onChange={(e) => setF({ ...f, courseSlug: e.target.value })}><option value="">a pessoa escolhe</option>{lista?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Selecao></Campo>
          </form>
        )}
      </JanelaPainel>
    </Janela>
  );
}

const EXEMPLO = "nome;email;curso\nMaria Souza;maria@discente.ufg.br;engcomp-2021\nJoão Lima;joao@discente.ufg.br;";
const contas = (n: number) => (n === 1 ? "1 conta" : `${n} contas`);

export function JanelaImportarPessoas({ aberta, onAberta }: { aberta: boolean; onAberta: (v: boolean) => void }) {
  const qc = useQueryClient();
  const [texto, setTexto] = useState("");
  const [res, setRes] = useState<UserImportResult | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const linhas = useMemo(() => rowsToUsers(parseCSV(texto)), [texto]);
  const boas = linhas.filter((l) => !l.error);
  const enviar = useMutation({
    mutationFn: () => admin.importUsers(boas.map(({ name, email, courseSlug, role }) => ({ name, email, role, ...(courseSlug ? { courseSlug } : {}) }))),
    onSuccess: (r) => { setRes(r); qc.invalidateQueries({ queryKey: ["admin-users"] }); qc.invalidateQueries({ queryKey: ["admin-analytics"] }); },
    onError: () => toast.error("A importação falhou. Confira a lista de usuários antes de tentar de novo."),
  });
  const links = res?.results.filter((r) => r.invite).map((r) => `${r.email};${r.invite!.link}`).join("\n") ?? "";
  const deTipo = (s: string) => res?.results.filter((r) => r.status === s).length ?? 0;

  return (
    <Janela open={aberta} onOpenChange={(v) => { onAberta(v); if (!v) { setRes(null); setTexto(""); } }}>
      <JanelaPainel largura="max-w-3xl" titulo="Importar usuários de uma planilha"
        descricao={res ? undefined : <>Uma pessoa por linha, nesta ordem: nome, e-mail, curso e papel. Curso e papel podem ficar vazios. Vão no máximo 200 linhas por vez, e cada conta recebe um convite.</>}
        rodape={res ? <>{links && <Botao variante="linha" icone="copiar" onClick={() => navigator.clipboard.writeText(links).then(() => toast.success("Links copiados, um por linha."))}>Copiar todos os links</Botao>}<JanelaFechar asChild><Botao>Concluir</Botao></JanelaFechar></>
          : <><JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar><Botao disabled={!boas.length || boas.length > 200} carregando={enviar.isPending} onClick={() => enviar.mutate()}>{boas.length ? `Importar ${contas(boas.length)}` : "Importar"}</Botao></>}>
        {res ? (
          <>
            <p className="flex flex-wrap gap-2"><Etiqueta tom="ok" icone="certo">{contas(res.created)} criadas</Etiqueta>{deTipo("exists") > 0 && <Etiqueta tom="aviso" icone="info">{deTipo("exists")} já existiam</Etiqueta>}{deTipo("error") > 0 && <Etiqueta tom="perigo" icone="alerta">{deTipo("error")} com erro</Etiqueta>}</p>
            <ul className="mt-4 divide-y divide-linha2 border-y border-linha2">
              {res.results.map((r) => (
                <li key={r.row} className="flex items-center gap-3 py-2"><span className="w-8 text-sm text-tinta2 tabular-nums">{r.row}</span><span className="min-w-0 flex-1 truncate">{r.email || "sem e-mail"}</span>
                  <Etiqueta tom={r.status === "created" ? "ok" : r.status === "exists" ? "aviso" : "perigo"}>{r.status === "created" ? (r.invite?.emailed ? "convite enviado" : "criada") : r.status === "exists" ? "já existia" : r.error ?? "erro"}</Etiqueta></li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <input ref={arquivo} type="file" accept=".csv,text/csv,text/plain" className="hidden" aria-label="Arquivo CSV" onChange={(e) => { const a = e.target.files?.[0]; if (a) void a.text().then(setTexto); e.target.value = ""; }} />
              <Botao variante="linha" icone="subir" onClick={() => arquivo.current?.click()}>Escolher arquivo</Botao>
              <Botao variante="liso" onClick={() => setTexto(EXEMPLO)}>Preencher com um exemplo</Botao>
            </div>
            <Campo rotulo="Ou cole as linhas aqui" className="mt-4"><Area rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={EXEMPLO} spellCheck={false} /></Campo>
            {linhas.length > 0 && (
              <div className="mt-4 max-h-64 overflow-y-auto border-[1.5px] border-linha">
                <Tabela rotulo="Prévia da importação" className="text-sm">
                  <Cab className="sticky top-0"><tr><Th>Linha</Th><Th>Nome</Th><Th>E-mail</Th><Th>Curso</Th><Th>Situação</Th></tr></Cab>
                  <tbody>{linhas.map((l) => (
                    <Tr key={l.line}><Td className="text-tinta2 tabular-nums">{l.line}</Td><Td>{l.name || "vazio"}{l.role === "ADMIN" && <Etiqueta tom="simulada" className="ml-2">Administrador</Etiqueta>}</Td><Td>{l.email || "vazio"}</Td><Td>{l.courseSlug ? <Codigo>{l.courseSlug}</Codigo> : <span className="text-tinta2">nenhum</span>}</Td>
                      <Td>{l.error ? <Etiqueta tom="perigo">{l.error}</Etiqueta> : <Etiqueta tom="ok">pronta</Etiqueta>}</Td></Tr>
                  ))}</tbody>
                </Tabela>
              </div>
            )}
          </>
        )}
      </JanelaPainel>
    </Janela>
  );
}
