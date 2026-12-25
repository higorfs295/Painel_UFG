// Página pública. Server Component: o HTML sai pronto; só a cena, a cadeia e o decodificador
// hidratam. Segue o tema do aparelho e a cor de destaque escolhida, como o resto do painel.
import type { Metadata } from "next";
import Link from "next/link";
import { BrandWordmark } from "@/components/brand";
import { Peca } from "@/components/arte/peca";
import type { NomePeca } from "@/components/arte/pecas-indice";
import { Botao, Medidor } from "@/components/kit";
import { Cadeia } from "@/components/site/cadeia";
import { Decifrador } from "@/components/site/decifrador";
import { Simulador } from "@/components/site/simulador";
import { APP_NAME, APP_TAGLINE } from "@/lib/branding";
import { num } from "@/lib/utils";

export const metadata: Metadata = { title: { absolute: `${APP_NAME}, ${APP_TAGLINE}` }, description: APP_TAGLINE };

const REPO = "https://github.com/higorfs295/Painel_UFG";

const REGRA = [
  { rotulo: "Núcleo Comum", cor: "var(--serie-nc)", feito: 1184, min: 1600 },
  { rotulo: "Específico Obrigatório", cor: "var(--serie-neo)", feito: 704, min: 1984 },
  { rotulo: "Específico Optativo", cor: "var(--serie-opt)", feito: 128, min: 320 },
  { rotulo: "Núcleo Livre", cor: "var(--serie-nl)", feito: 160, min: 128 },
  { rotulo: "Atividades Complementares", cor: "var(--serie-ac)", feito: 60, min: 100 },
];

const COORDENACAO: { peca: NomePeca; titulo: string; texto: string }[] = [
  { peca: "projecao", titulo: "Relatório por curso", texto: "Quantos estão aptos a cada disciplina e onde a matriz trava. Só agregados, e só com cinco alunos ou mais." },
  { peca: "altofalante", titulo: "Avisos com data", texto: "Para todos, só alunos ou um curso, com dia para entrar e para sair do ar." },
  { peca: "cancela", titulo: "Calendário letivo", texto: "A virada do semestre é agendada uma vez e muda o painel de todo mundo." },
  { peca: "catraca", titulo: "Convites em lote", texto: "Cole a planilha da turma e cada pessoa recebe o próprio convite." },
];

export default function LandingPage() {
  const inteiro = "mx-auto max-w-[88rem] px-4 sm:px-8";
  return (
    <div className="min-h-svh">
      <header className="border-b-[1.5px] border-linha bg-plano">
        <div className={`${inteiro} flex h-16 items-center justify-between gap-4`}>
          <Link href="/" aria-label={`${APP_NAME}, início`}><BrandWordmark /></Link>
          <nav aria-label="Seções" className="flex items-center gap-6">
            <a href="#cadeia" className="hidden hover:underline md:block">Pré-requisitos</a>
            <a href="#grade" className="hidden hover:underline md:block">Grade</a>
            <a href="#coordenacao" className="hidden hover:underline md:block">Coordenação</a>
            <Botao asChild tamanho="p"><Link href="/entrar">Entrar</Link></Botao>
          </nav>
        </div>
      </header>

      <main>
        <Simulador />

        <section id="cadeia" className={`${inteiro} grid scroll-mt-6 gap-8 py-16 lg:grid-cols-[1fr_2fr] lg:py-24`}>
          <div>
            <h2 className="text-[2rem]">Reprovou em Cálculo 1? Veja o que fica sem energia</h2>
            <p className="mt-3 max-w-[46ch] text-tinta2">O mapa curricular mostra a matriz como um diagrama elétrico. Clique em Cálculo 2A para fechar o circuito, ou desligue Cálculo 1A e acompanhe a queda.</p>
          </div>
          <div className="borda chanfro-g bg-plano p-4 sm:p-6"><Cadeia /></div>
        </section>

        <section id="grade" className="scroll-mt-6 border-y-[1.5px] border-linha bg-plano"><div className={`${inteiro} py-16 lg:py-20`}><Decifrador /></div></section>

        <section className={`${inteiro} grid items-start gap-10 py-16 lg:grid-cols-2 lg:py-24`}>
          <div>
            <h2 className="text-[2rem]">Hora a mais num núcleo não cobre falta em outro</h2>
            <p className="mt-3 max-w-[52ch] text-tinta2">Cada núcleo conta até o mínimo da matriz e para ali. No exemplo, foram 160 h de Núcleo Livre, mas a matriz pede 128 h: são 128 h que entram na integralização.</p>
            <p className="mt-3 max-w-[52ch] text-tinta2">O que você marca como simulada entra só na projeção, nunca no que já está cumprido.</p>
          </div>
          <dl className="borda chanfro-g space-y-5 bg-plano p-6">
            {REGRA.map((r) => (
              <div key={r.rotulo}>
                <dt className="flex justify-between gap-3 font-medium">{r.rotulo}<span className="text-tinta2 tabular-nums">{num(Math.min(r.feito, r.min))} de {num(r.min)} h{r.feito > r.min && `, ${num(r.feito - r.min)} h além`}</span></dt>
                <dd className="mt-1.5"><Medidor rotulo={r.rotulo} pct={(r.feito / r.min) * 100} cor={r.cor} /></dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="coordenacao" className="scroll-mt-6 border-t-[1.5px] border-linha bg-destaque-suave">
          <div className={`${inteiro} pt-16`}>
            <h2 className="max-w-[24ch] text-[2rem]">A coordenação cuida do curso sem abrir o histórico de ninguém</h2>
            <ul className="mt-10 grid gap-x-8 gap-y-10 pb-16 sm:grid-cols-2 lg:grid-cols-4">
              {COORDENACAO.map((c) => (
                <li key={c.peca}><Peca nome={c.peca} className="h-40 w-auto" /><h3 className="mt-4 text-xl">{c.titulo}</h3><p className="mt-1.5 max-w-[34ch]">{c.texto}</p></li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="bg-[#01172f] text-[#e8eef6]">
        <div className={`${inteiro} grid gap-8 py-12 md:grid-cols-[1.4fr_1fr_1fr]`}>
          <div>
            <BrandWordmark className="[--marca-vidro:#01172f]" />
            <p className="mt-4 max-w-[44ch] text-[#a9b8cc]">Projeto independente e de código aberto. Não é um sistema oficial da UFG: confirme sempre a sua situação no SIGAA.</p>
          </div>
          <ul className="space-y-2">
            <li><Link href="/entrar" className="hover:underline">Entrar no painel</Link></li>
            <li><Link href="/cadastro" className="hover:underline">Criar conta</Link></li>
          </ul>
          <ul className="space-y-2">
            <li><a href={REPO} className="hover:underline">Código no GitHub</a></li>
            <li><a href={`${REPO}/issues`} className="hover:underline">Relatar um problema</a></li>
            <li><a href={`${REPO}/blob/main/SECURITY.md`} className="hover:underline">Política de segurança</a></li>
            <li><a href={`${REPO}/blob/main/LICENSE`} className="hover:underline">Licença MIT</a></li>
          </ul>
        </div>
      </footer>
    </div>
  );
}
