# Progresso da Implementação

## v13 — "concreto e ipê": sistema visual próprio (2026-12-25)

Pedido: refazer o projeto a partir do que o autor já fez em outros trabalhos, com imagens
vetoriais e bitmap, visual orgânico e tecnológico, longe do padrão de componentes de template.

- **Saíram** a Tremor, recharts, Remix Icon, tailwind-variants e TanStack Table. **Entraram** um kit
  próprio em português (`components/kit`) e a arte gerada em Python (`design/arte`).
- **Desenho que é dado**: prédio com uma janela por obrigatória, ipê que floresce com o resto da
  carga, céu pela hora local, mapa curricular como diagrama unifilar.
- **Todas as telas** refeitas: site público, entrada, 9 do aluno, 10 da gestão, Ajustes e Ajuda.
- **Sessão não cai mais com 429 ou 5xx** (ver `SEGURANCA.md` §3.1).
- **E2E**: 22 testes; o passeio passou a medir a largura também em 390 px, o que revelaria o estouro
  da Agenda no celular, encontrado nas capturas.
- Banco e contrato da API não mudaram; no backend, só o cabeçalho `Retry-After` exposto no CORS.

## v12 — "Tremor vivo" e a administração completa (2026-11-02)

Pedido: o site estava "bastante incompleto", as contas de admin "deveriam ter formas diversas de
usar" e o visual estava "sem graça no quesito cor, estilo, elementos gráficos e animação". O dono
do projeto escolheu a direção "Tremor vivo + cor à escolha" e que **o admin não veja dado
acadêmico individual** (só agregados por curso). Detalhes visuais e contraste em `docs/DESIGN.md`
§0; rotas novas em `docs/API.md` (seção v12); requisitos RF-30..35 em `ESPECIFICACAO.md`.

- **Aparência por pessoa (RF-30)**: cor de destaque (laranja, azul, violeta, verde, rosa) e barra
  lateral clara, escura ou colorida, salvas na conta (migração `v12_aparencia_config_avisos`).
  Cores de situação fixas. Contraste AA conferido por script e por E2E nas cinco cores.
- **Grafismos e movimento**: faixa de topo com o campo de pontos do Solar, anel de progresso,
  números que contam, minigráficos, mapa de calor, rosca, faixa de estado, medalhas, confete em
  marcos; gráficos da Tremor (área, barras) animados; tudo respeita `prefers-reduced-motion`.
- **Admin também cursa (RF-34)**: o seletor da barra lateral vira "Administração / Meu painel";
  o seed não apaga mais a matrícula do admin.
- **Gestão nova**: Visão do sistema com cadastros por semana, logins por dia (26 semanas),
  contas por papel e atividade; Usuários com seleção em lote, gaveta (cadastro, cursos, acesso,
  atividade), convite e importação por CSV, último login e encerramento de sessões; Cursos em
  cartões, detalhe da matriz, exportação do JSON, importação com prévia e edição do cabeçalho;
  **Relatórios** agregados (distribuição da integralização, composições, marcos, coortes,
  demanda, cursando agora e gargalos — ocultos com menos de 5 alunos); Avisos com curso-alvo,
  agendamento e validade; Períodos com linha do tempo; Monitor ao vivo (minuto a minuto);
  **Auditoria** com busca, datas e paginação; Configurações editáveis (cadastro aberto/fechado,
  domínios aceitos, faixa de aviso — resolve a pendência "ALLOW_REGISTRATION só pelo ambiente").
- **Aluno**: faixas de topo em todas as páginas, cartões de número, barras por composição em
  cores próprias, medalhas no histórico, avisos em cartões (com curso e agendamento), Ajuda com
  acordeão, legenda de cores, atalhos e "quem vê o quê"; cadastro respeita as regras novas.
- **Site público**: seção "Para coordenações".
- **Bugs achados no caminho**: AreaChart da Tremor sem séries com React 19 (`react-is` 18 do
  recharts não reconhece Fragment); barra de lote fora da tela por causa de `animation-fill-mode:
  both`; botão principal no escuro com 4,03:1 no violeta (a v11 supunha texto gray-950; é
  gray-900) — agora `brand-400`.
- **Testes**: backend 43 unitários e 76 de integração (10 novos em `v12.test.ts`); E2E 20/20 no
  build de produção (5 novos: modo aluno do admin, aparência, convite/remoção, relatório,
  contraste do botão nas cinco cores).

