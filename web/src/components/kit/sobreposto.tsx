"use client";

// Tudo o que abre por cima da página: menu, janela, gaveta, dica. Radix por baixo (foco preso,
// Esc, papéis ARIA); o desenho é nosso: contorno forte e nenhuma sombra.
import * as RxJanela from "@radix-ui/react-dialog";
import * as RxMenu from "@radix-ui/react-dropdown-menu";
import * as RxDica from "@radix-ui/react-tooltip";
import { useEffect, useState } from "react";
import { cx } from "@/lib/utils";
import { Botao, BotaoIcone } from "./botao";
import { Campo, Entrada } from "./campo";
import { Icone, type NomeIcone } from "./icone";

// ── menu ─────────────────────────────────────────────────────────────────────
export const Menu = RxMenu.Root;
export const MenuGatilho = RxMenu.Trigger;
export const MenuGrupoRadio = RxMenu.RadioGroup;

export function MenuPainel({ className, sideOffset = 6, ...p }: React.ComponentProps<typeof RxMenu.Content>) {
  return (
    <RxMenu.Portal>
      <RxMenu.Content sideOffset={sideOffset} collisionPadding={8}
        className={cx("borda chanfro z-50 max-h-(--radix-dropdown-menu-content-available-height) min-w-52 animate-abrir overflow-y-auto bg-plano py-1.5 text-tinta", className)} {...p} />
    </RxMenu.Portal>
  );
}
const ITEM = "relative flex min-h-9 cursor-pointer items-center gap-2.5 px-3.5 py-1.5 text-[0.95rem] outline-none select-none data-[highlighted]:bg-destaque-suave data-[disabled]:cursor-default data-[disabled]:text-tinta2";
export function MenuItem({ icone, atalho, perigo, className, children, ...p }: React.ComponentProps<typeof RxMenu.Item> & { icone?: NomeIcone; atalho?: string; perigo?: boolean }) {
  return (
    <RxMenu.Item className={cx(ITEM, perigo && "text-perigo-texto data-[highlighted]:bg-perigo-suave", className)} {...p}>
      {icone && <Icone nome={icone} />}<span className="min-w-0 flex-1">{children}</span>
      {atalho && <span aria-hidden="true" className="text-sm text-tinta2">{atalho}</span>}
    </RxMenu.Item>
  );
}
export function MenuRadio({ className, children, ...p }: React.ComponentProps<typeof RxMenu.RadioItem>) {
  return (
    <RxMenu.RadioItem className={cx(ITEM, "group", className)} {...p}>
      <span aria-hidden="true" className="size-2.5 shrink-0 rotate-45 border-[1.5px] border-linha group-data-[state=checked]:bg-destaque" /><span className="min-w-0 flex-1">{children}</span>
    </RxMenu.RadioItem>
  );
}
export const MenuFio = () => <RxMenu.Separator className="my-1.5 h-px bg-linha2" />;
export function MenuTitulo({ className, ...p }: React.ComponentProps<typeof RxMenu.Label>) {
  return <RxMenu.Label className={cx("px-3.5 pt-1.5 pb-1 text-sm text-tinta2", className)} {...p} />;
}

// ── janela (diálogo) e gaveta ────────────────────────────────────────────────
export const Janela = RxJanela.Root;
export const JanelaGatilho = RxJanela.Trigger;
export const JanelaFechar = RxJanela.Close;

/** Ao abrir, o foco vai para o primeiro campo; sem campo, para onde o Radix mandaria. No toque, não: o teclado cobriria a janela. */
function focarCampo(e: Event) {
  const campo = matchMedia("(pointer: fine)").matches && (e.currentTarget as HTMLElement).querySelector<HTMLElement>("form input:not([type=file]):not(:disabled), form textarea:not(:disabled)");
  if (campo) { e.preventDefault(); campo.focus(); }
}

