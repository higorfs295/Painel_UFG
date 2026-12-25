import { TOM, type Tom } from "@/lib/cores";
import { cx } from "@/lib/utils";
import { Icone, type NomeIcone } from "./icone";

/** Um bloco da página: título à esquerda, ação à direita, conteúdo embaixo. Sem sombra. */
export function Bloco({ titulo, descricao, acao, children, className, corpo, id, nivel: H = "h2" }: {
  titulo?: React.ReactNode; descricao?: React.ReactNode; acao?: React.ReactNode; children: React.ReactNode;
  className?: string; /** classes do corpo; "p-0" para tabelas de ponta a ponta */ corpo?: string; id?: string; nivel?: "h2" | "h3";
}) {
  return (
    <section id={id} aria-labelledby={titulo && id ? `${id}-t` : undefined} className={cx("borda chanfro flex min-w-0 flex-col bg-plano", className)}>
      {(titulo || acao) && (
        <div className={cx("flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-4", corpo?.split(" ").includes("p-0") && "pb-3")}>
          <div className="min-w-0 flex-[1_1_12rem]">
            {titulo && <H id={id ? `${id}-t` : undefined} className="text-[1.2rem]">{titulo}</H>}
            {descricao && <p className="mt-1 max-w-[65ch] text-sm text-tinta2">{descricao}</p>}
          </div>
          {acao && <div className="flex shrink-0 items-center gap-2">{acao}</div>}
        </div>
      )}
      <div className={cx("min-w-0 flex-1 px-5 pt-3 pb-5", corpo)}>{children}</div>
    </section>
  );
}

/** Etiqueta de estado: fundo suave e tinta da mesma família, com ícone quando a cor importa. */
export function Etiqueta({ tom = "neutro", icone, children, className, title }: { tom?: Tom; icone?: NomeIcone; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <span title={title} className={cx("chanfro-p inline-flex items-center gap-1 px-2 py-0.5 text-sm font-medium whitespace-nowrap [--c:5px]", TOM[tom].suave, className)}>
      {icone && <Icone nome={icone} className="size-4" />}{children}
    </span>
  );
}

/** Código de disciplina, slug, rota: algarismos alinhados, sem fonte de máquina de escrever. */
export function Codigo({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  return <span title={title} className={cx("font-placa text-[0.92em] font-medium tracking-wide text-tinta2 tabular-nums", className)}>{children}</span>;
}

/** Número com rótulo. O número vem primeiro porque é ele que a pessoa procura. */
export function Numero({ valor, rotulo, nota, className, tamanho = "m" }: { valor: React.ReactNode; rotulo: React.ReactNode; nota?: React.ReactNode; className?: string; tamanho?: "m" | "g" }) {
  return (
    <div className={cx("min-w-0", className)}>
      <p className={cx("font-placa leading-none font-semibold tabular-nums", tamanho === "g" ? "text-[2.6rem]" : "text-[1.75rem]")}>{valor}</p>
      <p className="mt-1.5 text-sm leading-tight font-medium">{rotulo}</p>
      {nota && <p className="mt-0.5 text-sm leading-snug text-tinta2">{nota}</p>}
    </div>
  );
}

/** Fileira de números separados por fios, como mostradores num painel. */
export function Mostradores({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("borda chanfro grid grid-cols-2 bg-plano [&>*]:border-linha2 [&>*]:p-5 [&>*:nth-child(even)]:border-l [&>*:nth-child(n+3)]:border-t sm:grid-cols-4 sm:[&>*]:border-l sm:[&>*:first-child]:border-l-0 sm:[&>*:nth-child(n+3)]:border-t-0", className)}>{children}</div>;
}
