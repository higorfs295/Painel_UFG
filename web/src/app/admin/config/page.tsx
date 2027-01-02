"use client";

// Configurações da instância: cadastro público, domínios aceitos e a faixa de aviso valem na hora,
// sem redeploy. SMTP, endereço e ambiente vêm das variáveis do servidor e aparecem só para leitura.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Cena } from "@/components/arte/cena";
import { Area, Bloco, Botao, Campo, Carregando, Entrada, Etiqueta, Falha, Icone, Interruptor, Losangos, Selecao } from "@/components/kit";
import { InstanceBanner } from "@/components/layout/instance-banner";
import { admin, courses } from "@/lib/api/endpoints";
import type { Banner } from "@/lib/api/types";

const FICHA = "divide-y divide-linha2 [&>div]:flex [&>div]:flex-wrap [&>div]:justify-between [&>div]:gap-x-4 [&>div]:py-2.5 [&_dd]:font-medium [&_dd]:break-all [&_dt]:text-tinta2";

export default function AdminConfigPage() {
  const { data: cfg } = useQuery({ queryKey: ["admin-config"], queryFn: admin.config });
  const { data: st, isError, refetch } = useQuery({ queryKey: ["admin-settings"], queryFn: admin.settings });
  const testar = useMutation({
    mutationFn: admin.testMail, onSuccess: (r) => { if (r.sent) toast.success(`E-mail de teste enviado para ${r.to}.`); else toast.error(r.error ?? "O e-mail de teste não saiu."); },
    onError: () => toast.error("O e-mail de teste não saiu. Confira o SMTP no servidor."),
  });
  return (
    <>
      <Cena peca="disjuntores" titulo="Configurações" descricao="O que você muda aqui vale na hora, para todo mundo, e fica registrado na Auditoria." />
      {isError ? <div className="mt-6"><Falha tentar={() => refetch()}>As configurações não carregaram.</Falha></div> : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
          <div className="grid min-w-0 gap-6">
          {st ? <Cadastro key={`c${JSON.stringify(st.settings)}`} st={st} comEmail={cfg?.mail.configured ?? true} /> : <Carregando className="h-72" />}
          <Bloco titulo="E-mail" descricao="Definido nas variáveis do servidor.">
            {!cfg ? <Carregando className="h-32" /> : (
              <>
                <p className="flex flex-wrap items-center gap-2">{cfg.mail.configured ? <><Etiqueta tom="ok" icone="certo">Configurado</Etiqueta> convites e novas senhas vão por e-mail</> : <><Etiqueta icone="info">Sem SMTP</Etiqueta> os links aparecem na tela, para você repassar</>}</p>
                {cfg.mail.configured && <dl className={`mt-2 ${FICHA}`}><div><dt>Servidor</dt><dd>{cfg.mail.host}:{cfg.mail.port}</dd></div><div><dt>Usuário</dt><dd>{cfg.mail.user ?? "nenhum"}</dd></div><div><dt>Remetente</dt><dd>{cfg.mail.from}</dd></div></dl>}
                <Botao className="mt-4" variante="linha" icone="enviar" disabled={!cfg.mail.configured} carregando={testar.isPending} onClick={() => testar.mutate()}>Mandar um teste para mim</Botao>
              </>
            )}
          </Bloco>
          </div>
          <div className="grid min-w-0 gap-6">
          {st ? <Faixa key={`f${JSON.stringify(st.settings.banner)}`} atual={st.settings.banner} /> : <Carregando className="h-40" />}
          <Bloco titulo="Instância" descricao="Só para leitura.">
            {!cfg ? <Carregando className="h-32" /> : (
              <dl className={FICHA}>
                <div><dt>Ambiente</dt><dd>{cfg.env === "production" ? "produção" : cfg.env}</dd></div><div><dt>Endereço</dt><dd>{cfg.appUrl}</dd></div><div><dt>Convite vale por</dt><dd>{cfg.invite.expiresHours} h</dd></div><div><dt>Link de redefinir senha</dt><dd>{cfg.invite.resetMinutes} min</dd></div>
                <div><dt>Cadastro, se ninguém salvar acima</dt><dd>{cfg.registration.envDefault ? "aberto" : "fechado"}</dd></div><div><dt>Ferramentas de desenvolvimento</dt><dd>{cfg.devTools ? "ligadas" : "desligadas"}</dd></div>
              </dl>
            )}
          </Bloco>
          <Bloco titulo="Seu endereço, visto pelo servidor" descricao="O limite de tentativas de login conta por endereço. Ele precisa ser o seu de verdade.">
            {!cfg ? <Carregando className="h-24" /> : (
              <>
                <dl className={FICHA}>
                  <div><dt>IP</dt><dd className="tabular-nums">{cfg.security.network.ip}</dd></div>
                  <div><dt>Quem conectou à API</dt><dd className="tabular-nums">{cfg.security.network.peer ?? "não informado"}</dd></div>
                  <div><dt>Cabeçalho do proxy</dt><dd className="tabular-nums">{cfg.security.network.forwardedFor ?? "nenhum"}</dd></div>
                  <div><dt>TRUST_PROXY</dt><dd><code>{cfg.security.network.trustProxy}</code></dd></div>
                </dl>
                <p className="mt-3 text-sm text-tinta2">{cfg.security.network.trustProxy === "true" ? "Com “true”, quem pede pode inventar o próprio endereço. Troque pelo número de proxies: conte quantos IPs vêm depois do seu no cabeçalho e some 1." : "Compare com o que um site de “qual é meu IP” mostra. Se for outro, ajuste TRUST_PROXY no servidor."}</p>
              </>
            )}
          </Bloco>
          </div>
          {cfg?.devTools && <Demonstracao />}
        </div>
      )}
    </>
  );
}

