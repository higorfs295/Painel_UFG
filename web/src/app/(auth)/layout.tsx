// Casca das telas de entrada: o formulário de um lado, o campus na hora atual do outro.
// Grupo de rota `(auth)`: a URL não ganha segmento.
import Link from "next/link";
import { BrandWordmark } from "@/components/brand";
import { Paisagem } from "@/components/arte/paisagem";
import { InstanceBanner } from "@/components/layout/instance-banner";
import { APP_NAME } from "@/lib/branding";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-svh grid-rows-[11rem_1fr] lg:grid-cols-[minmax(26rem,34rem)_1fr] lg:grid-rows-1">
      <div className="order-2 flex flex-col bg-plano lg:order-1 lg:border-r-[1.5px] lg:border-linha">
        <InstanceBanner />
        <div className="hidden px-10 pt-8 lg:block"><Link href="/" aria-label={`${APP_NAME}, página inicial`}><BrandWordmark /></Link></div>
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10 lg:px-10">{children}</main>
      </div>
      <Paisagem className="order-1 border-b-[1.5px] border-linha lg:order-2 lg:border-0">
        <Link href="/" aria-label={`${APP_NAME}, página inicial`} className="absolute top-5 left-5 lg:hidden"><BrandWordmark /></Link>
      </Paisagem>
    </div>
  );
}
