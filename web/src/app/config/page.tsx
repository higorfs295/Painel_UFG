"use client";

// Ajustes da conta (RF-15/16): dados pessoais com o crachá ao lado, aparência, segurança e os
// cursos que a pessoa acompanha. O endereço aceita #aparencia, #seguranca e #cursos.
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import toast from "react-hot-toast";
import { AccentPicker, AppearancePreview, SidebarPicker } from "@/components/appearance-picker";
import { Cena } from "@/components/arte/cena";
import { BrandMark } from "@/components/brand";
import { Aba, AbaConteudo, Abas, AbasLista, Barras, Bloco, Botao, Campo, Carregando, Codigo, Entrada, Falha, Icone, Iniciais, Janela, JanelaFechar, JanelaGatilho, JanelaPainel, Losangos, Selecao, Senha, Vazio } from "@/components/kit";
import { shortCourse } from "@/components/layout/topo";
import { ApiError, motivo, setAccessToken } from "@/lib/api/client";
import { courses, me } from "@/lib/api/endpoints";
import { clearSessionHint } from "@/lib/api/session-hint";
import type { Shift, Theme } from "@/lib/api/types";
import { useAuth } from "@/lib/auth-store";
import { APP_NAME } from "@/lib/branding";
import { reportError } from "@/lib/monitoring";
import { fmtDate, timeAgo } from "@/lib/utils";

const TURNOS: { v: Shift; rotulo: string }[] = [
  { v: "matutino", rotulo: "Matutino" }, { v: "vespertino", rotulo: "Vespertino" }, { v: "noturno", rotulo: "Noturno" }, { v: "integral", rotulo: "Integral" },
];
const TERM_RE = /^\d{4}\.[12]$/;
const ABAS = ["geral", "aparencia", "seguranca", "cursos"] as const;
type NomeAba = (typeof ABAS)[number];

export default function ConfigPage() {
  const isAdmin = useAuth((s) => s.user?.role === "ADMIN");
  const [aba, setAba] = useState<NomeAba>("geral");
  useEffect(() => {
    const ler = () => { const h = window.location.hash.slice(1) as NomeAba; if (ABAS.includes(h)) setAba(h); };
    ler();
    window.addEventListener("hashchange", ler);
    return () => window.removeEventListener("hashchange", ler);
  }, []);

  return (
    <>
      <Cena peca="bancada" titulo="Ajustes" descricao="Seus dados, a cara do painel, a segurança da conta e os cursos que você acompanha." />
      <Abas value={aba} onValueChange={(v) => { setAba(v as NomeAba); window.history.replaceState(null, "", `#${v}`); }} className="mt-6">
        <AbasLista aria-label="Seções dos ajustes">
          <Aba value="geral" icone="cracha">Geral</Aba>
          <Aba value="aparencia" icone="cores">Aparência</Aba>
          <Aba value="seguranca" icone="chave">Segurança</Aba>
          <Aba value="cursos" icone="livro">{isAdmin ? "Meus cursos" : "Cursos e backup"}</Aba>
        </AbasLista>
        <AbaConteudo value="geral"><Geral isAdmin={isAdmin} /></AbaConteudo>
        <AbaConteudo value="aparencia"><Aparencia /></AbaConteudo>
        <AbaConteudo value="seguranca"><Seguranca /></AbaConteudo>
        <AbaConteudo value="cursos"><Cursos /></AbaConteudo>
      </Abas>
    </>
  );
}

