"use client";

// Casca das rotas autenticadas: guarda de sessão, trilho, topo e conteúdo.
//
// A guarda espera o bootstrap terminar ("loading") antes de decidir; sem isso um F5 numa rota
// interna piscaria a tela de login. O aluno não administra. O ADMIN pode também cursar: entra
// no /painel e, sem matrícula, escolhe o curso como qualquer aluno.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Campo, Botao, Carregando, Passos, Selecao, Vazio } from "@/components/kit";
import { Peca } from "@/components/arte/peca";
import { setAccessToken } from "@/lib/api/client";
import { auth, courses, me } from "@/lib/api/endpoints";
import { clearSessionHint } from "@/lib/api/session-hint";
import { useApp, useAuth } from "@/lib/auth-store";
import { CommandPalette } from "./command-palette";
import { InstanceBanner } from "./instance-banner";
import { Topo } from "./topo";
import { BarraDoCelular, Trilho } from "./trilho";

/** Conta recém-criada ainda não tem matrícula (RF-17): escolhe o curso aqui. */
function EscolherCurso() {
  const qc = useQueryClient();
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const { data: lista } = useQuery({ queryKey: ["courses"], queryFn: courses.list });
  const [slug, setSlug] = useState("");
  const matricular = useMutation({
    mutationFn: (s: string) => me.selfEnroll(s),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["enrollments"] }),
  });
  return (
    <section aria-labelledby="escolha-curso" className="borda chanfro-g grid items-end gap-6 bg-plano p-6 sm:p-10 md:grid-cols-[1fr_auto]">
      <div className="max-w-lg">
        <h1 id="escolha-curso" className="text-[2.2rem]">{isAdmin ? "Acompanhar o seu curso" : "Escolha seu curso"}</h1>
        <p className="mt-2 text-tinta2">
          {isAdmin ? "Você administra e também pode cursar. Escolha a matriz; a gestão continua no menu do topo."
            : "Sua conta está pronta. Escolha a matriz curricular que você cursa."}
        </p>
        {!lista ? <Carregando className="mt-6 h-10" /> : lista.length === 0 ? (
          <Vazio compacto titulo="Ainda não há cursos nesta instância">Peça a um administrador para importar a matriz do seu curso.</Vazio>
        ) : (
          <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); if (slug) matricular.mutate(slug); }}>
            <Campo rotulo="Curso" erro={matricular.isError ? "A matrícula não foi salva. Tente de novo." : undefined}>
              <Selecao value={slug} onChange={(e) => setSlug(e.target.value)}>
                <option value="">Selecione</option>
                {lista.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              </Selecao>
            </Campo>
            <Botao type="submit" tamanho="g" disabled={!slug} carregando={matricular.isPending}>Começar</Botao>
          </form>
        )}
      </div>
      <Peca nome="maquete" className="hidden h-52 w-auto md:block" />
    </section>
  );
}

/** Há sessão, mas o servidor não respondeu: conta o tempo e tenta de novo, sem derrubar ninguém. */
function ServidorOcupado() {
  const { retry, retryIn } = useAuth();
  const [resta, setResta] = useState(Math.ceil(retryIn));
  useEffect(() => {
    if (resta <= 0) { retry(); return; }
    const t = setTimeout(() => setResta((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [resta, retry]);
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="max-w-md">
        <Peca nome="rack" className="h-40 w-auto" />
        <h1 className="mt-6 text-3xl">O servidor está ocupado</h1>
        <p className="mt-2 text-tinta2">Você continua conectado. Uma nova tentativa sai em <b className="text-tinta tabular-nums">{Math.max(0, resta)} s</b>.</p>
        <Botao className="mt-5" icone="recarregar" onClick={retry}>Tentar agora</Botao>
      </div>
    </main>
  );
}

/** `any` = página compartilhada (Ajustes, Ajuda): serve aos dois papéis, sem redirecionar. */
export function AppShell({ area, children }: { area: "student" | "admin" | "any"; children: React.ReactNode }) {
  const router = useRouter();
  const { user, status, clear } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const { enrollmentId, setEnrollment } = useApp();
  // a área do aluno precisa da matrícula; a de gestão e as compartilhadas, não
  const needsEnrollment = area === "student";

  useEffect(() => {
    if (status === "out") router.replace("/entrar");
    else if (status === "in" && area === "admin" && !isAdmin) router.replace("/painel");
  }, [status, area, isAdmin, router]);

  // todo mundo busca as matrículas: o admin também pode cursar (e o seletor do topo as lista)
  const { data: enrollments, isLoading, isError, refetch } = useQuery({
    queryKey: ["enrollments"], queryFn: me.enrollments, enabled: status === "in",
  });
  useEffect(() => {
    if (enrollments?.length && !enrollments.some((e) => e.id === enrollmentId)) setEnrollment(enrollments[0]!.id);
  }, [enrollments, enrollmentId, setEnrollment]);

  async function sair() {
    try { await auth.logout(); } catch { /* o cookie expira sozinho */ }
    setAccessToken(null);
    clearSessionHint();
    clear();
    router.replace("/entrar");
  }

  if (status === "unavailable") return <ServidorOcupado />;
  if (status !== "in") {
    return <div className="grid min-h-svh place-items-center" role="status" aria-live="polite"><span className="flex items-center gap-3 text-tinta2"><Passos /> Abrindo o painel</span></div>;
  }

  let conteudo = children;
  if (needsEnrollment && isLoading) {
    conteudo = <div className="space-y-6"><Carregando className="h-56" /><div className="grid gap-6 sm:grid-cols-2"><Carregando className="h-40" /><Carregando className="h-40" /></div></div>;
  } else if (needsEnrollment && isError && !enrollments) {
    conteudo = (
      <section className="max-w-lg">
        <h1 className="text-3xl">Seus cursos não carregaram</h1>
        <p className="mt-2 text-tinta2">A API não respondeu. Confira a conexão e tente de novo.</p>
        <Botao className="mt-5" icone="recarregar" onClick={() => refetch()}>Tentar de novo</Botao>
      </section>
    );
  } else if (needsEnrollment && !enrollments?.length) {
    // só com a lista VAZIA de verdade: falha de rede ou 429 não é "não tem matrícula"
    conteudo = <EscolherCurso />;
  }

  return (
    <>
      <a href="#conteudo" className="borda absolute -top-16 left-3 z-[70] bg-plano px-4 py-2.5 focus:top-3">Pular para o conteúdo</a>
      <Trilho />
      <div className="lg:pl-28">
        <Topo enrollments={enrollments ?? []} onLogout={sair} />
        <InstanceBanner />
        <main id="conteudo" className="mx-auto max-w-[88rem] px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:pb-12">{conteudo}</main>
      </div>
      <BarraDoCelular />
      <CommandPalette />
    </>
  );
}
