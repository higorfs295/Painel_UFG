import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

/// Sem isto o teste mede o texto com a fonte de teste, mais larga que a real.
Future<void> testExecutable(FutureOr<void> Function() testes) async {
  TestWidgetsFlutterBinding.ensureInitialized();
  for (final (familia, arquivos) in [
    ('Chakra Petch', ['ChakraPetch-500', 'ChakraPetch-600']),
    ('Atkinson Hyperlegible Next', ['Atkinson-400', 'Atkinson-600', 'Atkinson-700']),
  ]) {
    final fonte = FontLoader(familia);
    for (final a in arquivos) {
      fonte.addFont(File('assets/fontes/$a.ttf').readAsBytes().then(ByteData.sublistView));
    }
    await fonte.load();
  }
  await testes();
}
