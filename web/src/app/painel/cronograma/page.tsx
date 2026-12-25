"use client";

// Cronograma (RF-10/11/12/29): cenários de grade, disciplinas com código SIGAA validado no
// servidor, pintura das horas livres e o preenchimento a partir do semestre marcado.
import { useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, Campo, Carregando, Entrada, Falha, Icone, Losangos, Vazio } from "@/components/kit";
import { PuxarDoSemestre } from "@/components/painel/puxar-do-semestre";
import { RelogioDoDia } from "@/components/painel/relogio-do-dia";
import { keys, useEnrollmentId, useScenarios } from "@/hooks/use-progress";
import { schedules } from "@/lib/api/endpoints";
import { parseSIGAA, SLOTS } from "@/lib/sigaa";
import { cx } from "@/lib/utils";

const DIAS = [{ n: 2, rotulo: "Seg" }, { n: 3, rotulo: "Ter" }, { n: 4, rotulo: "Qua" }, { n: 5, rotulo: "Qui" }, { n: 6, rotulo: "Sex" }, { n: 7, rotulo: "Sáb" }];
/** cor + trama: a pintura também se lê sem cor */
const PINTURA = [
  { v: "estudo", rotulo: "Estudo", fundo: "repeating-linear-gradient(135deg, var(--co) 0 2px, var(--co-suave) 2px 7px)" },
  { v: "trabalho", rotulo: "Trabalho", fundo: "repeating-linear-gradient(90deg, var(--aviso) 0 2px, var(--aviso-suave) 2px 7px)" },
  { v: "pessoal", rotulo: "Pessoal", fundo: "radial-gradient(var(--simulada) 1.6px, var(--simulada-suave) 2px) 0 0 / 7px 7px" },
  { v: "livre", rotulo: "Livre", fundo: "var(--ok-suave)" },
] as const;
const CORES = ["#6FB3E8", "#E9B45A", "#B08CFF", "#4FD6A9", "#E88A8A", "#8FA3B2"];
const VAZIA = { name: "", sigla: "", hours: 0, docente: "", sigaaCode: "", color: CORES[0]! };

