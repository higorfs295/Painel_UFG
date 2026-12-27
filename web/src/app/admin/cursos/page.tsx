"use client";

// Cursos (RF-13/28): uma matriz por cartão, importação com prévia, exportação do JSON, edição
// do cabeçalho e a LIXEIRA, com exclusão em duas etapas. Curso com alunos fica guardado e não é apagado.
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Fachada } from "@/components/admin/fachada";
import { JanelaImportarMatriz } from "@/components/admin/importar-matriz";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, BotaoIcone, Campo, Carregando, Codigo, Entrada, Etiqueta, Falha, Janela, JanelaFechar, JanelaPainel, JanelaPerigo, Menu, MenuFio, MenuGatilho, MenuItem, MenuPainel, Vazio } from "@/components/kit";
import { shortCourse } from "@/components/layout/topo";
import { ApiError } from "@/lib/api/client";
import { admin, courses } from "@/lib/api/endpoints";
import { downloadJSON } from "@/lib/csv";
import { fmtDate, num } from "@/lib/utils";

type Alvo = { slug: string; name: string; id?: string; modo: "lixeira" | "apagar" };

export default function AdminCursosPage() {
  return <Suspense fallback={<Carregando className="h-96" />}><Cursos /></Suspense>;
}

function Cursos() {
  const qc = useQueryClient();
  const params = useSearchParams();
  const router = useRouter();
  const [importando, setImportando] = useState(false);
  const [alvo, setAlvo] = useState<Alvo | null>(null);
  const [erro, setErro] = useState("");
  const [edita, setEdita] = useState<{ slug: string; name: string; horas: string } | null>(null);
  useEffect(() => { if (params.get("importar")) setImportando(true); }, [params]);

  const { data: a, isError, refetch } = useQuery({ queryKey: ["admin-analytics"], queryFn: admin.analytics });
  const { data: lixeira } = useQuery({ queryKey: ["courses-trash"], queryFn: courses.trashList });
  const { data: impacto } = useQuery({ queryKey: ["course-impact", alvo?.slug], queryFn: () => courses.impact(alvo!.slug), enabled: alvo?.modo === "lixeira" });
  const atualizar = () => { for (const k of [["courses"], ["courses-trash"], ["admin-analytics"], ["admin-stats"]]) qc.invalidateQueries({ queryKey: k }); };
  const fechar = () => { setAlvo(null); setErro(""); };

  const jogarFora = useMutation({ mutationFn: (c: string) => courses.trash(alvo!.slug, c), onSuccess: () => { fechar(); atualizar(); toast.success("Curso movido para a lixeira."); }, onError: () => setErro("O curso não foi movido. Confira o que você digitou.") });
  const restaurar = useMutation({ mutationFn: (id: string) => courses.restore(id), onSuccess: () => { atualizar(); toast.success("Curso restaurado."); }, onError: () => toast.error("O curso não foi restaurado.") });
  const apagar = useMutation({ mutationFn: (c: string) => courses.purge(alvo!.id!, c), onSuccess: () => { fechar(); atualizar(); toast.success("Curso apagado de vez."); }, onError: (e) => { atualizar(); setErro(e instanceof ApiError && e.status === 409 ? "Este curso tem alunos e não pode ser apagado. Ele fica guardado na lixeira." : "O curso não foi apagado. Confira o que você digitou."); } });
  const salvar = useMutation({
    mutationFn: () => courses.patch(edita!.slug, { name: edita!.name.trim(), totalHours: Number(edita!.horas) }),
    onSuccess: () => { setEdita(null); atualizar(); toast.success("Curso atualizado."); }, onError: () => toast.error("O curso não foi salvo. O nome precisa de 3 letras ou mais."),
  });
  async function baixar(slug: string) {
    try { downloadJSON(`matriz-${slug}.json`, await courses.exportMatrix(slug)); } catch { toast.error("A matriz não foi baixada. Tente de novo."); }
  }

  const lista = a?.courses ?? [], dias = lixeira?.retentionDays ?? 7, fora = lixeira?.items ?? [];
  const alunos = lista.reduce((s, c) => s + c.enrollments, 0);
  return (
    <>
      <Cena peca="maquete" titulo="Cursos e matrizes" descricao="Cada curso nasce de um arquivo. Baixe, ajuste e importe de novo para atualizar: antes de gravar, você vê o que muda."
        acoes={<>
          <Botao icone="subir" onClick={() => setImportando(true)}>Importar matriz</Botao>
          <Botao asChild variante="linha" icone="barras"><Link href="/admin/relatorios">Relatórios</Link></Botao>
        </>}
        lateral={a && <p className="tabular-nums"><b className="font-placa text-2xl font-semibold">{lista.length}</b> {lista.length === 1 ? "curso" : "cursos"}, {num(alunos)} {alunos === 1 ? "matrícula" : "matrículas"}</p>} />

      {!a ? <div className="mt-6">{isError ? <Falha tentar={() => refetch()}>Os cursos não carregaram.</Falha> : <Carregando className="h-64" />}</div> : lista.length === 0 ? (
        <Bloco className="mt-6"><Vazio titulo="Nenhum curso ainda" acao={<Botao icone="subir" onClick={() => setImportando(true)}>Importar matriz</Botao>}>Os alunos só conseguem se matricular depois da primeira matriz.</Vazio></Bloco>
      ) : (
        <>
          <ul className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {lista.map((c) => (
              <li key={c.slug} className="borda chanfro-g flex flex-col bg-plano">
                <div className="flex items-start gap-3 px-5 pt-5">
                  <div className="min-w-0 flex-1"><h2 className="text-xl"><Link href={`/admin/cursos/${c.slug}`} className="hover:underline">{shortCourse(c.name)}</Link></h2><Codigo>{c.slug}</Codigo></div>
                  <Menu>
                    <MenuGatilho asChild><BotaoIcone icone="opcoes" rotulo={`Mais ações de ${shortCourse(c.name)}`} tamanho="p" className="-mt-1 -mr-1" /></MenuGatilho>
                    <MenuPainel align="end">
                      <MenuItem icone="barras" onSelect={() => router.push(`/admin/relatorios?curso=${c.slug}`)}>Ver relatório</MenuItem>
                      <MenuItem icone="baixar" onSelect={() => void baixar(c.slug)}>Baixar a matriz</MenuItem>
                      <MenuFio />
                      <MenuItem icone="lapis" onSelect={() => setEdita({ slug: c.slug, name: c.name, horas: String(c.totalHours) })}>Editar nome e carga</MenuItem>
                    </MenuPainel>
                  </Menu>
                </div>
                <div className="mt-4 border-b-[1.5px] border-linha px-5"><Fachada disciplinas={c.subjects} className="h-24 w-full" /></div>
                <p className="px-5 pt-3"><b className="tabular-nums">{c.subjects}</b> disciplinas em {num(c.totalHours)} h. <b className="tabular-nums">{num(c.enrollments)}</b> {c.enrollments === 1 ? "aluno" : "alunos"}.</p>
                <div className="mt-auto flex gap-2 px-5 pt-4 pb-5">
                  <Botao asChild variante="linha" tamanho="p"><Link href={`/admin/cursos/${c.slug}`}>Abrir matriz</Link></Botao>
                  <Botao variante="liso" tamanho="p" icone="lixo" className="ml-auto text-perigo-texto" aria-label={`Excluir ${c.name}`} onClick={() => { setErro(""); setAlvo({ slug: c.slug, name: c.name, modo: "lixeira" }); }}>Excluir</Botao>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-tinta2">No desenho, cada janela é uma disciplina da matriz.</p>
        </>
      )}

      <Bloco id="lixeira" className="mt-6" titulo="Lixeira" descricao={`Curso sem alunos some de vez depois de ${dias} dias. Curso com alunos fica guardado aqui, com tudo, até você restaurar.`} corpo="p-0">
        {fora.length === 0 ? <p className="px-5 pb-5 text-tinta2">Vazia.</p> : (
          <ul className="divide-y divide-linha2 border-t border-linha2">
            {fora.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="min-w-56 flex-1 leading-tight">{c.name}<span className="block text-sm text-tinta2">excluído em {fmtDate.format(new Date(c.deletedAt))}</span></span>
                {c.protected ? <Etiqueta tom="ok" icone="cadeado">Guardado: {num(c.enrollments)} {c.enrollments === 1 ? "aluno" : "alunos"}</Etiqueta>
                  : <Etiqueta tom={(c.daysLeft ?? 0) <= 1 ? "perigo" : "aviso"} icone="ampulheta">{c.expired ? "prazo vencido" : c.daysLeft === 1 ? "último dia" : `${c.daysLeft} dias`}</Etiqueta>}
                <Botao variante="linha" tamanho="p" icone="desfazer" disabled={restaurar.isPending} onClick={() => restaurar.mutate(c.id)}>Restaurar</Botao>
                {!c.protected && <Botao variante="liso" tamanho="p" className="text-perigo-texto" onClick={() => { setErro(""); setAlvo({ slug: c.slug, name: c.name, id: c.id, modo: "apagar" }); }}>Apagar de vez</Botao>}
              </li>
            ))}
          </ul>
        )}
      </Bloco>

      <JanelaImportarMatriz aberta={importando} onAberta={setImportando} />

      <Janela open={!!edita} onOpenChange={(v) => { if (!v) setEdita(null); }}>
        <JanelaPainel titulo="Editar curso" descricao="Disciplinas, núcleos e marcos mudam importando a matriz de novo."
          rodape={<><JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar><Botao type="submit" form="editar-curso" carregando={salvar.isPending}>Salvar</Botao></>}>
          {edita && (
            <form id="editar-curso" className="space-y-4" onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
              <Campo rotulo="Nome"><Entrada required minLength={3} value={edita.name} onChange={(e) => setEdita({ ...edita, name: e.target.value })} /></Campo>
              <Campo rotulo="Carga horária total" ajuda="Em horas. Muda a porcentagem de todos os alunos do curso."><Entrada type="number" min={1} required value={edita.horas} onChange={(e) => setEdita({ ...edita, horas: e.target.value })} /></Campo>
            </form>
          )}
        </JanelaPainel>
      </Janela>

      <JanelaPerigo aberta={!!alvo} palavra={alvo?.slug ?? ""} titulo={alvo?.modo === "apagar" ? `Apagar ${shortCourse(alvo.name)} de vez` : `Excluir ${shortCourse(alvo?.name ?? "")}`} confirmar={alvo?.modo === "apagar" ? "Apagar de vez" : "Mover para a lixeira"}
        enviando={jogarFora.isPending || apagar.isPending} erro={erro} onFechar={fechar} onConfirmar={(d) => (alvo?.modo === "apagar" ? apagar.mutate(d) : jogarFora.mutate(d))}>
        {alvo?.modo === "apagar" ? <p>O curso e a matriz somem agora. Nenhum aluno está matriculado nele. Não dá para desfazer.</p> : (
          <>
            <p>O curso sai do catálogo e deixa de aceitar matrículas. {!impacto ? "Dá para restaurar pela lixeira." : impacto.enrollments > 0 ? "Como ele tem alunos, nada é apagado: fica guardado na lixeira até você restaurar." : `Sem alunos, ele some de vez depois de ${dias} dias. Até lá, dá para restaurar.`}</p>
            {impacto && <p className="mt-3 text-tinta">Isso atinge <b>{num(impacto.enrollments)}</b> {impacto.enrollments === 1 ? "matrícula" : "matrículas"}, <b>{num(impacto.subjects)}</b> disciplinas e <b>{num(impacto.statuses)}</b> marcações de progresso.</p>}
          </>
        )}
      </JanelaPerigo>
    </>
  );
}