export function JanelaPainel({ titulo, descricao, children, className, largura = "max-w-lg", rodape }: {
  titulo: React.ReactNode; descricao?: React.ReactNode; children?: React.ReactNode; className?: string; largura?: string; rodape?: React.ReactNode;
}) {
  return (
    <RxJanela.Portal>
      <RxJanela.Overlay className="fixed inset-0 z-50 animate-veu bg-[#01172f]/60" />
      <RxJanela.Content onOpenAutoFocus={focarCampo} {...(descricao ? {} : { "aria-describedby": undefined })}
        className={cx("borda chanfro-g fixed top-1/2 left-1/2 z-50 flex max-h-[min(92dvh,56rem)] w-[calc(100vw-1.5rem)] -translate-x-1/2 -translate-y-1/2 flex-col bg-plano text-tinta outline-none", largura, className)}>
        <div className="flex items-start justify-between gap-4 px-6 pt-5">
          <div className="min-w-0">
            <RxJanela.Title className="text-[1.45rem]">{titulo}</RxJanela.Title>
            {descricao && <RxJanela.Description asChild><div className="mt-1.5 text-[0.95rem] text-tinta2">{descricao}</div></RxJanela.Description>}
          </div>
          <RxJanela.Close asChild><BotaoIcone icone="fechar" rotulo="Fechar" tamanho="p" className="-mr-2" /></RxJanela.Close>
        </div>
        <div className="min-h-0 overflow-y-auto px-6 pt-4 pb-5">{children}</div>
        {rodape && <div className="flex flex-wrap justify-end gap-2 border-t border-linha2 px-6 pt-3.5 pb-4.5">{rodape}</div>}
      </RxJanela.Content>
    </RxJanela.Portal>
  );
}

export function GavetaPainel({ titulo, subtitulo, children, className }: { titulo: React.ReactNode; subtitulo?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <RxJanela.Portal>
      <RxJanela.Overlay className="fixed inset-0 z-50 animate-veu bg-[#01172f]/60" />
      <RxJanela.Content aria-describedby={undefined}
        className={cx("fixed inset-y-0 right-0 z-50 flex w-full max-w-md animate-gaveta flex-col border-l-[1.5px] border-linha bg-plano text-tinta outline-none", className)}>
        <div className="flex items-start justify-between gap-4 border-b border-linha2 px-6 py-4">
          <div className="min-w-0">
            <RxJanela.Title className="text-[1.35rem]">{titulo}</RxJanela.Title>
            {subtitulo && <div className="mt-1 text-sm text-tinta2">{subtitulo}</div>}
          </div>
          <RxJanela.Close asChild><BotaoIcone icone="fechar" rotulo="Fechar" tamanho="p" className="-mr-2" /></RxJanela.Close>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </RxJanela.Content>
    </RxJanela.Portal>
  );
}

/**
 * Confirmação em duas etapas (RF-28). A primeira mostra o que será perdido, em números; a
 * segunda pede que a pessoa digite a palavra-chave. O servidor confere o mesmo texto.
 */
export function JanelaPerigo({ aberta, titulo, children, palavra, confirmar, enviando, erro, onConfirmar, onFechar }: {
  aberta: boolean; titulo: string; children: React.ReactNode; palavra: string; confirmar: string;
  enviando?: boolean; erro?: string; onConfirmar: (digitado: string) => void; onFechar: () => void;
}) {
  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [texto, setTexto] = useState("");
  useEffect(() => { if (aberta) { setEtapa(1); setTexto(""); } }, [aberta]);
  return (
    <Janela open={aberta} onOpenChange={(v) => { if (!v) onFechar(); }}>
      <JanelaPainel titulo={titulo} descricao={children} rodape={<>
        <JanelaFechar asChild><Botao variante="linha">Cancelar</Botao></JanelaFechar>
        {etapa === 1
          ? <Botao variante="perigo" onClick={() => setEtapa(2)}>Entendi, continuar</Botao>
          : <Botao variante="perigo" disabled={texto.trim() !== palavra} carregando={enviando} onClick={() => onConfirmar(texto.trim())}>{confirmar}</Botao>}
      </>}>
        {etapa === 2 && (
          <Campo rotulo={<>Para confirmar, digite <span className="text-perigo-texto">{palavra}</span></>}>
            <Entrada autoFocus value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" spellCheck={false} />
          </Campo>
        )}
        {erro && <p role="alert" className="mt-3 text-sm text-perigo-texto">{erro}</p>}
      </JanelaPainel>
    </Janela>
  );
}

// ── dica ─────────────────────────────────────────────────────────────────────
export function Dica({ texto, children, lado = "top" }: { texto: React.ReactNode; children: React.ReactNode; lado?: "top" | "right" | "bottom" | "left" }) {
  return (
    <RxDica.Provider delayDuration={200}>
      <RxDica.Root>
        <RxDica.Trigger asChild>{children}</RxDica.Trigger>
        <RxDica.Portal>
          <RxDica.Content side={lado} sideOffset={6} collisionPadding={8} className="borda chanfro-p z-50 max-w-72 animate-abrir bg-plano px-3 py-1.5 text-sm text-tinta">{texto}</RxDica.Content>
        </RxDica.Portal>
      </RxDica.Root>
    </RxDica.Provider>
  );
}
