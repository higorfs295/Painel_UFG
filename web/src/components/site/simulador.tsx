"use client";

// Abertura do site: a cena do painel com a matriz real de Engenharia de Computação. O controle
// aprova disciplinas numa ordem possível de cursar e o prédio responde.
import Link from "next/link";
import { useMemo, useState } from "react";
import { Campus, descreverJanelas, type Janela } from "@/components/arte/campus";
import { Botao, Janelinha } from "@/components/kit";
import { ORDEM_SITUACAO, SITUACAO } from "@/lib/cores";
import { num } from "@/lib/utils";
import { CURSO, OBRIGATORIAS } from "./matriz-demo";

const N = OBRIGATORIAS.length;

export function Simulador() {
  const [n, setN] = useState(23);
  const { janelas, horas, flor, extras } = useMemo(() => {
    const feitas = new Set(OBRIGATORIAS.slice(0, n).map((d) => d[0]));
    const horas = OBRIGATORIAS.slice(0, n).reduce((s, d) => s + d[2], 0);
    let vagas = n < N ? 5 : 0; // cinco disciplinas em andamento no "período atual"
    const lista: Janela[] = OBRIGATORIAS.map(([seq, nome, , pre, marco]) => {
      if (feitas.has(seq)) return { seq, nome, situacao: "aprovada" };
      if (!pre.every((p) => feitas.has(p)) || horas < marco) return { seq, nome, situacao: "bloqueada" };
      return { seq, nome, situacao: vagas-- > 0 ? "cursando" : "disponivel" };
    });
    // no exemplo, optativas e complementares começam depois do primeiro terço do curso
    const flor = Math.max(0, Math.min(1, (n / N - 0.3) / 0.7));
    return { janelas: lista.sort((a, b) => a.seq - b.seq), horas, flor, extras: Math.round(flor * CURSO.outras) };
  }, [n]);
  const pct = Math.round(((horas + extras) / CURSO.total) * 100);

  return (
    <section aria-label="Apresentação">
      <Campus janelas={janelas} flor={flor} rotulo={descreverJanelas(janelas)} className="flex flex-col sm:block sm:h-[36rem]">
        <div className="mx-auto max-w-[88rem] px-4 pt-10 sm:px-8 sm:pt-20">
          <h1 className="max-w-[11ch] text-[2.9rem] leading-[1.02] font-bold sm:text-[4.4rem]">Veja quanto do curso já está aceso</h1>
          <p className="mt-5 max-w-[36ch] text-lg leading-snug">Cada janela é uma disciplina obrigatória. O que falta fora delas floresce no ipê.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Botao asChild tamanho="g"><Link href="/entrar">Entrar</Link></Botao>
            <Botao asChild tamanho="g" variante="linha"><Link href="/cadastro">Criar conta</Link></Botao>
          </div>
        </div>
      </Campus>
      <div className="border-y-[1.5px] border-linha bg-plano">
        <div className="mx-auto grid max-w-[88rem] items-center gap-x-10 gap-y-5 px-4 py-6 sm:px-8 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <label htmlFor="quantas" className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="font-placa text-xl font-semibold">Do calouro à colação</span>
              <span className="text-tinta2 tabular-nums">{n} de {N} obrigatórias aprovadas</span>
            </label>
            <input id="quantas" type="range" min={0} max={N} value={n} onChange={(e) => setN(Number(e.target.value))} className="corredica mt-3 w-full" aria-valuetext={`${n} disciplinas aprovadas, ${pct}% do curso`} />
            <p className="mt-2 text-sm text-tinta2">Exemplo com a matriz de 2021 de Engenharia de Computação da UFG.</p>
          </div>
          <p className="font-placa text-xl leading-tight" aria-live="polite">
            <b className="mr-3 text-[3.4rem] leading-none tabular-nums">{pct}%</b>
            <span className="text-tinta2 tabular-nums">{num(horas + extras)} h de {num(CURSO.total)} h</span>
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 lg:col-span-2">
            {ORDEM_SITUACAO.filter((s) => s !== "co" && s !== "simulada").map((s) => (
              <li key={s} className="flex items-center gap-2"><Janelinha s={s} />{SITUACAO[s].rotulo}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
