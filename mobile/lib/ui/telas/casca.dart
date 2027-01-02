import 'package:material_ui/material_ui.dart';

import '../../data/painel.dart';
import '../../data/sessao.dart';
import '../core/desenho.dart';
import '../core/icones.g.dart';
import '../core/kit.dart';
import '../core/tema.dart';
import 'agenda.dart';
import 'avisos.dart';
import 'conta.dart';
import 'curso.dart';
import 'disciplinas.dart';
import 'inicio.dart';

/// As cinco telas e a barra de baixo.
class Casca extends StatefulWidget {
  const Casca({super.key, required this.sessao, required this.painel});
  final Sessao sessao;
  final Painel painel;

  @override
  State<Casca> createState() => _CascaState();
}

class _CascaState extends State<Casca> with WidgetsBindingObserver {
  int _tela = 0;
  DateTime _visto = DateTime.now();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  /// Voltou depois de um tempo: os dados podem ter mudado pelo site.
  @override
  void didChangeAppLifecycleState(AppLifecycleState estado) {
    if (estado == AppLifecycleState.paused) _visto = DateTime.now();
    if (estado == AppLifecycleState.resumed && DateTime.now().difference(_visto).inMinutes >= 5) {
      widget.painel.recarregar().ignore();
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.painel, s = widget.sessao;
    return ListenableBuilder(
      listenable: p,
      builder: (context, _) {
        final semCurso = p.matriculas.valor != null && p.matricula == null;
        final telas = <Widget>[
          semCurso ? EscolherCurso(painel: p) : Inicio(painel: p, sessao: s, irPara: (i) => setState(() => _tela = i)),
          semCurso ? EscolherCurso(painel: p) : Disciplinas(painel: p),
          semCurso ? EscolherCurso(painel: p) : Agenda(painel: p),
          Avisos(painel: p),
          Conta(painel: p, sessao: s),
        ];
        return PopScope(
          // o botão de voltar do Android leva ao início antes de sair
          canPop: _tela == 0,
          onPopInvokedWithResult: (saiu, _) {
            if (!saiu) setState(() => _tela = 0);
          },
          child: Scaffold(
            body: IndexedStack(index: _tela, children: telas),
            // cinco nomes lado a lado: daqui para cima a letra não cabe, e o ícone e o leitor de tela dão conta
            bottomNavigationBar: MediaQuery.withClampedTextScaling(
              maxScaleFactor: 1.15,
              child: _Barra(tela: _tela, aoMudar: (i) => setState(() => _tela = i)),
            ),
          ),
        );
      },
    );
  }
}

class _Barra extends StatelessWidget {
  const _Barra({required this.tela, required this.aoMudar});
  final int tela;
  final ValueChanged<int> aoMudar;

  static const _itens = [
    (Icones.predio, 'Início'),
    (Icones.livro, 'Disciplinas'),
    (Icones.prancheta, 'Agenda'),
    (Icones.megafone, 'Avisos'),
    (Icones.cracha, 'Conta'),
  ];

  @override
  Widget build(BuildContext context) {
    final c = context.cores;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: c.plano,
        border: Border(top: BorderSide(color: c.linha, width: 1.5)),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(6, 6, 6, 4),
          child: Row(
            children: [
              for (final (i, (icone, rotulo)) in _itens.indexed)
                Expanded(
                  child: Semantics(
                    button: true,
                    selected: i == tela,
                    child: Material(
                      color: i == tela ? c.destaque : c.plano,
                      shape: chanfro(8),
                      child: InkWell(
                        customBorder: chanfro(8),
                        onTap: () => aoMudar(i),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icone(icone, cor: i == tela ? c.sobreDestaque : c.tinta2),
                              const SizedBox(height: 3),
                              // cinco itens lado a lado: o nome encolhe em vez de quebrar
                              FittedBox(
                                child: Text(
                                  rotulo,
                                  style: context.textos.labelSmall!.copyWith(
                                    color: i == tela ? c.sobreDestaque : c.tinta2,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
