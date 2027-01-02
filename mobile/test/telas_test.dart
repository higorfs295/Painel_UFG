import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:painel/app.dart';
import 'package:painel/data/sessao.dart';
import 'package:painel/ui/core/kit.dart';
import 'package:painel/ui/core/predio.dart';

import 'apoio.dart';

Future<Sessao> abrir(
  WidgetTester t,
  Servidor s, {
  String? token = 'renova-0',
  Size tela = const Size(390, 844),
  double texto = 1,
  GuardadoNaMemoria? guardado,
}) async {
  t.view
    ..devicePixelRatio = 1
    ..physicalSize = tela;
  t.platformDispatcher.textScaleFactorTestValue = texto;
  addTearDown(t.view.reset);
  addTearDown(t.platformDispatcher.clearAllTestValues);
  final sessao = s.sessao(CofreNaMemoria(token), guardado);
  await t.pumpWidget(AppDoPainel(sessao: sessao));
  await sessao.iniciar(temToken: token != null);
  await assentar(t);
  return sessao;
}

/// `pumpAndSettle` não serve com "carregando" na tela, que nunca para de se mexer.
Future<void> assentar(WidgetTester t) async {
  for (var i = 0; i < 12; i++) {
    await t.pump(const Duration(milliseconds: 60));
  }
}

Future<void> tocar(WidgetTester t, Finder f) async {
  await t.ensureVisible(f);
  await t.pump();
  await t.tap(f);
  await assentar(t);
}

Finder campo(String rotulo) =>
    find.descendant(of: find.widgetWithText(MergeSemantics, rotulo), matching: find.byType(TextField));