function useDepoisDeSalvar() {
  const qc = useQueryClient();
  return () => { for (const k of [["admin-settings"], ["admin-config"], ["public-settings"]]) qc.invalidateQueries({ queryKey: k }); };
}

function Cadastro({ st, comEmail }: { st: Awaited<ReturnType<typeof admin.settings>>; comEmail: boolean }) {
  const depois = useDepoisDeSalvar();
  const [aberto, setAberto] = useState(st.settings.registrationOpen);
  const [dominios, setDominios] = useState(st.settings.registrationDomains);
  const [rascunho, setRascunho] = useState("");
  const [erro, setErro] = useState("");
  const salvar = useMutation({ mutationFn: () => admin.updateSettings({ registrationOpen: aberto, registrationDomains: dominios }), onSuccess: () => { depois(); toast.success("Cadastro atualizado."); }, onError: () => toast.error("O cadastro não foi salvo. Confira os domínios.") });
  function juntar() {
    const d = rascunho.trim().toLowerCase().replace(/^@/, "");
    if (!d) return;
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) { setErro("Escreva só o domínio, como discente.ufg.br."); return; }
    setDominios((l) => (l.includes(d) ? l : [...l, d])); setRascunho(""); setErro("");
  }
  return (
    <Bloco titulo="Cadastro público" descricao={st.stored.includes("registrationOpen") ? "Definido nesta tela." : "Usando o padrão do servidor até você salvar."}>
      <form onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
        <label className="flex items-start gap-3.5"><Interruptor checked={aberto} onCheckedChange={setAberto} aria-label="Permitir cadastro público" /><span><b className="block leading-7">{aberto ? "Qualquer pessoa pode criar conta" : "Só entra quem for convidado"}</b><span className="text-tinta2">{aberto ? "A tela de cadastro está aberta." : "A tela de cadastro recusa contas novas. Os convites continuam valendo."}</span></span></label>
        <Campo rotulo="Domínios de e-mail aceitos" className="mt-5" erro={erro || undefined} ajuda="Sem nenhum, vale qualquer e-mail. Subdomínios entram junto: ufg.br aceita discente.ufg.br.">
          <Entrada placeholder="discente.ufg.br" value={rascunho} disabled={!aberto} onChange={(e) => setRascunho(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); juntar(); } }} />
        </Campo>
        <Botao className="mt-2" variante="linha" tamanho="p" icone="mais" disabled={!aberto || !rascunho.trim()} onClick={juntar}>Adicionar domínio</Botao>
        {dominios.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{dominios.map((d) => <li key={d} className="chanfro-p flex items-center gap-1 bg-co-suave py-1 pr-1 pl-3 font-medium text-co-texto">{d}<button type="button" aria-label={`Remover ${d}`} onClick={() => setDominios((l) => l.filter((x) => x !== d))} className="grid size-6 place-items-center"><Icone nome="fechar" className="size-4" /></button></li>)}</ul>}
        {dominios.length > 0 && <p className="mt-3 text-sm text-tinta2">{comEmail ? "Quem se cadastrar recebe um link no e-mail e só entra por ele." : <span className="text-aviso-texto">Sem SMTP no servidor, ninguém confere se o e-mail é mesmo da pessoa: basta digitar um endereço deste domínio.</span>}</p>}
        <div className="mt-5"><Botao type="submit" icone="salvar" carregando={salvar.isPending}>Salvar cadastro</Botao></div>
      </form>
    </Bloco>
  );
}

