import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path_provider/path_provider.dart';

import 'app.dart';
import 'config.dart';
import 'data/api.dart';
import 'data/cofre.dart';
import 'data/guardado.dart';
import 'data/sessao.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  LicenseRegistry.addLicense(() async* {
    for (final (nome, arquivo) in [
      ('Chakra Petch', 'chakra-petch'),
      ('Atkinson Hyperlegible Next', 'atkinson-hyperlegible-next'),
      ('pixelarticons', 'pixelarticons'),
    ]) {
      yield LicenseEntryWithLineBreaks([nome], await rootBundle.loadString('assets/licencas/$arquivo.txt'));
    }
  });
  try {
    runApp(AppDoPainel(sessao: await _montar(enderecoDaApi())));
  } on EnderecoInvalido catch (e) {
    runApp(SemEndereco(e.motivo));
  }
}

Future<Sessao> _montar(Uri endereco) async {
  const cofre = CofreDoAparelho();
  await _esquecerInstalacaoAnterior(cofre);
  final guardado = GuardadoEmArquivo(await getApplicationCacheDirectory());
  final sessao = Sessao(Api(endereco, cofre), guardado, aparelho: Platform.isIOS ? 'iPhone ou iPad' : 'Android');
  // sem esperar: a tela abre com a cópia do aparelho enquanto o servidor responde
  final temToken = await cofre.ler() != null;
  sessao.iniciar(temToken: temToken).ignore();
  return sessao;
}

/// No iOS o Keychain sobrevive à desinstalação. Sem isto, quem reinstala (ou compra o aparelho
/// usado) abriria na conta de quem usava antes.
Future<void> _esquecerInstalacaoAnterior(Cofre cofre) async {
  final marca = File('${(await getApplicationSupportDirectory()).path}/instalado');
  if (await marca.exists()) return;
  await cofre.apagar();
  await marca.create(recursive: true);
}
