"use client";

// Monitor (RF-27): saúde e tráfego da API ao vivo. Uma luz por minuto na última hora, latência,
// respostas por tipo e rotas. Atualiza sozinho a cada 10 s enquanto a aba está aberta.
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Cena } from "@/components/arte/cena";
import { Bloco, Carregando, Codigo, Etiqueta, Falha, Grafico, Icone, Mostradores, Numero, Ranking, type NomeIcone } from "@/components/kit";
import { admin } from "@/lib/api/endpoints";
import type { TimelinePoint } from "@/lib/api/types";
import { TOM, type Tom } from "@/lib/cores";
import { cx, num } from "@/lib/utils";

const hm = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
const hms = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const ms = (n: number | null) => (n == null ? "sem dados" : `${num(n)} ms`);
function tempoNoAr(s: number) {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d} d ${h} h` : h > 0 ? `${h} h ${m} min` : `${m} min`;
}
const luz = (p: TimelinePoint) => (p.count === 0 ? "bg-trava-suave" : p.errors5xx > 0 ? "bg-perigo" : p.errors4xx > 0 ? "bg-aviso" : "bg-ok");
const LUZES = [["bg-ok", "sem erro"], ["bg-aviso", "erro no pedido (4xx)"], ["bg-perigo", "erro no servidor (5xx)"], ["bg-trava-suave", "sem tráfego"]] as const;

export default function AdminMonitorPage() {
  const { data: m, isError, refetch, dataUpdatedAt } = useQuery({ queryKey: ["metrics"], queryFn: admin.metrics, refetchInterval: 10_000 });
  const linha = m?.http.timeline ?? [], hora = linha.reduce((s, p) => s + p.count, 0);
  const erros = m?.http.total ? (m.http.status.s5xx / m.http.total) * 100 : 0;
  const tipos: { r: string; n: number; tom: Tom; icone: NomeIcone }[] = m ? [
    { r: "Deu certo (2xx)", n: m.http.status.s2xx, tom: "ok", icone: "certo" }, { r: "Redirecionou ou não mudou (3xx)", n: m.http.status.s3xx, tom: "co", icone: "seta" },
    { r: "Erro no pedido (4xx)", n: m.http.status.s4xx, tom: "aviso", icone: "alerta" }, { r: "Erro no servidor (5xx)", n: m.http.status.s5xx, tom: "perigo", icone: "fechar" },
  ] : [];

  return (
    <>
      <Cena peca="rack" titulo="Monitor" descricao="Saúde e tráfego da API, ao vivo. Quem fez o quê fica na Auditoria."
        acoes={<p aria-live="off">{dataUpdatedAt ? <>Atualizado às <b className="tabular-nums">{hms.format(new Date(dataUpdatedAt))}</b>, de 10 em 10 segundos</> : "Conectando ao servidor"}</p>}
        lateral={m && <p>No ar há <b className="tabular-nums">{tempoNoAr(m.uptimeSec)}</b></p>} />

      {!m ? <div className="mt-6">{isError ? <Falha tentar={() => refetch()}>O servidor não respondeu ao monitor.</Falha> : <Carregando className="h-96" />}</div> : (
        <>
          {isError && <div className="mt-6"><Falha tentar={() => refetch()}>A última atualização falhou. Os números abaixo são de antes.</Falha></div>}
          <Mostradores className="mt-6">
            <Numero valor={m.db.ok ? ms(m.db.pingMs) : "falha"} rotulo="Banco de dados" nota={m.db.ok ? "tempo de uma consulta simples" : <span className="text-perigo-texto">não respondeu à consulta</span>} />
            <Numero valor={ms(m.http.latencyMs.p95)} rotulo="95% das respostas em até" nota={`metade em até ${ms(m.http.latencyMs.p50)}, 99% em até ${ms(m.http.latencyMs.p99)}`} />
            <Numero valor={num(hora)} rotulo="Pedidos na última hora" nota={`${num(m.http.total)} desde que subiu`} />
            <Numero valor={<span className={cx(erros > 1 && "text-perigo-texto")}>{erros.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span>} rotulo="Erros do servidor" nota={`${num(m.http.status.s5xx)} de ${num(m.http.total)} respostas`} />
          </Mostradores>

          <Bloco className="mt-6" titulo="Última hora" descricao="Cada luz é um minuto.">
            <div role="img" aria-label={`Última hora: ${linha.filter((p) => p.errors5xx > 0).length} minutos com erro do servidor, ${linha.filter((p) => p.count > 0).length} com tráfego.`} className="borda-fina flex h-11 gap-[3px] bg-plano2 p-1.5">
              {linha.map((p) => <span key={p.at} className={cx("min-w-0 flex-1", luz(p))} title={`${hm.format(new Date(p.at))}: ${p.count === 0 ? "sem tráfego" : `${p.count} pedidos, média de ${num(p.avgMs)} ms${p.errors4xx ? `, ${p.errors4xx} com erro 4xx` : ""}${p.errors5xx ? `, ${p.errors5xx} com erro 5xx` : ""}`}`} />)}
            </div>
            <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-sm">{LUZES.map(([c, r]) => <li key={r} className="flex items-center gap-2"><span aria-hidden="true" className={cx("h-3 w-2", c)} />{r}</li>)}</ul>
            <Grafico className="mt-6" rotulo="Pedidos por minuto" dados={linha.map((p) => ({ x: hm.format(new Date(p.at)), valores: { ok: p.count - p.errors5xx, erro: p.errors5xx }, detalhe: `média de ${num(p.avgMs)} ms` }))} series={[{ chave: "ok", rotulo: "Respondidos", cor: "var(--serie-nc)" }, { chave: "erro", rotulo: "Erros do servidor", cor: "var(--perigo)" }]} />
          </Bloco>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Bloco titulo="Respostas por tipo" descricao="Desde que o processo subiu.">
              <ul className="divide-y divide-linha2">{tipos.map((t) => <li key={t.r} className="flex items-center gap-3 py-2.5"><span className={cx("chanfro-p grid size-8 place-items-center [--c:5px]", TOM[t.tom].suave)}><Icone nome={t.icone} /></span><span className="flex-1 leading-tight">{t.r}</span><b className="tabular-nums">{num(t.n)}</b></li>)}</ul>
            </Bloco>
            <Bloco titulo="Rotas mais usadas">{m.http.topRoutes.length === 0 ? <p className="text-tinta2">Sem tráfego registrado ainda.</p> : <Ranking itens={m.http.topRoutes.map((r) => ({ chave: r.route, rotulo: <Codigo>{r.route}</Codigo>, valor: r.count }))} />}</Bloco>
            <Bloco titulo="Rotas mais lentas" descricao="Tempo médio de cada chamada.">
              {m.http.slowestRoutes.length === 0 ? <p className="text-tinta2">Sem tráfego registrado ainda.</p> : (
                <ul className="divide-y divide-linha2">{m.http.slowestRoutes.map((r) => <li key={r.route} className="flex items-center gap-3 py-2"><span className="min-w-0 flex-1 leading-tight"><Codigo className="block truncate" title={r.route}>{r.route}</Codigo><span className="text-sm text-tinta2">{r.count === 1 ? "1 chamada" : `${num(r.count)} chamadas`}, pico de {num(r.maxMs)} ms</span></span>{r.avgMs > 150 ? <Etiqueta tom={r.avgMs > 500 ? "perigo" : "aviso"}>{num(r.avgMs)} ms</Etiqueta> : <b className="tabular-nums">{num(r.avgMs)} ms</b>}</li>)}</ul>
              )}
            </Bloco>
          </div>
          <p className="mt-4 text-sm text-tinta2">Node {m.process.node}, {num(m.process.rssMb)} MB de memória no processo e {num(m.process.heapUsedMb)} MB em uso pelo JavaScript. Os contadores vivem na memória: reiniciar o servidor zera tudo. <Link href="/admin/auditoria" className="text-destaque-texto hover:underline">Abrir a Auditoria</Link></p>
        </>
      )}
    </>
  );
}
