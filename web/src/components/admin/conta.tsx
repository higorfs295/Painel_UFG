"use client";

// Gaveta de uma conta: cadastro, cursos, acesso e atividade. Só dados de CONTA; progresso e
// notas do aluno não aparecem aqui (decisão de privacidade do projeto).
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Aba, AbaConteudo, Abas, AbasLista, Barras, Botao, Campo, Carregando, Codigo, Entrada, Etiqueta, GavetaPainel, Iniciais, Janela, Selecao } from "@/components/kit";
import { admin, courses } from "@/lib/api/endpoints";
import type { AdminUser, Shift } from "@/lib/api/types";
import { fmtDate, timeAgo } from "@/lib/utils";
import { LinkDeConvite } from "./convites";
import { Registro } from "./registro";

const TURNOS: Shift[] = ["matutino", "vespertino", "noturno", "integral"];

export function GavetaDaConta({ conta: u, meuId, onFechar, onRemover }: { conta: AdminUser | null; meuId: string | undefined; onFechar: () => void; onRemover: (u: AdminUser) => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: "", matricula: "", shift: "", role: "USER" as "USER" | "ADMIN" });
  const [curso, setCurso] = useState("");
  const [link, setLink] = useState<{ link: string; emailed: boolean } | null>(null);
  useEffect(() => {
    if (u) setF({ name: u.name, matricula: u.matricula ?? "", shift: u.shift ?? "", role: u.role });
  }, [u]);
  // o link é da conta aberta: trocar de conta o apaga; atualizar a lista, não
  useEffect(() => setLink(null), [u?.id]);

  const { data: lista } = useQuery({ queryKey: ["courses"], queryFn: courses.list, enabled: !!u });
  const atividade = useQuery({ queryKey: ["audit-user", u?.id], queryFn: () => admin.audit({ userId: u!.id, limit: 25 }), enabled: !!u });
  const atualizar = () => { qc.invalidateQueries({ queryKey: ["admin-users"] }); qc.invalidateQueries({ queryKey: ["admin-analytics"] }); };
  const falhou = (msg: string) => () => { toast.error(msg); };

  const salvar = useMutation({
    mutationFn: () => admin.patchUser(u!.id, { name: f.name, matricula: f.matricula.trim() || null, shift: (f.shift || null) as Shift | null, ...(f.role !== u!.role ? { role: f.role } : {}) }),
    onSuccess: () => { atualizar(); toast.success("Cadastro salvo."); }, onError: falhou("O cadastro não foi salvo. Confira o nome e tente de novo."),
  });
  const matricular = useMutation({ mutationFn: (slug: string) => admin.enrollUser(u!.id, slug), onSuccess: () => { atualizar(); setCurso(""); toast.success("Matrícula criada."); }, onError: falhou("A matrícula não foi criada.") });
  const desmatricular = useMutation({ mutationFn: (id: string) => admin.unenrollUser(u!.id, id), onSuccess: () => { atualizar(); toast.success("Matrícula removida."); }, onError: falhou("A matrícula não foi removida.") });
  const convidar = useMutation({ mutationFn: () => admin.reinvite(u!.id), onSuccess: (r) => setLink(r.invite), onError: falhou("O link não foi gerado.") });
  const encerrar = useMutation({ mutationFn: () => admin.revokeSessions(u!.id), onSuccess: (r) => { atualizar(); toast.success(r.revoked === 1 ? "Uma sessão encerrada." : `${r.revoked} sessões encerradas.`); }, onError: falhou("As sessões não foram encerradas.") });

  const eu = u?.id === meuId;
  return (
    <Janela open={!!u} onOpenChange={(v) => { if (!v) onFechar(); }}>
      {u && (
        <GavetaPainel className="max-w-xl" titulo={u.name} subtitulo={u.email}>
          <div className="flex items-center gap-4">
            <Iniciais nome={u.name} className="size-16 text-2xl" />
            <div className="flex flex-wrap gap-2">
              <Etiqueta tom={u.role === "ADMIN" ? "simulada" : "neutro"}>{u.role === "ADMIN" ? "Administrador" : "Aluno"}</Etiqueta>
              {u.active ? <Etiqueta tom="ok" icone="certo">Ativo</Etiqueta> : <Etiqueta tom="aviso" icone="carta">Convite pendente</Etiqueta>}
              {eu && <Etiqueta tom="destaque">Você</Etiqueta>}
            </div>
            <Barras texto={u.email} className="ml-auto hidden h-10 w-28 sm:block" />
          </div>

          <Abas defaultValue="cadastro" className="mt-5">
            <AbasLista aria-label="Seções da conta">
              <Aba value="cadastro">Cadastro</Aba><Aba value="cursos">Cursos</Aba><Aba value="acesso">Acesso</Aba><Aba value="atividade">Atividade</Aba>
            </AbasLista>

            <AbaConteudo value="cadastro">
              <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
                <Campo rotulo="Nome" className="sm:col-span-2"><Entrada required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Campo>
                <Campo rotulo="Nº de matrícula"><Entrada value={f.matricula} onChange={(e) => setF({ ...f, matricula: e.target.value })} /></Campo>
                <Campo rotulo="Turno"><Selecao value={f.shift} onChange={(e) => setF({ ...f, shift: e.target.value })}><option value="">não informado</option>{TURNOS.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}</Selecao></Campo>
                <Campo rotulo="Papel" className="sm:col-span-2" ajuda={eu ? "Você não pode tirar o seu próprio papel de administrador." : undefined}><Selecao value={f.role} disabled={eu} onChange={(e) => setF({ ...f, role: e.target.value as "USER" | "ADMIN" })}><option value="USER">Aluno</option><option value="ADMIN">Administrador</option></Selecao></Campo>
                <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
                  <Botao type="submit" icone="salvar" carregando={salvar.isPending}>Salvar cadastro</Botao>
                  <Botao variante="liso" icone="pessoa-x" className="text-perigo-texto" disabled={eu} onClick={() => onRemover(u)}>Remover conta</Botao>
                </div>
              </form>
            </AbaConteudo>

            <AbaConteudo value="cursos">
              {u.courses.length === 0 ? <p className="text-tinta2">Esta conta não está em nenhum curso.</p> : (
                <ul className="divide-y divide-linha2 border-y border-linha2">
                  {u.courses.map((c) => (
                    <li key={c.enrollmentId} className="flex items-center gap-3 py-3"><span className="min-w-0 flex-1 leading-tight">{c.name}<Codigo className="block">{c.slug}</Codigo></span>
                      <Botao variante="liso" tamanho="p" className="text-perigo-texto" disabled={desmatricular.isPending} onClick={() => desmatricular.mutate(c.enrollmentId)} aria-label={`Desmatricular de ${c.slug}`}>Desmatricular</Botao></li>
                  ))}
                </ul>
              )}
              {u.courses.length > 0 && <p className="mt-2 text-sm text-tinta2">Desmatricular apaga, junto, o progresso do aluno naquele curso.</p>}
              <div className="mt-5 flex items-end gap-2">
                <Campo rotulo="Matricular em" className="flex-1"><Selecao value={curso} onChange={(e) => setCurso(e.target.value)}><option value="">escolha um curso</option>{lista?.filter((c) => !u.courses.some((x) => x.slug === c.slug)).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Selecao></Campo>
                <Botao disabled={!curso} carregando={matricular.isPending} onClick={() => matricular.mutate(curso)}>Matricular</Botao>
              </div>
            </AbaConteudo>

            <AbaConteudo value="acesso">
              <dl className="divide-y divide-linha2 border-y border-linha2 [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:py-2.5 [&_dd]:font-medium [&_dt]:text-tinta2">
                <div><dt>Conta criada em</dt><dd>{fmtDate.format(new Date(u.createdAt))}</dd></div>
                <div><dt>Último login</dt><dd>{u.lastLoginAt ? timeAgo(u.lastLoginAt) : "nunca entrou"}</dd></div>
                <div><dt>Sessões abertas</dt><dd className="tabular-nums">{u.sessions}</dd></div>
                <div><dt>Senha</dt><dd>{u.active ? "definida" : "esperando o convite"}</dd></div>
              </dl>
              <div className="mt-5 flex flex-wrap gap-2">
                <Botao variante="linha" icone="enviar" carregando={convidar.isPending} onClick={() => convidar.mutate()}>{u.active ? "Gerar link de nova senha" : "Reenviar convite"}</Botao>
                <Botao variante="linha" icone="sair" disabled={eu || u.sessions === 0} carregando={encerrar.isPending} onClick={() => encerrar.mutate()}>Encerrar sessões</Botao>
              </div>
              {link && <div className="mt-4"><LinkDeConvite link={link.link} emailed={link.emailed} /></div>}
              {eu && <p className="mt-3 text-sm text-tinta2">As suas sessões você encerra em Ajustes, na aba Segurança.</p>}
            </AbaConteudo>

            <AbaConteudo value="atividade">
              {atividade.isLoading ? <Carregando className="h-40" /> : !atividade.data?.entries.length ? <p className="text-tinta2">Nenhuma ação registrada desta conta.</p>
                : <ol className="divide-y divide-linha2">{atividade.data.entries.map((e) => <Registro key={e.id} e={e} quem={false} />)}</ol>}
            </AbaConteudo>
          </Abas>
        </GavetaPainel>
      )}
    </Janela>
  );
}
