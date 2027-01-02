// Endereço da API, definido no build:
//   flutter run --dart-define=API_URL=http://192.168.0.10:3333
//   flutter build appbundle --dart-define=API_URL=https://painel-api.onrender.com
import 'dart:io' show Platform;

import 'package:flutter/foundation.dart';

const nomeDoApp = 'Painel Acadêmico';
const _definido = String.fromEnvironment('API_URL');

class EnderecoInvalido implements Exception {
  const EnderecoInvalido(this.motivo);
  final String motivo;
  @override
  String toString() => motivo;
}

/// Fora do modo de depuração só aceita https. O Dart não passa pelo bloqueio de tráfego aberto do
/// Android, então esta é a barreira que impede a senha de viajar em claro num aplicativo publicado.
Uri enderecoDaApi({String definido = _definido, bool depurando = kDebugMode, bool? android}) {
  var texto = definido.trim();
  if (texto.isEmpty) {
    if (!depurando) throw const EnderecoInvalido('Este aplicativo foi gerado sem o endereço do servidor (API_URL).');
    // no emulador do Android, 10.0.2.2 é a máquina que o hospeda
    texto = (android ?? Platform.isAndroid) ? 'http://10.0.2.2:3333' : 'http://localhost:3333';
  }
  final uri = Uri.tryParse(texto.replaceFirst(RegExp(r'/+$'), ''));
  if (uri == null ||
      uri.host.isEmpty ||
      uri.hasQuery ||
      uri.userInfo.isNotEmpty ||
      !(uri.isScheme('https') || uri.isScheme('http'))) {
    throw EnderecoInvalido('O endereço do servidor não é válido: $texto');
  }
  if (!uri.isScheme('https') && !depurando) {
    throw const EnderecoInvalido('O endereço do servidor precisa começar com https.');
  }
  return uri;
}
