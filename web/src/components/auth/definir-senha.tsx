"use client";

// Formulário único dos dois links com token: convite (/convite/…) e redefinição (/reset/…).
// Os dois terminam em POST /auth/invite/accept (RF-02/04/18).
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, motivo } from "@/lib/api/client";
import { auth } from "@/lib/api/endpoints";
import { Botao, Campo, Entrada, Falha, Passos } from "@/components/kit";

export function DefinirSenha({ token, redefinir = false }: { token: string; redefinir?: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (password.length < 10) { setErr("A senha precisa ter ao menos 10 caracteres."); return; }
    if (password !== confirm) { setErr("As senhas não coincidem."); return; }

    setBusy(true);
    try {
      await auth.acceptInvite(token, password);
      setDone(true);
      setTimeout(() => router.replace("/entrar"), 1800);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      const recusa = motivo(e);
      setErr(recusa ? `${recusa[0]!.toUpperCase()}${recusa.slice(1)}.` : status === 429 ? "Muitas tentativas seguidas. Espere um minuto e tente de novo."
        : status !== 400 ? "O servidor não respondeu. Tente em instantes."
        : redefinir ? "Este link já foi usado ou venceu. Peça outro em “Esqueci minha senha”, na tela de entrada."
        : "Convite inválido ou expirado. Peça um novo link ao administrador.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div role="status">
        <h1 className="text-[2.4rem]">Senha definida</h1>
        <p className="mt-3 flex items-center gap-3 text-tinta2"><Passos /> Abrindo a tela de entrada</p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-[2.4rem]">{redefinir ? "Redefinir senha" : "Definir senha"}</h1>
      <p className="mt-2 text-tinta2">{redefinir ? "Escolha a senha nova. As sessões abertas em outros aparelhos serão encerradas." : "Falta só escolher a senha da sua conta."}</p>
      <form onSubmit={submit} className="mt-7 space-y-5">
        <Campo rotulo="Nova senha" ajuda="Pelo menos 10 caracteres.">
          <Entrada type="password" required minLength={10} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Campo>
        <Campo rotulo="Confirmar senha">
          <Entrada type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </Campo>
        {err && <Falha>{err}</Falha>}
        <Botao type="submit" tamanho="g" carregando={busy}>Definir senha</Botao>
      </form>
      <p className="mt-10 border-t border-linha2 pt-5"><Link href="/entrar" className="font-semibold text-destaque-texto hover:underline">Voltar para a entrada</Link></p>
    </>
  );
}
