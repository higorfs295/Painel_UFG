// Dublês dos testes: cofre e cópia na memória, e um servidor que responde o que a API responde.
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:painel/data/api.dart';
import 'package:painel/data/cofre.dart';
import 'package:painel/data/guardado.dart';
import 'package:painel/data/sessao.dart';

class CofreNaMemoria implements Cofre {
  CofreNaMemoria([this.token]);
  String? token;
  @override
  Future<String?> ler() async => token;
  @override
  Future<void> gravar(String t) async => token = t;
  @override
  Future<void> apagar() async => token = null;
}

class GuardadoNaMemoria implements Guardado {
  final copias = <String, Copia>{};
  @override
  Future<Copia?> ler(String chave) async => copias[chave];
  @override
  Future<void> gravar(String chave, Object? dados) async => copias[chave] = (em: DateTime.now().toUtc(), dados: dados);
  @override
  Future<void> apagarTudo() async => copias.clear();
}

typedef Resposta = Object? Function(http.Request);

http.Response json(Object? corpo, [int status = 200, Map<String, String> cabecalhos = const {}]) =>
    http.Response.bytes(utf8.encode(jsonEncode(corpo)), status, headers: cabecalhos);

/// Um painel pequeno com uma pessoa, um curso e uma tarefa. Cada teste troca o que precisar em [rotas].
class Servidor {
  Servidor() {
    rotas = {
      'GET /settings/public': (_) => {
        'registrationOpen': true,
        'registrationDomains': <String>[],
        'confirmEmail': false,
        'emailEnabled': false,
        'banner': null,
      },
      'POST /auth/login': (_) => {..._tokens(), 'user': pessoa},
      'POST /auth/refresh': (_) => _tokens(),
      'POST /auth/logout': (_) => http.Response('', 204),
      'GET /me': (_) => pessoa,
      'GET /me/enrollments': (_) => [
        {
          'id': 'm1',
          'course': {'slug': 'engcomp', 'name': 'Engenharia de Computação — UFG (2021.1)', 'totalHours': 4132},
        },
      ],
      'GET /announcements': (_) => [
        {
          'id': 'a1',
          'title': 'Matrícula aberta',
          'body': 'O ajuste vai até sexta.',
          'pinned': true,
          'publishAt': '2026-12-25T04:21:00.708Z',
          'author': {'name': 'Administração'},
          'course': null,
        },
      ],
      'GET /me/enrollments/m1/progress': (_) => progresso,
      'GET /me/enrollments/m1/tasks': (_) => tarefas,
      'GET /courses/engcomp': (_) => {
        'subjects': [
          for (final s in progresso['subjects'] as List) {'seq': (s as Map)['seq'], 'id': 'd${s['seq']}'},
        ],
      },
      'GET /me/sessions': (_) => {
        'sessions': [_sessao('s1', 'MOBILE', 'Android', true), _sessao('s2', 'WEB', 'Firefox no Linux', false)],
      },
    };
  }

  late final Map<String, Resposta> rotas;
  final pedidos = <http.Request>[];
  bool semRede = false;
  int _n = 0;

  Map<String, dynamic> pessoa = {
    'id': 'u1',
    'name': 'Ana Souza',
    'email': 'ana@exemplo.br',
    'role': 'USER',
    'theme': 'light',
    'accent': 'orange',
    'period': {'label': '2026.2'},
  };
  final progresso = jsonDecode(File('test/exemplos/progresso.json').readAsStringSync()) as Map<String, dynamic>;
  List<Map<String, dynamic>> tarefas = [
    {
      'id': 't1',
      'title': 'Prova de Cálculo',
      'kind': 'PROVA',
      'done': false,
      'dueAt': DateTime.now().add(const Duration(days: 2)).toUtc().toIso8601String(),
      'subjectCode': 'IME0351',
      'notes': null,
    },
  ];

  Map<String, dynamic> _tokens() => {'accessToken': 'acesso-${++_n}', 'refreshToken': 'renova-$_n'};
  Map<String, dynamic> _sessao(String id, String cliente, String aparelho, bool atual) => {
    'id': id,
    'client': cliente,
    'device': aparelho,
    'startedAt': '2027-01-01T12:00:00Z',
    'lastUsedAt': '2027-01-01T12:00:00Z',
    'current': atual,
  };

  List<String> get feitos => [for (final p in pedidos) '${p.method} ${p.url.path}'];
  int quantos(String rota) => feitos.where((f) => f == rota).length;
  Map<String, dynamic> corpo(String rota) =>
      jsonDecode(pedidos.lastWhere((p) => '${p.method} ${p.url.path}' == rota).body) as Map<String, dynamic>;

  late final cliente = MockClient((p) async {
    if (semRede) throw const SocketException('sem rede');
    pedidos.add(p);
    final rota = rotas['${p.method} ${p.url.path}'];
    if (rota == null) return json({'error': 'não encontrado'}, 404);
    final r = await Future.value(rota(p));
    return r is http.Response ? r : json(r);
  });

  Api api(Cofre cofre) => Api(Uri.parse('https://api.teste'), cofre, cliente: cliente);
  Sessao sessao(Cofre cofre, [Guardado? guardado]) =>
      Sessao(api(cofre), guardado ?? GuardadoNaMemoria(), aparelho: 'Android');
}

final http204 = http.Response('', 204);
