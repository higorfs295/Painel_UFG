"use client";

// Avisos da administração (RF-24). Abrir a página marca tudo o que está na tela como lido.
import { useEffect } from "react";
import { Cena } from "@/components/arte/cena";
import { Bloco, Carregando, Etiqueta, Falha, Icone, Vazio } from "@/components/kit";
import { useAnnouncements } from "@/hooks/use-announcements";
import { cx, fmtDate, timeAgo } from "@/lib/utils";

export default function AvisosPage() {
  const { data, isError, refetch, isNew, markAllSeen, unread } = useAnnouncements();
  // marca como visto só depois que a lista chegou (senão zeraria antes de mostrar o "novo")
  useEffect(() => {
    if (!data?.length) return;
    const t = setTimeout(markAllSeen, 1500);
    return () => clearTimeout(t);
  }, [data, markAllSeen]);

  return (
    <>
      <Cena peca="altofalante" titulo="Avisos" descricao={unread > 0 ? `${unread} ${unread === 1 ? "aviso novo" : "avisos novos"} da administração.` : "Comunicados da administração, para todos ou só para o seu curso."} />
      {isError ? <div className="mt-6"><Falha tentar={() => refetch()}>Os avisos não carregaram.</Falha></div> : !data ? <Carregando className="mt-6 h-72" /> : data.length === 0 ? (
        <Bloco className="mt-6"><Vazio titulo="Nenhum aviso publicado" /></Bloco>
      ) : (
        <ul className="mt-6 grid items-start gap-5 lg:grid-cols-2">
          {data.map((a) => {
            const quando = a.publishAt ?? a.createdAt, novo = isNew(quando);
            return (
              <li key={a.id} className={cx("borda chanfro bg-plano p-5", a.pinned && "lg:col-span-2")}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  {a.pinned && <Icone nome="marcador" rotulo="fixado" className="text-destaque-texto" />}
                  <h2 className="text-xl">{a.title}</h2>
                  {novo && <Etiqueta tom="aviso">Novo</Etiqueta>}
                  {a.course && <Etiqueta tom="co">{a.course.slug}</Etiqueta>}
                </div>
                <p className="mt-2 max-w-[75ch] whitespace-pre-line">{a.body}</p>
                <p className="mt-3 text-sm text-tinta2" title={fmtDate.format(new Date(quando))}>Publicado {timeAgo(quando)}{a.author?.name && ` por ${a.author.name}`}{a.expiresAt && `, no ar até ${fmtDate.format(new Date(a.expiresAt))}`}</p>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
