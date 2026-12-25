# Painel Acadêmico — frontend (Next.js)

App Router + TypeScript + Tailwind CSS v4, consumindo a API Fastify em `../backend`.
O sistema visual é próprio; o raciocínio está em [`../docs/DESIGN.md`](../docs/DESIGN.md) e os
créditos (ícones e fontes) em [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

```bash
npm install
npm run dev          # http://localhost:5173
# login: painel@admin.com (admin) ou painel@aluno.com (aluno), senha do SEED
```

A API precisa estar de pé (`cd ../backend && npm run dev`). O endereço vem de
`NEXT_PUBLIC_API_URL` (ver `.env.example`); o CORS do backend já libera `http://localhost:5173`.

## Scripts

| Script | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento na porta 5173 |
| `npm run build` | build de produção (**pare o `dev` antes**: os dois usam `.next/`) |
| `npm run start` | serve o build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run e2e` | Playwright — precisa da API e do app no ar (`E2E_USER_PASSWORD` = senha do seed) |

## Mapa de rotas

```
/                        site público (céu, prédio e ipê com a matriz de exemplo)
/entrar · /cadastro      autenticação            ·  grupo (auth)
/convite/[token]         define a senha do convite
/painel                  visão geral do aluno    ┐
/painel/disciplinas      tabela com lote/gaveta  │
/painel/mapa             mapa de pré-requisitos  │
/painel/extras                                   │
/painel/historico                                │  (AppShell area="student")
/painel/recomendacoes                            │
/painel/cronograma                               │
/painel/agenda                                   │
/painel/avisos                                   ┘  (o admin também usa — v12)
/admin                   visão do sistema        ┐
/admin/usuarios          lote, gaveta, CSV       │
/admin/cursos[/slug]     cartões e matriz        │
/admin/relatorios        só agregados (≥ 5)      │  AppShell area="admin"
/admin/avisos · periodos · monitor · auditoria · config ┘
/config · /ajuda         compartilhadas          (AppShell area="any")
```

## Estrutura

```
src/
├─ app/                    rotas (App Router); grupos (auth) e segmentos painel/ e admin/
├─ components/
│  ├─ kit/                 botões, campos, camadas, tabela, medidores e gráficos (Radix por baixo)
│  ├─ arte/                céu, prédio, ipê, peças das páginas e a Cena que abre cada tela
│  ├─ layout/              trilho, topo, paleta de comandos, faixa da instância
│  ├─ painel/              peças do aluno: ficha da disciplina, relógio do dia, régua de horas
│  ├─ admin/               peças da gestão: convites, conta, importar matriz, registro, fachada
│  └─ site/                demonstrações da página pública
├─ hooks/                  dados do aluno (queryKey centralizadas) e avisos
└─ lib/
   ├─ api/                 cliente HTTP, endpoints tipados, tipos e a pista de sessão
   ├─ auth-store.ts        sessão e matrícula selecionada (Zustand)
   ├─ curriculum-graph.ts  topologia da matriz (requisitos, liberadas, camadas)
   ├─ appearance.ts · cores.ts   destaque/trilho da pessoa e cores com significado
   ├─ diagrama.ts          traçado do mapa curricular
   ├─ monitoring.ts        reporte de erro opcional
   └─ csv.ts · sigaa.ts    exportação e parser de horário
```

## Decisões que valem saber

**Tudo do painel roda no cliente.** O refresh da sessão vive num cookie `httpOnly` emitido
por outra origem (a API em `:3333`); um Server Component do Next não o recebe, então
renderizar o painel no servidor deixaria a sessão sem como se renovar. Server Components
cuidam da casca estática (site, layouts, metadados) e os dados vêm por TanStack Query.

**Tema segue o sistema.** `defaultTheme="system"`; a escolha (Claro / Escuro / Sistema) é salva
na conta.

**Cor de destaque e trilho.** `data-accent` e `data-sidebar` no `<html>` trocam as variáveis CSS;
a arte acompanha. Cores de situação e de composição são fixas.

**Só existem as cores do projeto.** `globals.css` apaga a paleta padrão do Tailwind
(`--color-*: initial`), então `bg-blue-500` não gera nada. Use os tokens (`bg-plano`, `text-tinta2`).

**Arte.** `python3 ../design/arte/gerar.py` reescreve o sprite e os arquivos marcados `GERADO`.

**Gráficos** em HTML e SVG, sem biblioteca (`components/kit/graficos.tsx`).

**Servidor ocupado não é sessão expirada.** Só 401/403 na renovação encerra a sessão. Com 429, 5xx
ou queda de rede, o app mostra uma espera com contagem (usa o `Retry-After`) e tenta de novo.

**Tokens de cor com `@theme inline`.** Sem o `inline`, o Tailwind resolve a cor no build e
utilitários com opacidade (`bg-muted/60`) congelam num dos temas.

**`Field` associa rótulo e controle por `htmlFor`/`id`.** Com `<label>` apenas envolvendo um
`<select>`, o nome acessível vira o texto da opção selecionada ("Concluído") em vez do
rótulo ("Situação").
