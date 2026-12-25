"use client";

// Auditoria (RF-27): a trilha de ações sensíveis, com busca livre (ação, alvo, nome ou e-mail de
// quem fez), grupo, intervalo de datas, carregamento por cursor e exportação do que está na tela.
import { useMemo, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Registro } from "@/components/admin/registro";
import { Cena } from "@/components/arte/cena";
import { Bloco, Botao, Busca, Campo, Carregando, Entrada, Falha, Filtros, Vazio } from "@/components/kit";
import { Exportar } from "@/components/painel/exportar";
import { admin } from "@/lib/api/endpoints";
import type { AuditEntry } from "@/lib/api/types";
import { AUDIT_GROUPS } from "@/lib/audit-labels";

const hora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const dia = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });

export default function AdminAuditoriaPage() {
  const [q, setQ] = useState("");
  const [grupo, setGrupo] = useState<(typeof AUDIT_GROUPS)[number]["v"]>("");
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const consulta = useMemo(() => ({
    q: q.trim() || undefined, action: grupo || undefined,
    from: de ? new Date(`${de}T00:00:00`).toISOString() : undefined, to: ate ? new Date(`${ate}T23:59:59.999`).toISOString() : undefined,
  }), [q, grupo, de, ate]);
  const trilha = useInfiniteQuery({
    queryKey: ["audit-search", consulta], queryFn: ({ pageParam }) => admin.audit({ ...consulta, limit: 50, before: pageParam }),
    initialPageParam: undefined as string | undefined, getNextPageParam: (u) => u.nextBefore ?? undefined,
  });
  const linhas = useMemo(() => trilha.data?.pages.flatMap((p) => p.entries) ?? [], [trilha.data]);
  const porDia = useMemo(() => {
    const out: { dia: string; itens: AuditEntry[] }[] = [];
    for (const e of linhas) { const d = dia.format(new Date(e.createdAt)), u = out.at(-1); if (u?.dia === d) u.itens.push(e); else out.push({ dia: d, itens: [e] }); }
    return out;
  }, [linhas]);
  const filtrando = !!(q || grupo || de || ate);

  return (
    <>
      <Cena peca="cofre" titulo="Auditoria" descricao="Quem fez o quê, quando e de onde: logins, papéis, importações, avisos, configurações e relatórios abertos. Senhas nunca entram aqui."
        acoes={<Exportar nome="auditoria" linhas={linhas} colunas={[
          { header: "quando", value: (e) => e.createdAt }, { header: "ação", value: (e) => e.action }, { header: "quem", value: (e) => e.user?.email ?? e.userId ?? "" },
          { header: "alvo", value: (e) => (e.entity ? `${e.entity}:${e.entityId ?? ""}` : "") }, { header: "ip", value: (e) => e.ip ?? "" }, { header: "detalhes", value: (e) => (e.meta ? JSON.stringify(e.meta) : "") },
        ]} />} />

      <section aria-label="Filtros" className="mt-6">
        <div className="flex flex-wrap items-end gap-3">
          <Campo rotulo="Buscar" className="w-full sm:w-80"><Busca placeholder="Ação, alvo, nome ou e-mail" value={q} onChange={(e) => setQ(e.target.value)} /></Campo>
          <Campo rotulo="De"><Entrada type="date" value={de} max={ate || undefined} onChange={(e) => setDe(e.target.value)} /></Campo>
          <Campo rotulo="Até"><Entrada type="date" value={ate} min={de || undefined} onChange={(e) => setAte(e.target.value)} /></Campo>
          {filtrando && <Botao variante="liso" icone="fechar" onClick={() => { setQ(""); setGrupo(""); setDe(""); setAte(""); }}>Limpar filtros</Botao>}
        </div>
        <Filtros className="mt-4" rotulo="Grupo de ações" valor={grupo} onChange={setGrupo} opcoes={[...AUDIT_GROUPS]} />
      </section>

      <div className="mt-3 space-y-6">
        {trilha.isError ? <Falha tentar={() => trilha.refetch()}>A trilha não carregou.</Falha> : trilha.isLoading ? <Carregando className="h-96" /> : linhas.length === 0 ? (
          <Bloco><Vazio titulo={filtrando ? "Nada registrado com esses filtros" : "Nada registrado ainda"} /></Bloco>
        ) : (
          <>
            {porDia.map((g) => (
              <Bloco key={g.dia} titulo={g.dia.charAt(0).toUpperCase() + g.dia.slice(1)} corpo="pt-1">
                <ol className="divide-y divide-linha2">
                  {g.itens.map((e) => (
                    <Registro key={e.id} e={e}>
                      <p className="flex flex-wrap gap-x-4 text-sm text-tinta2"><time dateTime={e.createdAt} className="tabular-nums">{hora.format(new Date(e.createdAt))}</time>{e.user?.email && <span>{e.user.email}</span>}{e.ip && <span>IP {e.ip}</span>}<span>{e.action}</span></p>
                    </Registro>
                  ))}
                </ol>
              </Bloco>
            ))}
            <p className="text-center">{trilha.hasNextPage ? <Botao variante="linha" carregando={trilha.isFetchingNextPage} onClick={() => trilha.fetchNextPage()}>Carregar mais</Botao> : <span className="text-tinta2">{linhas.length === 1 ? "Um registro no total." : `${linhas.length} registros no total.`}</span>}</p>
          </>
        )}
      </div>
    </>
  );
}