function Geral({ isAdmin }: { isAdmin: boolean }) {
  const user = useAuth((s) => s.user);
  const patchUser = useAuth((s) => s.patchUser);
  const [f, setF] = useState({ name: user?.name ?? "", matricula: user?.matricula ?? "", shift: user?.shift ?? "" });
  const [salvando, setSalvando] = useState(false);
  const { data: matriculas } = useQuery({ queryKey: ["enrollments"], queryFn: me.enrollments });

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      const u = await me.updateSettings({ name: f.name, matricula: f.matricula.trim() || null, shift: (f.shift || null) as Shift | null });
      patchUser({ name: u.name, matricula: u.matricula, shift: u.shift });
      toast.success("Dados salvos.");
    } catch { toast.error("Os dados não foram salvos. Confira o nome e tente de novo."); }
    setSalvando(false);
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[20rem_1fr]">
      {/* o crachá acompanha o que está sendo digitado */}
      <aside aria-label="Seu crachá" className="mx-auto w-full max-w-80">
        <div aria-hidden="true" className="mx-auto h-10 w-7 bg-destaque" />
        <div className="borda chanfro-g bg-plano">
          <div aria-hidden="true" className="mx-auto mt-3 h-2 w-14 border-[1.5px] border-linha bg-fundo" />
          <div className="flex items-center gap-2 px-6 pt-4 font-placa font-semibold"><BrandMark className="size-6 [--marca-vidro:var(--plano)]" />{APP_NAME}</div>
          <div className="px-6 pt-5">
            <Iniciais nome={f.name || "?"} className="size-24 text-4xl" />
            <p className="mt-4 font-placa text-2xl leading-tight font-semibold break-words">{f.name || "Seu nome"}</p>
            <p className="mt-1 text-tinta2">{isAdmin ? "Administração" : matriculas?.[0] ? shortCourse(matriculas[0].course.name) : "Aluno"}</p>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-tinta2">Matrícula</dt><dd className="font-medium tabular-nums">{f.matricula || "não informada"}</dd></div>
              <div><dt className="text-tinta2">Turno</dt><dd className="font-medium">{TURNOS.find((t) => t.v === f.shift)?.rotulo ?? "não informado"}</dd></div>
            </dl>
          </div>
          <Barras texto={user?.email ?? f.name} className="mt-5 mb-6 h-10 w-full px-6" />
        </div>
      </aside>

      <Bloco titulo="Informações pessoais" descricao="Matrícula e turno são opcionais. A matrícula é guardada cifrada no banco.">
        <form onSubmit={salvar} className="grid gap-4 sm:grid-cols-2">
          <Campo rotulo="Nome"><Entrada value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" required minLength={2} /></Campo>
          <Campo rotulo="E-mail" ajuda={`Conta de ${isAdmin ? "administrador" : "aluno"}. O e-mail não muda por aqui.`}><Entrada value={user?.email ?? ""} disabled /></Campo>
          <Campo rotulo="Nº de matrícula"><Entrada value={f.matricula} placeholder="opcional" onChange={(e) => setF({ ...f, matricula: e.target.value })} /></Campo>
          <Campo rotulo="Turno">
            <Selecao value={f.shift} onChange={(e) => setF({ ...f, shift: e.target.value as Shift })}><option value="">não informado</option>{TURNOS.map((t) => <option key={t.v} value={t.v}>{t.rotulo}</option>)}</Selecao>
          </Campo>
          <div className="sm:col-span-2"><Botao type="submit" icone="salvar" carregando={salvando}>Salvar</Botao></div>
        </form>
      </Bloco>
    </div>
  );
}

function Aparencia() {
  const { theme, setTheme } = useTheme();
  const patchUser = useAuth((s) => s.patchUser);
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  function escolher(t: Theme) {
    setTheme(t);
    patchUser({ theme: t });
    me.updateSettings({ theme: t }).then(() => toast.success("Tema salvo na sua conta.")).catch(reportError);
  }
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Bloco className="xl:col-span-2" titulo="Cor de destaque" descricao="Muda botões, links e a página em que você está. As cores de situação (aprovada, cursando, bloqueada) continuam as mesmas.">
        <AccentPicker />
        <AppearancePreview />
      </Bloco>
      <Bloco titulo="Tema" descricao="Fica salvo na sua conta.">
        <Losangos rotulo="Tema" valor={montado ? ((theme ?? "system") as Theme) : "system"} onChange={escolher} opcoes={[
          { v: "light", rotulo: "Claro", antes: <Icone nome="sol" /> }, { v: "dark", rotulo: "Escuro", antes: <Icone nome="lua" /> },
          { v: "system", rotulo: "Igual ao do aparelho", antes: <Icone nome="computador" /> },
        ]} />
      </Bloco>
      <Bloco titulo="Barra lateral" descricao="No celular ela vira a barra de baixo, sempre na cor do tema."><SidebarPicker /></Bloco>
    </div>
  );
}

