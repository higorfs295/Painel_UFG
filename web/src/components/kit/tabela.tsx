import { cx } from "@/lib/utils";

/** Tabela de ponta a ponta do bloco. Em telas estreitas rola na horizontal, com foco de teclado. */
export function Tabela({ children, className, rotulo }: { children: React.ReactNode; className?: string; rotulo: string }) {
  return (
    <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={rotulo}>
      <table className={cx("w-full border-collapse text-left text-[0.95rem]", className)}>{children}</table>
    </div>
  );
}
export const Cab = ({ children, className }: { children: React.ReactNode; className?: string }) => <thead className={cx("border-b-[1.5px] border-linha bg-plano2", className)}>{children}</thead>;
export const Th = ({ className, ...p }: React.ThHTMLAttributes<HTMLTableCellElement>) => <th scope="col" className={cx("px-3 py-2 text-sm font-semibold whitespace-nowrap first:pl-5 last:pr-5", className)} {...p} />;
export const Tr = ({ className, ...p }: React.HTMLAttributes<HTMLTableRowElement>) => <tr className={cx("border-b border-linha2 last:border-0 hover:bg-plano2", className)} {...p} />;
export const Td = ({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => <td className={cx("px-3 py-2.5 align-middle first:pl-5 last:pr-5", className)} {...p} />;
