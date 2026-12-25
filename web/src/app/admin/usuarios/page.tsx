"use client";

// Usuários (RF-01/21): busca, filtros e ordenação, ações em lote com atalho, gaveta por conta,
// convite e importação por planilha.
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { GavetaDaConta } from "@/components/admin/conta";
import { JanelaConvidar, JanelaImportarPessoas } from "@/components/admin/convites";
import { Cena } from "@/components/arte/cena";
import {
  BarraDeComandos, Botao, BotaoIcone, Busca, Cab, Caixa, Campo, Carregando, Codigo, Etiqueta, Falha, Filtros, Icone, Iniciais, Janela, JanelaFechar, JanelaPainel,
  Menu, MenuFio, MenuGatilho, MenuItem, MenuPainel, Selecao, Tabela, Td, Th, Tr, Vazio,
} from "@/components/kit";
import { Exportar } from "@/components/painel/exportar";
import { admin, courses } from "@/lib/api/endpoints";
import type { AdminUser } from "@/lib/api/types";
import { useAuth } from "@/lib/auth-store";
import { cx, num, timeAgo } from "@/lib/utils";

const FILTROS = [
  { v: "todos", rotulo: "Todos" }, { v: "USER", rotulo: "Alunos" }, { v: "ADMIN", rotulo: "Administração" },
  { v: "pendentes", rotulo: "Convite pendente" }, { v: "semcurso", rotulo: "Sem curso" }, { v: "inativos", rotulo: "Sem login há 30 dias" },
] as const;
type Filtro = (typeof FILTROS)[number]["v"];
type Ordem = "nome" | "papel" | "acesso";
const MES = 30 * 86_400_000, POR_PAGINA = 20;
const passa = (u: AdminUser, f: Filtro) => f === "todos" ? true : f === "pendentes" ? !u.active : f === "semcurso" ? u.role === "USER" && u.courses.length === 0
  : f === "inativos" ? u.active && (!u.lastLoginAt || Date.now() - new Date(u.lastLoginAt).getTime() > MES) : u.role === f;
const VALOR: Record<Ordem, (u: AdminUser) => string | number> = { nome: (u) => u.name.toLowerCase(), papel: (u) => u.role, acesso: (u) => (u.lastLoginAt ? -new Date(u.lastLoginAt).getTime() : 0) };

export default function AdminUsuariosPage() {
  return <Suspense fallback={<Carregando className="h-96" />}><Usuarios /></Suspense>;
}

