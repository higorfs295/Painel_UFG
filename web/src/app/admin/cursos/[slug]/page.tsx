"use client";

// Uma matriz por dentro: núcleos, marcos e a lista de disciplinas com o que cada uma exige, a
// profundidade na cadeia e quantas libera. É a mesma topologia do Mapa curricular do aluno.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, Busca, Cab, Carregando, Codigo, Etiqueta, Filtros, Mostradores, Numero, Tabela, Td, Th, Tr, Vazio } from "@/components/kit";
import { shortCourse } from "@/components/layout/topo";
import { ApiError } from "@/lib/api/client";
import { courses } from "@/lib/api/endpoints";
import { corDaComposicao } from "@/lib/cores";
import { downloadJSON } from "@/lib/csv";
import { buildGraph } from "@/lib/curriculum-graph";
import { num } from "@/lib/utils";

const TIPOS = [{ v: "todas", rotulo: "Todas" }, { v: "ob", rotulo: "Obrigatórias" }, { v: "opt", rotulo: "Optativas" }] as const;

export default function AdminCursoDetalhePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data: c, error } = useQuery({ queryKey: ["course", slug], queryFn: () => courses.detail(slug) });
  const g = useMemo(() => (c ? buildGraph(c) : null), [c]);
  const [q, setQ] = useState("");
  const [tipo, setTipo] = useState<(typeof TIPOS)[number]["v"]>("todas");
  const linhas = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (c?.subjects ?? []).filter((s) => (tipo === "todas" || (tipo === "ob") === (s.groupOpt === 0)) && (!n || s.name.toLowerCase().includes(n) || s.code.toLowerCase().includes(n) || String(s.seq) === n));
  }, [c, q, tipo]);

  if (error) return (
    <div className="max-w-xl">
      <h1 className="text-[2.4rem]">{error instanceof ApiError && error.status === 404 ? "Curso não encontrado" : "A matriz não carregou"}</h1>
      <p className="mt-2">{error instanceof ApiError && error.status === 404 ? "O endereço pode estar errado, ou o curso está na lixeira." : "Confira a conexão e abra a página de novo."}</p>
      <Botao asChild className="mt-4"><Link href="/admin/cursos">Voltar aos cursos</Link></Botao>
    </div>
  );
  if (!c || !g) return <div className="space-y-6"><Carregando className="h-44" /><Carregando className="h-96" /></div>;

  const soma = c.requirements.reduce((s, r) => s + r.hours, 0);
  async function baixar() {
    try { downloadJSON(`matriz-${c!.slug}.json`, await courses.exportMatrix(c!.slug)); } catch { toast.error("A matriz não foi baixada. Tente de novo."); }
  }
  return (
    <>
      <Cena peca="maquete" titulo={shortCourse(c.name)} descricao={c.name === shortCourse(c.name) ? `Matriz ${c.slug}` : c.name}
        acoes={<>
          <Botao asChild icone="barras"><Link href={`/admin/relatorios?curso=${c.slug}`}>Ver relatório</Link></Botao>
          <Botao variante="linha" icone="baixar" onClick={baixar}>Baixar a matriz</Botao>
          <Botao asChild variante="liso" icone="esquerda"><Link href="/admin/cursos">Todos os cursos</Link></Botao>
        </>} />
      <Mostradores className="mt-6">
        <Numero valor={`${num(c.totalHours)} h`} rotulo="Carga total" /><Numero valor={c.subjects.length} rotulo="Disciplinas" nota={`${c.subjects.filter((s) => s.groupOpt === 0).length} obrigatórias`} />
        <Numero valor={g.maxDepth + 1} rotulo="Níveis de cadeia" nota="o caminho mais longo de pré-requisitos" /><Numero valor={c.milestones.length} rotulo="Marcos de horas" />
      </Mostradores>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
        <Bloco titulo="Composição" descricao="Horas mínimas de cada núcleo.">
          <div role="img" aria-label={c.requirements.map((r) => `${r.label}: ${r.hours} h`).join("; ")} className="flex h-6 gap-0.5">{c.requirements.map((r, i) => <span key={r.key} style={{ width: `${(r.hours / soma) * 100}%`, background: corDaComposicao(r.key, i) }} />)}</div>
          <ul className="mt-4 divide-y divide-linha2">
            {c.requirements.map((r, i) => <li key={r.key} className="flex items-center gap-3 py-2"><span aria-hidden="true" className="size-3" style={{ background: corDaComposicao(r.key, i) }} /><span className="flex-1">{r.label}</span><b className="tabular-nums">{num(r.hours)} h</b><span className="w-12 text-right text-tinta2 tabular-nums">{Math.round((r.hours / soma) * 100)}%</span></li>)}
          </ul>
        </Bloco>
        <Bloco titulo="Marcos de horas" descricao="Quem chega a essa carga pode cursar o que depende dela.">
          {c.milestones.length === 0 ? <p className="text-tinta2">Esta matriz não tem marcos.</p> : (
            <ol className="divide-y divide-linha2">
              {[...c.milestones].sort((a, b) => a.hours - b.hours).map((m) => {
                const presas = [...g.milestones.entries()].filter(([, k]) => k.includes(m.key)).map(([seq]) => g.bySeq.get(seq)?.name).filter(Boolean);
                return <li key={m.key} className="py-2.5"><p className="flex items-baseline gap-3"><b className="font-placa text-lg">{num(m.hours)} h</b><Codigo>{m.key}</Codigo></p><p>{m.description}</p>{presas.length > 0 && <p className="text-sm text-tinta2">Exigido por {presas.join(", ")}</p>}</li>;
              })}
            </ol>
          )}
        </Bloco>
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
        <Filtros rotulo="Tipo de disciplina" valor={tipo} onChange={setTipo} opcoes={TIPOS.map((t) => ({ ...t, n: c.subjects.filter((s) => t.v === "todas" || (t.v === "ob") === (s.groupOpt === 0)).length }))} />
        <Busca aria-label="Buscar disciplina" placeholder="Nome, código ou número" value={q} onChange={(e) => setQ(e.target.value)} className="w-full sm:w-72" />
      </div>
      <div className="borda mt-3 bg-plano">
        {linhas.length === 0 ? <Vazio className="px-5" titulo="Nenhuma disciplina com esse filtro" /> : (
          <Tabela rotulo="Disciplinas da matriz">
            <Cab><tr><Th>Nº</Th><Th>Código</Th><Th>Disciplina</Th><Th>Horas</Th><Th>Núcleo</Th><Th>Nível</Th><Th>Exige</Th><Th>Libera</Th></tr></Cab>
            <tbody>
              {linhas.map((s) => {
                const pede = g.requires.get(s.seq) ?? [], marcos = g.milestones.get(s.seq) ?? [], nivel = g.depth.get(s.seq) ?? 0;
                return (
                  <Tr key={s.seq}>
                    <Td className="text-tinta2 tabular-nums">{s.seq}</Td><Td>{s.code ? <Codigo>{s.code}</Codigo> : <span className="text-tinta2">sem código</span>}</Td>
                    <Td className="min-w-56 font-medium">{s.name}{s.groupOpt > 0 && <span className="block text-sm font-normal text-tinta2">optativa do grupo {s.groupOpt}</span>}</Td>
                    <Td className="tabular-nums">{s.hours}</Td><Td>{s.nucleus === "NC" ? "Comum" : "Específico"}</Td>
                    <Td><span className="flex items-end gap-0.5" title={`nível ${nivel + 1} de ${g.maxDepth + 1}`}><span className="mr-1.5 w-4 tabular-nums">{nivel + 1}</span>{Array.from({ length: g.maxDepth + 1 }, (_, i) => <i key={i} aria-hidden="true" className={i <= nivel ? "w-1 bg-tinta2" : "w-1 bg-trava-suave"} style={{ height: 4 + i * 1.5 }} />)}</span></Td>
                    <Td className="min-w-48">{!pede.length && !marcos.length ? <span className="text-tinta2">nada</span> : <span className="flex flex-wrap gap-1.5">{pede.map((e) => { const r = g.bySeq.get(e.from); return r && <Etiqueta key={`${e.from}${e.type}`} title={r.name} tom={e.type === "CO" ? "co" : "neutro"}>{e.type === "CO" && "junto com "}{r.code || r.name}</Etiqueta>; })}{marcos.map((k) => <Etiqueta key={k} tom="aviso" icone="cadeado">{k}</Etiqueta>)}</span>}</Td>
                    <Td className="tabular-nums">{g.unlocks.get(s.seq)?.length ?? 0}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Tabela>
        )}
      </div>
    </>
  );
}
