import { Icone } from "@/components/kit";
import type { AuditEntry } from "@/lib/api/types";
import { actorName, auditLabel } from "@/lib/audit-labels";
import { TOM } from "@/lib/cores";
import { cx, timeAgo } from "@/lib/utils";

/** Uma linha da trilha: carimbo com o ícone da ação, quem fez, o quê e quando. */
export function Registro({ e, quem = true, children, className }: { e: AuditEntry; /** esconde o nome quando a lista já é de uma pessoa só */ quem?: boolean; children?: React.ReactNode; className?: string }) {
  const r = auditLabel(e);
  return (
    <li className={cx("flex items-start gap-3 py-2.5", className)}>
      <span className={cx("chanfro-p mt-0.5 grid size-8 shrink-0 place-items-center [--c:5px]", TOM[r.tom].suave)}><Icone nome={r.icone} /></span>
      <div className="min-w-0 flex-1 leading-snug">
        <p className="break-words">{quem && <b>{actorName(e)} </b>}{quem ? r.linha : r.linha.charAt(0).toUpperCase() + r.linha.slice(1)}</p>
        {children ?? <p className="text-sm text-tinta2">{timeAgo(e.createdAt)}</p>}
      </div>
    </li>
  );
}
