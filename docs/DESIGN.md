# Design do frontend

**Versão atual: v13, "concreto e ipê".** Sistema visual próprio, sem template por baixo. As
versões v11 e v12, construídas sobre os templates da Tremor, estão no histórico do git
(`b71634b` e `ede869e`); nenhum código delas continua no projeto.

## 1. A ideia

> Cada coisa do desenho é dado.

O prédio, a árvore e o céu não são enfeite:

| Desenho | O que representa |
| --- | --- |
| **Janelas do prédio** | uma por disciplina **obrigatória**, na ordem da matriz, do térreo para cima. Acesa = aprovada, ciano = cursando, clara = disponível, persiana = bloqueada |
| **Floração do ipê** | o que falta fora das obrigatórias: optativas, núcleo livre e atividades complementares |
| **Céu** | a hora local de quem abriu a página (amanhecer, dia, entardecer, noite) |
| **Peça de cada página** | que lugar é aquele: estante (Disciplinas), torre do relógio (Cronograma), catraca (Usuários), cofre (Auditoria) |

O prédio **não representa nenhum edifício real** da UFG, e o painel não usa a marca da
universidade.

De onde vieram as escolhas: o vocabulário dos projetos do autor (eletrônica, firmware, sistemas
de automação, pixel art, diagramas), e não o de um dashboard genérico. Por isso o mapa curricular é um
**diagrama unifilar** (pré-requisito é circuito: aprovou, energiza a linha), os cantos são
chanfrados como os de uma placa e os ícones são de pixel.

### O que o projeto evita de propósito

Cartões iguais com canto arredondado e sombra cinza; fundo creme com serifa; preto com um neon;
rótulo em maiúsculas espaçadas acima do título; metadados separados por ponto médio; "→" no fim
de link; palavra colorida no meio do título; fonte monoespaçada em rótulo pequeno; e a entrada
"sobe e aparece" em toda seção.

## 2. Cor

Tudo mora em `web/src/app/globals.css`. As cores padrão do Tailwind são **desligadas**
(`--color-*: initial`): `bg-blue-500` não gera nada, então uma tela não escapa da paleta.

| Papel | Claro | Escuro |
| --- | --- | --- |
| `fundo` | `#e8edf1` concreto | `#010f20` |
| `plano` (superfície) | `#ffffff` | `#071f3d` |
| `tinta` / `tinta2` | `#01172f` / `#43566c` | `#e8eef6` / `#a9b8cc` |
| `linha` (contorno) | `#1b3350` | `#2f5a8e` |
| `destaque` (padrão) | `#e3a42f` ipê-amarelo | `#e8b04a` |

- **Destaque** é escolha da pessoa: ipê-amarelo, azul, violeta, verde ou rosa (`data-accent`). A
  flor do ipê e as peças mudam junto. No banco os valores continuam `orange`, `blue`, `violet`,
  `emerald` e `rose`, então nenhuma conta precisou migrar.
- **Situação** (aprovada, cursando, simulada, correquisito, bloqueada) e **composição** (NC, NEO,
  OPT, NL, AC) têm cor fixa e não seguem o destaque.
- Situação nunca depende só da cor: a `Janelinha` muda também o desenho.

### Contraste (WCAG AA pede 4,5:1 para texto)

Calculado a partir dos valores de `globals.css` pela fórmula de luminância relativa da WCAG.

| Destaque | texto do botão, claro | destaque como texto, claro (menor) | texto do botão, escuro | destaque como texto, escuro (menor) |
| --- | --- | --- | --- | --- |
| ipê-amarelo | 8,26 | 5,87 | 9,22 | 8,53 |
| azul | 6,08 | 6,12 | 8,04 | 7,23 |
| violeta | 6,32 | 6,41 | 7,33 | 6,90 |
| verde | 5,32 | 6,37 | 9,29 | 7,57 |
| rosa | 5,49 | 5,69 | 7,47 | 7,05 |

"Menor" = o pior caso entre `plano`, `fundo` e `destaque-suave`. Texto secundário: no mínimo 6,39
no claro e 7,45 no escuro. Tons de situação e aviso como texto: no mínimo 5,82 e 6,57.
Título sobre o céu, contra cada cor do degradê, da serra e das nuvens: no mínimo **5,29**
(entardecer no tema escuro).

O amarelo tem só 2,18:1 contra o branco. Por isso ele nunca é texto nem a única marca de um
estado: leva contorno `linha` ou texto escuro por cima. `visual.spec.ts` mede no navegador o
botão, o item ativo e o texto secundário.

### Cores de gráfico

NC, NEO, OPT, NL e AC, nesta ordem, passaram num verificador de paleta (luminosidade, croma,
contraste ≥ 3:1 e separação entre vizinhas). No **tema escuro** a separação entre NL e AC para
quem tem deuteranopia ficou em ΔE 7,7, abaixo dos 8 recomendados: por isso toda barra traz o nome
e o valor escritos, e nenhuma composição é identificada só pela cor.

