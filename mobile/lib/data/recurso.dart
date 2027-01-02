import 'package:flutter/foundation.dart';

import 'api.dart';
import 'guardado.dart';

/// Uma consulta da API com cópia no aparelho: mostra a cópia na hora e troca quando a rede responde.
class Recurso<T> extends ChangeNotifier {
  Recurso(this._api, this._guardado, this.caminho, this._converter);

  final Api _api;
  final Guardado _guardado;
  final String caminho;
  final T Function(Object?) _converter;

  T? _valor;
  T? get valor => _valor;

  Object? erro;
  bool carregando = false;

  /// De quando é a cópia em uso. Nulo quando o valor acabou de vir do servidor.
  DateTime? copiaDe;
  DateTime? _obtidoEm;
  bool _fechado = false;
  int _pedido = 0;

  Future<void> carregar() async {
    final n = ++_pedido;
    carregando = true;
    _avisar();
    if (_valor == null) {
      final c = await _guardado.ler(caminho);
      if (c != null && _valor == null) {
        try {
          _valor = _converter(c.dados);
          copiaDe = _obtidoEm = c.em;
          _avisar();
        } catch (_) {
          // cópia de uma versão antiga do aplicativo: ignora
        }
      }
    }
    try {
      final dados = await _api.ler(caminho);
      if (n != _pedido || _fechado) return; // outra carga começou depois desta
      _valor = _converter(dados);
      copiaDe = null;
      _obtidoEm = DateTime.now();
      erro = null;
      await _guardado.gravar(caminho, dados);
    } on SessaoEncerrada {
      return; // quem cuida é a sessão: a tela vai embora
    } catch (e) {
      if (n != _pedido) return;
      erro = e;
      // continua mostrando o que tinha, com a hora
      if (_valor != null) copiaDe = _obtidoEm;
    }
    if (n == _pedido) {
      carregando = false;
      _avisar();
    }
  }

  void _avisar() {
    if (!_fechado) notifyListeners();
  }

  @override
  void dispose() {
    _fechado = true;
    super.dispose();
  }
}