## Design v11 — fundação nos templates da Tremor (2026-11-02)

Frontend redesenhado sobre templates abertos (MIT) da Tremor, escolhidos pelo dono do projeto:
**template-dashboard** no app, **template-solar** no site público e o login do
**template-overview**. Racional, tabela de contraste e lista de mudanças em `docs/DESIGN.md`;
licença em `web/THIRD_PARTY_NOTICES.md`.

- **App**: sidebar fixa com seletor de curso (o "workspace" do template) e menu de perfil com
  tema Claro / Escuro / Sistema salvo na conta; visão geral com os cartões do Overview
  (integralização, marcos, situação das disciplinas, ritmo por período em gráfico de linha,
  estimativa de formatura); Disciplinas como o "Details" do template (DataTable com busca,
  filtros, ordenação, paginação, ações por linha e **marcação em lote**); Ajustes no layout de
  Settings (abas + seções em duas colunas).
- **Funções novas**: Mapa curricular (camadas de pré-requisito, realce da cadeia exigida e do que
  é liberado); gaveta da disciplina com requisitos, liberadas e **anotação pessoal** (RF-26, que o
  backend já tinha e a interface não expunha); página de Avisos com contador de não lidos;
  "Marcar como cursando" em Recomendações passou a marcar de verdade.
- **Backend**: tema aceita `"system"`, que passa a ser o padrão de contas novas (migração
  `20261102040000_tema_sistema`; contas antigas mantêm o valor).
- **Correções encontradas no caminho**: o painel mostrava "Escolha seu curso" quando a lista de
  matrículas falhava (rede/429) — agora mostra erro com "tentar novamente"; `inert=""` era ignorado
  no React 19 (a gaveta fechada do mobile continuava focável); as seções da landing antiga começavam invisíveis
  (`whileInView`); a página não tinha ícone de aba (404 em `/favicon.ico`); a animação do Dialog da
  Tremor pularia no Tailwind v4; atalhos da barra de lote disparavam enquanto se digitava.
- **Testes**: 43 unitários e 66 de integração no backend; E2E atualizado para a nova interface
  (menu de ações por linha, lote, anotação, rotas novas, contraste calculado em sRGB a partir de
  oklch).

## Design v4 — "Cerrado dashboard" (2026-07-10)

Reforma **estrutural** do frontend, mesclando de verdade os 5 templates de referência (Luminary,
NovaPay, Quantix, Frost, Crypto Vault) sobre a identidade cerrado/pôr do sol (paleta preservada):

- **Trilho lateral de dashboard** (Crypto Vault): sidebar de vidro com marca, navegação por ícones
  de traço fino (desenhados à mão em `ui/Icons.tsx`), item ativo com acento de urucum e cartão do
  usuário com avatar+saída; no mobile vira faixa superior rolável (sem overflow — verificado).
- **Topbar de conteúdo**: curso ativo, chip de período/férias e tema, com fio de poente animado.
- **Hero de estatísticas** (NovaPay): 4 cartões com ícone, número grande em Fraunces com gradiente
  (horas integralizadas, concluídas, disponíveis, horas até o próximo marco) e anel pulsante no hover.
- **Ticker "Próximos passos"** (NovaPay/Frost): marquee vivo com as recomendações (pausa no hover,
  some em reduced-motion).
- **Auth em tela dividida** (Quantix/Luminary): hero editorial com manchete Fraunces gigante,
  sol desfocado flutuando, bullets com ícones; formulário em painel de vidro.

- **Tipografia com alma**: Fraunces (display serifada orgânica, títulos com itálico de destaque)
  + Sora (interface) — carregadas de forma **não-bloqueante** (fallback elegante se a CDN falhar).
- **Grão de filme** (`feTurbulence` em overlay fixo) — a textura sutil que tira o "liso digital".
- **Painéis de vidro**: cartões translúcidos com `backdrop-blur`, bordas fio-de-cabelo e fio de
  luz no topo; tabelas sem "gaiola" (só linhas de ar).
- **Movimento "silk"** (`cubic-bezier(0.16,1,0.3,1)`): entradas suaves, hovers com elevação,
  shimmer nas barras, sol flutuando no horizonte das telas de entrada.
- **Editorial**: micro-labels em caixa alta espaçada (h3 com traço de urucum), nav em pílulas,
  botões-pílula com gradiente de poente, horizonte + sol decorativos no login/cadastro.
