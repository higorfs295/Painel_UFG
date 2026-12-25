"use client";

// Convite / redefinição de senha: o usuário define a própria senha (POST /auth/invite/accept).
// A rota é dinâmica porque o token vai na URL enviada por e-mail (RF-02/18).
import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/api/endpoints";
import { Botao, Campo, Entrada, Falha, Passos } from "@/components/kit";

export default function ConvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params); // no Next 15 os params de rota são uma promise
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
    } catch {
      setErr("Convite inválido ou expirado. Peça um novo link ao administrador.");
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
      <h1 className="text-[2.4rem]">Definir senha</h1>
      <p className="mt-2 text-tinta2">Falta só escolher a senha da sua conta.</p>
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
