"use client";

// Aparência: cor de destaque e pele do trilho lateral. A fonte da verdade é a conta
// (PATCH /me/settings, como o tema); o localStorage só guarda a última escolha para o script
// do <head> aplicá-la ANTES da primeira pintura — sem ele, a página piscaria em âmbar e
// trocaria de cor ao hidratar.
import { useSyncExternalStore } from "react";
import type { Accent, SidebarStyle } from "./api/types";

/** As floradas do cerrado urbano dão nome às cores: ipê-amarelo, jacarandá, ipê-roxo, verde e ipê-rosa. */
export const ACCENTS: { value: Accent; label: string; amostra: string }[] = [
  { value: "orange", label: "Âmbar", amostra: "#eba928" },
  { value: "blue", label: "Azul", amostra: "#4a86e8" },
  { value: "violet", label: "Violeta", amostra: "#9270ea" },
  { value: "emerald", label: "Verde", amostra: "#58b56c" },
  { value: "rose", label: "Rosa", amostra: "#ec6c9b" },
];
export const SIDEBARS: { value: SidebarStyle; label: string; hint: string }[] = [
  { value: "light", label: "Clara", hint: "acompanha o tema" },
  { value: "dark", label: "Escura", hint: "azul-noite nos dois temas" },
  { value: "color", label: "Colorida", hint: "na cor de destaque" },
];

export type Appearance = { accent: Accent; sidebar: SidebarStyle };
export const DEFAULT_APPEARANCE: Appearance = { accent: "orange", sidebar: "light" };
const KEY = "painel-aparencia";

/** Script inline do <head>: lê a última escolha e marca o <html> antes de pintar. */
export const APPEARANCE_BOOT_SCRIPT = `try{var a=JSON.parse(localStorage.getItem("${KEY}")||"{}");var d=document.documentElement;if(a.accent)d.dataset.accent=a.accent;if(a.sidebar)d.dataset.sidebar=a.sidebar}catch(e){}`;

const listeners = new Set<() => void>();
let current: Appearance = DEFAULT_APPEARANCE;
let booted = false;

function readDom(): Appearance {
  const d = document.documentElement.dataset;
  return {
    accent: (d.accent as Accent) || DEFAULT_APPEARANCE.accent,
    sidebar: (d.sidebar as SidebarStyle) || DEFAULT_APPEARANCE.sidebar,
  };
}

/** Aplica no <html>, lembra no navegador e avisa quem estiver ouvindo. */
export function applyAppearance(next: Partial<Appearance>) {
  if (typeof document === "undefined") return;
  current = { ...getAppearance(), ...next };
  const d = document.documentElement.dataset;
  d.accent = current.accent;
  d.sidebar = current.sidebar;
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* modo privado: só a sessão */ }
  listeners.forEach((l) => l());
}

export function getAppearance(): Appearance {
  if (typeof document === "undefined") return DEFAULT_APPEARANCE;
  if (!booted) { current = readDom(); booted = true; }
  return current;
}

const subscribe = (l: () => void) => { listeners.add(l); return () => listeners.delete(l); };

/** Leitura reativa (a barra lateral troca de pele na hora em que a pessoa escolhe). */
export function useAppearance(): Appearance {
  return useSyncExternalStore(subscribe, getAppearance, () => DEFAULT_APPEARANCE);
}
