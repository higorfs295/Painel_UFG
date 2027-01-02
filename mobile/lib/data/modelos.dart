// O que a API devolve, só com o que o aplicativo usa. Espelha web/src/lib/api/types.ts; o teste
// em test_contrato/ confere estes campos contra a API de verdade.
typedef Json = Map<String, dynamic>;

List<T> lista<T>(Object? j, T Function(Json) ler) => [for (final x in j! as List) ler(x as Json)];
DateTime? _data(Object? v) => v is String ? DateTime.parse(v).toLocal() : null;

class Usuario {
  const Usuario({
    required this.id,
    required this.nome,
    required this.email,
    required this.admin,
    required this.tema,
    required this.destaque,
    this.matricula,
    this.periodo,
  });
  final String id, nome, email, tema, destaque;
  final bool admin;
  final String? matricula;

  /// Como o servidor chama o momento letivo atual: "2026.2" ou "Férias".
  final String? periodo;

  factory Usuario.ler(Json j) => Usuario(
    id: j['id'] as String,
    nome: j['name'] as String,
    email: j['email'] as String,
    admin: j['role'] == 'ADMIN',
    tema: j['theme'] as String? ?? 'system',
    destaque: j['accent'] as String? ?? 'orange',
    matricula: j['matricula'] as String?,
    periodo: (j['period'] as Json?)?['label'] as String?,
  );
  String get primeiroNome => nome.trim().split(RegExp(r'\s+')).first;
}

class Curso {
  const Curso({required this.slug, required this.nome, required this.horas});
  final String slug, nome;
  final int horas;
  factory Curso.ler(Json j) =>
      Curso(slug: j['slug'] as String, nome: j['name'] as String, horas: (j['totalHours'] as num).round());

  /// "Engenharia Elétrica — UFG (Goiânia, PPC 2023)" vira "Engenharia Elétrica".
  String get curto => nome.split(RegExp(r'\s[—–-]\s|\s\(')).first;
}

class Matricula {
  const Matricula({required this.id, required this.curso});
  final String id;
  final Curso curso;
  factory Matricula.ler(Json j) => Matricula(id: j['id'] as String, curso: Curso.ler(j['course'] as Json));
}

/// O que a pessoa marcou ou, na falta, o que a matriz permite (mesma regra de web/src/lib/cores.ts).
enum Situacao {
  aprovada('Aprovada', 'Já conta na integralização.'),
  cursando('Cursando', 'Em andamento neste período.'),
  simulada('Simulada', 'Ensaio seu: entra só na projeção.'),
  disponivel('Disponível', 'Os pré-requisitos estão cumpridos.'),
  co('Com correquisito', 'Dá para cursar junto com outra disciplina.'),
  bloqueada('Bloqueada', 'Falta pré-requisito ou marco de horas.');

  const Situacao(this.rotulo, this.explica);
  final String rotulo, explica;

  static Situacao de(String? marcada, String grafo) => switch ((marcada, grafo)) {
    ('APPROVED', _) => aprovada,
    ('ENROLLED', _) => cursando,
    ('SIMULATED', _) => simulada,
    (_, 'done') => aprovada,
    (_, 'avail') => disponivel,
    (_, 'co') => co,
    _ => bloqueada,
  };
}

/// O que dá para marcar, com o valor que a API espera.
enum Marca {
  aprovada('APPROVED', 'Aprovada'),
  cursando('ENROLLED', 'Cursando'),
  simulada('SIMULATED', 'Simular');

  const Marca(this.valor, this.rotulo);
  final String valor, rotulo;
}

class Disciplina {
  const Disciplina({
    required this.seq,
    required this.codigo,
    required this.nome,
    required this.horas,
    required this.nucleo,
    required this.grupoOptativo,
    required this.exige,
    required this.junto,
    required this.marcos,
    required this.marcada,
    required this.situacao,
  });
  final int seq, horas, grupoOptativo;
  final String codigo, nome, nucleo;

  /// Números (seq) dos pré-requisitos e dos correquisitos.
  final List<int> exige, junto;

  /// Chaves dos marcos de horas exigidos ("CH1"), que a API manda na mesma lista dos pré-requisitos.
  final List<String> marcos;
  final Marca? marcada;
  final Situacao situacao;

  factory Disciplina.ler(Json j) {
    final marcada = j['state'] as String?;
    final pre = j['pre'] as List? ?? const [], co = j['co'] as List? ?? const [];
    return Disciplina(
      seq: j['seq'] as int,
      codigo: j['code'] as String,
      nome: j['name'] as String,
      horas: (j['hours'] as num).round(),
      nucleo: j['nucleus'] as String,
      grupoOptativo: j['groupOpt'] as int,
      exige: [...pre.whereType<int>()],
      junto: [...co.whereType<int>()],
      marcos: [...pre.whereType<String>(), ...co.whereType<String>()],
      marcada: Marca.values.where((m) => m.valor == marcada).firstOrNull,
      situacao: Situacao.de(marcada, j['status'] as String),
    );
  }
  bool get obrigatoria => grupoOptativo == 0;
  String get nomeDoNucleo => !obrigatoria
      ? 'Optativa, grupo $grupoOptativo'
      : nucleo == 'NC'
      ? 'Núcleo Comum'
      : 'Núcleo Específico';
}