void main() {
  testWidgets('entrar: erro não diz se a conta existe, acerto abre o painel', (t) async {
    final s = Servidor();
    final certo = s.rotas['POST /auth/login']!;
    await abrir(t, s, token: null);
    await tocar(t, find.text('Entrar').last);
    expect(find.text('Escreva seu e-mail completo.'), findsOneWidget);
    expect(s.quantos('POST /auth/login'), 0);

    await t.enterText(campo('E-mail'), 'ana@exemplo.br');
    await t.enterText(campo('Senha'), 'errada');
    s.rotas['POST /auth/login'] = (_) => json({'error': 'credenciais inválidas'}, 401);
    await tocar(t, find.text('Entrar').last);
    expect(find.text('E-mail ou senha inválidos.'), findsOneWidget);

    s.rotas['POST /auth/login'] = certo;
    await tocar(t, find.text('Entrar').last);
    expect(find.text('Oi, Ana'), findsOneWidget);
    expect(find.byType(Predio), findsOneWidget);
  });

  testWidgets('criar conta com confirmação de e-mail não pede senha aqui', (t) async {
    final s = Servidor();
    final publica = s.rotas['GET /settings/public']!;
    s.rotas['GET /settings/public'] = (p) => {
      ...publica(p)! as Map<String, dynamic>,
      'confirmEmail': true,
      'registrationDomains': ['discente.ufg.br'],
    };
    s.rotas['POST /auth/register'] = (_) => json({'pending': true}, 202);
    await abrir(t, s, token: null);
    await tocar(t, find.text('Criar conta'));
    expect(campo('Senha'), findsNothing);
    await t.enterText(campo('Nome'), 'Ana');
    await t.enterText(campo('E-mail'), 'ana@gmail.com');
    await tocar(t, find.text('Mandar o link'));
    expect(find.textContaining('Use um e-mail de @discente.ufg.br'), findsOneWidget);
    await t.enterText(campo('E-mail'), 'ana@discente.ufg.br');
    await tocar(t, find.text('Mandar o link'));
    expect(find.textContaining('Mandamos um link'), findsOneWidget);
    expect(s.corpo('POST /auth/register').containsKey('password'), false);
  });

  testWidgets('marcar uma disciplina manda o id da matriz e atualiza a tela', (t) async {
    final s = Servidor();
    s.rotas['PUT /me/enrollments/m1/subjects/d2'] = (_) {
      for (final x in s.progresso['subjects'] as List) {
        if ((x as Map)['seq'] == 2) x['state'] = 'APPROVED';
      }
      return http204;
    };
    await abrir(t, s);
    await tocar(t, find.text('Disciplinas'));
    await t.enterText(campo('Buscar por nome ou código'), 'analise de sistemas');
    await assentar(t);
    await tocar(t, find.text('Análise de Sistemas Lineares'));
    expect(find.text('Disponível'), findsOneWidget);
    await tocar(t, find.widgetWithText(Botao, 'Aprovada'));
    expect(s.corpo('PUT /me/enrollments/m1/subjects/d2'), {'state': 'APPROVED'});
    expect(find.text('Já conta na integralização.'), findsOneWidget);
    expect(find.text('Limpar'), findsOneWidget);
  });

  testWidgets('tarefa: criar com prazo, concluir e apagar com confirmação', (t) async {
    final s = Servidor();
    s.rotas['POST /me/enrollments/m1/tasks'] = (p) => json({}, 201);
    s.rotas['PATCH /me/tasks/t1'] = (_) {
      s.tarefas.first['done'] = true;
      return s.tarefas.first;
    };
    s.rotas['DELETE /me/tasks/t1'] = (_) {
      s.tarefas = [];
      return http204;
    };
    await abrir(t, s);
    await tocar(t, find.text('Agenda'));
    await tocar(t, find.text('Nova tarefa'));
    await t.enterText(campo('Título'), 'Lista 3');
    await tocar(t, find.text('Entrega'));
    await tocar(t, find.text('Escolher o prazo'));
    await tocar(t, find.text('OK'));
    await tocar(t, find.text('Salvar'));
    final corpo = s.corpo('POST /me/enrollments/m1/tasks');
    expect((corpo['title'], corpo['kind'], corpo['subjectCode']), ('Lista 3', 'ENTREGA', null));
    expect(DateTime.parse(corpo['dueAt'] as String).toLocal().hour, 12);

    await tocar(t, find.bySemanticsLabel('Concluir Prova de Cálculo'));
    expect(s.corpo('PATCH /me/tasks/t1'), {'done': true});
    await tocar(t, find.text('Mostrar'));
    await tocar(t, find.text('Prova de Cálculo').last);
    await tocar(t, find.text('Apagar'));
    expect(s.quantos('DELETE /me/tasks/t1'), 0);
    await tocar(t, find.text('Apagar mesmo'));
    expect(find.text('Nada anotado'), findsOneWidget);
  });

  testWidgets('sem rede abre com a cópia e diz de quando ela é', (t) async {
    final s = Servidor(), guardado = GuardadoNaMemoria();
    await abrir(t, s, guardado: guardado);
    await t.pumpWidget(const SizedBox());
    s.semRede = true;
    await abrir(t, s, guardado: guardado);
    expect(find.text('Oi, Ana'), findsOneWidget);
    expect(find.textContaining('Sem conexão com o servidor. Estes dados são de hoje'), findsOneWidget);
  });

  testWidgets('sem rede e sem cópia: explica e deixa tentar de novo', (t) async {
    final s = Servidor()..semRede = true;
    await abrir(t, s);
    expect(find.textContaining('Sua conta continua aberta'), findsOneWidget);
    s.semRede = false;
    await tocar(t, find.text('Tentar de novo'));
    expect(find.text('Oi, Ana'), findsOneWidget);
  });

  testWidgets('sessão encerrada em outro aparelho volta para a entrada e apaga a cópia', (t) async {
    final s = Servidor(), guardado = GuardadoNaMemoria();
    final sessao = await abrir(t, s, guardado: guardado);
    for (final r in ['GET /me', 'POST /auth/refresh']) {
      s.rotas[r] = (_) => json({'error': 'sessão encerrada'}, 401);
    }
    await sessao.atualizar();
    await assentar(t);
    expect(find.textContaining('foi encerrada'), findsOneWidget);
    expect(guardado.copias, isEmpty);
  });

  testWidgets('conta: encerra outra sessão, muda o tema, exclui com a senha', (t) async {
    final s = Servidor();
    s.rotas['DELETE /me/sessions/s2'] = (_) => http204;
    s.rotas['PATCH /me/settings'] = (_) => s.pessoa = {...s.pessoa, 'theme': 'dark', 'period': null};
    s.rotas['DELETE /me'] = (_) => http204;
    final sessao = await abrir(t, s);
    await tocar(t, find.text('Conta'));
    await tocar(t, find.text('Encerrar'));
    expect(s.quantos('DELETE /me/sessions/s2'), 1);
    await tocar(t, find.text('Escuro'));
    expect(Theme.of(t.element(find.text('Aparência'))).brightness, Brightness.dark);
    expect(sessao.usuario!.periodo, '2026.2');

    await tocar(t, find.text('Excluir minha conta'));
    await tocar(t, find.text('Excluir de vez'));
    expect(s.quantos('DELETE /me'), 0);
    await t.enterText(campo('Sua senha, para confirmar'), 'segredo-123');
    await tocar(t, find.text('Excluir de vez'));
    expect(s.corpo('DELETE /me'), {'password': 'segredo-123'});
    expect(sessao.estado, EstadoDaSessao.fora);
    expect(find.text('Esqueci minha senha'), findsOneWidget);
  });

  testWidgets('sem matrícula: escolhe o curso antes de tudo', (t) async {
    final s = Servidor();
    final com = s.rotas['GET /me/enrollments']!;
    s.rotas['GET /me/enrollments'] = (_) => <Object>[];
    s.rotas['GET /courses'] = (_) => [
      {'slug': 'engcomp', 'name': 'Engenharia de Computação — UFG', 'totalHours': 4132},
    ];
    s.rotas['POST /me/enrollments'] = (_) {
      s.rotas['GET /me/enrollments'] = com;
      return json({}, 201);
    };
    await abrir(t, s);
    expect(find.text('Escolha seu curso'), findsOneWidget);
    await tocar(t, find.text('Acompanhar'));
    expect(s.corpo('POST /me/enrollments'), {'courseSlug': 'engcomp'});
    expect(find.text('Oi, Ana'), findsOneWidget);
  });

  // tela estreita com a letra no dobro: estouro de layout vira erro e reprova o teste
  for (final (tela, texto) in [
    (const Size(320, 568), 2.0),
    (const Size(844, 390), 1.0),
    (const Size(800, 1280), 1.3),
  ]) {
    testWidgets('cabe em ${tela.width.toInt()}x${tela.height.toInt()} com letra $texto×', (t) async {
      final s = Servidor();
      await abrir(t, s, token: null, tela: tela, texto: texto);
      await tocar(t, find.text('Criar conta'));
      await t.pumpWidget(const SizedBox());
      await abrir(t, s, tela: tela, texto: texto);
      for (final aba in ['Disciplinas', 'Agenda', 'Avisos', 'Conta', 'Início']) {
        await tocar(t, find.text(aba).last);
        await t.drag(find.byType(Scrollable).hitTestable().first, const Offset(0, -2500));
        await assentar(t);
      }
      await tocar(t, find.text('Disciplinas').last);
      await t.drag(find.byType(Scrollable).hitTestable().first, const Offset(0, 9000));
      await tocar(t, find.text('Álgebra Linear').first);
      expect(find.text('Libera'), findsOneWidget);
    });
  }

  for (final tema in ['light', 'dark']) {
    testWidgets('alvos de toque, rótulos e contraste no tema $tema', (t) async {
      final leitor = t.ensureSemantics();
      final s = Servidor()..pessoa['theme'] = tema;
      await abrir(t, s);
      for (final aba in ['Início', 'Disciplinas', 'Agenda', 'Avisos', 'Conta']) {
        await tocar(t, find.text(aba).last);
        await expectLater(t, meetsGuideline(androidTapTargetGuideline), reason: aba);
        await expectLater(t, meetsGuideline(labeledTapTargetGuideline), reason: aba);
        await expectLater(t, meetsGuideline(textContrastGuideline), reason: aba);
      }
      leitor.dispose();
    });
  }

  testWidgets('as licenças das fontes e dos ícones vão no aplicativo', (t) async {
    for (final (arquivo, trecho) in [
      ('chakra-petch', 'SIL OPEN FONT LICENSE'),
      ('atkinson-hyperlegible-next', 'SIL OPEN FONT LICENSE'),
      ('pixelarticons', 'Permission is hereby granted'),
    ]) {
      expect(await rootBundle.loadString('assets/licencas/$arquivo.txt'), contains(trecho));
    }
  });

  test('nenhuma tela escreve no console nem grava senha', () {
    final fontes = Directory('lib').listSync(recursive: true).whereType<File>().map((f) => f.readAsStringSync());
    expect(fontes.where((f) => f.contains(RegExp(r'\b(print|debugPrint|log)\('))), isEmpty);
  });
}
