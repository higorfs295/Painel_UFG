"use client";

// Relatórios: retrato ACADÊMICO AGREGADO de um curso. Nada individual: o servidor só manda
// contagens e médias, e esconde o relatório inteiro de cursos com menos de 5 alunos. Notas
// não entram.
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Cena } from "@/components/arte/cena";
import { Bloco, Carregando, Falha, Grafico, Icone, Medidor, Mostradores, Numero, Ranking, Selecao, Vazio } from "@/components/kit";
import { Exportar } from "@/components/painel/exportar";
import { admin } from "@/lib/api/endpoints";
import type { CourseReport, ReportSubject } from "@/lib/api/types";
import { corDaComposicao } from "@/lib/cores";
import { num } from "@/lib/utils";

type Completo = Extract<CourseReport, { suppressed: false }>;
const pct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
const alunos = (n: number) => (n === 1 ? "1 aluno" : `${num(n)} alunos`);

export default function AdminRelatoriosPage() {
  return <Suspense fallback={<Carregando className="h-96" />}><Relatorios /></Suspense>;
}

function Relatorios() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: a, isSuccess } = useQuery({ queryKey: ["admin-analytics"], queryFn: admin.analytics });
  const lista = useMemo(() => a?.courses ?? [], [a]);
  const [slug, setSlug] = useState(params.get("curso") ?? "");
  useEffect(() => { if (!slug && lista.length) setSlug([...lista].sort((x, y) => y.enrollments - x.enrollments)[0]!.slug); }, [lista, slug]);
  const { data: r, isError, refetch } = useQuery({ queryKey: ["report", slug], queryFn: () => admin.courseReport(slug), enabled: !!slug });
  const ok: Completo | null = r && r.suppressed === false ? r : null;

  return (
    <>
      <Cena peca="projecao" titulo="Retrato do curso" descricao="Como a turma está, somada: serve para planejar a oferta e achar gargalos. Ninguém é identificado e notas não entram."
        acoes={<>
          <Selecao aria-label="Curso" className="w-full sm:w-[28rem]" value={slug} onChange={(e) => { setSlug(e.target.value); router.replace(`/admin/relatorios?curso=${e.target.value}`); }}>
            {lista.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </Selecao>
          {ok && <Exportar tamanho="m" nome={`relatorio-${ok.course.slug}`} linhas={ok.subjects} colunas={[
            { header: "Nº", value: (s) => s.seq }, { header: "Código", value: (s) => s.code }, { header: "Disciplina", value: (s) => s.name }, { header: "CH", value: (s) => s.hours }, { header: "Aprovados", value: (s) => s.approved },
            { header: "Cursando", value: (s) => s.enrolled }, { header: "Aptos", value: (s) => s.apt }, { header: "Pendentes", value: (s) => s.pending }, { header: "Libera", value: (s) => s.unlocks },
          ]} />}
        </>} />

      <div className="mt-6">
        {isSuccess && lista.length === 0 ? <Bloco><Vazio titulo="Nenhum curso para analisar">Importe uma matriz em Cursos.</Vazio></Bloco>
          : isError ? <Falha tentar={() => refetch()}>O relatório não carregou.</Falha>
          : !r ? <Carregando className="h-96" />
          : r.suppressed ? (
            <Bloco corpo="flex flex-wrap items-center gap-6 p-7">
              <Icone nome="olho-fechado" className="size-14 text-tinta2" />
              <div className="min-w-64 flex-1">
                <h2 className="text-2xl">Relatório oculto para proteger os alunos</h2>
                <p className="mt-2 max-w-[60ch]">{r.course.name} tem {alunos(r.students)}. Com menos de {r.minGroup}, uma média já revela o progresso de alguém, então o servidor não calcula nada.</p>
              </div>
            </Bloco>
          ) : <Retrato r={r} />}
      </div>
    </>
  );
}

