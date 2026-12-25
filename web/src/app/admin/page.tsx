"use client";

// Visão do sistema (RF-21): cadastros, acessos e atividade da instância. Só números de conta e
// de uso; nada do progresso de alguém aparece aqui (os relatórios são agregados por curso).
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Registro } from "@/components/admin/registro";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, Calor, Carregando, Etiqueta, Faisca, Falha, Grafico, Mostradores, Numero, Ranking, Vazio } from "@/components/kit";
import { admin } from "@/lib/api/endpoints";
import type { SeriesPoint } from "@/lib/api/types";
import { cx, fmtDate, num } from "@/lib/utils";

const diaMes = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });
const deUTC = (d: string) => diaMes.format(new Date(`${d.slice(0, 10)}T00:00:00Z`)).replace(".", "");
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const link = "text-destaque-texto hover:underline";

export default function AdminHomePage() {
  const { data: a, isError, refetch } = useQuery({ queryKey: ["admin-analytics"], queryFn: admin.analytics, refetchInterval: 60_000 });
  const { data: periodos } = useQuery({ queryKey: ["admin-periods"], queryFn: admin.periods });
  const { data: m } = useQuery({ queryKey: ["metrics"], queryFn: admin.metrics, refetchInterval: 15_000 });
  const atual = periodos?.current;
  const erros = m && m.http.total ? m.http.status.s5xx / m.http.total : 0;

  return (
    <>
      <Cena peca="controle" titulo="Visão do sistema" descricao="Cadastros, acessos e atividade. São números de conta e de uso: o progresso dos alunos só aparece somado, em Relatórios."
        acoes={<>
          <Botao asChild icone="pessoa-mais"><Link href="/admin/usuarios?novo=1">Convidar usuário</Link></Botao>
          <Botao asChild variante="linha" icone="subir"><Link href="/admin/cursos?importar=1">Importar matriz</Link></Botao>
          <Botao asChild variante="linha" icone="megafone"><Link href="/admin/avisos?novo=1">Publicar aviso</Link></Botao>
        </>}
        lateral={atual && <p className="leading-tight"><Link href="/admin/periodos" className="font-placa text-xl font-semibold hover:underline">{atual.onBreak ? "Férias" : `Período ${atual.label}`}</Link><span className="block text-sm text-tinta2">{atual.nextStartsAt ? `${atual.nextTerm} começa em ${fmtDate.format(new Date(atual.nextStartsAt))}` : "nenhuma virada agendada"}</span></p>} />

      {!a ? <div className="mt-6">{isError ? <Falha tentar={() => refetch()}>Os números não carregaram.</Falha> : <Carregando className="h-96" />}</div> : (
        <>
          <Mostradores className="mt-6">
            <Numero valor={num(a.users.total)} rotulo="Contas" nota={`${num(a.users.students)} de aluno, ${num(a.users.admins)} de administração`} />
            <Numero valor={num(a.users.active7d)} rotulo="Entraram em 7 dias" nota={`${num(a.users.active30d)} nos últimos 30 dias`} />
            <Numero valor={num(a.courses.reduce((s, c) => s + c.enrollments, 0))} rotulo="Matrículas" nota={a.users.withoutCourse === 0 ? "todo aluno está em algum curso" : a.users.withoutCourse === 1 ? "um aluno ainda sem curso" : `${num(a.users.withoutCourse)} alunos ainda sem curso`} />
            <Numero valor={num(a.users.pendingInvites)} rotulo="Convites pendentes" nota={a.users.pendingInvites ? <Link href="/admin/usuarios?filtro=pendentes" className={link}>Ver quem falta entrar</Link> : "ninguém esperando"} />
          </Mostradores>

          <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
            <div className="grid min-w-0 gap-6">
              <Bloco titulo="Logins por dia" descricao="Últimas 26 semanas. Cada quadrado é um dia; quanto mais forte a cor, mais gente entrou.">
                <Calor dados={a.loginsByDay} rotulo="Logins por dia nas últimas 26 semanas" unidade={(n) => (n === 1 ? "1 login" : `${n} logins`)} />
                <ResumoDeLogins dados={a.loginsByDay} />
              </Bloco>
              <Bloco titulo="Cadastros por semana" descricao="Últimas 12 semanas, de segunda a domingo." acao={<span className="text-tinta2 tabular-nums">{num(a.users.new7d)} em 7 dias, {num(a.users.new30d)} em 30</span>}>
                <Grafico rotulo="Cadastros por semana" series={[{ chave: "n", rotulo: "Cadastros", cor: "var(--serie-nc)" }]} dados={a.signupsByWeek.map((s) => ({ x: deUTC(s.date), valores: { n: s.count } }))} />
              </Bloco>
              <Bloco titulo="Matrículas por curso" acao={<Link href="/admin/relatorios" className={link}>Relatórios</Link>}>
                {a.courses.length === 0 ? <Vazio compacto titulo="Nenhum curso ainda" acao={<Botao asChild variante="linha" tamanho="p"><Link href="/admin/cursos?importar=1">Importar a primeira matriz</Link></Botao>} />
                  : <Ranking itens={[...a.courses].sort((x, y) => y.enrollments - x.enrollments).map((c) => ({ chave: c.slug, rotulo: c.name, valor: c.enrollments, href: `/admin/relatorios?curso=${c.slug}` }))} formato={(n) => (n === 1 ? "1 aluno" : `${num(n)} alunos`)} />}
              </Bloco>
            </div>

            <div className="grid min-w-0 gap-6">
              <Bloco titulo="Servidor agora" acao={<Link href="/admin/monitor" className={link}>Monitor</Link>}>
                {!m ? <Carregando className="h-36" /> : (
                  <>
                    <Faisca valores={m.http.timeline.map((p) => p.count)} className="h-10" />
                    <p className="mt-1 text-sm text-tinta2">Requisições por minuto na última hora</p>
                    <dl className="mt-3 divide-y divide-linha2 border-t border-linha2 [&>div]:flex [&>div]:items-center [&>div]:justify-between [&>div]:py-2">
                      <div><dt>Banco de dados</dt><dd><Etiqueta tom={m.db.ok ? "ok" : "perigo"} icone={m.db.ok ? "certo" : "alerta"}>{m.db.ok ? `responde em ${num(m.db.pingMs)} ms` : "não responde"}</Etiqueta></dd></div>
                      <div><dt>95% das respostas em até</dt><dd className="font-semibold tabular-nums">{m.http.latencyMs.p95 != null ? `${num(m.http.latencyMs.p95)} ms` : "sem dados"}</dd></div>
                      <div><dt>Erros do servidor</dt><dd className={cx("font-semibold tabular-nums", erros > 0.01 && "text-perigo-texto")}>{(erros * 100).toFixed(1).replace(".", ",")}%</dd></div>
                      <div><dt>Avisos no ar</dt><dd className="font-semibold tabular-nums">{a.announcements.live}{a.announcements.scheduled > 0 && <span className="font-normal text-tinta2">, {a.announcements.scheduled} agendados</span>}</dd></div>
                    </dl>
                  </>
                )}
              </Bloco>
              <Bloco titulo="O que aconteceu" acao={<Link href="/admin/auditoria" className={link}>Auditoria</Link>} corpo="pt-1">
                {a.recent.length === 0 ? <p className="py-3 text-tinta2">Nada registrado ainda.</p> : <ol className="divide-y divide-linha2">{a.recent.slice(0, 8).map((e) => <Registro key={e.id} e={e} />)}</ol>}
              </Bloco>
              <Bloco titulo="Uso do painel" descricao="Desde o início, somando todas as contas.">
                <div className="grid grid-cols-2 gap-5">
                  <Numero valor={num(a.activity.subjectStatuses)} rotulo="disciplinas marcadas" /><Numero valor={num(a.activity.tasks)} rotulo="prazos na agenda" />
                  <Numero valor={num(a.activity.extras)} rotulo="componentes extras" /><Numero valor={num(a.activity.scenarios)} rotulo="cenários de grade" />
                </div>
              </Bloco>
            </div>
          </div>
        </>
      )}
    </>
  );
}

function ResumoDeLogins({ dados }: { dados: SeriesPoint[] }) {
  const total = dados.reduce((s, d) => s + d.count, 0);
  if (total === 0) return <p className="mt-3 text-tinta2">Ninguém entrou nesse período.</p>;
  const pico = dados.reduce((x, d) => (d.count > x.count ? d : x), dados[0]!);
  const porDia = Array<number>(7).fill(0);
  for (const d of dados) porDia[new Date(`${d.date.slice(0, 10)}T00:00:00Z`).getUTCDay()]! += d.count;
  const cheio = DIAS[porDia.indexOf(Math.max(...porDia))];
  return <p className="mt-3">Foram <b className="tabular-nums">{num(total)}</b> logins. O dia mais cheio foi {deUTC(pico.date)}, com <b className="tabular-nums">{pico.count}</b>, e o dia da semana com mais gente é {cheio}.</p>;
}
