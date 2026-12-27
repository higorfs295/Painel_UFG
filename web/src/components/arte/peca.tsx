import { PECAS, SPRITE, type NomePeca } from "./pecas-indice";

/**
 * Uma peça do sprite /arte/pecas.svg (gerado em design/arte). As cores são variáveis CSS, que
 * atravessam o <use>: a mesma peça serve aos dois temas e às cinco cores de destaque.
 */
export function Peca({ nome, altura, className, style }: { nome: NomePeca; altura?: number; className?: string; style?: React.CSSProperties }) {
  const [w, h] = PECAS[nome];
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} ${h}`} className={className} style={style}
      {...(altura ? { height: altura, width: Math.round((altura * w) / h) } : {})}>
      <use href={`${SPRITE}#${nome}`} width={w} height={h} />
    </svg>
  );
}