function Seguranca() {
  const qc = useQueryClient();
  const [p, setP] = useState({ atual: "", nova: "", conf: "" });
  const [enviando, setEnviando] = useState<"senha" | "sessoes" | null>(null);
  const { data: s, isError, refetch } = useQuery({ queryKey: ["sessions"], queryFn: me.sessions });
  const curta = p.nova.length > 0 && p.nova.length < 10, diferente = p.conf.length > 0 && p.conf !== p.nova;

  async function trocar(e: React.FormEvent) {
    e.preventDefault();
    if (p.nova.length < 10 || p.nova !== p.conf) return;
    setEnviando("senha");
    try {
      await me.changePassword(p.atual, p.nova);
      setP({ atual: "", nova: "", conf: "" });
      toast.success("Senha alterada. As outras sessões foram encerradas.");
      qc.invalidateQueries({ queryKey: ["sessions"] });
    } catch (e) { toast.error(`A senha não mudou: ${motivo(e) ?? "confira a senha atual"}.`); }
    setEnviando(null);
  }
  async function encerrar() {
    setEnviando("sessoes");
    try {
      const r = await me.revokeOtherSessions();
      qc.invalidateQueries({ queryKey: ["sessions"] });
      toast.success(r.revoked === 1 ? "Uma sessão encerrada." : `${r.revoked} sessões encerradas.`);
    } catch { toast.error("As sessões não foram encerradas. Tente de novo."); }
    setEnviando(null);
  }
  async function encerrarUma(id: string, nome: string) {
    try {
      await me.revokeSession(id);
      toast.success(`Sessão encerrada: ${nome}.`);
    } catch { toast.error("A sessão não foi encerrada. Tente de novo."); }
    qc.invalidateQueries({ queryKey: ["sessions"] });
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Bloco titulo="Senha" descricao="Trocar a senha encerra as suas outras sessões.">
        <form onSubmit={trocar} className="space-y-4">
          <Campo rotulo="Senha atual"><Senha autoComplete="current-password" required value={p.atual} onChange={(e) => setP({ ...p, atual: e.target.value })} /></Campo>
          <Campo rotulo="Nova senha" ajuda="Ao menos 10 caracteres." erro={curta ? `Faltam ${10 - p.nova.length} caracteres.` : undefined}><Senha autoComplete="new-password" minLength={10} required value={p.nova} onChange={(e) => setP({ ...p, nova: e.target.value })} /></Campo>
          <Campo rotulo="Repita a nova senha" erro={diferente ? "As duas senhas estão diferentes." : undefined}><Senha autoComplete="new-password" required value={p.conf} onChange={(e) => setP({ ...p, conf: e.target.value })} /></Campo>
          <Botao type="submit" icone="chave" carregando={enviando === "senha"} disabled={curta || diferente}>Alterar senha</Botao>
        </form>
      </Bloco>
      <Bloco titulo="Sessões abertas" descricao="Aparelhos e navegadores que entram sem pedir a senha, este incluído." corpo="p-0"
        acao={<Botao variante="linha" tamanho="p" icone="sair" carregando={enviando === "sessoes"} disabled={!s || s.count < 2} onClick={encerrar}>Encerrar as outras</Botao>}>
        {isError ? <div className="p-5"><Falha tentar={() => refetch()}>As sessões não carregaram.</Falha></div> : !s ? <Carregando className="h-40" /> : (
          <ul className="divide-y divide-linha2">
            {s.sessions.slice(0, 12).map((x) => {
              const nome = x.device ?? (x.client === "MOBILE" ? "Aplicativo" : "Navegador não identificado");
              return (
                <li key={x.id} className="flex items-center gap-3.5 px-5 py-3">
                  <Icone nome={x.client === "MOBILE" ? "celular" : "computador"} className="size-6 text-tinta2" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{nome}{x.client === "MOBILE" && x.device && <span className="font-normal text-tinta2">, no aplicativo</span>}</p>
                    <p className="text-sm text-tinta2">{x.current ? "É esta sessão" : `Usada ${timeAgo(x.lastUsedAt)}`}, aberta em {fmtDate.format(new Date(x.startedAt))}</p>
                  </div>
                  {!x.current && <Botao variante="liso" tamanho="p" onClick={() => encerrarUma(x.id, nome)} aria-label={`Encerrar a sessão ${nome}`}>Encerrar</Botao>}
                </li>
              );
            })}
            {s.count > 12 && <li className="px-5 py-3 text-tinta2">e mais {s.count - 12}</li>}
          </ul>
        )}
      </Bloco>
      <ExcluirConta />
    </div>
  );
}

