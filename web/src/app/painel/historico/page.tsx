"use client";

// Histórico (RF-22/23): média global ponderada pela carga horária, ritmo por período, conquistas
// e o histórico escolar completo, com o filtro de período valendo também para o CSV.
import { useMemo, useState } from "react";
import { Cena } from "@/components/arte/cena";
import { Bloco, Cab, Carregando, Codigo, EtiquetaSituacao, Falha, Grafico, Icone, Mostradores, Numero, Selecao, Tabela, Td, Th, Tr, Vazio, type NomeIcone } from "@/components/kit";
import { Exportar } from "@/components/painel/exportar";
import { useAchievements, useHistory } from "@/hooks/use-progress";
import { ptNum } from "@/lib/csv";
import { cx, dec, num } from "@/lib/utils";

/** chave da conquista (backend: domain/achievements.ts) → ícone */
const EMBLEMA: Record<string, NomeIcone> = {
  "primeira-luz": "sol", "em-movimento": "play", trilheiro: "mochila", "caminho-aberto": "placa", "raiz-profunda": "arvore", "meio-do-cerrado": "mapa",
  "reta-final": "alvo", horizonte: "chapeu", "marco-zero": "marcador", "todos-os-marcos": "bandeira", colecionador: "folha", notavel: "livro", constante: "fogo", arquiteto: "semana",
};

export default function HistoricoPage() {
  const { data, isError, refetch } = useHistory();
  const { data: ach } = useAchievements();
  const [periodo, setPeriodo] = useState("");
  const registros = useMemo(() => (data?.records ?? []).filter((r) => !periodo || r.term === periodo), [data, periodo]);

  return (
    <>
      <Cena peca="arquivo" titulo="Histórico acadêmico" descricao="Notas, ritmo e conquistas, calculados do que você marcou como aprovado com nota e período." />
      {!data ? <div className="mt-6">{isError ? <Falha tentar={() => refetch()}>O histórico não carregou.</Falha> : <Carregando className="h-96" />}</div> : (
        <>
          <Mostradores className="mt-6">
            <Numero valor={dec(data.mga)} rotulo="Média global" nota="ponderada pela carga horária" />
            <Numero valor={data.pace.avgHoursPerTerm != null ? `${num(data.pace.avgHoursPerTerm)} h` : "—"} rotulo="Por período" nota="média dos períodos registrados" />
            <Numero valor={`${num(data.totals.remaining)} h`} rotulo="Faltam" nota={`de ${num(data.totals.required)} h do curso`} />
            <Numero valor={data.pace.estTermsLeft ?? "—"} rotulo="Períodos restantes" nota="mantendo esse ritmo" />
          </Mostradores>

          {data.terms.length > 0 && (
            <div className="mt-6 grid items-start gap-6 xl:grid-cols-2">
              <Bloco titulo="Horas por período">
                <Grafico rotulo="Horas aprovadas por período" formato={(n) => `${num(n)} h`} series={[{ chave: "h", rotulo: "Horas aprovadas", cor: "var(--serie-nc)" }]}
                  dados={data.terms.map((t) => ({ x: t.term, valores: { h: t.hours }, detalhe: `${t.count} ${t.count === 1 ? "disciplina" : "disciplinas"}` }))} />
                {data.noTerm.count > 0 && <p className="mt-3 text-tinta2">{data.noTerm.count === 1 ? "Uma aprovada está" : `${data.noTerm.count} aprovadas estão`} sem período ({num(data.noTerm.hours)} h) e {data.noTerm.count === 1 ? "não aparece" : "não aparecem"} no gráfico.</p>}
              </Bloco>
              <Bloco titulo="Média por período">
                <Grafico tipo="linha" inteiro={false} rotulo="Média das notas por período" formato={(n) => dec(n, 1)} series={[{ chave: "m", rotulo: "Média", cor: "var(--serie-neo)" }]}
                  dados={data.terms.filter((t) => t.avg != null).map((t) => ({ x: t.term, valores: { m: t.avg! } }))} />
              </Bloco>
            </div>
          )}

          {ach && (
            <Bloco className="mt-6" titulo="Conquistas" acao={<span className="text-tinta2 tabular-nums">{ach.earned} de {ach.total}</span>}>
              <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {ach.achievements.map((a) => (
                  <li key={a.key} className="flex items-center gap-3.5">
                    <span className="relative grid size-13 shrink-0 place-items-center">
                      <svg viewBox="0 0 52 52" aria-hidden="true" className="absolute inset-0"><path d="M14 4h24l11 22-11 22H14L3 26z" strokeWidth="2" strokeDasharray={a.earned ? undefined : "4 3"} style={{ fill: a.earned ? "var(--destaque)" : "var(--plano2)", stroke: a.earned ? "var(--linha)" : "var(--trava)" }} /></svg>
                      <Icone nome={EMBLEMA[a.key] ?? "estrela"} className={cx("relative size-6", a.earned ? "text-sobre-destaque" : "text-trava")} />
                    </span>
                    <span className="min-w-0 leading-tight"><b className={cx("block", !a.earned && "font-medium text-tinta2")}>{a.label}</b><span className="text-sm text-tinta2">{a.desc}</span><span className="sr-only">{a.earned ? ", alcançada" : ", ainda não"}</span></span>
                  </li>
                ))}
              </ul>
            </Bloco>
          )}

          <Bloco className="mt-6" titulo="Histórico escolar" corpo="p-0" acao={
            <span className="flex flex-wrap items-center gap-2">
              <Selecao aria-label="Filtrar por período" value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="w-48">
                <option value="">Todos os períodos</option>{data.terms.map((t) => <option key={t.term} value={t.term}>{t.term}</option>)}
              </Selecao>
              <Exportar nome="historico" linhas={registros} colunas={[
                { header: "Período", value: (r) => r.term ?? "" }, { header: "Código", value: (r) => r.code }, { header: "Disciplina", value: (r) => r.name }, { header: "CH", value: (r) => r.hours },
                { header: "Nota", value: (r) => ptNum(r.grade) }, { header: "Faltas", value: (r) => r.absences ?? "" }, { header: "Situação", value: (r) => (r.state === "APPROVED" ? "Aprovada" : "Cursando") },
              ]} />
            </span>}>
            {registros.length === 0 ? <Vazio className="px-5" titulo={periodo ? `Nada registrado em ${periodo}` : "Nada registrado ainda"} /> : (
              <Tabela rotulo="Histórico escolar">
                <Cab><tr><Th>Período</Th><Th>Código</Th><Th>Disciplina</Th><Th>Horas</Th><Th>Nota</Th><Th>Faltas</Th><Th>Situação</Th></tr></Cab>
                <tbody>
                  {registros.map((r) => (
                    <Tr key={r.seq}>
                      <Td className="tabular-nums">{r.term ?? <span className="text-tinta2">sem período</span>}</Td><Td>{r.code && <Codigo>{r.code}</Codigo>}</Td><Td className="min-w-52 font-medium">{r.name}</Td>
                      <Td className="tabular-nums">{r.hours}</Td><Td className="tabular-nums">{dec(r.grade, 1)}</Td><Td className="tabular-nums">{r.absences ?? "—"}</Td>
                      <Td><EtiquetaSituacao s={r.state === "APPROVED" ? "aprovada" : r.state === "ENROLLED" ? "cursando" : "simulada"} /></Td>
                    </Tr>
                  ))}
                </tbody>
              </Tabela>
            )}
          </Bloco>
        </>
      )}
    </>
  );
}
