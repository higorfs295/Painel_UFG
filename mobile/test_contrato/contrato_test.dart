// O aplicativo contra a API de verdade: se um campo mudar de nome ou de tipo no servidor, quebra
// aqui e não no celular de alguém. Cria uma conta descartável e termina excluindo-a.
//
//   API_URL=http://localhost:3333 flutter test test_contrato
import 'dart:io';
import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:painel/data/api.dart';
import 'package:painel/data/modelos.dart';
import 'package:painel/data/painel.dart';
import 'package:painel/data/sessao.dart';

import '../test/apoio.dart';

void main() {
  final base = Uri.parse(Platform.environment['API_URL'] ?? 'http://localhost:3333');
  final email = 'contrato-${Random.secure().nextInt(1 << 32)}@aluno.local';
  const senha = 'senha-do-contrato-1', outra = 'senha-do-contrato-2';

  test('a vida inteira de uma conta pelo aplicativo', timeout: const Timeout(Duration(minutes: 2)), () async {
    final cofre = CofreNaMemoria(), api = Api(base, cofre);
    final sessao = Sessao(api, GuardadoNaMemoria(), aparelho: 'Teste de contrato');

    final instancia = await sessao.instancia();
    expect(instancia.cadastroAberto, true);
    expect(await sessao.cadastrar('Conta Descartável', email, senha), true);
    await sessao.atualizar();
    expect((sessao.estado, sessao.usuario!.email), (EstadoDaSessao.dentro, email));
    expect(sessao.usuario!.periodo, isNotNull);

    final painel = Painel(api, GuardadoNaMemoria());
    addTearDown(painel.dispose);
    await painel.iniciar();
    expect((painel.matricula, painel.avisos.erro), (null, null));
    final cursos = await painel.cursos();
    await painel.matricular(cursos.firstWhere((c) => c.slug == 'engcomp-ufg-2021'));
    await painel.recarregar();
    var p = painel.progresso!.valor!;
    expect((p.horas, p.obrigatorias.isNotEmpty, p.marcos.isNotEmpty), (0, true, true));
    expect(p.composicoes, hasLength(5));

    final livre = p.obrigatorias.firstWhere((d) => d.situacao == Situacao.disponivel);
    for (final m in Marca.values) {
      await painel.marcar(livre.seq, m);
      expect(painel.progresso!.valor!.porSeq[livre.seq]!.marcada, m);
    }
    await painel.marcar(livre.seq, Marca.aprovada);
    expect(painel.progresso!.valor!.horas, livre.horas);
    await painel.marcar(livre.seq, null);
    p = painel.progresso!.valor!;
    expect((p.horas, p.porSeq[livre.seq]!.marcada), (0, null));

    final prazo = DateTime(2027, 3, 10, 12);
    await painel.salvarTarefa(titulo: 'Prova 1', tipo: TipoDeTarefa.prova, prazo: prazo, codigo: livre.codigo);
    var t = painel.tarefas!.valor!.single;
    expect((t.titulo, t.tipo, t.prazo, t.codigo), ('Prova 1', TipoDeTarefa.prova, prazo, livre.codigo));
    await painel.salvarTarefa(antes: t, titulo: 'Lista 1', tipo: TipoDeTarefa.entrega);
    await painel.concluir(t, true);
    t = painel.tarefas!.valor!.single;
    expect((t.titulo, t.tipo, t.prazo, t.codigo, t.feita), ('Lista 1', TipoDeTarefa.entrega, null, null, true));
    await painel.apagarTarefa(t);
    expect(painel.tarefas!.valor, isEmpty);

    await sessao.mudarAparencia(tema: 'dark', destaque: 'violet');
    expect((sessao.usuario!.tema, sessao.usuario!.destaque), ('dark', 'violet'));
    expect(sessao.usuario!.periodo, isNotNull);

    // outro aparelho entra, aparece na lista e é encerrado daqui
    final cofre2 = CofreNaMemoria(), api2 = Api(base, cofre2);
    final sessao2 = Sessao(api2, GuardadoNaMemoria(), aparelho: 'Outro aparelho');
    await sessao2.entrar(email, senha);
    await sessao2.atualizar();
    final abertas = await painel.sessoes();
    expect({for (final s in abertas) s.aparelho: s.atual}, {'Teste de contrato': true, 'Outro aparelho': false});
    expect(abertas.every((s) => s.aplicativo), true);
    await painel.encerrarSessao(abertas.firstWhere((s) => !s.atual));
    await sessao2.atualizar();
    expect((sessao2.estado, sessao2.foiEncerrada, cofre2.token), (EstadoDaSessao.fora, true, null));

    // renovar troca o token; a troca de senha entrega um novo e mantém esta sessão
    final antes = cofre.token;
    await api.renovar();
    expect(cofre.token, isNot(antes));
    await expectLater(sessao.trocarSenha('errada-errada', outra), throwsA(isA<Recusa>()));
    await sessao.trocarSenha(senha, outra);
    await api.renovar();
    await sessao.atualizar();
    expect(sessao.estado, EstadoDaSessao.dentro);

    await expectLater(sessao.excluirConta(senha), throwsA(isA<Recusa>()));
    await sessao.excluirConta(outra);
    expect((sessao.estado, sessao.foiEncerrada, cofre.token), (EstadoDaSessao.fora, false, null));
    await expectLater(sessao.entrar(email, outra), throwsA(isA<Recusa>().having((r) => r.status, 'status', 401)));
  });
}