function ExcluirConta() {
  const { user, clear } = useAuth();
  const qc = useQueryClient();
  const [aberta, setAberta] = useState(false);
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function excluir(e: React.FormEvent) {
    e.preventDefault();
    setErro(""); setEnviando(true);
    try {
      await me.deleteAccount(senha);
      setAccessToken(null); clearSessionHint(); qc.clear();
      toast.success("Conta excluída.");
      clear(); // a casca leva para a entrada
    } catch (err) {
      const st = err instanceof ApiError ? err.status : 0;
      setErro(st === 401 ? "A senha não confere." : st === 400 ? "Esta é a única conta de administração. Promova outra pessoa antes." : "A conta não foi excluída. Tente de novo em instantes.");
    }
    setEnviando(false);
  }
  return (
    <Bloco className="xl:col-span-2" titulo="Excluir a conta" descricao="Apaga suas matrículas, notas, agenda, anotações e cronogramas. Não tem volta: baixe o backup antes, na aba de cursos.">
      <Janela open={aberta} onOpenChange={(v) => { setAberta(v); setSenha(""); setErro(""); }}>
        <JanelaGatilho asChild><Botao variante="linha" icone="lixo" className="text-perigo-texto">Excluir minha conta</Botao></JanelaGatilho>
        <JanelaPainel titulo="Excluir a conta de vez?" descricao={<>Tudo o que {user?.email} guardou aqui é apagado agora. Ninguém consegue recuperar, nem a administração.</>}>
          <form onSubmit={excluir} className="space-y-5">
            <Campo rotulo="Sua senha, para confirmar"><Senha autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>
            {erro && <Falha>{erro}</Falha>}
            <div className="flex flex-wrap justify-end gap-2">
              <JanelaFechar asChild><Botao variante="linha" type="button">Manter a conta</Botao></JanelaFechar>
              <Botao type="submit" variante="perigo" icone="lixo" disabled={!senha} carregando={enviando}>Excluir de vez</Botao>
            </div>
          </form>
        </JanelaPainel>
      </Janela>
    </Bloco>
  );
}

