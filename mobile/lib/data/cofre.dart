// Onde fica o token que renova a sessão: Keystore no Android, Keychain no iOS. Ele é a única
// credencial guardada no aparelho; a senha nunca é, e o token de acesso só existe na memória.
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

abstract interface class Cofre {
  Future<String?> ler();
  Future<void> gravar(String token);
  Future<void> apagar();
}

class CofreDoAparelho implements Cofre {
  const CofreDoAparelho();

  static const _chave = 'renovacao';
  static const _cofre = FlutterSecureStorage(
    aOptions: AndroidOptions(storageNamespace: 'painel'),
    // não vai para o backup do iCloud nem passa para outro aparelho
    iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device),
  );

  @override
  Future<String?> ler() async {
    try {
      return await _cofre.read(key: _chave);
    } catch (_) {
      return null; // chave do Keystore invalidada (troca de tela de bloqueio): é só entrar de novo
    }
  }

  @override
  Future<void> gravar(String token) => _cofre.write(key: _chave, value: token);

  @override
  Future<void> apagar() => _cofre.delete(key: _chave);
}
