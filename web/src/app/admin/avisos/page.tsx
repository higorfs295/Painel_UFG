"use client";

// Avisos (RF-24): comunicados por público e por curso, com agendamento e validade. A lista mostra
// o que está no ar, o que vai entrar e o que já saiu; o formulário mostra como o aluno vai ler.
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Cena } from "@/components/arte/cena";
import { Area, Bloco, Botao, Campo, Carregando, Entrada, Etiqueta, Falha, Filtros, Icone, Interruptor, Janela, JanelaFechar, JanelaPainel, Selecao, Vazio, type NomeIcone } from "@/components/kit";
import { announcements, courses, type AnnouncementInput } from "@/lib/api/endpoints";
import type { Announcement, Audience } from "@/lib/api/types";
import { PUBLICO, type Tom } from "@/lib/cores";
import { cx, timeAgo } from "@/lib/utils";

const ESTADO: Record<Announcement["status"], { rotulo: string; tom: Tom; icone: NomeIcone }> = {
  live: { rotulo: "No ar", tom: "ok", icone: "certo" }, scheduled: { rotulo: "Agendado", tom: "co", icone: "relogio" }, expired: { rotulo: "Já saiu", tom: "neutro", icone: "ampulheta" },
};
const FILTROS = [{ v: "todos", rotulo: "Todos" }, { v: "live", rotulo: "No ar" }, { v: "scheduled", rotulo: "Agendados" }, { v: "expired", rotulo: "Já saíram" }] as const;
const dt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const quando = (s: string) => dt.format(new Date(s)).replace(".", "");

