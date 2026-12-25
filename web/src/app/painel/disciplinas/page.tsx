"use client";

// Disciplinas: a matriz em tabela, com busca, filtros, ordenação, marcação em lote e nota.
// A situação vem do servidor; as marcações são as três de sempre (aprovada, cursando, simulada).
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Cena } from "@/components/arte/cena";
import {
  BarraDeComandos, Botao, BotaoIcone, Busca, Cab, Caixa, Campo, Carregando, Codigo, Entrada, EtiquetaSituacao, Falha, Filtros, Icone, Janela,
  JanelaFechar, JanelaPainel, Janelinha, Menu, MenuFio, MenuGatilho, MenuItem, MenuPainel, Selecao, Tabela, Td, Th, Tr, Vazio,
} from "@/components/kit";
import { Exportar } from "@/components/painel/exportar";
import { FichaDaDisciplina } from "@/components/painel/ficha";
import { keys, useCourseDetail, useEnrollmentId, useNotes, useProgress, useSetSubject } from "@/hooks/use-progress";
import { me } from "@/lib/api/endpoints";
import type { GraphStatus, SubjectProgress, SubjectState } from "@/lib/api/types";
import { SITUACAO, situacaoDe, type Situacao } from "@/lib/cores";
import { cx, num } from "@/lib/utils";

type Nucleo = "todos" | "NC" | "NE" | "OPT";
type Ordem = "seq" | "name" | "hours" | "nucleo" | "sit";
const POR_PAGINA = 30;
const MARCA: Record<SubjectState, string> = { APPROVED: "Aprovada", ENROLLED: "Cursando", SIMULATED: "Simular" };
const FEITO: Record<SubjectState, string> = { APPROVED: "aprovada", ENROLLED: "cursando", SIMULATED: "simulada" };
const FILTROS: { v: "todas" | GraphStatus; rotulo: string; s?: Situacao }[] = [
  { v: "todas", rotulo: "Todas" }, { v: "avail", rotulo: "Disponíveis", s: "disponivel" }, { v: "done", rotulo: "Aprovadas", s: "aprovada" },
  { v: "co", rotulo: "Com correquisito", s: "co" }, { v: "lock", rotulo: "Bloqueadas", s: "bloqueada" },
];
const nucleoDe = (s: SubjectProgress) => (s.groupOpt > 0 ? "OPT" : s.nucleus);
const NOME_NUCLEO = { NC: "Comum", NE: "Específico", OPT: "Optativa" } as const;