function Retrato({ r }: { r: Completo }) {
  const topo = (f: (s: ReportSubject) => number) => [...r.subjects].filter((s) => f(s) > 0).sort((a, b) => f(b) - f(a)).slice(0, 8);
  const peso = (s: ReportSubject) => s.pending * s.unlocks;
  const itens = (l: ReportSubject[], f: (s: ReportSubject) => number, nota?: (s: ReportSubject) => string) => l.map((s) => ({ chave: String(s.seq), rotulo: s.name, valor: f(s), nota: nota?.(s) }));
  const aptos = topo((s) => s.apt), cursando = topo((s) => s.enrolled), gargalos = topo(peso);
  return (
    <>
      <Mostradores>
        <Numero valor={num(r.students)} rotulo="Alunos" nota={r.cohorts.length === 1 ? "de um período de ingresso" : `de ${r.cohorts.length} períodos de ingresso`} />
        <Numero valor={pct(r.progress.avgPct)} rotulo="Integralização média" nota={`metade da turma passou de ${pct(r.progress.medianPct)}`} />
        <Numero valor={num(r.subjects.reduce((s, x) => s + x.enrolled, 0))} rotulo="Cursando agora" nota="somando todas as disciplinas" />
        <Numero valor={num(r.subjects.reduce((s, x) => s + x.apt, 0))} rotulo="Aptos sem cursar" nota="soma, disciplina a disciplina, de quem já pode cursá-la" />
      </Mostradores>
      <p className="mt-3 text-tinta2">Calculado às {new Date(r.generatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}. O servidor refaz a conta no máximo uma vez por minuto.</p>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Bloco titulo="Distribuição da integralização" descricao="Quantos alunos em cada faixa de curso concluído.">
          <Grafico altura={240} rotulosX={10} rotulo="Alunos por faixa de integralização" formato={num} series={[{ chave: "n", rotulo: "Alunos", cor: "var(--serie-nc)" }]} dados={r.progress.histogram.map((b) => ({ x: `${b.from}–${b.to}%`, valores: { n: b.count } }))} />
        </Bloco>
        <Bloco titulo="Marcos alcançados" descricao="Parte da turma que já chegou a cada carga.">
          {r.milestones.length === 0 ? <p className="text-tinta2">A matriz não tem marcos.</p> : (
            <ul className="space-y-4">{r.milestones.map((m) => <li key={m.key} title={m.description}><p className="flex justify-between"><span><b className="font-placa">{m.key}</b> <span className="text-tinta2">{num(m.hours)} h</span></span><b className="tabular-nums">{pct(m.reachedPct)}</b></p><Medidor className="mt-1.5" rotulo={`${m.key}, parte da turma`} pct={m.reachedPct} /></li>)}</ul>
          )}
        </Bloco>
        <Bloco titulo="Núcleos" descricao="Média da turma em cada núcleo e quantos já fecharam o mínimo.">
          <ul className="space-y-4">{r.compositions.map((c, i) => <li key={c.key}><p className="flex flex-wrap justify-between gap-x-4"><span className="font-medium">{c.label}</span><span className="text-tinta2 tabular-nums">média {pct(c.avgPct)}, {pct(c.completedPct)} fecharam</span></p><Medidor className="mt-1.5" rotulo={c.label} pct={c.avgPct} cor={corDaComposicao(c.key, i)} /></li>)}</ul>
        </Bloco>
        <Bloco titulo="Períodos de ingresso" descricao="Como cada aluno informou.">
          <Grafico rotulo="Alunos por período de ingresso" formato={num} series={[{ chave: "n", rotulo: "Alunos", cor: "var(--serie-neo)" }]} dados={r.cohorts.map((c) => ({ x: c.term, valores: { n: c.count } }))} />
        </Bloco>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Bloco titulo="Demanda do próximo período" descricao="Já cumpriram os requisitos e ainda não cursaram.">{aptos.length ? <Ranking itens={itens(aptos, (s) => s.apt)} max={r.students} formato={alunos} /> : <p className="text-tinta2">Ninguém apto a uma disciplina nova, ou a turma ainda não marcou o que cursou.</p>}</Bloco>
        <Bloco titulo="Mais cursadas agora" descricao="Marcadas como cursando.">{cursando.length ? <Ranking itens={itens(cursando, (s) => s.enrolled)} max={r.students} formato={alunos} cor="var(--cursando)" /> : <p className="text-tinta2">Nenhuma disciplina marcada como cursando.</p>}</Bloco>
        <Bloco titulo="Gargalos" descricao="Pendentes para muita gente e que travam muitas outras. A barra multiplica os dois números.">{gargalos.length ? <Ranking itens={gargalos.map((s) => ({ chave: String(s.seq), rotulo: s.name, valor: peso(s), nota: `pendente para ${s.pending}, libera ${s.unlocks}` }))} formato={() => ""} cor="var(--perigo)" /> : <p className="text-tinta2">Nenhum gargalo visível.</p>}</Bloco>
      </div>
      <p className="mt-4 text-sm text-tinta2">Calculado agora, do que os alunos marcaram. “Apto” usa a mesma regra de requisitos do painel do aluno, e as simuladas contam como pendentes. Cursos com menos de {r.minGroup} alunos não têm relatório.</p>
    </>
  );
}
