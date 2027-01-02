import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:painel/data/api.dart';
import 'package:painel/data/sessao.dart';

import 'apoio.dart';

void main() {
  test('pedidos simultâneos dividem uma renovação só', () async {
    final s = Servidor(), cofre = CofreNaMemoria('renova-0'), api = s.api(cofre);
    await Future.wait([for (var i = 0; i < 6; i++) api.ler('/me')]);
    expect(s.quantos('POST /auth/refresh'), 1);
    expect(cofre.token, 'renova-1');
  });

  test('token de acesso vencido: renova e repete o pedido uma vez', () async {
    final s = Servidor(), api = s.api(CofreNaMemoria('renova-0'));
    await api.ler('/me');
    s.rotas['GET /me'] = (p) =>
        p.headers['authorization'] == 'Bearer acesso-1' ? json({'error': 'token expirado'}, 401) : s.pessoa;
    await Future.wait([api.ler('/me'), api.ler('/me'), api.ler('/me')]);
    expect(s.quantos('POST /auth/refresh'), 2);
    expect(s.pedidos.last.headers['authorization'], 'Bearer acesso-2');
  });

  test('servidor ocupado ou fora do ar não encerra a sessão', () async {
    for (final resposta in [
      json({'error': 'muitas'}, 429, {'retry-after': '30'}),
      json(null, 500),
      json(null, 503),
      http.Response('<html>entre no wi-fi</html>', 200),
      http.Response('', 302, headers: {'location': 'https://outro.lugar/'}),
    ]) {
      final s = Servidor(), cofre = CofreNaMemoria('renova-0');
      final api = s.api(cofre)..aoEncerrar = () => fail('encerrou com ${resposta.statusCode}');
      s.rotas['POST /auth/refresh'] = (_) => resposta;
      await expectLater(api.ler('/me'), throwsA(isA<SemServidor>()));
      expect(cofre.token, 'renova-0');
    }
    final s = Servidor()..semRede = true;
    final cofre = CofreNaMemoria('renova-0');
    await expectLater(s.api(cofre).ler('/me'), throwsA(isA<SemServidor>()));
    expect(cofre.token, 'renova-0');
  });

  test('401 na renovação encerra, apaga o token e avisa uma vez', () async {
    final s = Servidor(), cofre = CofreNaMemoria('renova-0');
    var avisos = 0;
    final api = s.api(cofre)..aoEncerrar = () => avisos++;
    s.rotas['POST /auth/refresh'] = (_) => json({'error': 'sessão inválida'}, 401);
    for (final p in [api.ler('/me'), api.ler('/announcements')]) {
      await expectLater(p, throwsA(isA<SessaoEncerrada>()));
    }
    expect((cofre.token, avisos), (null, 1));
  });

  test('sair durante uma renovação não deixa token novo no aparelho', () async {
    final s = Servidor(), cofre = CofreNaMemoria('renova-0'), porta = Completer<void>();
    final api = s.api(cofre)..aoEncerrar = () => fail('a pessoa saiu, não foi encerrada');
    s.rotas['POST /auth/refresh'] = (_) => porta.future.then((_) => {'accessToken': 'x', 'refreshToken': 'y'});
    final pedido = expectLater(api.ler('/me'), throwsA(isA<SessaoEncerrada>()));
    await pumpEventQueue();
    await api.sair();
    porta.complete();
    await pedido;
    expect(cofre.token, null);
  });

  test('sair com uma resposta a caminho não reabre a conta', () async {
    final s = Servidor(), porta = Completer<void>(), guardado = GuardadoNaMemoria();
    final sessao = s.sessao(CofreNaMemoria('renova-0'), guardado);
    s.rotas['GET /me'] = (_) => porta.future.then((_) => s.pessoa);
    final indo = sessao.atualizar();
    await pumpEventQueue();
    await sessao.sair();
    porta.complete();
    await indo;
    expect((sessao.estado, sessao.usuario), (EstadoDaSessao.fora, null));
    expect(guardado.copias, isEmpty);
    expect(s.corpo('POST /auth/logout'), {'refreshToken': 'renova-1'});
  });

  test('o login se identifica como aplicativo e não manda credencial na URL', () async {
    final s = Servidor(), cofre = CofreNaMemoria();
    await s.sessao(cofre).entrar(' ana@exemplo.br ', 'segredo-123');
    expect(s.corpo('POST /auth/login'), {
      'email': 'ana@exemplo.br',
      'password': 'segredo-123',
      'client': 'mobile',
      'device': 'Android',
    });
    expect(cofre.token, 'renova-1');
    expect(s.pedidos.every((p) => p.url.query.isEmpty && !p.followRedirects), true);
  });

  test('senha errada não gasta duas tentativas, e a troca guarda o token novo', () async {
    final s = Servidor(), cofre = CofreNaMemoria('renova-0'), sessao = s.sessao(cofre);
    s.rotas['POST /me/password'] = (_) => json({'error': 'senha atual incorreta'}, 401);
    await expectLater(sessao.trocarSenha('errada', 'nova-senha-1'), throwsA(isA<Recusa>()));
    expect(s.quantos('POST /me/password'), 1);
    s.rotas['POST /me/password'] = (_) => {'revoked': 2, 'refreshToken': 'depois-da-troca'};
    await sessao.trocarSenha('certa', 'nova-senha-1');
    expect(cofre.token, 'depois-da-troca');
    await sessao.api.ler('/me');
    expect(s.pedidos.last.headers['authorization'], startsWith('Bearer acesso-'));
  });

  test('explicar usa o motivo do servidor e o tempo de espera', () {
    expect(explicar(const Recusa(400, mensagem: 'senha atual incorreta'), 'trocar'), 'Senha atual incorreta.');
    expect(explicar(const Recusa(429, esperar: Duration(seconds: 610)), 'entrar'), contains('11 minutos'));
    expect(explicar(const Recusa(500, mensagem: 'erro interno'), 'entrar'), isNot(contains('interno')));
    expect(explicar(const SemServidor(), 'entrar'), 'Não deu para entrar: sem conexão com o servidor.');
  });
}