function Faixa({ atual }: { atual: Banner | null }) {
  const depois = useDepoisDeSalvar();
  const [ligada, setLigada] = useState(!!atual);
  const [b, setB] = useState<Banner>(atual ?? { message: "", tone: "info" });
  const salvar = useMutation({ mutationFn: () => admin.updateSettings({ banner: ligada && b.message.trim() ? { ...b, message: b.message.trim() } : null }), onSuccess: () => { depois(); toast.success(ligada ? "Faixa publicada." : "Faixa desligada."); }, onError: () => toast.error("A faixa não foi salva. A mensagem vai até 280 caracteres.") });
  return (
    <Bloco titulo="Faixa de aviso" descricao="Aparece no topo de todas as telas, inclusive na de entrada.">
      <form onSubmit={(e) => { e.preventDefault(); salvar.mutate(); }}>
        <label className="flex items-center gap-3.5 font-semibold"><Interruptor checked={ligada} onCheckedChange={setLigada} aria-label="Mostrar faixa de aviso" />{ligada ? "Faixa ligada" : "Faixa desligada"}</label>
        {ligada && (
          <div className="mt-5 space-y-4">
            <Campo rotulo="Mensagem" ajuda={`${b.message.length} de 280 caracteres`}><Area rows={2} required maxLength={280} value={b.message} placeholder="Manutenção hoje às 22h. O painel fica fora do ar por uns 10 minutos." onChange={(e) => setB({ ...b, message: e.target.value })} /></Campo>
            <Losangos rotulo="Tom da faixa" valor={b.tone} onChange={(tone) => setB({ ...b, tone })} opcoes={[{ v: "info", rotulo: "Informação" }, { v: "warning", rotulo: "Atenção" }, { v: "success", rotulo: "Boa notícia" }]} />
            {b.message.trim() && <div aria-label="Prévia da faixa" className="border-[1.5px] border-linha"><InstanceBanner preview={b} className="sm:px-4 lg:px-4" /></div>}
          </div>
        )}
        {(ligada || atual) && <Botao type="submit" className="mt-5" icone="salvar" carregando={salvar.isPending}>{ligada ? "Publicar faixa" : "Tirar do ar"}</Botao>}
      </form>
    </Bloco>
  );
}

function Demonstracao() {
  const qc = useQueryClient();
  const { data: lista } = useQuery({ queryKey: ["courses"], queryFn: courses.list });
  const [s, setS] = useState({ count: 10, courseSlug: "" });
  useEffect(() => { if (lista?.[0]) setS((x) => (x.courseSlug ? x : { ...x, courseSlug: lista[0]!.slug })); }, [lista]);
  const depois = () => { for (const k of [["admin-analytics"], ["admin-users"], ["admin-announcements"], ["report"]]) qc.invalidateQueries({ queryKey: k }); };
  const falhou = () => { toast.error("Não deu certo. Tente de novo."); };
  const gerar = useMutation({ mutationFn: () => admin.seedStudents(s), onSuccess: (r) => { depois(); toast.success(`${r.created} alunos criados. A senha de todos é ${r.password}`, { duration: 8000 }); }, onError: falhou });
  const avisos = useMutation({ mutationFn: admin.seedAnnouncements, onSuccess: (r) => { depois(); toast.success(`${r.created} avisos de exemplo criados.`); }, onError: falhou });
  const limpar = useMutation({ mutationFn: admin.purgeDevStudents, onSuccess: (r) => { depois(); toast.success(`${r.removed} contas de demonstração removidas.`); }, onError: falhou });
  return (
    <Bloco className="lg:col-span-2" titulo="Dados de demonstração" descricao="Só existe fora de produção, com DEV_TOOLS ligado. Cria e apaga contas de mentira para testar as telas.">
      <div className="flex flex-wrap items-end gap-3">
        <Campo rotulo="Quantos alunos" className="w-32"><Entrada type="number" min={1} max={200} value={s.count} onChange={(e) => setS({ ...s, count: Number(e.target.value) })} /></Campo>
        <Campo rotulo="Curso" className="min-w-56 flex-1"><Selecao value={s.courseSlug} onChange={(e) => setS({ ...s, courseSlug: e.target.value })}>{lista?.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Selecao></Campo>
        <Botao disabled={!s.courseSlug} carregando={gerar.isPending} onClick={() => gerar.mutate()}>Gerar alunos</Botao>
        <Botao variante="linha" carregando={avisos.isPending} onClick={() => avisos.mutate()}>Gerar avisos</Botao>
        <Botao variante="liso" icone="lixo" className="text-perigo-texto" carregando={limpar.isPending} onClick={() => limpar.mutate()}>Limpar demonstração</Botao>
      </div>
    </Bloco>
  );
}
