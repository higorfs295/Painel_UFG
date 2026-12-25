import Link from "next/link";
import { Peca } from "@/components/arte/peca";
import { Botao } from "@/components/kit";

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center p-6">
      <div className="max-w-lg">
        <Peca nome="placas" className="h-52 w-auto" />
        <h1 className="mt-6 text-[2.4rem]">Esta página não existe</h1>
        <p className="mt-2 text-tinta2">O endereço mudou ou o link veio incompleto.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Botao asChild><Link href="/painel">Ir para o painel</Link></Botao>
          <Botao asChild variante="linha"><Link href="/">Página inicial</Link></Botao>
        </div>
      </div>
    </main>
  );
}
