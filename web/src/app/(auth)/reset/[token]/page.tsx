import { DefinirSenha } from "@/components/auth/definir-senha";

// o token vem na URL do link enviado por e-mail; no Next 15 os params são uma promise
export default async function RedefinirPage({ params }: { params: Promise<{ token: string }> }) {
  return <DefinirSenha token={(await params).token} redefinir />;
}
