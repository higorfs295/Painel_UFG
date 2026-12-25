"use client";

// Navegação. No computador, um trilho fixo à esquerda com ícone e nome; no celular, uma barra
// embaixo com os quatro primeiros destinos e o resto numa folha.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand";
import { Icone } from "@/components/kit";
import { useAnnouncements } from "@/hooks/use-announcements";
import { useAuth } from "@/lib/auth-store";
import { APP_NAME } from "@/lib/branding";
import { cx } from "@/lib/utils";
import { inStudentArea, isActive, navFor, type NavItem } from "./nav-data";

function Contagem({ n }: { n: number }) {
  return n > 0 ? <span className="absolute top-1 right-1/2 z-1 min-w-5 translate-x-6 bg-perigo-texto px-1 text-center text-xs leading-5 font-bold text-plano tabular-nums" aria-label={`${n} não lido${n > 1 ? "s" : ""}`}>{n}</span> : null;
}

function Destino({ item, n, linha, celular }: { item: NavItem; n: number; linha?: boolean; celular?: boolean }) {
  const ativo = isActive(usePathname(), item);
  return (
    <Link href={item.href} aria-current={ativo ? "page" : undefined}
      className={cx("chanfro relative flex items-center no-underline transition-colors duration-150 -outline-offset-3",
        linha ? "min-h-12 gap-3 px-3 text-base" : "w-full flex-col gap-1 px-0.5 pt-2 pb-1.5 text-center text-[0.78rem] tracking-tight leading-[1.05]",
        ativo ? "bg-(--trilho-ativo) font-semibold text-(--trilho-ativo-tinta)" : cx("font-medium", linha ? "text-tinta hover:bg-plano2" : "text-(--trilho-tinta) hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)]"))}>
      <Icone nome={item.icone} className="size-6" />
      <span className={linha ? "flex-1" : "max-w-full"}>{(celular && item.curto) || item.label}</span>
      {item.badge && (linha ? n > 0 && <b className="tabular-nums" aria-label={`${n} não lidos`}>{n}</b> : <Contagem n={n} />)}
    </Link>
  );
}

function useNaoLidos() {
  const role = useAuth((s) => s.user?.role);
  const pathname = usePathname();
  // o admin só tem feed quando está na área de aluno
  return useAnnouncements(role !== "ADMIN" || inStudentArea(pathname)).unread;
}

export function Trilho() {
  const role = useAuth((s) => s.user?.role);
  const pathname = usePathname();
  const n = useNaoLidos();
  return (
    <nav aria-label="Navegação principal" className="fixed inset-y-0 left-0 z-30 hidden w-28 flex-col overflow-y-auto border-r-[1.5px] border-(--trilho-linha) bg-(--trilho) [scrollbar-width:none] lg:flex">
      <div className="flex h-16 shrink-0 items-center justify-center">
        <BrandMark className="size-8 text-(--trilho-tinta) [--marca-vidro:var(--trilho)]" />
        <span className="sr-only">{APP_NAME}</span>
      </div>
      <div className="flex flex-1 flex-col px-2 pb-3">
        {navFor(role, pathname).map((s, i, todas) => (
          <ul key={s.label || "principal"} role="list" aria-label={s.label || undefined}
            className={cx("space-y-0.5", i > 0 && "mt-1.5 border-t-[1.5px] border-[color-mix(in_srgb,var(--trilho-tinta)_35%,transparent)] pt-1.5", i === todas.length - 1 && "mt-auto")}>
            {s.items.map((item) => <li key={item.href}><Destino item={item} n={n} /></li>)}
          </ul>
        ))}
      </div>
    </nav>
  );
}

export function BarraDoCelular() {
  const role = useAuth((s) => s.user?.role);
  const pathname = usePathname();
  const n = useNaoLidos();
  const [aberta, setAberta] = useState(false);
  useEffect(() => setAberta(false), [pathname]);
  useEffect(() => {
    if (!aberta) return;
    const f = (e: KeyboardEvent) => { if (e.key === "Escape") setAberta(false); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [aberta]);
  const secoes = navFor(role, pathname);
  const itens = secoes.flatMap((s) => s.items);
  // no celular, o que se abre no dia a dia vem antes: início, disciplinas, cronograma e agenda
  const fixos = role === "ADMIN" && !inStudentArea(pathname) ? itens.slice(0, 4)
    : ["/painel", "/painel/disciplinas", "/painel/cronograma", "/painel/agenda"].map((h) => itens.find((i) => i.href === h)!);
  const noResto = !fixos.some((i) => isActive(pathname, i));
  return (
    <>
      {aberta && (
        <>
          <button type="button" aria-label="Fechar menu" onClick={() => setAberta(false)} className="fixed inset-0 z-30 animate-veu bg-[#01172f]/60 lg:hidden" />
          <div id="mais-destinos" className="fixed inset-x-0 bottom-16 z-40 max-h-[70dvh] animate-folha overflow-y-auto border-t-[1.5px] border-linha bg-plano p-3 lg:hidden">
            <ul className="grid gap-1 sm:grid-cols-2">{itens.filter((i) => !fixos.includes(i)).map((i) => <li key={i.href}><Destino item={i} n={n} linha /></li>)}</ul>
          </div>
        </>
      )}
      <nav aria-label="Navegação do celular" className="fixed inset-x-0 bottom-0 z-40 grid h-16 grid-cols-5 gap-0.5 border-t-[1.5px] border-(--trilho-linha) bg-(--trilho) p-1 lg:hidden">
        {fixos.map((i) => <Destino key={i.href} item={i} n={n} celular />)}
        <button type="button" aria-expanded={aberta} aria-controls="mais-destinos" onClick={() => setAberta((v) => !v)}
          className={cx("chanfro relative flex flex-col items-center gap-1 px-1 pt-2 pb-1.5 text-[0.8rem] leading-[1.05] font-medium -outline-offset-3", aberta || noResto ? "bg-(--trilho-ativo) text-(--trilho-ativo-tinta)" : "text-(--trilho-tinta)")}>
          <Icone nome={aberta ? "fechar" : "menu"} className="size-6" />Mais
          {!aberta && <Contagem n={n} />}
        </button>
      </nav>
    </>
  );
}