function Usuarios() {
  const qc = useQueryClient();
  const params = useSearchParams();
  const meuId = useAuth((s) => s.user?.id);
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [curso, setCurso] = useState("");
  const [ordem, setOrdem] = useState<{ por: Ordem; desc: boolean }>({ por: "nome", desc: false });
  const [pagina, setPagina] = useState(0);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [convidando, setConvidando] = useState(false);
  const [importando, setImportando] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const [remover, setRemover] = useState<AdminUser[] | null>(null);
  const [matricular, setMatricular] = useState<AdminUser[] | null>(null);
  const [slug, setSlug] = useState("");
  const [ocupado, setOcupado] = useState(false);

  // atalhos vindos da Visão do sistema: ?novo=1 abre o convite, ?filtro=pendentes filtra
  useEffect(() => {
    if (params.get("novo")) setConvidando(true);
    if (params.get("filtro") === "pendentes") setFiltro("pendentes");
  }, [params]);

  const { data: todos, isError, refetch } = useQuery({ queryKey: ["admin-users"], queryFn: admin.listUsers });
  const { data: listaCursos } = useQuery({ queryKey: ["courses"], queryFn: courses.list });

  const linhas = useMemo(() => {
    const n = q.trim().toLowerCase(), v = VALOR[ordem.por];
    return (todos ?? []).filter((u) => passa(u, filtro) && (!curso || u.courses.some((c) => c.slug === curso)) && (!n || [u.name, u.email, u.matricula ?? ""].some((t) => t.toLowerCase().includes(n))))
      .sort((a, b) => { const x = v(a), y = v(b); return (typeof x === "number" ? x - (y as number) : x.localeCompare(y as string, "pt-BR")) * (ordem.desc ? -1 : 1) || a.name.localeCompare(b.name, "pt-BR"); });
  }, [todos, q, filtro, curso, ordem]);
  useEffect(() => { setPagina(0); setMarcadas(new Set()); }, [q, filtro, curso]);
  const paginas = Math.max(1, Math.ceil(linhas.length / POR_PAGINA)), pag = Math.min(pagina, paginas - 1);
  const visiveis = linhas.slice(pag * POR_PAGINA, (pag + 1) * POR_PAGINA);
  const selecao = (todos ?? []).filter((u) => marcadas.has(u.id)), outras = selecao.filter((u) => u.id !== meuId);

  /** Uma conta de cada vez (a API não tem rota em lote) e um resumo só no fim. */
  async function paraCada(lista: AdminUser[], fn: (u: AdminUser) => Promise<unknown>, um: string, varias: string) {
    if (lista.length === 0) { toast("Nenhuma das contas marcadas precisa disso."); return; }
    setOcupado(true);
    let ok = 0;
    for (const u of lista) { try { await fn(u); ok += 1; } catch { /* entra na conta das falhas */ } }
    setOcupado(false);
    setMarcadas(new Set());
    qc.invalidateQueries({ queryKey: ["admin-users"] });
    qc.invalidateQueries({ queryKey: ["admin-analytics"] });
    if (ok < lista.length) toast.error(`${ok} deram certo, ${lista.length - ok} falharam.`); else toast.success(ok === 1 ? um : `${ok} ${varias}`);
  }
  const reenviar = (l: AdminUser[]) => paraCada(l, (u) => admin.reinvite(u.id), "Convite reenviado.", "convites reenviados.");
  const encerrar = (l: AdminUser[]) => paraCada(l, (u) => admin.revokeSessions(u.id), "Sessões encerradas.", "contas com as sessões encerradas.");

  const alternar = (id: string) => setMarcadas((m) => { const n = new Set(m); if (!n.delete(id)) n.add(id); return n; });
  const daPagina = visiveis.filter((u) => marcadas.has(u.id)).length;
  const Ordenavel = ({ por, children }: { por: Ordem; children: React.ReactNode }) => (
    <Th aria-sort={ordem.por === por ? (ordem.desc ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => setOrdem((o) => ({ por, desc: o.por === por && !o.desc }))} className="inline-flex items-center gap-1 hover:underline">{children}<Icone nome={ordem.por !== por ? "ordem" : ordem.desc ? "baixo" : "cima"} className={cx("size-4", ordem.por !== por && "text-tinta2 opacity-60")} /></button>
    </Th>
  );

  return (
    <>
      <Cena peca="catraca" titulo="Usuários" descricao="Convide uma pessoa ou a planilha da turma inteira, ajuste papéis e matrículas e veja quem já entrou."
        acoes={<>
          <Botao icone="pessoa-mais" onClick={() => setConvidando(true)}>Convidar</Botao>
          <Botao variante="linha" icone="subir" onClick={() => setImportando(true)}>Importar planilha</Botao>
          <Exportar nome="usuarios" linhas={linhas} tamanho="m" colunas={[
            { header: "Nome", value: (u) => u.name }, { header: "E-mail", value: (u) => u.email }, { header: "Matrícula", value: (u) => u.matricula ?? "" }, { header: "Turno", value: (u) => u.shift ?? "" },
            { header: "Papel", value: (u) => (u.role === "ADMIN" ? "administrador" : "aluno") }, { header: "Situação", value: (u) => (u.active ? "ativo" : "convite pendente") },
            { header: "Cursos", value: (u) => u.courses.map((c) => c.slug).join(" | ") }, { header: "Último login", value: (u) => u.lastLoginAt ?? "" },
          ]} />
        </>}
        lateral={todos && <p className="tabular-nums"><b className="font-placa text-2xl font-semibold">{num(todos.filter((u) => u.active).length)}</b> de {num(todos.length)} já entraram</p>} />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <Filtros rotulo="Filtrar usuários" valor={filtro} onChange={setFiltro} opcoes={FILTROS.map((f) => ({ ...f, n: todos?.filter((u) => passa(u, f.v)).length }))} />
        <div className="flex w-full gap-2 sm:w-auto">
          <Busca aria-label="Buscar usuário" placeholder="Nome, e-mail ou matrícula" value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 sm:w-72" />
          <Selecao aria-label="Filtrar por curso" value={curso} onChange={(e) => setCurso(e.target.value)} className="w-44"><option value="">Todos os cursos</option>{listaCursos?.map((c) => <option key={c.slug} value={c.slug}>{c.slug}</option>)}</Selecao>
        </div>
      </div>

      <section aria-label="Lista de usuários" className="borda mt-3 bg-plano">
        {!todos ? (isError ? <div className="p-5"><Falha tentar={() => refetch()}>A lista não carregou.</Falha></div> : <Carregando className="h-96" />) : linhas.length === 0 ? (
          <Vazio className="px-5" titulo="Ninguém com esse filtro" acao={<Botao variante="linha" tamanho="p" onClick={() => { setQ(""); setFiltro("todos"); setCurso(""); }}>Mostrar todos</Botao>} />
        ) : (
          <Tabela rotulo="Usuários">
            <Cab><tr>
              <Th className="w-10"><Caixa checked={daPagina === 0 ? false : daPagina === visiveis.length ? true : "indeterminate"} aria-label="Selecionar todos desta página"
                onCheckedChange={() => setMarcadas((m) => { const n = new Set(m); for (const u of visiveis) if (daPagina === visiveis.length) n.delete(u.id); else n.add(u.id); return n; })} /></Th>
              <Ordenavel por="nome">Pessoa</Ordenavel><Ordenavel por="papel">Papel</Ordenavel><Th>Situação</Th><Th>Cursos</Th><Ordenavel por="acesso">Último login</Ordenavel><Th className="w-12"><span className="sr-only">Ações</span></Th>
            </tr></Cab>
            <tbody>
              {visiveis.map((u) => {
                const eu = u.id === meuId, sel = marcadas.has(u.id);
                return (
                  <Tr key={u.id} aria-selected={sel} className={sel ? "bg-destaque-suave hover:bg-destaque-suave" : undefined}>
                    <Td><Caixa checked={sel} onCheckedChange={() => alternar(u.id)} aria-label={`Selecionar ${u.name}`} /></Td>
                    <Td className="min-w-64"><button type="button" onClick={() => setAberta(u.id)} className="group flex items-center gap-3 text-left"><Iniciais nome={u.name} /><span className="min-w-0 leading-tight"><span className="block font-medium group-hover:underline">{u.name}{eu && <span className="font-normal text-tinta2"> (você)</span>}</span><span className="text-sm text-tinta2">{u.email}</span></span></button></Td>
                    <Td>{u.role === "ADMIN" ? <Etiqueta tom="simulada">Administrador</Etiqueta> : "Aluno"}</Td>
                    <Td>{u.active ? <Etiqueta tom="ok" icone="certo">Ativo</Etiqueta> : <Etiqueta tom="aviso" icone="carta">Convite pendente</Etiqueta>}</Td>
                    <Td className="max-w-56">{u.courses.length === 0 ? <span className="text-tinta2">nenhum</span> : <span className="flex flex-wrap gap-x-3">{u.courses.map((c) => <Codigo key={c.enrollmentId} title={c.name}>{c.slug}</Codigo>)}</span>}</Td>
                    <Td className="whitespace-nowrap">{u.lastLoginAt ? timeAgo(u.lastLoginAt) : <span className="text-tinta2">nunca</span>}{u.sessions > 0 && <span className="block text-sm text-tinta2">{u.sessions === 1 ? "1 sessão aberta" : `${u.sessions} sessões abertas`}</span>}</Td>
                    <Td>
                      <Menu>
                        <MenuGatilho asChild><BotaoIcone icone="opcoes" rotulo={`Ações de ${u.name}`} tamanho="p" /></MenuGatilho>
                        <MenuPainel align="end">
                          <MenuItem icone="cracha" onSelect={() => setAberta(u.id)}>Abrir a conta</MenuItem>
                          {!u.active && <MenuItem icone="enviar" onSelect={() => reenviar([u])}>Reenviar convite</MenuItem>}
                          <MenuItem icone="trocar" disabled={eu} onSelect={() => paraCada([u], (x) => admin.patchUser(x.id, { role: x.role === "ADMIN" ? "USER" : "ADMIN" }), "Papel alterado.", "")}>{u.role === "ADMIN" ? "Tornar aluno" : "Tornar administrador"}</MenuItem>
                          <MenuItem icone="sair" disabled={eu || u.sessions === 0} onSelect={() => encerrar([u])}>Encerrar sessões</MenuItem>
                          <MenuFio />
                          <MenuItem icone="pessoa-x" perigo disabled={eu} onSelect={() => setRemover([u])}>Remover conta</MenuItem>
                        </MenuPainel>
                      </Menu>
                    </Td>
                  </Tr>
                );
              })}
            </tbody>
          </Tabela>
        )}
        {paginas > 1 && (
          <div className="flex items-center justify-between gap-3 border-t-[1.5px] border-linha px-5 py-2.5">
            <span className="text-tinta2 tabular-nums">{pag * POR_PAGINA + 1} a {Math.min(linhas.length, (pag + 1) * POR_PAGINA)} de {linhas.length}</span>
            <span className="flex gap-1"><BotaoIcone icone="esquerda" rotulo="Página anterior" tamanho="p" variante="linha" disabled={pag === 0} onClick={() => setPagina(pag - 1)} /><BotaoIcone icone="direita" rotulo="Próxima página" tamanho="p" variante="linha" disabled={pag >= paginas - 1} onClick={() => setPagina(pag + 1)} /></span>
          </div>
        )}
      </section>

      <BarraDeComandos quantos={marcadas.size} ocupado={ocupado} onLimpar={() => setMarcadas(new Set())} comandos={[
        { rotulo: "Reenviar convite", tecla: "r", icone: "enviar", acao: () => reenviar(selecao.filter((u) => !u.active)) },
        { rotulo: "Matricular", tecla: "m", icone: "livro", acao: () => { setSlug(""); setMatricular(selecao); } },
        { rotulo: "Encerrar sessões", tecla: "e", icone: "sair", acao: () => encerrar(outras.filter((u) => u.sessions > 0)) },
        { rotulo: "Remover", tecla: "x", icone: "pessoa-x", perigo: true, acao: () => { if (outras.length) setRemover(outras); else toast("Você não pode remover a própria conta."); } },
      ]} />

      <JanelaConvidar aberta={convidando} onAberta={setConvidando} />
      <JanelaImportarPessoas aberta={importando} onAberta={setImportando} />
      <GavetaDaConta conta={todos?.find((u) => u.id === aberta) ?? null} meuId={meuId} onFechar={() => setAberta(null)} onRemover={(u) => setRemover([u])} />

      <Janela open={!!matricular} onOpenChange={(v) => { if (!v) setMatricular(null); }}>
        <JanelaPainel titulo={matricular?.length === 1 ? `Matricular ${matricular[0]!.name}` : `Matricular ${matricular?.length ?? 0} pessoas`} descricao="Quem já está no curso fica como está."
          rodape={<><JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar><Botao disabled={!slug} onClick={() => { const l = matricular ?? []; setMatricular(null); void paraCada(l, (u) => admin.enrollUser(u.id, slug), "Matrícula criada.", "matrículas criadas."); }}>Matricular</Botao></>}>
          <Campo rotulo="Curso"><Selecao value={slug} onChange={(e) => setSlug(e.target.value)}><option value="">escolha um curso</option>{listaCursos?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Selecao></Campo>
        </JanelaPainel>
      </Janela>

      <Janela open={!!remover} onOpenChange={(v) => { if (!v) setRemover(null); }}>
        <JanelaPainel titulo={remover?.length === 1 ? `Remover ${remover[0]!.name}?` : `Remover ${remover?.length ?? 0} contas?`}
          descricao="A conta some agora, com progresso, agenda e cenários. Para contas não existe lixeira: não dá para desfazer."
          rodape={<><JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar><Botao variante="perigo" icone="pessoa-x" onClick={() => { const l = remover ?? []; setRemover(null); setAberta(null); void paraCada(l, (u) => admin.removeUser(u.id), "Conta removida.", "contas removidas."); }}>Remover</Botao></>} />
      </Janela>
    </>
  );
}
