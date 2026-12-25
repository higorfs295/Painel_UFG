import { Peca } from "@/components/arte/peca";
import { cx } from "@/lib/utils";
import { Botao } from "./botao";
import { Icone } from "./icone";

/** Lista vazia: diz o que falta e o que fazer. A capivara só aparece quando há espaço. */
export function Vazio({ titulo, children, acao, className, compacto }: { titulo: string; children?: React.ReactNode; acao?: React.ReactNode; className?: string; compacto?: boolean }) {
  return (
    <div className={cx("flex items-center gap-5", compacto ? "py-2" : "py-6", className)}>
      {!compacto && <Peca nome="capivara" className="pixelado h-[56px] w-[96px] shrink-0" />}
      <div className="min-w-0">
        <p className="font-placa text-lg leading-tight font-semibold">{titulo}</p>
        {children && <div className="mt-1 max-w-[60ch] text-[0.95rem] text-tinta2">{children}</div>}
        {acao && <div className="mt-3">{acao}</div>}
      </div>
    </div>
  );
}

export function Falha({ children, tentar }: { children?: React.ReactNode; tentar?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 bg-perigo-suave px-4 py-3 text-perigo-texto">
      <Icone nome="alerta" /><p className="min-w-0 flex-1">{children ?? "Não deu para carregar. Confira a conexão e tente de novo."}</p>
      {tentar && <Botao variante="linha" tamanho="p" icone="recarregar" onClick={tentar}>Tentar de novo</Botao>}
    </div>
  );
}

export const Carregando = ({ className }: { className?: string }) => <div className={cx("vago h-24", className)} role="status" aria-label="Carregando" />;
export const Passos = () => <span className="passos" role="status" aria-label="Carregando"><i /><i /><i /></span>;
