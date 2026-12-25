"use client";

// Faixa do topo: em que curso (ou área) a pessoa está, a busca e a conta.
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { BrandMark } from "@/components/brand";
import { Icone, Iniciais, Menu, MenuFio, MenuGatilho, MenuGrupoRadio, MenuItem, MenuPainel, MenuRadio, MenuTitulo } from "@/components/kit";
import { me } from "@/lib/api/endpoints";
import type { Enrollment, Theme } from "@/lib/api/types";
import { useApp, useAuth } from "@/lib/auth-store";
import { reportError } from "@/lib/monitoring";
import { openPalette } from "./command-palette";
import { inStudentArea } from "./nav-data";

const REPO = "https://github.com/higorfs295/Painel_UFG";

/** Nome do curso sem o sufixo institucional. */
export const shortCourse = (name: string) => (name.split(/\s+[—-]\s+/)[0] ?? name).trim();

function usePeriodo() {
  const user = useAuth((s) => s.user);
  const { data } = useQuery({ queryKey: ["me"], queryFn: me.profile, staleTime: 5 * 60_000 });
  const p = data?.period ?? user?.period;
  if (!p) return "";
  return p.onBreak ? `Férias, próximo período ${p.nextTerm}` : `Período ${p.label}`;
}

function OndeEstou({ enrollments }: { enrollments: Enrollment[] }) {
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const { enrollmentId, setEnrollment } = useApp();
  const router = useRouter(), pathname = usePathname(), periodo = usePeriodo();
  // admin fora do /painel está na área de administração (inclusive em Ajustes e Ajuda)
  const gestao = isAdmin && !inStudentArea(pathname);
  const atual = enrollments.find((e) => e.id === enrollmentId);
  const nome = gestao ? "Administração" : atual ? shortCourse(atual.course.name) : "Sem curso";
  return (
    <Menu modal={false}>
      <MenuGatilho aria-label={`${isAdmin ? "Trocar de área ou de curso" : "Trocar de curso"} (${nome})`}
        className="group flex min-w-0 items-center gap-2 py-1 text-left">
        <span className="min-w-0">
          <span className="block truncate font-placa text-lg leading-tight font-semibold group-hover:underline">{nome}</span>
          {periodo && <span className="block truncate text-sm leading-tight text-tinta2">{periodo}</span>}
        </span>
        <Icone nome="trocar" className="text-tinta2" />
      </MenuGatilho>
      <MenuPainel align="start" className="max-w-[min(24rem,calc(100vw-1rem))]">
        {isAdmin && <><MenuItem icone="escudo" onSelect={() => router.push("/admin")}>Administração</MenuItem><MenuFio /></>}
        <MenuTitulo>{isAdmin ? "Meu painel" : "Cursos que você acompanha"}</MenuTitulo>
        <MenuGrupoRadio value={gestao ? "" : enrollmentId ?? ""} onValueChange={(id) => { setEnrollment(id); if (!inStudentArea(pathname)) router.push("/painel"); }}>
          {enrollments.map((e) => (
            <MenuRadio key={e.id} value={e.id}><span className="block leading-tight">{shortCourse(e.course.name)}</span><span className="text-sm text-tinta2">{e.course.slug}</span></MenuRadio>
          ))}
        </MenuGrupoRadio>
        {isAdmin && enrollments.length === 0 && <MenuItem icone="mochila" onSelect={() => router.push("/painel")}>Acompanhar o meu curso também</MenuItem>}
        <MenuFio />
        <MenuItem icone="mais" onSelect={() => router.push("/config#cursos")}>Adicionar curso</MenuItem>
      </MenuPainel>
    </Menu>
  );
}

function Conta({ onLogout }: { onLogout: () => void }) {
  const { theme, setTheme } = useTheme();
  const { user, patchUser } = useAuth();
  const router = useRouter();
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  function escolher(v: string) {
    const t = v as Theme;
    setTheme(t); patchUser({ theme: t });
    me.updateSettings({ theme: t }).catch(reportError); // se falhar, vale ao menos nesta sessão
  }
  return (
    <Menu>
      <MenuGatilho aria-label="Menu da conta" className="flex items-center gap-2.5">
        <Iniciais nome={user?.name ?? "?"} />
        <span className="hidden max-w-40 truncate text-[0.95rem] font-medium xl:block">{user?.name}</span>
      </MenuGatilho>
      <MenuPainel align="end">
        <MenuTitulo>{user?.email}</MenuTitulo>
        <MenuFio />
        <MenuTitulo>Tema</MenuTitulo>
        <MenuGrupoRadio value={montado ? theme : undefined} onValueChange={escolher}>
          <MenuRadio value="light">Claro</MenuRadio><MenuRadio value="dark">Escuro</MenuRadio><MenuRadio value="system">Igual ao do aparelho</MenuRadio>
        </MenuGrupoRadio>
        <MenuFio />
        <MenuItem icone="maleta" onSelect={() => router.push("/config")}>Ajustes</MenuItem>
        <MenuItem icone="duvida" onSelect={() => router.push("/ajuda")}>Ajuda</MenuItem>
        <MenuItem icone="github" asChild><a href={REPO} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 px-3.5 py-1.5"><Icone nome="github" />Código-fonte</a></MenuItem>
        <MenuFio />
        <MenuItem icone="sair" onSelect={onLogout}>Sair</MenuItem>
      </MenuPainel>
    </Menu>
  );
}

export function Topo({ enrollments, onLogout }: { enrollments: Enrollment[]; onLogout: () => void }) {
  return (
    <div className="flex h-16 items-center gap-4 border-b-[1.5px] border-linha bg-plano px-4 sm:px-6 lg:px-8">
      <Link href="/" className="lg:hidden" aria-label="Página inicial"><BrandMark /></Link>
      <OndeEstou enrollments={enrollments} />
      <button type="button" onClick={openPalette} aria-label="Buscar páginas e comandos"
        className="borda chanfro-p ml-auto flex h-10 items-center gap-2.5 bg-plano2 px-2.5 text-tinta2 hover:text-tinta md:w-72">
        <Icone nome="busca" /><span className="hidden flex-1 text-left md:block">Ir para…</span><kbd className="hidden font-placa text-sm md:block">Ctrl K</kbd>
      </button>
      <Conta onLogout={onLogout} />
    </div>
  );
}
