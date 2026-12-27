// GERADO por design/arte/gerar.py. Não edite à mão.
/** A versão é o hash do conteúdo: o navegador guarda o sprite por um ano (next.config.ts) e só baixa outro quando a arte muda. */
export const SPRITE = "/arte/pecas.svg?v=35296ce3ea";
/** Nome do símbolo em /arte/pecas.svg → [largura, altura] da moldura. */
export const PECAS = {
  /** Disciplinas: uma estante de livros. */
  estante: [149.6, 180],
  /** Mapa curricular: um painel com o diagrama unifilar. */
  quadro: [159.2, 180],
  /** Cronograma: a torre do relógio. */
  torre: [117.6, 183.2],
  /** Agenda: o mural de prazos. */
  mural: [151.2, 177.6],
  /** Extras: o canteiro de mudas de ipê. */
  canteiro: [180, 133.5],
  /** Histórico: os arquivos de aço. */
  arquivo: [160.8, 176.2],
  /** Recomendações: o poste de direções. */
  placas: [113.3, 166.4],
  /** Avisos: o poste com alto-falantes. */
  altofalante: [102.9, 184.8],
  /** Ajustes: a bancada de eletrônica. */
  bancada: [178.4, 191.2],
  /** Ajuda: o guichê de atendimento. */
  guiche: [172, 176.8],
  /** Visão do sistema: a sala de controle. */
  controle: [205.6, 199.2],
  /** Usuários: a catraca com leitor de crachá. */
  catraca: [176.8, 138.4],
  /** Cursos: a mesa com as maquetes das matrizes. */
  maquete: [202.4, 192.5],
  /** Relatórios: a tela de projeção. */
  projecao: [156.8, 195.6],
  /** Períodos: a cancela que abre e fecha o semestre. */
  cancela: [186.4, 179.2],
  /** Monitor: o rack de servidores. */
  rack: [141.6, 181.6],
  /** Auditoria: o cofre com o livro de registros e a câmera. */
  cofre: [167.2, 180.8],
  /** Configurações: o quadro de disjuntores. */
  disjuntores: [162.4, 180.8],
  /** Bitmap em texto (bichos.py). */
  capivara: [24, 14],
} as const;
export type NomePeca = keyof typeof PECAS;
