import { APP_NAME } from "@/lib/branding";
import { cx } from "@/lib/utils";

/** A marca: uma janela de quatro vidros, com um deles aceso. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cx("size-7 shrink-0", className)}>
      <path d="M6 0h18v18l-6 6H0V6z" fill="currentColor" />
      <path d="M7 3h4v8H3V7zM13 3h8v8h-8zM3 13h8v8H3z" style={{ fill: "var(--marca-vidro, var(--plano))" }} opacity=".92" />
      <path d="M13 13h8v4l-4 4h-4z" style={{ fill: "var(--jan-luz)" }} />
    </svg>
  );
}

export function BrandWordmark({ className }: { className?: string }) {
  return <span className={cx("flex items-center gap-2.5 font-placa text-lg font-semibold", className)}><BrandMark /><span>{APP_NAME}</span></span>;
}
