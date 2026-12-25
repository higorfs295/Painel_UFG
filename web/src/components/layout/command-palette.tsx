"use client";

// Paleta de comandos (Ctrl/⌘+K). Lê o MESMO mapa de navegação do trilho (nav-data), então nunca
// aparece um destino que o menu não tenha.
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Icone, type NomeIcone } from "@/components/kit";
import { useAuth } from "@/lib/auth-store";
import { allNavFor } from "./nav-data";
import { cx } from "@/lib/utils";

export const openPalette = () => window.dispatchEvent(new Event("palette:open"));

type Command = { id: string; label: string; hint?: string; icone: NomeIcone; group: string; run: () => void };

/** Casa se as letras da busca aparecem em ordem no alvo (não precisa ser contíguo). */
function fuzzy(needle: string, hay: string) {
  const n = needle.toLowerCase().replace(/\s+/g, "");
  if (!n) return true;
  let i = 0;
  for (const ch of hay.toLowerCase()) if (ch === n[i]) i++;
  return i === n.length;
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const router = useRouter();
  const user = useAuth((s) => s.user);
  const { setTheme } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const commands = useMemo<Command[]>(() => {
    const nav = allNavFor(user?.role).flatMap((section) =>
      section.items.map((item) => ({
        id: `nav:${item.href}`, label: item.label, group: section.label || "Páginas",
        hint: item.hint, icone: item.icone, run: () => router.push(item.href),
      })));
    return [
      ...nav,
      { id: "theme:light", group: "Tema", icone: "sol", label: "Tema claro", run: () => setTheme("light") },
      { id: "theme:dark", group: "Tema", icone: "lua", label: "Tema escuro", run: () => setTheme("dark") },
      { id: "theme:system", group: "Tema", icone: "computador", label: "Tema igual ao do aparelho", run: () => setTheme("system") },
    ];
  }, [user?.role, router, setTheme]);

  const results = useMemo(() => commands.filter((c) => fuzzy(q, `${c.group} ${c.label}`)), [commands, q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((v) => !v); }
      else if (e.key === "Escape") setOpen(false);
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("palette:open", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("palette:open", onOpen); };
  }, []);

  useEffect(() => { if (open) { setQ(""); setCursor(0); inputRef.current?.focus(); } }, [open]);
  useEffect(() => { setCursor(0); }, [q]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-i="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  if (!open) return null;
  const pick = (c: Command | undefined) => { if (!c) return; setOpen(false); c.run(); };

  let grupoAnterior = "";
  return (
    <div className="fixed inset-0 z-[60] grid items-start justify-items-center bg-[#01172f]/60 p-3 pt-[min(12vh,100px)] animate-veu"
      onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-label="Paleta de comandos" className="borda chanfro-g w-full max-w-xl overflow-hidden bg-plano">
        <div className="flex items-center gap-3 border-b-[1.5px] border-linha px-5">
          <Icone nome="busca" className="size-6 text-tinta2" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(results.length - 1, c + 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
              else if (e.key === "Enter") { e.preventDefault(); pick(results[cursor]); }
            }}
            placeholder="Página ou comando" aria-label="Buscar comandos"
            role="combobox" aria-expanded="true" aria-controls="palette-list" aria-activedescendant={results[cursor] ? `cmd-${cursor}` : undefined}
            className="h-14 flex-1 bg-transparent font-placa text-lg outline-none placeholder:text-tinta2" />
          <button type="button" onClick={() => setOpen(false)} className="text-sm text-tinta2 hover:text-tinta">Fechar</button>
        </div>
        <ul id="palette-list" role="listbox" aria-label="Resultados" ref={listRef} className="max-h-[min(58vh,440px)] overflow-y-auto pb-3">
          {results.length === 0 && <li className="px-5 py-6 text-tinta2">Nada com “{q}”. Tente o nome de uma página.</li>}
          {results.map((c, i) => {
            const titulo = c.group !== grupoAnterior ? (grupoAnterior = c.group) : null;
            return (
              <li key={c.id} role="presentation">
                {titulo && <span className="block px-5 pt-3 pb-1 text-sm text-tinta2">{titulo}</span>}
                <button id={`cmd-${i}`} data-i={i} role="option" aria-selected={i === cursor} tabIndex={-1}
                  onMouseEnter={() => setCursor(i)} onClick={() => pick(c)}
                  className={cx("flex w-full items-center gap-3 px-5 py-2 text-left", i === cursor && "bg-destaque-suave")}>
                  <Icone nome={c.icone} />
                  <span className="shrink-0 font-medium">{c.label}</span>
                  {c.hint && <span className="ml-auto truncate text-sm text-tinta2">{c.hint}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
