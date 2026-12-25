"use client";

// RF-29: monta a grade a partir do que já está marcado como cursando ou simulada. A pessoa
// digita só o código de horário; nome, sigla, horas e cor vêm da matriz (servidor).
import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bloco, Botao, Caixa, Carregando, Entrada, Falha, Icone, Janelinha } from "@/components/kit";
import { keys } from "@/hooks/use-progress";
import { schedules } from "@/lib/api/endpoints";
import { parseSIGAA } from "@/lib/sigaa";
import { cx } from "@/lib/utils";

export function PuxarDoSemestre({ scenarioId, enrollmentId }: { scenarioId: string; enrollmentId: string }) {
  const qc = useQueryClient();
  const [codigos, setCodigos] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const { data, isError, refetch } = useQuery({ queryKey: keys.candidates(scenarioId), queryFn: () => schedules.candidates(scenarioId) });
  const itens = data?.items ?? [], livres = itens.filter((c) => !c.alreadyInScenario);

  // tudo que ainda não está na grade vem marcado: o caminho comum é "quero todas"
  useEffect(() => { setSel(Object.fromEntries((data?.items ?? []).filter((c) => !c.alreadyInScenario).map((c) => [c.subjectId, true]))); }, [data]);

  const adicionar = useMutation({
    mutationFn: () => schedules.bulkAdd(scenarioId, livres.filter((c) => sel[c.subjectId]).map((c) => ({ subjectId: c.subjectId, sigaaCode: codigos[c.subjectId] ?? "" }))),
    onSuccess: (r) => {
      setCodigos({});
      qc.invalidateQueries({ queryKey: keys.scenarios(enrollmentId) });
      qc.invalidateQueries({ queryKey: keys.candidates(scenarioId) });
      toast.success(r.added > 0 ? `${r.added} ${r.added === 1 ? "disciplina" : "disciplinas"} na grade.` : "Nada novo para adicionar.");
    },
    onError: () => toast.error("Algum código de horário não vale. O formato é 24M12."),
  });
  const n = livres.filter((c) => sel[c.subjectId]).length;

  return (
    <Bloco titulo="Puxar do meu semestre" descricao={itens.length > 0 ? "Falta só o código de horário de cada uma." : undefined} corpo={itens.length > 0 ? "p-0" : undefined}>
      {isError ? <Falha tentar={() => refetch()}>As disciplinas do semestre não carregaram.</Falha> : !data ? <Carregando /> : itens.length === 0 ? (
        <p>Marque disciplinas como cursando ou simulada em <Link href="/painel/disciplinas" className="text-destaque-texto underline">Disciplinas</Link>. Elas aparecem aqui, prontas para entrar na grade.</p>
      ) : (
        <>
          <ul className="divide-y divide-linha2">
            {itens.map((c) => {
              const codigo = codigos[c.subjectId] ?? "", { slots, errs } = parseSIGAA(codigo), ruim = codigo.trim() !== "" && errs.length > 0;
              return (
                <li key={c.subjectId} className="flex items-center gap-3 px-5 py-2.5">
                  {c.alreadyInScenario ? <Icone nome="certo" rotulo="já na grade" className="text-ok-texto" /> : <Caixa checked={!!sel[c.subjectId]} onCheckedChange={() => setSel((s) => ({ ...s, [c.subjectId]: !s[c.subjectId] }))} aria-label={`Selecionar ${c.name}`} />}
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate font-medium">{c.name}</span>
                    <span className="flex items-center gap-1.5 text-sm text-tinta2"><Janelinha s={c.state === "ENROLLED" ? "cursando" : "simulada"} />{c.state === "ENROLLED" ? "cursando" : "simulada"}, {c.hours} h</span>
                  </span>
                  {!c.alreadyInScenario && (
                    <span className="w-28 shrink-0">
                      <Entrada value={codigo} onChange={(e) => setCodigos((s) => ({ ...s, [c.subjectId]: e.target.value }))} placeholder="24M12" aria-label={`Código de horário de ${c.name}`} aria-invalid={ruim} className="font-placa uppercase" />
                      <span className={cx("block text-xs", ruim ? "text-perigo-texto" : "text-tinta2")}>{ruim ? "não reconhecido" : slots.length ? `${slots.length} ${slots.length === 1 ? "aula" : "aulas"}` : "pode ficar vazio"}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="border-t-[1.5px] border-linha px-5 py-3">
            {livres.length === 0 ? <span className="text-tinta2">Tudo já está na grade.</span> : <Botao disabled={n === 0} carregando={adicionar.isPending} onClick={() => adicionar.mutate()}>{`Adicionar ${n} à grade`}</Botao>}
          </div>
        </>
      )}
    </Bloco>
  );
}
