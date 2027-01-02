// Última resposta de cada consulta, para abrir o aplicativo sem internet. Fica na pasta de cache,
// que é privada do aplicativo e não entra em backup, e some quando a pessoa sai da conta.
import 'dart:convert';
import 'dart:io';

typedef Copia = ({DateTime em, Object? dados});

abstract interface class Guardado {
  Future<Copia?> ler(String chave);
  Future<void> gravar(String chave, Object? dados);
  Future<void> apagarTudo();
}

class GuardadoEmArquivo implements Guardado {
  GuardadoEmArquivo(Directory raiz) : _pasta = Directory('${raiz.path}/guardado');
  final Directory _pasta;

  /// Muda a cada saída. Uma resposta que já estava a caminho não recria o arquivo da conta anterior.
  int _geracao = 0;

  File _arquivo(String chave) => File('${_pasta.path}/${base64Url.encode(utf8.encode(chave))}.json');

  @override
  Future<Copia?> ler(String chave) async {
    try {
      final j = jsonDecode(await _arquivo(chave).readAsString()) as Map<String, dynamic>;
      return (em: DateTime.parse(j['em'] as String), dados: j['dados']);
    } catch (_) {
      return null; // não existe ou ficou pela metade: a rede responde
    }
  }

  @override
  Future<void> gravar(String chave, Object? dados) async {
    final g = _geracao;
    try {
      await _pasta.create(recursive: true);
      final destino = _arquivo(chave), rascunho = File('${destino.path}.tmp');
      await rascunho.writeAsString(jsonEncode({'em': DateTime.now().toUtc().toIso8601String(), 'dados': dados}));
      if (g == _geracao) {
        await rascunho.rename(destino.path); // troca de uma vez: nunca um arquivo cortado
      } else {
        await rascunho.delete();
      }
    } on FileSystemException {
      // sem espaço: o aplicativo continua, só não abre sem internet
    }
  }

  @override
  Future<void> apagarTudo() async {
    _geracao++;
    try {
      if (await _pasta.exists()) await _pasta.delete(recursive: true);
    } on FileSystemException {
      // nada a fazer: o sistema limpa a pasta de cache
    }
  }
}
