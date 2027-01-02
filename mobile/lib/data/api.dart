// Conversa com a API (backend/src). O token de acesso dura 15 min e fica só na memória; quando
// vence, a API responde 401 e este cliente renova a sessão e repete o pedido, uma vez.
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import 'cofre.dart';

/// A API respondeu, mas recusou.
class Recusa implements Exception {
  const Recusa(this.status, {this.mensagem, this.esperar});
  final int status;

  /// Motivo dado pelo servidor, já em português.
  final String? mensagem;

  /// Quanto esperar antes de tentar de novo (429 e 503).
  final Duration? esperar;

  @override
  String toString() => 'Recusa($status, $mensagem)';
}

/// Sem internet, servidor fora do ar ou ocupado. A sessão continua valendo.
class SemServidor implements Exception {
  const SemServidor([this.detalhe]);
  final Object? detalhe;
}

/// O servidor disse que a sessão acabou.
class SessaoEncerrada implements Exception {
  const SessaoEncerrada();
}

class Api {
  Api(this.base, this._cofre, {http.Client? cliente, this.prazo = const Duration(seconds: 75)})
    : _http = cliente ?? http.Client();

  final Uri base;
  final Cofre _cofre;
  final http.Client _http;

  /// Folgado de propósito: no plano gratuito do Render a API hiberna e leva até um minuto para acordar.
  final Duration prazo;

  /// Avisado quando a sessão acaba no meio do uso (encerrada em outro aparelho, conta removida).
  void Function()? aoEncerrar;

  String? _acesso;
  Future<void>? _renovando;

  /// Muda quando a sessão é esquecida. Resposta de antes disso é descartada: sem isto, quem sai com
  /// um pedido a caminho teria a conta reaberta, ou um token novo gravado, pela resposta atrasada.
  int _vez = 0;

  Future<Object?> ler(String caminho) => pedir('GET', caminho);

  /// [comSenha]: o corpo leva a senha da pessoa, e aí o 401 quer dizer "senha errada". Renova antes,
  /// para o 401 não ter outro motivo, e não repete: cada tentativa conta no limite do servidor.
  Future<Object?> pedir(String metodo, String caminho, {Object? corpo, bool comSenha = false}) async {
    final vez = _vez;
    if (_acesso == null || comSenha) await renovar();
    final usado = _acesso;
    Object? r;
    try {
      r = await _enviar(metodo, caminho, corpo: corpo, acesso: usado);
    } on Recusa catch (e) {
      if (vez != _vez) throw const SessaoEncerrada();
      if (e.status != 401 || comSenha) rethrow;
      // outro pedido pode ter renovado enquanto este esperava a resposta
      if (_acesso == usado) await renovar();
      r = await _enviar(metodo, caminho, corpo: corpo, acesso: _acesso);
    }
    if (vez != _vez) throw const SessaoEncerrada();
    return r;
  }

  /// Pedido de quem ainda não entrou: login, cadastro, configurações públicas.
  Future<Object?> pedirSemSessao(String metodo, String caminho, {Object? corpo}) =>
      _enviar(metodo, caminho, corpo: corpo);

  /// Guarda os tokens de um login, cadastro, renovação ou troca de senha.
  Future<void> receber(Map<String, dynamic> r) async {
    // primeiro o cofre: se o aplicativo morrer aqui, o token novo já está salvo
    await _cofre.gravar(r['refreshToken'] as String);
    // a troca de senha só manda o de renovação: o de acesso continua valendo
    if (r['accessToken'] case final String a) _acesso = a;
  }

  /// Todas as renovações simultâneas dividem a mesma: cada token só pode ser trocado uma vez.
  Future<void> renovar() => _renovando ??= _renovar().whenComplete(() => _renovando = null);

  Future<void> _renovar() async {
    final vez = _vez, token = await _cofre.ler();
    if (token == null) return _encerrar(vez);
    final Object? r;
    try {
      r = await _enviar('POST', '/auth/refresh', corpo: {'refreshToken': token});
    } on Recusa catch (e) {
      // só o 401 encerra; 429 e 5xx são problema do servidor, não da sessão
      if (e.status == 401) return _encerrar(vez);
      throw SemServidor(e);
    }
    if (vez != _vez) throw const SessaoEncerrada();
    await receber(r! as Map<String, dynamic>);
  }