function Cursos() {
  const qc = useQueryClient();
  const arquivo = useRef<HTMLInputElement>(null);
  const [novo, setNovo] = useState("");
  const [ingresso, setIngresso] = useState<Record<string, string>>({});
  const { data: matriculas } = useQuery({ queryKey: ["enrollments"], queryFn: me.enrollments });
  const { data: lista } = useQuery({ queryKey: ["courses"], queryFn: courses.list });

  async function salvarIngresso(id: string, atual: string | null) {
    const v = (ingresso[id] ?? atual ?? "").trim();
    if (v && !TERM_RE.test(v)) { toast.error("O período tem o formato 2022.2: ano, ponto, 1 ou 2."); return; }
    try {
      await me.updateEnrollment(id, { startTerm: v || null });
      qc.invalidateQueries({ queryKey: ["enrollments"] });
      toast.success("Ingresso salvo.");
    } catch { toast.error("O ingresso não foi salvo. Tente de novo."); }
  }
  async function matricular() {
    try {
      await me.selfEnroll(novo);
      qc.invalidateQueries({ queryKey: ["enrollments"] });
      setNovo("");
      toast.success("Matrícula criada.");
    } catch { toast.error("A matrícula não foi criada. Tente de novo."); }
  }
  async function baixar() {
    try {
      const url = URL.createObjectURL(new Blob([JSON.stringify(await me.exportBackup(), null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `painel-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { toast.error("O backup não foi gerado. Tente de novo."); }
  }
  async function restaurar(file: File) {
    try {
      const r = await me.importBackup(JSON.parse(await file.text()));
      qc.invalidateQueries();
      toast.success(`${r.restored === 1 ? "Um curso restaurado" : `${r.restored} cursos restaurados`}.${r.skippedCourses.length ? ` Ficaram de fora: ${r.skippedCourses.join(", ")}.` : ""}`);
    } catch { toast.error("Este arquivo não é um backup do painel, ou está incompleto."); }
  }

  const livres = lista?.filter((c) => !matriculas?.some((e) => e.course.slug === c.slug)) ?? [];
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
      <Bloco titulo="Meus cursos" descricao="O período de ingresso entra na previsão de formatura." corpo="p-0">
        {!matriculas ? <Carregando className="h-32" /> : matriculas.length === 0 ? <Vazio compacto className="px-5" titulo="Nenhum curso ainda">Escolha o seu logo abaixo.</Vazio> : (
          <ul className="divide-y divide-linha2">
            {matriculas.map((e) => (
              <li key={e.id} className="flex flex-wrap items-end gap-3 px-5 py-4">
                <div className="min-w-56 flex-1"><p className="font-medium">{e.course.name}</p><Codigo>{e.course.slug}</Codigo></div>
                <Campo rotulo="Ingresso" className="w-28"><Entrada placeholder="2022.2" value={ingresso[e.id] ?? e.startTerm ?? ""} onChange={(ev) => setIngresso((s) => ({ ...s, [e.id]: ev.target.value }))} /></Campo>
                <Botao variante="linha" onClick={() => salvarIngresso(e.id, e.startTerm)}>Salvar</Botao>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-3 border-t-[1.5px] border-linha bg-plano2 px-5 pt-4 pb-5">
          <Campo rotulo="Adicionar curso" className="min-w-56 flex-1"><Selecao value={novo} onChange={(e) => setNovo(e.target.value)}><option value="">escolha</option>{livres.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Selecao></Campo>
          <Botao disabled={!novo} onClick={matricular}>Matricular</Botao>
        </div>
      </Bloco>
      <Bloco titulo="Backup" descricao="Um arquivo com o que você marcou em cada curso. Ele continua valendo se a matriz do curso for atualizada, porque guarda o número de cada disciplina.">
        <div className="flex flex-wrap gap-2">
          <Botao variante="linha" icone="baixar" onClick={baixar}>Baixar backup</Botao>
          <Botao variante="linha" icone="subir" onClick={() => arquivo.current?.click()}>Restaurar de um arquivo</Botao>
          <input ref={arquivo} type="file" accept="application/json" className="hidden" aria-label="Arquivo de backup" onChange={(e) => { const f = e.target.files?.[0]; if (f) void restaurar(f); e.target.value = ""; }} />
        </div>
        <p className="mt-3 text-sm text-tinta2">Restaurar substitui o progresso atual dos cursos que estão no arquivo.</p>
      </Bloco>
    </div>
  );
}