export default function CronogramaPage() {
  const matricula = useEnrollmentId();
  const qc = useQueryClient();
  const { data: cenarios, isError, refetch } = useScenarios();
  // guarda APENAS a escolha explícita; o cenário mostrado é calculado na renderização (um
  // efeito que reescrevia o id fazia o "Excluir" apagar o cenário errado)
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const ativo = cenarios?.find((s) => s.id === escolhido) ?? cenarios?.[0] ?? null;
  const [d, setD] = useState(VAZIA);
  const [pincel, setPincel] = useState<(typeof PINTURA)[number]["v"]>("estudo");
  const [nome, setNome] = useState("");
  const atualizar = () => qc.invalidateQueries({ queryKey: keys.scenarios(matricula!) });

  const criar = useMutation({ mutationFn: (n: string) => schedules.create(matricula!, n), onSuccess: (s) => { atualizar(); setEscolhido(s.id); setNome(""); toast.success(`Cenário “${s.name}” criado.`); }, onError: () => toast.error("O cenário não foi criado.") });
  const excluir = useMutation({ mutationFn: (id: string) => schedules.remove(id), onSuccess: () => { atualizar(); setEscolhido(null); toast.success("Cenário excluído."); }, onError: () => toast.error("O cenário não foi excluído.") });
  const somar = useMutation({ mutationFn: () => schedules.addDiscipline(ativo!.id, { ...d, docente: d.docente || undefined }), onSuccess: () => { atualizar(); setD(VAZIA); }, onError: () => toast.error("O código não vale. Exemplo: 24M12 é segunda e quarta, aulas 1 e 2 da manhã.") });
  const tirar = useMutation({ mutationFn: (v: { sid: string; did: string }) => schedules.removeDiscipline(v.sid, v.did), onSuccess: atualizar });
  const pintar = useMutation({ mutationFn: (v: { cellKey: string; category: string }) => schedules.paint(ativo!.id, v.cellKey, v.category), onSuccess: atualizar });

  // ocupação da grade; dois códigos na mesma célula são um choque de horário
  const { ocupacao, choques } = useMemo(() => {
    const ocupacao = new Map<string, { sigla: string; color: string }>(), choques = new Map<string, string[]>();
    ativo?.disciplines.forEach((x) => parseSIGAA(x.sigaaCode).slots.forEach((k) => {
      const ja = ocupacao.get(k);
      if (ja) choques.set(k, [...(choques.get(k) ?? [ja.sigla]), x.sigla]); else ocupacao.set(k, { sigla: x.sigla, color: x.color });
    }));
    return { ocupacao, choques };
  }, [ativo]);
  const pintadas = useMemo(() => new Map(ativo?.paints.map((p) => [p.cellKey, p.category]) ?? []), [ativo]);
  const pares = [...new Set([...choques.values()].map((s) => s.join(" e ")))];

  function tocar(celula: string) {
    if (ocupacao.has(celula)) return; // célula com aula não recebe pintura
    pintar.mutate({ cellKey: celula, category: pintadas.get(celula) === pincel ? "" : pincel }); // repintar a mesma = limpar
  }

  // grade navegável pelo teclado (padrão ARIA "grid", com um só tabindex 0 por vez)
  const [cursor, setCursor] = useState({ r: 0, c: 0 });
  const corpo = useRef<HTMLTableSectionElement>(null);
  function mover(r: number, c: number) {
    const rr = Math.max(0, Math.min(SLOTS.length - 1, r)), cc = Math.max(0, Math.min(DIAS.length - 1, c));
    setCursor({ r: rr, c: cc });
    corpo.current?.querySelector<HTMLElement>(`[data-r="${rr}"][data-c="${cc}"]`)?.focus();
  }
  function tecla(e: React.KeyboardEvent) {
    // lê a posição da célula realmente focada (DOM), evitando closure defasado
    const cel = (e.target as HTMLElement).closest<HTMLElement>("[data-r]");
    if (!cel) return;
    const r = Number(cel.dataset.r), c = Number(cel.dataset.c);
    const acao = ({
      ArrowUp: () => mover(r - 1, c), ArrowDown: () => mover(r + 1, c), ArrowLeft: () => mover(r, c - 1), ArrowRight: () => mover(r, c + 1),
      Home: () => mover(r, 0), End: () => mover(r, DIAS.length - 1), Enter: () => tocar(`${DIAS[c]!.n}-${SLOTS[r]!.id}`), " ": () => tocar(`${DIAS[c]!.n}-${SLOTS[r]!.id}`),
    } as Record<string, () => void>)[e.key];
    if (acao) { e.preventDefault(); acao(); }
  }

  return (
    <>
      <Cena peca="torre" titulo="Cronograma" descricao="Monte mais de um cenário e compare antes da matrícula." acoes={
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (nome.trim()) criar.mutate(nome.trim()); }}>
          <Campo rotulo="Novo cenário" className="w-52"><Entrada value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Plano 2027.1" /></Campo>
          <Botao type="submit" disabled={!nome.trim()} carregando={criar.isPending}>+ Cenário</Botao>
        </form>} />

      {isError ? <div className="mt-6"><Falha tentar={() => refetch()}>Os cenários não carregaram.</Falha></div> : !cenarios ? <Carregando className="mt-6 h-96" /> : !ativo ? (
        <Bloco className="mt-6"><Vazio titulo="Nenhum cenário ainda">Dê um nome ao primeiro ali em cima. Depois é só puxar as disciplinas do semestre.</Vazio></Bloco>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-3">
            <div className="flex max-w-full gap-1 overflow-x-auto" role="group" aria-label="Cenários">
              {cenarios.map((s) => (
                <button key={s.id} type="button" aria-pressed={s.id === ativo.id} onClick={() => setEscolhido(s.id)}
                  className={cx("chanfro-topo h-9 border-b-3 px-3.5 font-placa font-medium whitespace-nowrap -outline-offset-3", s.id === ativo.id ? "border-destaque bg-plano" : "border-linha2 text-tinta2 hover:bg-plano hover:text-tinta")}>{s.name}</button>
              ))}
            </div>
            <Botao variante="liso" tamanho="p" icone="lixo" className="text-perigo-texto" carregando={excluir.isPending} onClick={() => excluir.mutate(ativo.id)}>Excluir</Botao>
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[1fr_24rem]">
            <section aria-label="Grade" className="borda bg-plano">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b-[1.5px] border-linha px-4 py-3">
                <span className="text-tinta2">Pintar horas livres com</span>
                <Losangos rotulo="Pincel" valor={pincel} onChange={setPincel} opcoes={PINTURA.map((p) => ({ v: p.v, rotulo: p.rotulo, antes: <span aria-hidden="true" className="size-4 border border-linha" style={{ background: p.fundo }} /> }))} />
              </div>
              {pares.length > 0 && <p role="alert" className="flex items-start gap-2 border-b-[1.5px] border-linha bg-perigo-suave px-4 py-2.5 text-perigo-texto"><Icone nome="alerta" className="mt-0.5" />Choque de horário entre {pares.join("; ")}.</p>}
              <div className="overflow-x-auto">
                <table role="grid" aria-label="Grade semanal de horários" onKeyDown={tecla} className="w-full min-w-[34rem] table-fixed border-collapse text-sm">
                  <thead><tr role="row"><th role="columnheader" scope="col" className="w-26 py-2 text-left"><span className="sr-only">Horário</span></th>{DIAS.map((x) => <th key={x.n} role="columnheader" scope="col" className="border-l border-linha2 py-2 font-placa text-base font-semibold">{x.rotulo}</th>)}</tr></thead>
                  <tbody ref={corpo}>
                    {SLOTS.map((h, ri) => (
                      <tr key={h.id} role="row" className={cx("border-t", ri > 0 && h.id.endsWith("1") ? "border-t-[1.5px] border-linha" : "border-linha2")}>
                        <th role="rowheader" scope="row" className="px-3 text-left font-normal whitespace-nowrap tabular-nums"><b className="mr-2 inline-block w-5 font-placa font-semibold">{h.id}</b><span className="text-xs text-tinta2">{h.lab.slice(0, 5)}</span></th>
                        {DIAS.map((x, ci) => {
                          const k = `${x.n}-${h.id}`, aula = ocupacao.get(k), pc = pintadas.get(k), bate = choques.get(k);
                          return (
                            <td key={k} role="gridcell" data-r={ri} data-c={ci} tabIndex={cursor.r === ri && cursor.c === ci ? 0 : -1}
                              aria-label={aula ? `${x.rotulo} ${h.id}: ${bate ? `choque entre ${bate.join(" e ")}` : aula.sigla}` : `${x.rotulo} ${h.id}, ${pc ? `pintado ${pc}` : "vazio"}`}
                              onFocus={() => setCursor({ r: ri, c: ci })} onClick={() => { setCursor({ r: ri, c: ci }); tocar(k); }}
                              className={cx("h-8 border-l border-linha2 text-center font-semibold -outline-offset-2", !aula && "cursor-pointer hover:bg-destaque-suave")}
                              style={bate ? { background: "var(--perigo-texto)", color: "var(--plano)" } : aula ? { background: aula.color, color: "#01172f" } : { background: PINTURA.find((p) => p.v === pc)?.fundo }}>
                              {bate ? bate.join("/") : aula?.sigla}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <div className="space-y-6">
              <Bloco titulo="Hoje"><RelogioDoDia ocupacao={ocupacao} /></Bloco>
              {ativo.disciplines.length > 0 && (
                <Bloco titulo="Nesta grade" corpo="p-0">
                  <ul className="divide-y divide-linha2">
                    {ativo.disciplines.map((x) => (
                      <li key={x.id} className="flex items-center gap-3 px-5 py-2">
                        <span aria-hidden="true" className="size-4 shrink-0 border border-linha" style={{ background: x.color }} />
                        <span className="min-w-0 flex-1 truncate" title={x.name}><b>{x.sigla}</b> <span className="text-tinta2">{x.sigaaCode || "sem horário"}</span></span>
                        <button type="button" onClick={() => tirar.mutate({ sid: ativo.id, did: x.id })} aria-label={`Remover ${x.sigla}`} className="p-1 text-tinta2 hover:text-perigo-texto"><Icone nome="fechar" /></button>
                      </li>
                    ))}
                  </ul>
                </Bloco>
              )}
              <PuxarDoSemestre scenarioId={ativo.id} enrollmentId={matricula!} />
              <Bloco titulo="Adicionar à mão" descricao="Para o que está fora da matriz.">
                <form className="grid grid-cols-4 gap-3" onSubmit={(e) => { e.preventDefault(); if (d.name && d.sigla) somar.mutate(); }}>
                  <Campo rotulo="Nome" className="col-span-4"><Entrada value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} required /></Campo>
                  <Campo rotulo="Sigla" className="col-span-2"><Entrada value={d.sigla} onChange={(e) => setD({ ...d, sigla: e.target.value })} required /></Campo>
                  <Campo rotulo="Código SIGAA" className="col-span-2"><Entrada value={d.sigaaCode} onChange={(e) => setD({ ...d, sigaaCode: e.target.value })} placeholder="24M12" /></Campo>
                  <Campo rotulo="Docente" className="col-span-2"><Entrada value={d.docente} onChange={(e) => setD({ ...d, docente: e.target.value })} placeholder="opcional" /></Campo>
                  <Campo rotulo="CH"><Entrada type="number" min={0} value={d.hours} onChange={(e) => setD({ ...d, hours: Number(e.target.value) })} /></Campo>
                  <Campo rotulo="Cor"><Entrada type="color" value={d.color} onChange={(e) => setD({ ...d, color: e.target.value })} className="p-1" /></Campo>
                  <div className="col-span-4"><Botao type="submit" variante="linha" carregando={somar.isPending}>Adicionar</Botao></div>
                </form>
              </Bloco>
            </div>
          </div>
          <p className="mt-2 text-sm text-tinta2">Toque numa hora livre para pintar. No teclado, as setas andam pela grade e Enter pinta.</p>
        </>
      )}
    </>
  );
}