export default function DisciplinasPage() {
  const { data: prog, isError, refetch } = useProgress();
  const { data: course } = useCourseDetail();
  const { data: notes } = useNotes();
  const enrollmentId = useEnrollmentId();
  const setSubject = useSetSubject();
  const qc = useQueryClient();

  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["v"]>("todas");
  const [nucleo, setNucleo] = useState<Nucleo>("todos");
  const [ordem, setOrdem] = useState<{ por: Ordem; desc: boolean }>({ por: "seq", desc: false });
  const [pagina, setPagina] = useState(0);
  const [marcadas, setMarcadas] = useState<ReadonlySet<number>>(new Set());
  const [aberta, setAberta] = useState<number | null>(null);
  const [nota, setNota] = useState<{ subjectId: string; nome: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);

  // o progresso traz `seq`; as mutações precisam do id real da disciplina
  const idDe = useMemo(() => new Map(course?.subjects.map((s) => [s.seq, s.id]) ?? []), [course]);
  const anotadas = useMemo(() => new Set(notes?.map((n) => n.seq) ?? []), [notes]);

  const linhas = useMemo(() => {
    const agulha = q.trim().toLowerCase();
    const valor = (s: SubjectProgress): string | number => ({
      seq: s.seq, name: s.name, hours: s.hours, nucleo: nucleoDe(s), sit: SITUACAO[situacaoDe(s.state, s.status)].rotulo,
    })[ordem.por];
    return (prog?.subjects ?? [])
      .filter((s) => (filtro === "todas" || s.status === filtro) && (nucleo === "todos" || nucleoDe(s) === nucleo)
        && (!agulha || s.name.toLowerCase().includes(agulha) || s.code.toLowerCase().includes(agulha)))
      .sort((a, b) => {
        const x = valor(a), y = valor(b);
        return (typeof x === "number" ? x - (y as number) : x.localeCompare(y as string, "pt-BR")) * (ordem.desc ? -1 : 1) || a.seq - b.seq;
      });
  }, [prog, q, filtro, nucleo, ordem]);

  // filtro novo começa da primeira página e sem linhas marcadas fora de vista
  useEffect(() => { setPagina(0); setMarcadas(new Set()); }, [q, filtro, nucleo]);
  const paginas = Math.max(1, Math.ceil(linhas.length / POR_PAGINA)), pag = Math.min(pagina, paginas - 1);
  const visiveis = linhas.slice(pag * POR_PAGINA, (pag + 1) * POR_PAGINA);

  const marcar = useCallback((s: SubjectProgress, state: SubjectState | null) => {
    const id = idDe.get(s.seq);
    if (id) setSubject.mutate({ subjectId: id, state }, { onError: () => toast.error("A marcação não foi salva. Tente de novo.") });
  }, [idDe, setSubject]);

  /** Lote: uma requisição por disciplina (a API não tem rota em lote) e UMA revalidação no fim. */
  async function marcarVarias(state: SubjectState | null) {
    const lista = (prog?.subjects ?? []).filter((s) => marcadas.has(s.seq));
    if (!enrollmentId || lista.length === 0) return;
    setOcupado(true);
    let ok = 0;
    for (const s of lista) {
      const id = idDe.get(s.seq);
      if (!id) continue;
      try { await me.setSubject(enrollmentId, id, state); ok++; } catch { /* conta como falha abaixo */ }
    }
    for (const k of [keys.progress(enrollmentId), keys.recs(enrollmentId), keys.history(enrollmentId), keys.achievements(enrollmentId)]) qc.invalidateQueries({ queryKey: k });
    qc.invalidateQueries({ queryKey: ["candidates"] });
    setOcupado(false);
    setMarcadas(new Set());
    if (ok < lista.length) toast.error(`${ok} salvas, ${lista.length - ok} com erro.`);
    else toast.success(`${ok} ${ok === 1 ? "disciplina" : "disciplinas"} ${state ? `como ${FEITO[state]}` : "sem marcação"}.`);
  }

  const alternar = (seq: number) => setMarcadas((m) => { const n = new Set(m); if (!n.delete(seq)) n.add(seq); return n; });
  const daPagina = visiveis.filter((s) => marcadas.has(s.seq)).length;
  const contagem = (v: (typeof FILTROS)[number]["v"]) => (v === "todas" ? prog?.subjects.length : prog?.subjects.filter((s) => s.status === v).length);
  const Ordenavel = ({ por, children, className }: { por: Ordem; children: React.ReactNode; className?: string }) => (
    <Th aria-sort={ordem.por === por ? (ordem.desc ? "descending" : "ascending") : "none"} className={className}>
      <button type="button" onClick={() => setOrdem((o) => ({ por, desc: o.por === por && !o.desc }))} className="inline-flex items-center gap-1 hover:underline">
        {children}<Icone nome={ordem.por !== por ? "ordem" : ordem.desc ? "baixo" : "cima"} className={cx("size-4", ordem.por !== por && "text-tinta2 opacity-60")} />
      </button>
    </Th>
  );

  return (
    <>
      <Cena peca="estante" titulo="Disciplinas" descricao="Toque no nome para ver o que ela exige e o que libera. Marque várias linhas para mudar todas de uma vez."
        acoes={<Exportar nome="disciplinas" linhas={linhas} colunas={[
          { header: "#", value: (s) => s.seq }, { header: "Código", value: (s) => s.code }, { header: "Disciplina", value: (s) => s.name }, { header: "CH", value: (s) => s.hours },
          { header: "Núcleo", value: (s) => NOME_NUCLEO[nucleoDe(s)] }, { header: "Situação", value: (s) => SITUACAO[situacaoDe(s.state, s.status)].rotulo }, { header: "Marcação", value: (s) => s.state ?? "" },
        ]} />}
        lateral={prog && <p className="tabular-nums"><b className="font-placa text-2xl font-semibold">{num(prog.totals.hours)} h</b> cumpridas{prog.projected.totals.hours !== prog.totals.hours && <span className="text-tinta2">, {num(prog.projected.totals.hours)} h com as marcadas</span>}</p>}
      />

      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <Filtros rotulo="Filtrar por situação" valor={filtro} onChange={setFiltro} opcoes={FILTROS.map((f) => ({ v: f.v, rotulo: f.rotulo, n: contagem(f.v), antes: f.s && <Janelinha s={f.s} /> }))} />
        <div className="flex w-full gap-2 sm:w-auto">
          <Busca aria-label="Buscar disciplina" placeholder="Nome ou código" value={q} onChange={(e) => setQ(e.target.value)} />
          <Selecao aria-label="Filtrar por núcleo" value={nucleo} onChange={(e) => setNucleo(e.target.value as Nucleo)} className="w-44">
            <option value="todos">Todos os núcleos</option><option value="NC">Comum</option><option value="NE">Específico</option><option value="OPT">Optativas</option>
          </Selecao>
        </div>
      </div>

      <div className="borda mt-3 overflow-hidden bg-plano">
        {!prog ? (isError ? <div className="p-5"><Falha tentar={() => refetch()}>A matriz não carregou.</Falha></div> : <Carregando className="h-96" />)
          : linhas.length === 0 ? (
            <Vazio className="px-5" titulo="Nenhuma disciplina com esse filtro" acao={<Botao variante="linha" onClick={() => { setQ(""); setFiltro("todas"); setNucleo("todos"); }}>Mostrar todas</Botao>} />
          ) : (
            <Tabela rotulo="Disciplinas da matriz">
              <Cab>
                <tr>
                  <Th className="w-10"><Caixa checked={daPagina === 0 ? false : daPagina === visiveis.length ? true : "indeterminate"} aria-label="Selecionar todas desta página"
                    onCheckedChange={() => setMarcadas((m) => { const n = new Set(m); for (const s of visiveis) if (daPagina === visiveis.length) n.delete(s.seq); else n.add(s.seq); return n; })} /></Th>
                  <Ordenavel por="seq" className="w-14">Nº</Ordenavel>
                  <Th>Código</Th>
                  <Ordenavel por="name">Disciplina</Ordenavel>
                  <Ordenavel por="hours">Horas</Ordenavel>
                  <Ordenavel por="nucleo">Núcleo</Ordenavel>
                  <Ordenavel por="sit">Situação</Ordenavel>
                  <Th className="w-12"><span className="sr-only">Ações</span></Th>
                </tr>
              </Cab>
              <tbody>
                {visiveis.map((s) => {
                  const id = idDe.get(s.seq), sel = marcadas.has(s.seq);
                  return (
                    <Tr key={s.seq} aria-selected={sel} className={sel ? "bg-destaque-suave hover:bg-destaque-suave" : undefined}>
                      <Td><Caixa checked={sel} onCheckedChange={() => alternar(s.seq)} aria-label={`Selecionar ${s.name}`} /></Td>
                      <Td className="text-tinta2 tabular-nums">{s.seq}</Td>
                      <Td>{s.code ? <Codigo>{s.code}</Codigo> : <span className="text-tinta2">sem código</span>}</Td>
                      <Td className="min-w-56">
                        <button type="button" onClick={() => setAberta(s.seq)} className="text-left font-medium hover:underline">{s.name}</button>
                        {anotadas.has(s.seq) && <span title="Tem anotação"><Icone nome="nota" rotulo="tem anotação" className="ml-1.5 inline size-4 align-[-3px] text-destaque-texto" /></span>}
                      </Td>
                      <Td className="tabular-nums">{s.hours}</Td>
                      <Td className="text-tinta2">{NOME_NUCLEO[nucleoDe(s)]}</Td>
                      <Td><EtiquetaSituacao s={situacaoDe(s.state, s.status)} /></Td>
                      <Td>
                        <Menu>
                          <MenuGatilho asChild><BotaoIcone icone="opcoes" rotulo={`Ações de ${s.name}`} variante="liso" tamanho="p" /></MenuGatilho>
                          <MenuPainel align="end">
                            {(["APPROVED", "ENROLLED", "SIMULATED"] as const).map((st) => (
                              <MenuItem key={st} disabled={!id} onSelect={() => marcar(s, st)} atalho={s.state === st ? "atual" : undefined}>{MARCA[st]}</MenuItem>
                            ))}
                            <MenuFio />
                            {s.state === "APPROVED" && id && <MenuItem icone="lapis" onSelect={() => setNota({ subjectId: id, nome: s.name })}>Lançar nota</MenuItem>}
                            <MenuItem icone="info" onSelect={() => setAberta(s.seq)}>Requisitos e anotação</MenuItem>
                            <MenuItem icone="desfazer" disabled={!s.state} onSelect={() => marcar(s, null)}>Limpar marcação</MenuItem>
                          </MenuPainel>
                        </Menu>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Tabela>
          )}
        {paginas > 1 && prog && (
          <nav aria-label="Páginas da tabela" className="flex items-center justify-between gap-3 border-t-[1.5px] border-linha px-5 py-2.5">
            <span className="text-tinta2 tabular-nums">{pag * POR_PAGINA + 1} a {Math.min(linhas.length, (pag + 1) * POR_PAGINA)} de {linhas.length}</span>
            <span className="flex gap-1">
              <BotaoIcone icone="esquerda" rotulo="Página anterior" variante="linha" tamanho="p" disabled={pag === 0} onClick={() => setPagina(pag - 1)} />
              <BotaoIcone icone="direita" rotulo="Próxima página" variante="linha" tamanho="p" disabled={pag >= paginas - 1} onClick={() => setPagina(pag + 1)} />
            </span>
          </nav>
        )}
      </div>

      <BarraDeComandos quantos={marcadas.size} ocupado={ocupado} onLimpar={() => setMarcadas(new Set())} comandos={[
        { rotulo: "Aprovada", tecla: "a", acao: () => marcarVarias("APPROVED") }, { rotulo: "Cursando", tecla: "c", acao: () => marcarVarias("ENROLLED") },
        { rotulo: "Simular", tecla: "s", acao: () => marcarVarias("SIMULATED") }, { rotulo: "Limpar", tecla: "l", acao: () => marcarVarias(null) },
      ]} />
      <LancarNota alvo={nota} onFechar={() => setNota(null)} />
      <FichaDaDisciplina seq={aberta} onClose={() => setAberta(null)} onNavigate={setAberta} />
    </>
  );
}

function LancarNota({ alvo, onFechar }: { alvo: { subjectId: string; nome: string } | null; onFechar: () => void }) {
  const setSubject = useSetSubject();
  const [f, setF] = useState({ grade: "", absences: "", term: "" });
  const [erro, setErro] = useState("");
  useEffect(() => { setF({ grade: "", absences: "", term: "" }); setErro(""); }, [alvo?.subjectId]);
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!alvo) return;
    setSubject.mutate({
      subjectId: alvo.subjectId, state: "APPROVED",
      detail: { grade: f.grade === "" ? null : Number(f.grade), absences: f.absences === "" ? null : Number(f.absences), term: f.term.trim() || null },
    }, { onSuccess: () => { toast.success("Nota lançada."); onFechar(); }, onError: () => setErro("Confira os valores: nota de 0 a 10 e período como 2024.1.") });
  }
  return (
    <Janela open={!!alvo} onOpenChange={(v) => { if (!v) onFechar(); }}>
      <JanelaPainel titulo="Lançar nota" descricao={alvo?.nome} largura="max-w-md">
        <form onSubmit={salvar} className="space-y-5">
          <div className="grid grid-cols-3 gap-3">
            <Campo rotulo="Nota"><Entrada type="number" min={0} max={10} step="0.1" placeholder="8,5" value={f.grade} onChange={(e) => setF({ ...f, grade: e.target.value })} /></Campo>
            <Campo rotulo="Faltas"><Entrada type="number" min={0} placeholder="0" value={f.absences} onChange={(e) => setF({ ...f, absences: e.target.value })} /></Campo>
            <Campo rotulo="Período"><Entrada placeholder="2024.1" value={f.term} onChange={(e) => setF({ ...f, term: e.target.value })} /></Campo>
          </div>
          {erro && <Falha>{erro}</Falha>}
          <div className="flex justify-end gap-2"><JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar><Botao type="submit" carregando={setSubject.isPending}>Salvar</Botao></div>
        </form>
      </JanelaPainel>
    </Janela>
  );
}
