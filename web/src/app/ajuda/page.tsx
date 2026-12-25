"use client";

// Ajuda e sobre: como o painel calcula, o que cada desenho quer dizer, atalhos e quem vê o quê.
import { Cena } from "@/components/arte/cena";
import { Bloco, Icone, Janelinha } from "@/components/kit";
import { APP_NAME } from "@/lib/branding";
import { ORDEM_SITUACAO, SITUACAO, corDaComposicao } from "@/lib/cores";

const PERGUNTAS: [string, string][] = [
  ["Como o total integralizado é calculado?", "Cada núcleo (Comum, Específico, Optativo, Livre e Atividades Complementares) soma só até o mínimo dele. Horas além do mínimo de um núcleo não adiantam a formatura em outro, mas ficam registradas como excedente."],
  ["O que muda entre Aprovada, Cursando e Simulada?", "Aprovada conta no total oficial. Cursando e Simulada contam só na projeção, que mostra como você fica se tudo der certo. Sem marcação, a disciplina está pendente."],
  ["Como funcionam os Extras?", "São as optativas de fora da matriz, o Núcleo Livre e as atividades complementares. Cada um tem uma situação (planejado, em andamento ou concluído) e uma categoria que você pode trocar. Ao trocar, as horas passam a somar no núcleo certo."],
  ["Como as recomendações são ordenadas?", "Pelo quanto cada disciplina disponível libera na matriz, direta e indiretamente. As que liberam obrigatórias vêm primeiro."],
  ["O que é o código do SIGAA no cronograma?", "É o código de horário da UFG. Em 24M12, por exemplo, 24 são segunda e quarta, M é de manhã e 12 são a primeira e a segunda aulas. O painel lê o código, monta a grade e aponta conflitos."],
  ["De onde vem o período letivo?", "De um calendário que a administração mantém e que vale para todos. Sem calendário cadastrado, o painel sugere o período pelo mês."],
  ["Como mudo a cor e a barra lateral?", "Em Ajustes, na aba Aparência. Dá para escolher o tema, a cor de destaque e a barra lateral. Fica salvo na conta e vale em qualquer aparelho."],
  ["Posso administrar e acompanhar o meu curso com a mesma conta?", "Sim. Quem administra escolhe o próprio curso em Meu painel, no menu lateral, e passa a ter as duas áreas."],
];
const NUCLEOS = [["NC", "Núcleo Comum"], ["NEO", "Específico obrigatório"], ["OPT", "Específico optativo"], ["NL", "Núcleo Livre"], ["AC", "Complementares"]] as const;
const ATALHOS: { teclas: string[]; faz: string }[] = [
  { teclas: ["Ctrl", "K"], faz: "Ir para qualquer página" },
  { teclas: ["A"], faz: "Disciplinas marcadas viram aprovadas" }, { teclas: ["C"], faz: "Viram cursando" }, { teclas: ["S"], faz: "Viram simuladas" }, { teclas: ["L"], faz: "Perdem a marcação" },
  { teclas: ["Esc"], faz: "Desmarca tudo ou fecha a janela" },
];

export default function AjudaPage() {
  return (
    <>
      <Cena peca="guiche" titulo="Ajuda & sobre" descricao={`Como o ${APP_NAME} calcula o seu progresso, o que cada desenho quer dizer e quem vê os seus dados.`} />
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="grid min-w-0 gap-6">
        <Bloco titulo="Perguntas frequentes" corpo="p-0">
          <div className="divide-y divide-linha2 border-t border-linha2">
            {PERGUNTAS.map(([p, r], i) => (
              <details key={p} open={i === 0} name="perguntas" className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-3.5 font-semibold -outline-offset-3 hover:bg-plano2 [&::-webkit-details-marker]:hidden">{p}<Icone nome="baixo" className="transition-transform duration-150 ease-seco group-open:rotate-180" /></summary>
                <p className="max-w-[68ch] px-5 pb-5">{r}</p>
              </details>
            ))}
          </div>
        </Bloco>
        <div className="grid items-start gap-6 md:grid-cols-2">
          <Bloco titulo="Cores dos núcleos"><ul className="space-y-2">{NUCLEOS.map(([k, r], i) => <li key={k} className="flex items-center gap-3"><span aria-hidden="true" className="h-3.5 w-7 -skew-x-[18deg]" style={{ background: corDaComposicao(k, i) }} />{r}</li>)}</ul></Bloco>
          <Bloco titulo="Teclado"><dl className="space-y-2.5">{ATALHOS.map((a) => <div key={a.faz} className="flex items-center gap-3"><dt className="flex w-24 shrink-0 gap-1">{a.teclas.map((t) => <kbd key={t} className="chanfro-p borda min-w-8 bg-plano2 px-2 text-center font-placa text-sm leading-6 font-semibold">{t}</kbd>)}</dt><dd>{a.faz}</dd></div>)}</dl></Bloco>
        </div>
        </div>
          <Bloco titulo="O prédio e as janelas" descricao="Na Visão geral, cada janela é uma obrigatória. Estas cores não mudam com a cor de destaque.">
            <ul className="space-y-3">{ORDEM_SITUACAO.map((s) => <li key={s} className="flex gap-3"><Janelinha s={s} className="mt-1" /><span className="leading-snug"><b>{SITUACAO[s].rotulo}</b><span className="block text-sm text-tinta2">{SITUACAO[s].explica.charAt(0).toUpperCase() + SITUACAO[s].explica.slice(1)}</span></span></li>)}</ul>
            <p className="mt-4 border-t border-linha2 pt-4">O ipê floresce com o que você faz além das obrigatórias: optativas, Núcleo Livre e complementares.</p>
          </Bloco>
      </div>
      <Bloco className="mt-6" titulo="Quem vê os seus dados">
        <ul className="grid gap-x-8 gap-y-5 md:grid-cols-3">
          <li><b className="block">O seu progresso é só seu</b>Disciplinas marcadas, notas, faltas, anotações, agenda e cenários aparecem apenas na sua conta.</li>
          <li><b className="block">A administração vê somas</b>Os relatórios mostram médias e contagens do curso, nunca uma linha por aluno. Com menos de 5 alunos o relatório não existe, e notas não entram em nenhum.</li>
          <li><b className="block">Da sua conta, ela vê o cadastro</b>Nome, e-mail, matrícula, turno, cursos, o último login e se há sessão aberta. Serve para convidar, matricular e dar suporte.</li>
        </ul>
        <p className="mt-5 border-t border-linha2 pt-4 text-tinta2">Dúvida sobre a sua matrícula na universidade é com a coordenação do curso: este painel é independente e não fala com o SIGAA. O código e as regras completas estão <a href="https://github.com/higorfs295/Painel_UFG" className="text-destaque-texto hover:underline">no GitHub</a>.</p>
      </Bloco>
    </>
  );
}
