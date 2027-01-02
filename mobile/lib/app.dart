import 'package:material_ui/material_ui.dart';

import 'config.dart';
import 'data/painel.dart';
import 'data/sessao.dart';
import 'ui/core/kit.dart';
import 'ui/core/tema.dart';
import 'ui/telas/casca.dart';
import 'ui/telas/entrada.dart';

class AppDoPainel extends StatefulWidget {
  const AppDoPainel({super.key, required this.sessao});
  final Sessao sessao;

  @override
  State<AppDoPainel> createState() => _AppDoPainelState();
}

class _AppDoPainelState extends State<AppDoPainel> {
  Painel? _painel;
  String? _dono;

  Sessao get sessao => widget.sessao;

  @override
  void initState() {
    super.initState();
    sessao.addListener(_aoMudar);
    _aoMudar();
  }

  /// O painel vive tanto quanto a sessão da pessoa: outra conta começa do zero.
  void _aoMudar() {
    final id = sessao.estado == EstadoDaSessao.dentro ? sessao.usuario?.id : null;
    if (id != _dono) {
      final velho = _painel;
      _dono = id;
      _painel = id == null ? null : (Painel(sessao.api, sessao.guardado)..iniciar().ignore());
      // depois do quadro: as telas antigas ainda escutam o painel velho neste
      if (velho != null) WidgetsBinding.instance.addPostFrameCallback((_) => velho.dispose());
    }
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    sessao.removeListener(_aoMudar);
    _painel?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final u = sessao.usuario, destaque = u?.destaque ?? 'orange';
    return MaterialApp(
      title: nomeDoApp,
      debugShowCheckedModeBanner: false,
      theme: temaDe(Brightness.light, destaque),
      darkTheme: temaDe(Brightness.dark, destaque),
      themeMode: switch (u?.tema) {
        'light' => ThemeMode.light,
        'dark' => ThemeMode.dark,
        _ => ThemeMode.system,
      },
      locale: const Locale('pt', 'BR'),
      supportedLocales: const [Locale('pt', 'BR')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      // as folhas e janelas abrem acima das telas, então as cores entram aqui
      builder: (context, filho) => Cores(paleta: paletaDe(Theme.of(context).brightness, destaque), child: filho!),
      home: switch (sessao.estado) {
        EstadoDaSessao.dentro => Casca(key: ValueKey(_dono), sessao: sessao, painel: _painel!),
        EstadoDaSessao.fora => Entrada(sessao: sessao),
        EstadoDaSessao.abrindo => const Scaffold(body: Center(child: Passos())),
        EstadoDaSessao.semServidor => Scaffold(
          body: Center(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Falha(
                'O servidor não respondeu. Sua conta continua aberta neste aparelho.',
                tentar: () => sessao.iniciar(temToken: true),
              ),
            ),
          ),
        ),
      },
    );
  }
}

/// Erro de quem gerou o aplicativo, não de quem usa: aparece na hora, com o motivo.
class SemEndereco extends StatelessWidget {
  const SemEndereco(this.motivo, {super.key});
  final String motivo;

  @override
  Widget build(BuildContext context) => MaterialApp(
    theme: temaDe(Brightness.light, 'orange'),
    builder: (_, filho) => Cores(paleta: paletaDe(Brightness.light, 'orange'), child: filho!),
    home: Scaffold(
      body: Center(
        child: Padding(padding: const EdgeInsets.all(20), child: Falha(motivo)),
      ),
    ),
  );
}