  Future<void> _encerrar(int vez) async {
    // se a pessoa já saiu por conta própria, não há o que avisar
    if (vez == _vez) {
      await esquecer();
      aoEncerrar?.call();
    }
    throw const SessaoEncerrada();
  }

  Future<void> esquecer() async {
    _vez++;
    _acesso = null;
    await _cofre.apagar();
  }

  /// Encerra no servidor, se der, e sempre no aparelho.
  Future<void> sair() async {
    final token = await _cofre.ler();
    await esquecer();
    if (token == null) return;
    try {
      await _enviar('POST', '/auth/logout', corpo: {'refreshToken': token}, limite: const Duration(seconds: 8));
    } catch (_) {
      // sem rede o token vence sozinho, e pode ser encerrado pelo site em Ajustes > Segurança
    }
  }

  Future<Object?> _enviar(String metodo, String caminho, {Object? corpo, String? acesso, Duration? limite}) async {
    final pedido =
        http.Request(
            metodo,
            base.replace(
              path: '${base.path}${caminho.split('?').first}',
              query: caminho.contains('?') ? caminho.split('?').last : null,
            ),
          )
          ..followRedirects =
              false // um redirecionamento levaria a senha e o token a outro endereço
          ..headers['accept'] = 'application/json';
    if (acesso != null) pedido.headers['authorization'] = 'Bearer $acesso';
    if (corpo != null) {
      pedido.headers['content-type'] = 'application/json';
      pedido.body = jsonEncode(corpo);
    }
    final http.Response r;
    try {
      r = await http.Response.fromStream(await _http.send(pedido)).timeout(limite ?? prazo);
    } on TimeoutException catch (e) {
      throw SemServidor(e);
    } on SocketException catch (e) {
      throw SemServidor(e);
    } on HandshakeException catch (e) {
      throw SemServidor(e);
    } on http.ClientException catch (e) {
      throw SemServidor(e);
    }
    final Object? dados;
    try {
      dados = r.bodyBytes.isEmpty ? null : jsonDecode(utf8.decode(r.bodyBytes));
    } on FormatException catch (e) {
      // página de um proxy ou do wi-fi que pede login, no lugar da API
      throw SemServidor(e);
    }
    if (r.statusCode >= 200 && r.statusCode < 300) return dados;
    if (r.statusCode < 400 || r.statusCode == 502 || r.statusCode == 504) throw SemServidor(r.statusCode);
    final segundos = int.tryParse(r.headers['retry-after'] ?? '');
    throw Recusa(
      r.statusCode,
      mensagem: _motivo(dados),
      esperar: segundos == null ? null : Duration(seconds: segundos),
    );
  }

  static String? _motivo(Object? dados) {
    if (dados is! Map<String, dynamic>) return null;
    if (dados['issues'] case [{'message': final String m}, ...]) return m;
    return dados['error'] is String ? dados['error'] as String : null;
  }
}

/// A frase para quem está usando. [acao] completa "Não deu para ...".
String explicar(Object erro, String acao) => switch (erro) {
  SemServidor() => 'Não deu para $acao: sem conexão com o servidor.',
  Recusa(status: 429, :final esperar) => 'Muitas tentativas seguidas. Espere ${_espera(esperar)} e tente de novo.',
  Recusa(status: >= 500) => 'O servidor não conseguiu responder. Tente em instantes.',
  Recusa(:final mensagem?) =>
    '${mensagem[0].toUpperCase()}${mensagem.substring(1)}${mensagem.endsWith('.') ? '' : '.'}',
  _ => 'Não deu para $acao. Tente de novo.',
};

String _espera(Duration? d) {
  final min = ((d ?? const Duration(minutes: 1)).inSeconds / 60).ceil();
  return min <= 1 ? 'um minuto' : '$min minutos';
}
