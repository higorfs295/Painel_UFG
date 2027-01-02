import 'dart:async';

import 'package:flutter/foundation.dart';

import 'api.dart';
import 'guardado.dart';
import 'modelos.dart';

enum EstadoDaSessao { abrindo, fora, dentro, semServidor }

/// Quem está usando o aplicativo. Tudo o que entra, sai ou muda a conta passa por aqui.
class Sessao extends ChangeNotifier {
  Sessao(this.api, this.guardado, {required this.aparelho}) {
    api.aoEncerrar = () => unawaited(_fechar(encerrada: true));
  }

  final Api api;
  final Guardado guardado;

  /// Como este aparelho aparece na lista de sessões.
  final String aparelho;

  EstadoDaSessao estado = EstadoDaSessao.abrindo;
  Usuario? usuario;

  /// A sessão acabou sem a pessoa pedir; a tela de entrada explica.
  bool foiEncerrada = false;

  Json get _origem => {'client': 'mobile', 'device': aparelho};

  /// Abre com a cópia do aparelho, se houver, e confere com o servidor em seguida.
  Future<void> iniciar({required bool temToken}) async {
    if (!temToken) return _mudar(EstadoDaSessao.fora);
    final copia = await guardado.ler('/me');
    if (copia?.dados case final Json j) {
      usuario = Usuario.ler(j);
      _mudar(EstadoDaSessao.dentro);
    } else {
      _mudar(EstadoDaSessao.abrindo);
    }
    await atualizar();
  }

  Future<void> atualizar() async {
    try {
      await _receberUsuario(await api.ler('/me') as Json);
    } on SessaoEncerrada {
      // _fechar já mudou o estado
    } catch (_) {
      if (usuario == null) _mudar(EstadoDaSessao.semServidor);
    }
  }

  Future<void> entrar(String email, String senha) async {
    final r = await api.pedirSemSessao(
      'POST',
      '/auth/login',
      corpo: {'email': email.trim(), 'password': senha, ..._origem},
    ) as Json;
    await _abrir(r);
  }

  /// Devolve `false` quando a instância confirma o e-mail antes: a conta abre pelo link.
  Future<bool> cadastrar(String nome, String email, String? senha) async {
    final r = await api.pedirSemSessao(
      'POST',
      '/auth/register',
      corpo: {'name': nome.trim(), 'email': email.trim(), 'password': ?senha, ..._origem},
    ) as Json;
    if (r['pending'] == true) return false;
    await _abrir(r);
    return true;
  }

  /// Devolve `false` se a instância não manda e-mail.
  Future<bool> pedirNovaSenha(String email) async {
    final r = await api.pedirSemSessao('POST', '/auth/password/forgot', corpo: {'email': email.trim()}) as Json;
    return r['emailEnabled'] as bool;
  }

  Future<Instancia> instancia() async => Instancia.ler(await api.pedirSemSessao('GET', '/settings/public'));

  Future<void> trocarSenha(String atual, String nova) async {
    final r = await api.pedir('POST', '/me/password', corpo: {'current': atual, 'next': nova}, comSenha: true) as Json;
    // a troca encerra todas as sessões e devolve tokens novos para esta
    if (r['refreshToken'] is String) await api.receber(r);
  }

  Future<void> mudarAparencia({String? tema, String? destaque}) async {
    await _receberUsuario(
      await api.pedir('PATCH', '/me/settings', corpo: {'theme': ?tema, 'accent': ?destaque}) as Json,
    );
  }

  Future<void> sair() async {
    await api.sair();
    await _fechar(encerrada: false);
  }

  Future<void> excluirConta(String senha) async {
    await api.pedir('DELETE', '/me', corpo: {'password': senha}, comSenha: true);
    await api.esquecer();
    await _fechar(encerrada: false);
  }

  Future<void> _abrir(Json r) async {
    await guardado.apagarTudo(); // sobra de outra conta que usou este aparelho
    await api.receber(r);
    foiEncerrada = false;
    await _receberUsuario(r['user'] as Json);
    unawaited(atualizar()); // o /me traz o período letivo, que o login não traz
  }

  Future<void> _receberUsuario(Json j) async {
    // a resposta de salvar ajustes não traz o período: mantém o que já havia
    final inteiro = {...j};
    if (inteiro['period'] == null) {
      if ((await guardado.ler('/me'))?.dados case final Json antes) inteiro['period'] = antes['period'];
    }
    usuario = Usuario.ler(inteiro);
    await guardado.gravar('/me', inteiro);
    _mudar(EstadoDaSessao.dentro);
  }

  Future<void> _fechar({required bool encerrada}) async {
    usuario = null;
    foiEncerrada = encerrada;
    _mudar(EstadoDaSessao.fora);
    await guardado.apagarTudo();
  }

  void _mudar(EstadoDaSessao e) {
    estado = e;
    notifyListeners();
  }
}