- Acessibilidade preservada (focus-visible, reduced-motion desliga inclusive o grão).

**Batismo em 1 linha (`frontend/src/branding.ts`)**: `APP_NAME` (e `APP_TAGLINE`) propagam para
cabeçalho, login/cadastro/convite, título da aba e tela de erro — renomear o sistema é editar uma
constante.

---


## Rodada "preparação open source" (2026-07-09, branch claude/os-prep)

Nove pedidos atendidos sobre a main pós-merge:

1. **Cadastro público (RF-17)** — `POST /auth/register` (gated por `ALLOW_REGISTRATION`) + página
   `/cadastro` + auto-matrícula (`POST /me/enrollments` e seletor de curso no primeiro acesso).
2. **Convite por e-mail (RF-18)** — `lib/mailer` (nodemailer/SMTP opcional) em convite/reset;
   diagnóstico do caso Docker (link montado com `APP_URL` errado) documentado em DEPLOY §7.1.
3. **Design v2** — mais formas/cores/animações: título com traço de pôr do sol, grafismo tribal,
   stats em gradiente, horizonte nas telas de auth, shimmer/float/cascata (com reduced-motion).
4. **Período/férias (RF-20)** — `domain/period` + chip no header + editor em Ajustes
   (`PATCH /me/enrollments/:id`).
5. **Estado CURSANDO (RF-19)** — enum `ENROLLED` + migração; oficial não conta, projeção conta,
   recomendações pulam; botão/chip na UI.
6. **Ajustes ricos** — nome, troca de senha (`POST /me/password`, revoga sessões), período,
   matrículas, tema, backup.
7. **Admin ampliado (RF-21)** — `GET /admin/stats`, papel por select (`PATCH /users/:id`),
   matricular/desmatricular usuários.
8. **Deploy custo-zero** — `render.yaml` + `frontend/vercel.json` + `directUrl` (Neon) +
   `COOKIE_SAMESITE=none`/`TRUST_PROXY`/CORS multi-origem; guia completo em `docs/DEPLOY.md`.
9. **Documentação 2×** — novos DOMINIO/DEPLOY/SEGURANCA/TESTES/CONTRIBUINDO + expansões
   (API/MODULOS/ESPECIFICACAO com RF-17..21/README).

Também: testes realinhados à **integralização limitada ao mínimo** (mudança da main que estava
com CI vermelho), limpeza do diretório `${APPDATA}` commitado por acidente, e espelho
`frontend/src/lib/sums.ts` sincronizado. Verificação: 43 testes backend + 4 E2E verdes; fluxo
cadastro→curso→cursando→projeção conferido no navegador.

---


Registro do que foi implementado e **verificado em execução real** (Node 24 + Postgres em Docker +
navegador), seguindo o `ROADMAP.md`.

## Resumo do estado

| Fase | Descrição | Estado |
| --- | --- | --- |
| **0** | Sanidade do ambiente | ✅ Concluída e verificada |
| **1** | Autenticação ponta a ponta | ✅ Concluída e verificada |
| **2** | Administração de usuários (RF-01) | ✅ Implementada (rotas + UI admin) |
| **3** | Progresso e domínio no servidor (RF-05/06/07) | ✅ Concluída + testada |
| **4** | Extras / cursos / cronograma / backup (RF-08..16) | ✅ Concluída (inclui 4.4) |
| **5** | Frontend funcional | ✅ Concluída e verificada no navegador |
| **6** | Operação e robustez | ✅ Artefatos entregues (Docker/proxy/logs/docs) |

**Cobertura de testes:** 34 automatizados verdes — 22 unitários (domínio + crypto, sem banco) e
12 de integração (rotas via `app.inject` contra Postgres real).

---

## Fase 0 — Sanidade do ambiente ✅
- Boot da API (`/health` → `{"ok":true}`), migration `20260707220537_init` aplicada, seed populando
  curso EngComp (120 disciplinas) + a conta-aluno do seed (23 aprovadas, 9 extras).
- Vitest configurado; erro uniforme (`setErrorHandler`) sem vazar stack (RNF-04); typecheck limpo.
- Correções: `schema.prisma` reformatado (sintaxe válida), `.env` via `--env-file`, versões fixadas + lockfile.

## Fase 1 — Autenticação ✅
JWT tipado + `requireAuth`/`requireAdmin`; convite→senha (argon2), login, refresh rotativo com
**detecção de reuso** (revoga a família), logout, reset; rate limit por rota. Coberto por integração.