## 3. Forma, tipografia e movimento

- **Canto chanfrado** no alto à esquerda e embaixo à direita: `chanfro` (10 px), `chanfro-p`
  (6 px), `chanfro-g` (18 px). Usa `corner-shape: bevel` onde existe; nos outros navegadores, um
  `@supports not` recorta com `clip-path` e pinta a diagonal na cor do contorno. As duas versões
  foram conferidas em captura (a segunda simulada, retirando o suporte).
- **Sem sombra.** Separação é contorno de 1,5 px e cor de superfície.
- **Chakra Petch** em títulos e números: tem as terminações cortadas em diagonal, como os cantos.
  **Atkinson Hyperlegible Next** no texto: distingue bem `0/O` e `1/l/I`, útil em `IME0320`.
- **Ícones** do pixelarticons, só os usados, embutidos por `design/arte/icones.py`.
- **Movimento** responde a uma ação (abrir, trocar, concluir). O que se move sozinho é a cena
  grande: estrelas, nuvens e a capivara. Pétalas caem só em marco de verdade. Tudo
  para com `prefers-reduced-motion`.

## 4. A arte é gerada

`design/arte/` é Python só com a biblioteca padrão:

```bash
python3 design/arte/gerar.py
```

| Arquivo | O que faz |
| --- | --- |
| `iso.py` | projeção isométrica: caixas, faces, cilindros, e o `<symbol>` de cada peça |
| `pecas.py` | as peças das páginas |
| `ipe.py` | o ipê por **colonização do espaço** ([Runions, Lane e Prusinkiewicz, 2007](https://www.algorithmicbotany.org/papers/colonization.egwnp2007.pdf)); as flores saem em ordem, e mostrar as *k* primeiras dá uma copa rala e espalhada |
| `bichos.py` | bitmaps desenhados em texto e convertidos em SVG |
| `icones.py` | recorta do pixelarticons os ícones usados |

O resultado é um sprite único, `web/public/arte/pecas.svg` (~100 kB antes da compressão). Os
preenchimentos são variáveis CSS (`--m-conc-1`, `--m-dest-2`…), que atravessam o `<use>`: **a
mesma peça serve aos dois temas e às cinco cores**. Não edite à mão os arquivos marcados como
`GERADO`.

O **céu** é um canvas de baixa resolução com
[pontilhado ordenado](https://en.wikipedia.org/wiki/Ordered_dithering) (matriz de Bayer 8×8),
em `components/arte/pintar-ceu.ts`. O nome da página é a semente da serra: cada tela tem a sua,
sempre igual. Onde há texto (`calmo`), as estrelas ficam apagadas.

## 5. Componentes

`web/src/components/kit/`, com nomes em português. O Radix cuida de foco, teclado e ARIA em
menus, janelas, abas, caixas e interruptores; o desenho é todo daqui.

| Peça | Uso |
| --- | --- |
| `Botao`, `BotaoIcone` | ações |
| `Bloco`, `Numero`, `Mostradores`, `Etiqueta`, `Codigo` | superfícies e números |
| `Campo`, `Entrada`, `Area`, `Selecao`, `Busca`, `Senha` | formulário; `Campo` liga rótulo, ajuda e erro |
| `Interruptor`, `Caixa`, `Losangos`, `Filtros` | escolhas |
| `Janela`, `GavetaPainel`, `Menu`, `Dica`, `JanelaPerigo` | camadas; `JanelaPerigo` exige digitar a palavra |
| `Medidor`, `Grafico`, `Ranking`, `Calor`, `Faisca` | dados, em HTML e SVG, sem biblioteca |
| `Tabela`, `BarraDeComandos` | listas com ação em lote |
| `Janelinha`, `EtiquetaSituacao` | situação de uma disciplina |
| `Vazio`, `Falha`, `Carregando`, `Passos` | estados |

Toda página abre com a `Cena` (`components/arte/cena.tsx`), que contém o `<h1>`.

## 6. Escrita

Frase com inicial maiúscula só no começo, verbo direto no botão ("Salvar cadastro"), erro que diz
o que houve e o que fazer. A pessoa lê "matriz" e "disciplina", não `course` e `subject`.

## 7. Armadilhas encontradas

- **`corner-shape` com contorno.** O `clip-path` corta a borda na diagonal, e o contorno some na
  quina. A diagonal é pintada por um degradê que lê `--borda`; quem não tem contorno zera essa
  variável, senão herda a cor do bloco de fora.
- **Item de grid sem `min-w-0`.** A Agenda passava 264 px da tela de 390 px, porque um filho largo
  esticava a coluna. O passeio do E2E agora mede cada página também em 390 px.
- **Cor de SVG via `<use>`.** Classe de fora não entra no símbolo; variável CSS entra.
- **Tema antes da pintura.** Um script no `<head>` aplica destaque e trilho; sem ele a página
  piscaria na cor padrão.
