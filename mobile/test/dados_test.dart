import 'dart:io';
import 'dart:ui' show Rect;

import 'package:flutter_test/flutter_test.dart';
import 'package:painel/config.dart';
import 'package:painel/data/guardado.dart';
import 'package:painel/data/modelos.dart';
import 'package:painel/data/recurso.dart';
import 'package:painel/ui/core/ceu.dart';
import 'package:painel/ui/core/desenho.dart';
import 'package:painel/ui/core/formatos.dart';
import 'package:painel/ui/core/pecas.g.dart';
import 'package:painel/ui/telas/agenda.dart';
import 'package:painel/ui/telas/disciplinas.dart';

import 'apoio.dart';

void main() {
  group('endereço da API', () {
    Uri de(String d, {bool depurando = false}) => enderecoDaApi(definido: d, depurando: depurando, android: true);
    test('aplicativo publicado só aceita https', () {
      expect(de('https://api.exemplo.br/').toString(), 'https://api.exemplo.br');
      expect(de('https://exemplo.br/api').path, '/api');
      for (final ruim in [
        '',
        'http://api.exemplo.br',
        'api.exemplo.br',
        'ftp://x.br',
        'https://u:s@x.br',
        'https://',
      ]) {
        expect(() => de(ruim), throwsA(isA<EnderecoInvalido>()), reason: ruim);
      }
    });
    test('na depuração aceita http e usa o computador por padrão', () {
      expect(de('', depurando: true).toString(), 'http://10.0.2.2:3333');
      expect(de('http://192.168.0.10:3333', depurando: true).host, '192.168.0.10');
    });
  });

  group('modelos', () {
    final p = Progresso.ler(Servidor().progresso);
    test('progresso lido de uma resposta real', () {
      expect(p.obrigatorias, isNotEmpty);
      expect(p.composicoes.map((c) => c.chave), containsAll(['NC', 'NEO', 'OPT', 'NL', 'AC']));
      expect(p.horas, lessThanOrEqualTo(p.exigidas));
      final d = p.porSeq[2]!;
      expect((d.nome, d.marcada, d.situacao), ('Análise de Sistemas Lineares', null, Situacao.disponivel));
      expect(d.exige, [47]);
      expect(p.liberadasPor(47).map((x) => x.seq), contains(2));
      // pré-requisito de horas vem como texto na mesma lista
      final estagio = p.disciplinas.firstWhere((x) => x.nome == 'Estágio Supervisionado');
      expect((estagio.marcos.single, estagio.situacao), ('CH2', Situacao.bloqueada));
    });
    test('a marcação da pessoa vale mais que o grafo', () {
      expect(Situacao.de('SIMULATED', 'lock'), Situacao.simulada);
      expect(Situacao.de(null, 'lock'), Situacao.bloqueada);
      expect(Situacao.de(null, 'co'), Situacao.co);
    });
    test('nome curto do curso', () {
      const c = Curso(slug: 'x', nome: 'Engenharia Elétrica — UFG (Goiânia, PPC 2023)', horas: 1);
      expect(c.curto, 'Engenharia Elétrica');
    });
  });

  group('cópia no aparelho', () {
    test('sem rede mostra a última resposta, com a hora dela', () async {
      final s = Servidor(), g = GuardadoNaMemoria();
      final antes = Recurso(s.api(CofreNaMemoria('r')), g, '/announcements', (j) => lista(j, Aviso.ler));
      await antes.carregar();
      expect((antes.copiaDe, antes.erro), (null, null));

      s.semRede = true;
      final depois = Recurso(s.api(CofreNaMemoria('r')), g, '/announcements', (j) => lista(j, Aviso.ler));
      await depois.carregar();
      expect(depois.valor!.single.titulo, 'Matrícula aberta');
      expect(depois.copiaDe, g.copias['/announcements']!.em);
      expect(depois.erro, isNotNull);

      s.semRede = false;
      await depois.carregar();
      expect((depois.copiaDe, depois.erro), (null, null));
    });

    test('em arquivo: grava, lê e some ao sair', () async {
      final raiz = await Directory.systemTemp.createTemp('painel');
      addTearDown(() => raiz.delete(recursive: true));
      final g = GuardadoEmArquivo(raiz);
      await g.gravar('/me', {'nome': 'Ação'});
      expect((await g.ler('/me'))!.dados, {'nome': 'Ação'});
      final tarde = g.gravar('/atrasada', 1);
      await g.apagarTudo();
      await tarde;
      expect(await g.ler('/me'), null);
      expect(await g.ler('/atrasada'), null);
    });
  });

  group('datas e números', () {
    final hoje = DateTime(2027, 1, 2, 23, 50);
    test('prazos por dia de calendário', () {
      expect(prazo(DateTime(2027, 1, 3, 0, 5), hoje: hoje), 'amanhã');
      expect(prazo(DateTime(2027, 1, 2), hoje: hoje), 'hoje');
      expect(prazo(DateTime(2027, 1, 1, 12), hoje: hoje), 'venceu ontem');
      expect(prazo(DateTime(2026, 12, 30, 12), hoje: hoje), 'venceu há 3 dias');
      expect(prazo(DateTime(2027, 1, 7, 12), hoje: hoje), 'quinta');
      expect(prazo(DateTime(2027, 1, 20, 12), hoje: hoje), 'em 18 dias');
    });
    test('textos', () {
      expect((inteiro(4132), inteiro(640), inteiro(1234567)), ('4.132', '640', '1.234.567'));
      expect((porcento(17.42), porcento(20)), ('17,4%', '20%'));
      expect(dia(DateTime(2026, 12, 25), hoje: hoje), '25 de dez. de 2026');
      expect(haQuanto(hoje.subtract(const Duration(minutes: 3)), agora: hoje), 'há 3 min');
      expect(haQuanto(hoje.subtract(const Duration(hours: 25)), agora: hoje), 'ontem');
      expect(semAcento('Cálculo Numérico'), 'calculo numerico');
    });
    test('grupos da agenda', () {
      Tarefa t(DateTime? p, {bool feita = false}) =>
          Tarefa(id: '1', titulo: 'x', tipo: TipoDeTarefa.prova, feita: feita, prazo: p);
      expect(Grupo.de(t(DateTime(2027, 1, 1)), hoje: hoje), Grupo.atrasadas);
      expect(Grupo.de(t(DateTime(2027, 1, 9)), hoje: hoje), Grupo.semana);
      expect(Grupo.de(t(DateTime(2027, 1, 10)), hoje: hoje), Grupo.depois);
      expect(Grupo.de(t(null), hoje: hoje), Grupo.depois);
      expect(Grupo.de(t(DateTime(2027, 1, 1), feita: true), hoje: hoje), Grupo.feitas);
    });
    test('fases do céu', () {
      expect([5.0, 7.5, 16.5, 18.75, 2.0].map(faseDaHora), [
        Fase.amanhecer,
        Fase.dia,
        Fase.entardecer,
        Fase.noite,
        Fase.noite,
      ]);
    });
  });

  group('desenho', () {
    test('comandos relativos, absolutos e implícitos', () {
      expect(lerCaminho('M2 3h4v5H2z').getBounds(), const Rect.fromLTRB(2, 3, 6, 8));
      expect(lerCaminho('m1 1 2 0 0 2-2 0z').getBounds(), const Rect.fromLTRB(1, 1, 3, 3));
      expect(lerCaminho('M0 0L4-4 8 0Zm0 10h2v2').getBounds(), const Rect.fromLTRB(0, -4, 8, 12));
      expect(() => lerCaminho('M0 0C1 1 2 2 3 3'), throwsFormatException);
    });
    test('todos os ícones e peças são legíveis e cabem na área', () {
      final icones = RegExp(r"static const \w+ =\s*'([^']+)'")
          .allMatches(File('lib/ui/core/icones.g.dart').readAsStringSync())
          .map((m) => m[1]!);
      expect(icones.length, greaterThan(20));
      for (final i in icones) {
        final b = lerCaminho(i).getBounds();
        expect(b.isEmpty || b.left < 0 || b.top < 0 || b.right > 24 || b.bottom > 24, false, reason: i);
      }
      for (final p in const [estante, mural, altofalante, bancada, catraca, capivara, canteiro, placas]) {
        final area = Rect.fromLTWH(p.x, p.y, p.largura, p.altura).inflate(1);
        for (final t in p.tracos) {
          final b = lerCaminho(t.caminho).getBounds();
          expect(area.contains(b.topLeft) && area.contains(b.bottomRight), true, reason: t.caminho);
        }
      }
    });
  });
}
