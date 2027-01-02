import 'package:flutter/foundation.dart';

import 'api.dart';
import 'guardado.dart';
import 'modelos.dart';
import 'recurso.dart';

/// Os dados da pessoa, no curso que ela está vendo. Existe enquanto a sessão existe.
class Painel extends ChangeNotifier {
  Painel(this.api, this._guardado) {
    matriculas = Recurso(api, _guardado, '/me/enrollments', (j) => lista(j, Matricula.ler));
    avisos = Recurso(api, _guardado, '/announcements', (j) => lista(j, Aviso.ler));
    matriculas.addListener(_aoMudarMatriculas);
  }

  final Api api;
  final Guardado _guardado;

  late final Recurso<List<Matricula>> matriculas;
  late final Recurso<List<Aviso>> avisos;
  Recurso<Progresso>? progresso;
  Recurso<List<Tarefa>>? tarefas;
  Recurso<Map<int, String>>? _ids;
  Matricula? matricula;

  Future<void> iniciar() => Future.wait([matriculas.carregar(), avisos.carregar()]);

  Future<void> recarregar() =>
      Future.wait([matriculas.carregar(), avisos.carregar(), ?progresso?.carregar(), ?tarefas?.carregar()]);

  void _aoMudarMatriculas() {
    final l = matriculas.valor;
    if (l == null) return notifyListeners();
    final mesma = l.where((m) => m.id == matricula?.id).firstOrNull;
    if (mesma == null) {
      abrir(l.firstOrNull);
    } else {
      notifyListeners();
    }
  }

  void abrir(Matricula? m) {
    for (final r in [progresso, tarefas, _ids]) {
      r?.dispose();
    }
    matricula = m;
    progresso = m == null
        ? null
        : (Recurso(api, _guardado, '/me/enrollments/${m.id}/progress', Progresso.ler)..carregar());
    tarefas = m == null
        ? null
        : (Recurso(api, _guardado, '/me/enrollments/${m.id}/tasks', (j) => lista(j, Tarefa.ler))..carregar());
    _ids = m == null ? null : (Recurso(api, _guardado, '/courses/${m.curso.slug}', idsDaMatriz)..carregar());
    notifyListeners();
  }

  Future<List<Curso>> cursos() async => lista(await api.ler('/courses'), Curso.ler);

  Future<void> matricular(Curso c) async {
    await api.pedir('POST', '/me/enrollments', corpo: {'courseSlug': c.slug});
    await matriculas.carregar();
    final nova = matriculas.valor?.where((m) => m.curso.slug == c.slug).firstOrNull;
    if (nova != null && nova.id != matricula?.id) abrir(nova);
  }

  /// `null` limpa a marcação. O servidor recalcula o grafo, então o progresso vem de novo inteiro.
  Future<void> marcar(int seq, Marca? marca) async {
    if (_ids?.valor == null) await _ids?.carregar();
    final id = _ids?.valor?[seq];
    if (id == null) throw const SemServidor();
    await api.pedir('PUT', '/me/enrollments/${matricula!.id}/subjects/$id', corpo: {'state': marca?.valor});
    await progresso?.carregar();
  }

  Future<void> salvarTarefa({
    Tarefa? antes,
    required String titulo,
    required TipoDeTarefa tipo,
    DateTime? prazo,
    String? codigo,
  }) async {
    final corpo = {
      'title': titulo.trim(),
      'kind': tipo.valor,
      'dueAt': prazo?.toUtc().toIso8601String(),
      'subjectCode': codigo,
    };
    if (antes == null) {
      await api.pedir('POST', '/me/enrollments/${matricula!.id}/tasks', corpo: corpo);
    } else {
      await api.pedir('PATCH', '/me/tasks/${antes.id}', corpo: corpo);
    }
    await tarefas?.carregar();
  }

  Future<void> concluir(Tarefa t, bool feita) async {
    await api.pedir('PATCH', '/me/tasks/${t.id}', corpo: {'done': feita});
    await tarefas?.carregar();
  }

  Future<void> apagarTarefa(Tarefa t) async {
    await api.pedir('DELETE', '/me/tasks/${t.id}');
    await tarefas?.carregar();
  }

  Future<List<SessaoAberta>> sessoes() async =>
      lista((await api.ler('/me/sessions') as Json)['sessions'], SessaoAberta.ler);
  Future<void> encerrarSessao(SessaoAberta s) => api.pedir('DELETE', '/me/sessions/${s.id}');

  @override
  void dispose() {
    for (final r in [matriculas, avisos, progresso, tarefas, _ids]) {
      r?.dispose();
    }
    super.dispose();
  }
}