## Fases 2–4 — Backend de domínio ✅
- **users** (RF-01), **courses/import** (RF-13), **progress** (RF-05/06/07: somas com teto 100% +
  excedente, oficial×simulado, marcos, recomendações), **extras** (RF-08/09), **schedules** (RF-10/11/12
  com validação SIGAA no servidor).
- **4.4 (novo):** `GET /me`, `PATCH /me/settings` (tema, RF-15), `GET /me/export` + `POST /me/import`
  (backup JSON portável por `seq`, restauração transacional, RF-16). Coberto por integração (roundtrip export→wipe→import).

## Fase 5 — Frontend funcional ✅
Stack: React 18 + Vite 6 + TypeScript + TanStack Query + React Router 6 + Zustand.
- Fundação: `main.tsx` (QueryClient + Router), `App.tsx` (boot via refresh + guardas de rota/admin).
- Auth: store Zustand, cliente HTTP com refresh automático em 401, telas de Login e Convite.
- Páginas de domínio consumindo a API: **Overview** (donut, composições com excedente, marcos, recomendações),
  **Disciplinas** (tabela + filtros + simulação APPROVED/SIMULATED + projeção), **Extras** (CRUD),
  **Cronograma** (cenários + disciplinas com SIGAA + grade com pintura), **Ajustes** (tema + export/import),
  **Admin** (criar/convidar/remover usuários + importar matriz).
- **Verificado no navegador:** login como Higor → Overview com dados reais (1737/4132h, NL +158h e AC +119h
  travados em 100%, CH1 ✓) → Disciplinas (status calculado, Cálculo 2A disponível / Cálculo 3A bloqueada) →
  troca de tema persistida → **reload mantém a sessão** (refresh no boot). CORS e cookie httpOnly OK.

## Fase 6 — Operação e robustez ✅
- **6.1 Dockerfiles + compose:** `backend/Dockerfile` (multi-stage, migrate deploy no entrypoint, usuário
  não-root), `web/Dockerfile` (build Next em modo standalone), `docker-compose.yml` com
  `db + api + web + caddy` e healthcheck do Postgres.
