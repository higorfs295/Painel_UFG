"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { auth } from "@/lib/api/endpoints";
import { ApiError, setAccessToken } from "@/lib/api/client";
import { markSession } from "@/lib/api/session-hint";
import { useAuth } from "@/lib/auth-store";
import { Botao, Campo, Entrada, Falha } from "@/components/kit";

export default function EntrarPage() {
  const router = useRouter();
  const { setUser, status, user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // quem já tem sessão não vê a tela de login
  useEffect(() => {
    if (status === "in") router.replace(user?.role === "ADMIN" ? "/admin" : "/painel");
  }, [status, user?.role, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const { accessToken, user: u } = await auth.login(email.trim(), password);
      setAccessToken(accessToken);
      markSession();
      setUser(u);
      router.replace(u.role === "ADMIN" ? "/admin" : "/painel");
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      const min = e instanceof ApiError && e.esperar ? Math.ceil(e.esperar / 60) : 1;
      setErr(status === 429 ? `Muitas tentativas seguidas. Espere ${min === 1 ? "um minuto" : `${min} minutos`} ou use “Esqueci minha senha”.`
        : status === 0 || status >= 500 ? "O servidor não respondeu. Tente em instantes."
        // mensagem uniforme: não revela se o e-mail existe
        : "E-mail ou senha inválidos.");
    } finally {
      setBusy(false);
    }
  }

  async function forgot() {
    if (!email.trim()) { setErr("Informe o e-mail para receber o link."); return; }
    try {
      const r = await auth.forgot(email.trim());
      if (r.emailEnabled) toast.success("Se houver conta com esse e-mail, o link chega em instantes. Ele vale por pouco tempo.");
      else toast("Esta instância não envia e-mail. Peça um link de senha a um administrador.", { duration: 8000 });
    } catch {
      toast.error("Não foi possível enviar agora. Tente de novo em instantes.");
    }
  }

  return (
    <>
      <h1 className="text-[2.4rem]">Entrar</h1>
      <form onSubmit={submit} className="mt-7 space-y-5">
        <Campo rotulo="E-mail">
          <Entrada type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </Campo>
        <Campo rotulo="Senha">
          <Entrada type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Campo>
        {err && <Falha>{err}</Falha>}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Botao type="submit" tamanho="g" carregando={busy}>Entrar</Botao>
          <button type="button" onClick={forgot} className="text-destaque-texto hover:underline">Esqueci minha senha</button>
        </div>
      </form>
      <p className="mt-10 border-t border-linha2 pt-5">Ainda não tem conta? <Link href="/cadastro" className="font-semibold text-destaque-texto hover:underline">Criar conta</Link></p>
    </>
  );
}