class Composicao {
  const Composicao({
    required this.chave,
    required this.rotulo,
    required this.exigidas,
    required this.horas,
    required this.pct,
  });
  final String chave, rotulo;
  final int exigidas, horas;
  final double pct;
  factory Composicao.ler(Json j) => Composicao(
    chave: j['key'] as String,
    rotulo: j['label'] as String,
    exigidas: (j['required'] as num).round(),
    horas: (j['hours'] as num).round(),
    pct: (j['pct'] as num).toDouble(),
  );
}

class Marco {
  const Marco({required this.chave, required this.horas, required this.descricao, required this.alcancado});
  final String chave, descricao;
  final int horas;
  final bool alcancado;
  factory Marco.ler(Json j) => Marco(
    chave: j['key'] as String,
    horas: (j['hours'] as num).round(),
    descricao: j['description'] as String? ?? '',
    alcancado: j['reached'] as bool,
  );
}

class Progresso {
  Progresso({
    required this.disciplinas,
    required this.composicoes,
    required this.marcos,
    required this.horas,
    required this.exigidas,
    required this.pct,
  });
  final List<Disciplina> disciplinas;
  final List<Composicao> composicoes;
  final List<Marco> marcos;
  final int horas, exigidas;
  final double pct;

  late final Map<int, Disciplina> porSeq = {for (final d in disciplinas) d.seq: d};
  late final List<Disciplina> obrigatorias = [
    for (final d in disciplinas)
      if (d.obrigatoria) d,
  ];
  List<Disciplina> liberadasPor(int seq) => [
    for (final d in disciplinas)
      if (d.exige.contains(seq) || d.junto.contains(seq)) d,
  ];

  factory Progresso.ler(Object? dados) {
    final j = dados! as Json, t = j['totals'] as Json;
    return Progresso(
      disciplinas: lista(j['subjects'], Disciplina.ler),
      composicoes: lista(j['compositions'], Composicao.ler),
      marcos: lista(j['milestones'], Marco.ler),
      horas: (t['hours'] as num).round(),
      exigidas: (t['required'] as num).round(),
      pct: (t['pct'] as num).toDouble(),
    );
  }
}

/// Da matriz só interessa o id de cada disciplina, que é o que a API pede para marcar.
Map<int, String> idsDaMatriz(Object? dados) => {
  for (final s in (dados! as Json)['subjects'] as List) (s as Json)['seq'] as int: s['id'] as String,
};

enum TipoDeTarefa {
  prova('PROVA', 'Prova'),
  trabalho('TRABALHO', 'Trabalho'),
  entrega('ENTREGA', 'Entrega'),
  outro('OUTRO', 'Outro');

  const TipoDeTarefa(this.valor, this.rotulo);
  final String valor, rotulo;
  static TipoDeTarefa de(Object? v) => values.firstWhere((t) => t.valor == v, orElse: () => outro);
}

class Tarefa {
  const Tarefa({
    required this.id,
    required this.titulo,
    required this.tipo,
    required this.feita,
    this.prazo,
    this.codigo,
    this.notas,
  });
  final String id, titulo;
  final TipoDeTarefa tipo;
  final bool feita;
  final DateTime? prazo;
  final String? codigo, notas;
  factory Tarefa.ler(Json j) => Tarefa(
    id: j['id'] as String,
    titulo: j['title'] as String,
    tipo: TipoDeTarefa.de(j['kind']),
    feita: j['done'] as bool,
    prazo: _data(j['dueAt']),
    codigo: j['subjectCode'] as String?,
    notas: j['notes'] as String?,
  );
}

class Aviso {
  const Aviso({
    required this.id,
    required this.titulo,
    required this.texto,
    required this.fixado,
    required this.em,
    this.autor,
    this.curso,
  });
  final String id, titulo, texto;
  final bool fixado;
  final DateTime em;
  final String? autor, curso;
  factory Aviso.ler(Json j) => Aviso(
    id: j['id'] as String,
    titulo: j['title'] as String,
    texto: j['body'] as String,
    fixado: j['pinned'] as bool,
    em: _data(j['publishAt'])!,
    autor: (j['author'] as Json?)?['name'] as String?,
    curso: (j['course'] as Json?)?['name'] as String?,
  );
}

class SessaoAberta {
  const SessaoAberta({
    required this.id,
    required this.aplicativo,
    required this.aparelho,
    required this.aberta,
    required this.usada,
    required this.atual,
  });
  final String id, aparelho;
  final bool aplicativo, atual;
  final DateTime aberta, usada;
  factory SessaoAberta.ler(Json j) {
    final app = j['client'] == 'MOBILE';
    return SessaoAberta(
      id: j['id'] as String,
      aplicativo: app,
      aparelho: j['device'] as String? ?? (app ? 'Aplicativo' : 'Navegador não identificado'),
      aberta: _data(j['startedAt'])!,
      usada: _data(j['lastUsedAt'])!,
      atual: j['current'] as bool,
    );
  }
}

/// Configurações públicas da instância, lidas antes do login.
class Instancia {
  const Instancia({required this.cadastroAberto, required this.dominios, required this.confirmaEmail, this.faixa});
  final bool cadastroAberto, confirmaEmail;
  final List<String> dominios;
  final String? faixa;
  factory Instancia.ler(Object? dados) {
    final j = dados! as Json;
    return Instancia(
      cadastroAberto: j['registrationOpen'] as bool,
      dominios: (j['registrationDomains'] as List).cast<String>(),
      confirmaEmail: j['confirmEmail'] as bool,
      faixa: (j['banner'] as Json?)?['message'] as String?,
    );
  }
}
