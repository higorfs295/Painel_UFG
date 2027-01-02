"use client";

// RF-17 — auto-cadastro. Pode estar desligado por instância (ALLOW_REGISTRATION):
// o backend responde 403 e a tela explica o caminho do convite.
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { auth, instance } from "@/lib/api/endpoints";
import { ApiError, motivo, setAccessToken } from "@/lib/api/client";
import { markSession } from "@/lib/api/session-hint";
import { useAuth } from "@/lib/auth-store";
import { Botao, Campo, Entrada, Falha } from "@/components/kit";

export default function CadastroPage() {
  const router = useRouter();
  const { setUser, status } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [enviado, setEnviado] = useState(false);

  useEffect(() => { if (status === "in") router.replace("/painel"); }, [status, router]);
  // o admin abre/fecha o cadastro e restringe domínios em runtime (Configurações)
  const { data: settings } = useQuery({ queryKey: ["public-settings"], queryFn: instance.publicSettings, staleTime: 60_000 });
  const domains = settings?.registrationDomains ?? [];
  // com domínio restrito, a senha é criada pelo link do e-mail: digitar um @ufg.br não prova nada
  const confirmar = settings?.confirmEmail ?? false;
  const domainOk = (email: string) => {
    if (!domains.length) return true;
    const d = email.split("@").pop()?.toLowerCase() ?? "";
    return domains.some((x) => d === x || d.endsWith(`.${x}`));
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!confirmar && form.password.length < 10) { setErr("A senha precisa ter ao menos 10 caracteres."); return; }
    if (!confirmar && form.password !== form.confirm) { setErr("As senhas não coincidem."); return; }
    if (!domainOk(form.email.trim())) { setErr(`Use um e-mail de: ${domains.map((d) => `@${d}`).join(", ")}.`); return; }

    setBusy(true);
    try {
      const r = await auth.register(form.name.trim(), form.email.trim(), confirmar ? undefined : form.password);
      if ("pending" in r) { setEnviado(true); return; }
      setAccessToken(r.accessToken);
      markSession();
      setUser(r.user);
      router.replace("/painel"); // sem matrícula ainda: a casca oferece a escolha de curso
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0, recusa = motivo(e);
      setErr(
        recusa ? `${recusa[0]!.toUpperCase()}${recusa.slice(1)}.` :
        status === 409 ? "Este e-mail já tem conta. Entre ou recupere a senha."
        : status === 403 ? (domains.length && !domainOk(form.email.trim())
          ? `Esta instância só aceita e-mails de: ${domains.map((d) => `@${d}`).join(", ")}.`
          : "O cadastro público está desabilitado nesta instância. Peça um convite a um administrador.")
        : "Não foi possível concluir o cadastro. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (enviado) {
    return (
      <div role="status">
        <h1 className="text-[2.4rem]">Confira seu e-mail</h1>
        <p className="mt-3">Mandamos um link para <b className="break-all">{form.email.trim()}</b>. Abra a mensagem e escolha a senha para entrar.</p>
        <p className="mt-3 text-tinta2">Não chegou em alguns minutos? Olhe o spam e confira se o endereço está certo.</p>
        <p className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-linha2 pt-5">
          <button type="button" onClick={() => setEnviado(false)} className="font-semibold text-destaque-texto hover:underline">Corrigir o e-mail</button>
          <Link href="/entrar" className="font-semibold text-destaque-texto hover:underline">Ir para a entrada</Link>
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-[2.4rem]">Criar conta</h1>
      <p className="mt-2 text-tinta2">{confirmar ? "A senha você escolhe pelo link que vai chegar no seu e-mail." : "Na próxima tela você escolhe o curso."}</p>

      {settings && !settings.registrationOpen ? (
        <div role="status" className="mt-7 bg-aviso-suave p-5 text-aviso-texto">
          <p className="font-placa text-lg font-semibold">O cadastro está fechado nesta instância</p>
          <p className="mt-1">As contas são criadas por convite. Peça o seu a um administrador.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-7 space-y-5">
          <Campo rotulo="Nome"><Entrada required autoComplete="name" value={form.name} onChange={set("name")} /></Campo>
          <Campo rotulo="E-mail" ajuda={domains.length ? `Aceitos: ${domains.map((d) => `@${d}`).join(", ")}` : undefined}>
            <Entrada type="email" required autoComplete="email" value={form.email} onChange={set("email")} />
          </Campo>
          {!confirmar && (
            <>
              <Campo rotulo="Senha" ajuda="Pelo menos 10 caracteres.">
                <Entrada type="password" required autoComplete="new-password" minLength={10} value={form.password} onChange={set("password")} />
              </Campo>
              <Campo rotulo="Confirmar senha">
                <Entrada type="password" required autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
              </Campo>
            </>
          )}
          {err && <Falha>{err}</Falha>}
          <Botao type="submit" tamanho="g" carregando={busy}>{confirmar ? "Mandar o link" : "Criar conta"}</Botao>
        </form>
      )}
      <p className="mt-10 border-t border-linha2 pt-5">Já tem conta? <Link href="/entrar" className="font-semibold text-destaque-texto hover:underline">Entrar</Link></p>
    </>
  );
}