/** "2026-11-02T10:30" (o formato do input datetime-local) no fuso do navegador. */
function paraInput(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
const VAZIO = { title: "", body: "", audience: "ALL" as Audience, pinned: false, courseSlug: "", publishAt: "", expiresAt: "" };

export default function AdminAvisosPage() {
  return <Suspense fallback={<Carregando className="h-96" />}><Avisos /></Suspense>;
}

function Avisos() {
  const qc = useQueryClient();
  const params = useSearchParams();
  const [aberta, setAberta] = useState(false);
  const [editando, setEditando] = useState<Announcement | null>(null);
  const [f, setF] = useState(VAZIO);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["v"]>("todos");
  const novo = () => { setEditando(null); setF(VAZIO); setAberta(true); };
  useEffect(() => { if (params.get("novo")) novo(); }, [params]);

  const { data: todos, isError, refetch } = useQuery({ queryKey: ["admin-announcements"], queryFn: announcements.listAll });
  const { data: lista } = useQuery({ queryKey: ["courses"], queryFn: courses.list });
  const atualizar = () => { for (const k of [["admin-announcements"], ["announcements"], ["admin-analytics"]]) qc.invalidateQueries({ queryKey: k }); };

  const salvar = useMutation({
    mutationFn: () => {
      const d: AnnouncementInput = {
        title: f.title.trim(), body: f.body.trim(), audience: f.audience, pinned: f.pinned, courseSlug: f.courseSlug || null,
        ...(f.publishAt ? { publishAt: new Date(f.publishAt).toISOString() } : {}), expiresAt: f.expiresAt ? new Date(f.expiresAt).toISOString() : null,
      };
      return editando ? announcements.update(editando.id, d) : announcements.create(d);
    },
    onSuccess: (a) => { atualizar(); setAberta(false); toast.success(a.status === "scheduled" ? "Aviso agendado." : editando ? "Aviso salvo." : "Aviso publicado."); },
    onError: () => toast.error("O aviso não foi salvo. A data de saída precisa vir depois da de entrada."),
  });
  const remover = useMutation({ mutationFn: (id: string) => announcements.remove(id), onSuccess: () => { atualizar(); toast.success("Aviso removido."); }, onError: () => toast.error("O aviso não foi removido.") });
  const fixar = useMutation({ mutationFn: (a: Announcement) => announcements.update(a.id, { pinned: !a.pinned }), onSuccess: atualizar, onError: () => toast.error("O aviso não foi alterado.") });
  function editar(a: Announcement) {
    setEditando(a);
    setF({ title: a.title, body: a.body, audience: a.audience, pinned: a.pinned, courseSlug: a.course?.slug ?? "", publishAt: paraInput(a.publishAt), expiresAt: paraInput(a.expiresAt) });
    setAberta(true);
  }
  const n = (s: (typeof FILTROS)[number]["v"]) => todos?.filter((a) => s === "todos" || a.status === s).length;
  const visiveis = (todos ?? []).filter((a) => filtro === "todos" || a.status === filtro);

  return (
    <>
      <Cena peca="altofalante" titulo="Avisos" descricao="Fale com todos, só com os alunos, só com a administração ou com um curso. Dá para agendar a entrada e a saída." acoes={<Botao icone="megafone" onClick={novo}>Novo aviso</Botao>} />
      <Filtros className="mt-6" rotulo="Filtrar avisos" valor={filtro} onChange={setFiltro} opcoes={FILTROS.map((x) => ({ ...x, n: n(x.v) }))} />
      <div className="mt-3">
        {isError ? <Falha tentar={() => refetch()}>Os avisos não carregaram.</Falha> : !todos ? <Carregando className="h-64" /> : visiveis.length === 0 ? (
          <Bloco><Vazio titulo={todos.length ? "Nenhum aviso aqui" : "Nenhum aviso ainda"} acao={!todos.length && <Botao variante="linha" onClick={novo}>Escrever o primeiro</Botao>} /></Bloco>
        ) : (
          <ul className="grid items-start gap-5 lg:grid-cols-2">
            {visiveis.map((a) => {
              const e = ESTADO[a.status];
              return (
                <li key={a.id} className={cx("borda chanfro flex flex-col bg-plano px-5 pt-4 pb-3", a.status === "expired" && "bg-plano2")}>
                  <p className="flex flex-wrap items-center gap-2"><Etiqueta tom={e.tom} icone={e.icone}>{e.rotulo}</Etiqueta>{a.pinned && <Etiqueta tom="destaque" icone="marcador">Fixado</Etiqueta>}<span className="text-sm text-tinta2">para {a.audience === "ALL" ? "todos" : PUBLICO[a.audience].rotulo.toLowerCase()}{a.course && ` de ${a.course.slug}`}</span></p>
                  <h2 className="mt-2.5 text-lg">{a.title}</h2>
                  <p className="mt-1 line-clamp-3 whitespace-pre-line">{a.body}</p>
                  <p className="mt-2.5 text-sm text-tinta2">{a.status === "scheduled" ? `Entra ${quando(a.publishAt)}` : `Publicado ${timeAgo(a.publishAt)}`}{a.author?.name && ` por ${a.author.name}`}{a.expiresAt && `, ${a.status === "expired" ? "saiu" : "sai"} ${quando(a.expiresAt)}`}</p>
                  <p className="mt-3 flex gap-1 border-t border-linha2 pt-2.5">
                    <Botao variante="liso" tamanho="p" icone="lapis" aria-label={`Editar ${a.title}`} onClick={() => editar(a)}>Editar</Botao>
                    <Botao variante="liso" tamanho="p" icone="marcador" aria-label={`${a.pinned ? "Desafixar" : "Fixar"} ${a.title}`} onClick={() => fixar.mutate(a)}>{a.pinned ? "Desafixar" : "Fixar"}</Botao>
                    <Botao variante="liso" tamanho="p" icone="lixo" className="ml-auto text-perigo-texto" aria-label={`Remover ${a.title}`} onClick={() => remover.mutate(a.id)}>Remover</Botao>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <Janela open={aberta} onOpenChange={setAberta}>
        <JanelaPainel largura="max-w-4xl" titulo={editando ? "Editar aviso" : "Novo aviso"} descricao="Sem data de entrada, ele aparece agora. Sem data de saída, fica no ar até alguém remover."
          rodape={<><JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar><Botao type="submit" form="aviso" carregando={salvar.isPending}>{editando ? "Salvar" : f.publishAt && new Date(f.publishAt) > new Date() ? "Agendar" : "Publicar"}</Botao></>}>
          <div className="grid gap-7 md:grid-cols-[1.5fr_1fr]">
            <form id="aviso" className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
              <Campo rotulo="Título" className="sm:col-span-2"><Entrada required maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Campo>
              <Campo rotulo="Texto" className="sm:col-span-2"><Area rows={5} required maxLength={4000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Campo>
              <Campo rotulo="Para quem"><Selecao value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value as Audience })}><option value="ALL">Todos</option><option value="STUDENTS">Só alunos</option><option value="ADMINS">Só administração</option></Selecao></Campo>
              <Campo rotulo="Curso"><Selecao value={f.courseSlug} onChange={(e) => setF({ ...f, courseSlug: e.target.value })}><option value="">Todos os cursos</option>{lista?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Selecao></Campo>
              <Campo rotulo="Entra em"><Entrada type="datetime-local" value={f.publishAt} onChange={(e) => setF({ ...f, publishAt: e.target.value })} /></Campo>
              <Campo rotulo="Sai em"><Entrada type="datetime-local" min={f.publishAt || undefined} value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} /></Campo>
              <label className="flex items-center gap-3 sm:col-span-2"><Interruptor checked={f.pinned} onCheckedChange={(pinned) => setF({ ...f, pinned })} aria-label="Fixar no topo" />Fixar no topo da lista</label>
            </form>
            <div className="bg-fundo p-4" aria-label="Como vai aparecer">
              <p className="mb-3 text-sm text-tinta2">Como vai aparecer</p>
              <div className="borda chanfro bg-plano p-5">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">{f.pinned && <Icone nome="marcador" className="text-destaque-texto" />}<b className="font-placa text-xl leading-tight font-semibold break-words">{f.title || "Título do aviso"}</b>{f.courseSlug && <Etiqueta tom="co">{f.courseSlug}</Etiqueta>}</p>
                <p className="mt-2 break-words whitespace-pre-line">{f.body || "O texto aparece aqui enquanto você escreve."}</p>
              </div>
            </div>
          </div>
        </JanelaPainel>
      </Janela>
    </>
  );
}