- **6.2 Proxy TLS:** `deploy/Caddyfile` — TLS automático (interno no local, Let's Encrypt em produção),
  topologia **mesma origem** (roteia `/auth`,`/me`,`/users`,`/courses`,`/health` para a API; resto para o SPA),
  o que faz o cookie de refresh (path `/auth`) casar e dispensa CORS.
- **6.3 Logs sem dados sensíveis (RNF-10):** `redact` do pino em `app.ts` (Authorization, cookies,
  set-cookie, password/hash/token).
- **6.4 Backup:** documentado abaixo; RF-16 já implementado (export/import por usuário).

---

## Como rodar

### Dev (backend/front no host, Postgres no Docker)
```bash
# Postgres isolado (o plugin `docker compose` v2 não está instalado nesta máquina — use docker run):
docker run -d --name painel-lovingnash-db -e POSTGRES_USER=painel -e POSTGRES_PASSWORD=painel \
  -e POSTGRES_DB=painel -p 5432:5432 -v painel_lovingnash_dbdata:/var/lib/postgresql/data postgres:16

# backend
cd backend && cp .env.example .env   # ajuste JWT_SECRET e SEED_ADMIN_PASSWORD
export NODE_EXTRA_CA_CERTS="C:\\ProgramData\\Avast Software\\Avast\\wscert.pem"   # ver nota Avast
npm install && npm run migrate && npm run seed
npm run dev            # http://localhost:3333
npm test && npm run test:integration

# frontend
cd ../frontend && npm install
npm run dev            # http://localhost:5173  (login: a conta-aluno do seed / a senha do seed)
```

### Stack completa (Docker Compose — requer o plugin v2)
```bash
cp .env.example .env   # defina JWT_SECRET
docker compose up --build
docker compose run --rm -e SEED_ADMIN_PASSWORD='...' api npm run seed   # semear 1x
# acesse https://localhost  (aceite o certificado interno do Caddy no local)
```

### Backup (RF-16)
Em **Ajustes** o usuário exporta um JSON com todos os seus dados (status, extras, cenários, tema) e pode
reimportar para reconstruir o estado. O backup referencia disciplinas por `seq`, então sobrevive a
re-seed/reimportação da matriz. Backup do banco: `pg_dump` do volume `dbdata` (documentar rotina no deploy).

## Nota de ambiente (Avast + TLS)
O Avast intercepta HTTPS; `npm install` falha intermitentemente com `UNABLE_TO_VERIFY_LEAF_SIGNATURE`.
Correção segura (sem desabilitar verificação): `export NODE_EXTRA_CA_CERTS="C:\\ProgramData\\Avast Software\\Avast\\wscert.pem"`
(a env var do sistema existe mas com barra dupla no caminho, que quebra a leitura). Dentro do build Docker,
o mesmo MITM pode afetar o `npm ci` — em rede sem interceptação os Dockerfiles constroem normalmente.

## E2E (Playwright) e CI — feitos
- **E2E**: `frontend/e2e/` cobre auth (erro uniforme + login), simulação de disciplina (projeção) e a
  grade por teclado (setas + Enter pinta/limpa + exclusão). Rodam em série contra a conta semeada e se
  auto-limpam. Local (Windows/git-bash): `E2E_USER_PASSWORD='<senha do seed>' node node_modules/@playwright/test/cli.js test`
  (o wrapper `npx.cmd` descarta prefixos de env). No CI: job `e2e` com Postgres, seed e API em background.
- **Primeira execução do CI**: verde nos 3 jobs (backend/typecheck+37 testes, frontend/build, e2e/4 testes).
- A suíte E2E encontrou e motivou o fix de um **bug real**: o cliente enviava `Content-Type: application/json`
  sem corpo e o Fastify respondia 400 em todos os DELETEs da UI.

## Escala da gestão acadêmica (RF-22..27) — feito
- **Domínio novo e puro**: `history.ts` (histórico por período, **MGA ponderada por CH**, ritmo e
  estimativa de formatura) e `achievements.ts` (14 conquistas derivadas, nunca persistidas).
- **Dados**: `SubjectStatus` ganhou `grade`/`absences`; novos `Announcement`, `StudyTask`,
  `SubjectNote` e `AuditLog` (19 entidades no total).
- **Módulos**: `planner` (agenda + anotações), `announcements` (feed por audiência),
  `observability` (métricas + auditoria) e `devtools` (massa de dados, tripla trava).
- **Observabilidade**, que era o maior vazio para publicar: `/admin/metrics` (p50/p95/p99, status
  por classe, rotas mais usadas/lentas, memória, ping do banco) e `/admin/audit` (trilha
  filtrável). Painel **Monitor** consome os dois.
- **Sessões ativas** visíveis e revogáveis sem expor token nem hash.
- Frontend: páginas Histórico, Agenda, Monitor e Avisos.

## Refatoração de arquitetura — feito
- **Camadas por módulo**: `routes` (HTTP fino) / `service` (orquestração) / `schemas` (zod), com o
  domínio seguindo puro. `loadEnrollmentContext()` eliminou a duplicação do preâmbulo nos quatro
  endpoints de progresso (posse + grafo + status + extras), agora em consultas paralelas.
- **Componentização**: `lib/userView.ts` (forma pública do usuário, antes duplicada em três rotas),
  `lib/errors.ts` (`AppError`), `lib/schemas.ts` (primitivos zod) e `lib/cache.ts` (TtlCache com
  teto/despejo/stats, que substituiu o cache ad-hoc do `loadCourse`).
- **Camada extra de criptografia**: cifra de campo AES-256-GCM (`v1:iv:tag:dados`) para a matrícula
  em repouso, aplicada em todas as bordas; sem chave opera transparente (retrocompatível).
- **Escala/desempenho**: compressão br/gzip, ETag (304), `under-pressure` (503 + `Retry-After`,
  `/health/pressure`) e **OpenAPI 3.1 + Swagger UI em `/docs`** (fora de produção). Índices novos
  em `Announcement(audience,pinned,createdAt)` e `AuditLog(userId)`.
- **Animações**: entrada de rota, cascata, esqueletos e pulso — desligadas por `prefers-reduced-motion`.
- Estado dos testes ao final desta etapa: **43 unitários + 42 de integração + 6 E2E**, CI verde nos 3 jobs.

## Lixeira, cronograma inteligente e redesign v7 (RF-28/29) — feito
- **Lixeira de cursos (RF-28)**: apagar um curso levava, em cascata, matrículas e progresso de todo
  mundo. Agora a exclusão tem duas etapas — `Course.deletedAt` (some do catálogo, não aceita
  matrícula nova, dados intactos) e expurgo definitivo — cada uma exigindo que o **slug seja
  redigitado e reenviado ao servidor**. Passados 7 dias (`RETENTION_DAYS`), o job diário do
  `server.ts` faz o expurgo sozinho. Restauração num clique; tudo na auditoria.
- **Cronograma inteligente (RF-29)**: montar a grade era redigitar nome, sigla, CH e cor de
  disciplinas que já estavam cadastradas. `GET /me/scenarios/:sid/candidates` devolve as que estão
  como **cursando/simulada** já com essas sugestões derivadas da matriz, e o `bulk` insere pedindo
  só o **código de horário** do SIGAA. O `subjectId` vem do cliente e por isso é revalidado: fora da
  matrícula, 400.
- **Ferramentas nas páginas**: paleta de comandos **Ctrl/⌘+K** (busca por subsequência, consciente
  do papel), **exportação CSV** do que está na tela (Histórico, Disciplinas, Agenda, Usuários — com
  `sep=;` e BOM para abrir direto no Excel pt-BR), filtro por **núcleo** em Disciplinas, filtros de
  **urgência/tipo** na Agenda, filtro por **papel/convite** em Usuários e período no Histórico.
- **Design v7 — "impresso do cerrado"**: a barra lateral em gradiente e o app-card flutuante deram
  lugar a um **trilho superior tipográfico** e a conteúdo em **tela cheia**; superfícies chapadas
  separadas por réguas de 1px, cantos de 3–6px (eram 22–32), manchetes até 4.2rem e números de
  estatística em Fraunces. A identidade (paleta cerrado/poente + Fraunces/Sora) ficou intacta.
- **Bug real encontrado pelo E2E**: com mais de um cenário, um efeito reescrevia `activeId` a partir
  de uma lista ainda desatualizada logo após criar — e o "Excluir" apagava o cenário errado. O
  estado agora guarda só a escolha explícita, com fallback calculado na renderização.
- Estado dos testes: **43 unitários + 58 de integração + 6 E2E**.

## Design v8 — Tailwind CSS v4 e a volta do trilho lateral — feito
- **A v7 foi rejeitada**: o trilho superior com conteúdo em tela cheia ficou pior que a v6. A
  estrutura voltou a ser a da v6 (sidebar em gradiente + app bar fina), mas reimplementada.
- **Tailwind CSS v4** entrou via `@tailwindcss/vite` — sem `tailwind.config.js`, sem `postcss.config`:
  o tema vive no próprio CSS. `theme.css` e `app.css` (≈1.000 linhas de CSS à mão) deram lugar a um
  único `styles/index.css`.
- **Tokens semânticos** no idioma shadcn/ui (`background/foreground/card/muted/border/primary/ring`),
  com as cores do cerrado por trás. Duas camadas: variáveis cruas por tema + `@theme inline`.
- **Gotcha que custou tempo**: sem o `inline` no `@theme`, o Tailwind resolve a cor no build e todo
  utilitário com opacidade (`bg-muted/60`, `border-lock/40`) congela no valor do tema escuro — o
  tema claro fica pela metade. Vale registrar porque o sintoma (só *algumas* cores não trocam) não
  aponta para a causa.
- **Outra armadilha, essa de diagnóstico**: o painel de navegação embutido devolvia estilo computado
  em cache para `html`/`body`, sugerindo um bug de tema que não existia. Confirmado num navegador
  real (Playwright) que o fundo troca corretamente nos dois temas.
- As páginas não foram reescritas: as classes semânticas (`.card`, `.chip`, `.bento`…) continuam,
  agora montadas com `@apply` em `@layer components` — o padrão que o próprio Tailwind recomenda
  para repetição. Casca, modais e paleta usam utilitário direto no JSX.
- CSS final: **74 KB** (~11 KB gzip) contra ~1.000 linhas de CSS manual antes.

## Frontend novo em Next.js (v9) — feito
- **`frontend/` (Vite) saiu; `web/` (Next.js 15, App Router) entrou**, construído a partir de
  seis templates: nextjs-admin-dashboard, visactor-next-template, next-partial-prerendering,
  solid-nextjs, rollbar-vercel e sanity-template-nextjs-clean. O que veio de cada um — e o
  que foi deixado de fora de propósito — está em [`DESIGN.md`](DESIGN.md).
- **17 rotas**: landing pública, autenticação em tela dividida (entrar/cadastro/convite),
  9 telas do aluno, 7 de administração e as compartilhadas.
- **Gráficos em SVG puro** (donut, barras, área, empilhada). Os templates traziam ApexCharts
  e VisActor; ambas tocam `window` no import e exigiriam `dynamic(ssr:false)`, com centenas
  de KB no bundle. A *composição* dos blocos veio do visactor; a biblioteca, não.
- **Landing pública** com framer-motion (`whileInView`), acordeão de FAQ e CTA — o app deixou
  de abrir direto no login.
- **`react-hot-toast`** substituiu as mensagens de estado espalhadas pelas páginas.
- **Monitoramento de erros opcional** (padrão do rollbar-vercel) ligado ao `error.tsx`; sem
  token configurado é no-op e nenhum dado de aluno sai do navegador.
- **Duas correções reais de acessibilidade** que o E2E expôs: o `aria-label` da navegação
  estava no `<aside>` em vez do `<nav>`, e o `Field` associava rótulo e controle por
  aninhamento — o que fazia o nome acessível de cada `<select>` virar o texto da opção
  selecionada ("Concluído") em vez do rótulo ("Situação").
- **Uma requisição a menos no boot**: sem pista de sessão anterior, o app nem tenta renovar
  (o `POST /auth/refresh` que só devolvia 401 para visitante anônimo).
- Gotchas registrados: `next build` e `next dev` compartilham `.next/` (buildar com o dev no
  ar mata os chunks do dev); e `page.goto` em cada rota do E2E dispara refreshes sobrepostos
  que acionam a detecção de reuso de token.
- Testes: **43 unitários + 58 de integração + 11 E2E**.

## Correções e faxina pós-migração — feito
- **Vazamento do `passwordHash` corrigido.** `POST /auth/login` e `POST /auth/register` devolviam
  o hash argon2 no JSON: buscavam o usuário com `findUnique` sem `select`, e `toPublicUser` só
  trocava a matrícula. O mapper agora **retira** os campos privados, e o teste
  `nenhuma borda expõe o hash da senha` cobre cadastro, login, `/me` e a listagem do admin.
- **Cliente Prisma defasado** derrubava `GET /courses` com 500 (`Unknown argument 'deletedAt'`):
  o cliente vive em `node_modules` e não acompanha um `git pull`. `npm run dev` passou a rodar
  `prisma generate` antes de subir. (Não foi colocado em `test:integration`: lá o gancho colidiria
  com o servidor de desenvolvimento, que segura o `query_engine.dll` no Windows.)
- **Faxina no repositório**: saiu o diretório `${APPDATA}/npm` (6 arquivos versionados por engano,
  de uma variável de shell não expandida), o `tsconfig.json` da raiz (template do `tsc --init`,
  sem uso) e o `package-lock.json` da raiz — que fazia o Next escolher a raiz errada do projeto.
  O `package.json` da raiz virou um conjunto de atalhos (`setup`, `dev:api`, `dev:web`, `test`).
  Órfãos do frontend removidos: `TableWrap`, `IconFilter`, `themeOf`.
- **Acabamento visual**: o texto secundário não passava em AA (3.3–3.9:1) — os dois temas foram
  recalibrados para ≥4.5:1; cartões pararam de erguer sombra no hover (retorno tátil em coisa que
  não é clicável); o item ativo da barra lateral ganhou indicador lateral; e "Esqueci minha senha"
  virou link, em vez de um botão do mesmo peso do "Entrar".
- Testes: **43 unitários + 59 de integração + 13 E2E**.

## Preparo para open source e publicação — feito
- **Licença MIT**, `SECURITY.md`, templates de issue/PR e um `CONTRIBUINDO.md` revisado: o
  repositório passa a ter as portas de entrada que um projeto aberto precisa.
- **PII fora do HEAD**: `perfil-higor.json` (nome, e-mail institucional e histórico acadêmico
  reais) deu lugar a `perfil-exemplo.json` — um veterano fictício com a mesma FORMA, que é o
  que exercita a regra do teto e o histórico. A limpeza do histórico do git fica com o
  `git filter-repo`.
- **Alias `/api` para a API** (`API_ALIAS_PREFIX`). Necessário porque, quando frontend e API
  dividem a mesma origem (docker-compose atrás do Caddy), o Next tem uma PÁGINA em
  `/admin/config` e a API tem um ENDPOINT `GET /admin/config` — mesmo método, mesmo caminho,
  impossível desambiguar. Implementado por **reescrita de URL**, não montando as rotas duas
  vezes: a montagem dupla dava a cada caminho o seu próprio balde de rate limit e **dobrava o
  teto de tentativas de login** (medido: 10 na raiz + 10 no alias). O cookie de refresh grava
  o `path` do caminho de entrada, senão a sessão morreria no primeiro refresh.
- **`docker compose up --build` volta a funcionar.** Três defeitos em série: `web/public/` não
  existia e o `COPY` do Dockerfile falhava; o build do backend não copiava os JSONs do seed
  para `dist/`, então semear no container dava ENOENT; e o comando de seed documentado
  apontava para `src/`, que não existe na imagem. A porta do Postgres virou `${DB_PORT}` —
  quem já tem um Postgres na 5432 não conseguia subir a stack.
- **SMTP**: `requireTLS` (STARTTLS deixa de degradar para texto claro em silêncio) e timeouts
  de 8s/15s — o padrão do nodemailer é 2 minutos, e uma porta bloqueada pendurava o
  `POST /users` esse tempo todo.
- **Scripts de apoio**: `npm run preflight` (tipos, unitários, segredos, PII, coerência do
  alias, arquivos de projeto aberto) e `npm run smoke <api> <web>` (fumaça contra uma
  instância publicada, só leitura).
- Testes: **43 unitários + 66 de integração + 13 E2E**. A verificação do alias foi feita
  também com a stack Docker real: login pelo alias, cookie em `/api/auth`, sessão sobrevivendo
  ao F5 e `/admin/config` devolvendo HTML do Next enquanto `/api/admin/config` devolve JSON.

## v14: camadas de segurança e de otimização — feito
Partiu de medição no app rodando, não de lista pronta. Detalhes em `docs/SEGURANCA.md`.

**Segurança**
- Trava de login por conta (§3.2), que não depende do IP.
- Papel de admin conferido no banco em cada rota de administração (§2.2).
- CSP e cabeçalhos no próprio site (§6.1).
- `Origin` conferido nas rotas que usam o cookie (§2.3); teto curto em `POST /me/password`.
- `TRUST_PROXY` aceita o número de proxies, para o IP não poder ser forjado (§3.1).

**Otimização** (medido em ambiente local)

| O quê | Antes | Depois |
| --- | --- | --- |
| Preflights ao recarregar a visão geral (site e API em origens diferentes) | 10 | 0 ou 1 |
| `GET /courses/:slug`, p50 | 11,2 ms, 1 consulta | 3,3 ms, nenhuma |
| Relatório de curso com 626 alunos | 462 a 557 ms sempre | 287 ms na 1ª vez, ~10 ms por 1 min |
| Sprite de arte a cada página | uma revalidação (304) | nenhuma ida ao servidor |

- `Access-Control-Max-Age` de 2 h; matriz e relatório em `TtlCache`, que agora junta pedidos
  simultâneos num cálculo só; sprite com hash do conteúdo na URL.
- O papel conferido no banco custa uma consulta a mais em cada rota de administração.

**Corrigido no caminho**
- O link de redefinir senha levava a uma página inexistente (`/reset/<token>`).
- "Encerrar as outras sessões" e "Alterar senha" derrubavam também a sessão de quem pediu.
- Redefinir a senha não encerrava as sessões abertas.

- O expurgo da lixeira falhava em curso **com alunos** (o banco recusa) e parava ali, deixando para
  trás os outros vencidos. Decisão do dono do projeto: curso com alunos **fica protegido**. Não é
  apagado nem na mão (`409`) nem pelo prazo, e a tela mostra "Guardado" em vez da contagem de dias.

- Testes: **45 unitários + 89 de integração + 27 E2E**.

## Pendências / próximos passos sugeridos
- **Frontend será substituído** — o backend e o contrato (`/docs`) estão prontos para servir a
  nova interface sem alteração.
- `ALLOW_REGISTRATION` ainda vem do ambiente; torná-lo editável em runtime exigiria movê-lo para
  o banco (a tela de Configurações hoje só o exibe).
- A estimativa de formatura oscila com histórico curto — considerar esconder abaixo de N períodos.
- Detecção de conflito de horário na grade (o parser valida SIGAA; falta o realce visual).
- Cache é **por processo**: com várias réplicas, migrar o `TtlCache` para Redis (a interface já
  isola essa troca).
