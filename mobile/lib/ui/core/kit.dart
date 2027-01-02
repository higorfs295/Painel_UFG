// Componentes do aplicativo, com os nomes e o desenho do kit do site (web/src/components/kit).
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/api.dart';
import '../../data/modelos.dart';
import '../../data/recurso.dart';
import 'ceu.dart';
import 'desenho.dart';
import 'formatos.dart';
import 'icones.g.dart';
import 'tema.dart';

enum Variante { principal, linha, liso, perigo }

class Botao extends StatelessWidget {
  const Botao(
    this.rotulo, {
    super.key,
    required this.aoTocar,
    this.icone,
    this.variante = Variante.principal,
    this.carregando = false,
    this.largo = false,
  });
  final String rotulo;
  final VoidCallback? aoTocar;
  final String? icone;
  final Variante variante;
  final bool carregando, largo;

  @override
  Widget build(BuildContext context) {
    final c = context.cores, parado = aoTocar == null && !carregando;
    final (fundo, tinta, linha) = switch (variante) {
      _ when parado => (c.travaSuave, c.travaTexto, c.travaSuave),
      Variante.principal => (c.destaque, c.sobreDestaque, c.destaque),
      Variante.linha => (c.plano, c.tinta, c.linha),
      Variante.liso => (const Color(0x00000000), c.tinta, null),
      Variante.perigo => (c.perigoTexto, c.plano, c.perigoTexto),
    };
    final forma = chanfro(10, linha: linha);
    return Semantics(
      button: true,
      enabled: !parado && !carregando,
      child: Material(
        color: fundo,
        shape: forma,
        child: InkWell(
          customBorder: forma,
          onTap: carregando ? null : aoTocar,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48, minWidth: 48),
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: variante == Variante.liso ? 12 : 18, vertical: 10),
              child: Row(
                mainAxisSize: largo ? MainAxisSize.max : MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  if (carregando)
                    Padding(
                      padding: const EdgeInsets.only(right: 10),
                      child: Passos(cor: tinta),
                    )
                  else if (icone case final i?)
                    Padding(
                      padding: const EdgeInsets.only(right: 9),
                      child: Icone(i, tamanho: 20, cor: tinta),
                    ),
                  Flexible(
                    child: Text(rotulo, style: context.textos.labelLarge!.copyWith(color: tinta, height: 1.2)),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class BotaoIcone extends StatelessWidget {
  const BotaoIcone(this.icone, {super.key, required this.rotulo, required this.aoTocar, this.cor});
  final String icone, rotulo;
  final VoidCallback? aoTocar;
  final Color? cor;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: rotulo,
    child: InkResponse(
      onTap: aoTocar,
      radius: 26,
      child: SizedBox.square(
        dimension: 48,
        child: Center(child: Icone(icone, cor: cor)),
      ),
    ),
  );
}

/// Três quadradinhos que andam: o "carregando" do site. Parado se o aparelho pede menos movimento.
class Passos extends StatefulWidget {
  const Passos({super.key, this.cor});
  final Color? cor;

  @override
  State<Passos> createState() => _PassosState();
}

class _PassosState extends State<Passos> with SingleTickerProviderStateMixin {
  late final _relogio = AnimationController(vsync: this, duration: const Duration(milliseconds: 900));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.disableAnimationsOf(context) ? _relogio.stop() : _relogio.repeat();
  }

  @override
  void dispose() {
    _relogio.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cor = widget.cor ?? context.cores.destaqueForte;
    return Semantics(
      label: 'Carregando',
      child: AnimatedBuilder(
        animation: _relogio,
        builder: (_, _) => Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (var i = 0; i < 3; i++)
              Container(
                width: 6,
                height: 6,
                margin: const EdgeInsets.only(right: 3),
                color: cor.withValues(alpha: (_relogio.value * 3).floor() == i ? 1 : 0.35),
              ),
          ],
        ),
      ),
    );
  }
}

class Bloco extends StatelessWidget {
  const Bloco({
    super.key,
    this.titulo,
    this.descricao,
    this.acao,
    required this.child,
    this.margem = const EdgeInsets.all(18),
  });
  final String? titulo, descricao;
  final Widget? acao;
  final Widget child;
  final EdgeInsets margem;

  @override
  Widget build(BuildContext context) => Material(
    color: context.cores.plano,
    shape: chanfro(10, linha: context.cores.linha),
    clipBehavior: Clip.antiAlias,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (titulo != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 14, 18, 0),
            child: Row(
              children: [
                Expanded(
                  child: Semantics(header: true, child: Text(titulo!, style: context.textos.titleLarge)),
                ),
                ?acao,
              ],
            ),
          ),
        if (descricao != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 4, 18, 0),
            child: Text(descricao!, style: context.textos.bodySmall),
          ),
        Padding(padding: margem, child: child),
      ],
    ),
  );
}

/// Rótulo em cima, campo, ajuda ou erro embaixo.
class Campo extends StatefulWidget {
  const Campo(
    this.rotulo, {
    super.key,
    required this.controle,
    this.ajuda,
    this.erro,
    this.senha = false,
    this.teclado,
    this.preenche,
    this.acao,
    this.aoEnviar,
    this.aoMudar,
    this.maximo,
    this.linhas = 1,
  });
  final String rotulo;
  final TextEditingController controle;
  final String? ajuda, erro;
  final bool senha;
  final TextInputType? teclado;
  final Iterable<String>? preenche;
  final TextInputAction? acao;
  final VoidCallback? aoEnviar;
  final ValueChanged<String>? aoMudar;
  final int? maximo;
  final int linhas;

  @override
  State<Campo> createState() => _CampoState();
}

class _CampoState extends State<Campo> {
  final _foco = FocusNode();
  bool _visivel = false;

  @override
  void initState() {
    super.initState();
    _foco.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _foco.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.cores, w = widget;
    final email = w.teclado == TextInputType.emailAddress;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MergeSemantics(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(w.rotulo, style: context.textos.labelLarge),
              const SizedBox(height: 6),
              DecoratedBox(
                decoration: ShapeDecoration(
                  color: c.plano,
                  shape: chanfro(
                    10,
                    linha: w.erro != null
                        ? c.perigo
                        : _foco.hasFocus
                        ? c.destaqueTexto
                        : c.linha,
                    espessura: _foco.hasFocus ? 2.5 : 1.5,
                  ),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: w.controle,
                        focusNode: _foco,
                        obscureText: w.senha && !_visivel,
                        keyboardType: w.teclado,
                        textInputAction: w.acao,
                        autofillHints: w.preenche,
                        // senha e e-mail não vão para o dicionário do teclado
                        autocorrect: !w.senha && !email,
                        enableSuggestions: !w.senha && !email,
                        textCapitalization: w.senha || email ? TextCapitalization.none : TextCapitalization.sentences,
                        maxLines: w.linhas,
                        inputFormatters: [if (w.maximo case final m?) LengthLimitingTextInputFormatter(m)],
                        onChanged: w.aoMudar,
                        onSubmitted: w.aoEnviar == null ? null : (_) => w.aoEnviar!(),
                        style: context.textos.bodyLarge,
                        decoration: const InputDecoration(
                          border: InputBorder.none,
                          isDense: true,
                          contentPadding: EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (w.senha)
          Align(
            alignment: Alignment.centerRight,
            child: Botao(
              _visivel ? 'Esconder senha' : 'Mostrar senha',
              variante: Variante.liso,
              icone: _visivel ? Icones.olhoFechado : Icones.olho,
              aoTocar: () => setState(() => _visivel = !_visivel),
            ),
          ),
        if (w.erro ?? w.ajuda case final t?)
          Padding(
            padding: const EdgeInsets.only(top: 5),
            child: Text(t, style: context.textos.bodySmall!.copyWith(color: w.erro == null ? null : c.perigoTexto)),
          ),
      ],
    );
  }
}

/// Uma escolha entre poucas, como fichas que quebram de linha.
class Escolha<T> extends StatelessWidget {
  const Escolha({super.key, required this.valor, required this.opcoes, required this.aoMudar, this.antes});
  final T valor;
  final Map<T, String> opcoes;
  final ValueChanged<T>? aoMudar;
  final Widget? Function(T)? antes;

  @override
  Widget build(BuildContext context) {
    final c = context.cores;
    return Wrap(
      spacing: 8,
      runSpacing: 8,
      children: [
        for (final MapEntry(key: v, value: rotulo) in opcoes.entries)
          Semantics(
            button: true,
            selected: v == valor,
            child: Material(
              color: v == valor ? c.destaque : c.plano,
              shape: chanfro(8, linha: v == valor ? c.destaque : c.linha),
              child: InkWell(
                customBorder: chanfro(8),
                onTap: aoMudar == null ? null : () => aoMudar!(v),
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 48),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (antes?.call(v) case final a?) Padding(padding: const EdgeInsets.only(right: 8), child: a),
                        Flexible(
                          child: Text(
                            rotulo,
                            style: context.textos.labelLarge!.copyWith(
                              fontSize: 15,
                              color: v == valor ? c.sobreDestaque : c.tinta,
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
    );
  }
}

/// A situação em miniatura: a janela do prédio vista de frente.
class Janelinha extends StatelessWidget {
  const Janelinha(this.s, {super.key, this.altura = 20});
  final Situacao s;
  final double altura;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CustomPaint(size: Size(altura * 14 / 16, altura), painter: _PintorDeJanelinha(s, context.cores)),
  );
}

class _PintorDeJanelinha extends CustomPainter {
  const _PintorDeJanelinha(this.s, this.c);
  final Situacao s;
  final Paleta c;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.height / 16);
    void r(double x, double y, double w, double h, Color cor) =>
        canvas.drawRect(Rect.fromLTWH(x, y, w, h), Paint()..color = cor);
    r(0, 0, 14, 16, c.linha);
    r(2, 2, 10, 12, switch (s) {
      Situacao.aprovada => c.janLuz,
      Situacao.cursando => c.janCursando,
      Situacao.simulada => c.janSimulada,
      Situacao.disponivel => c.plano,
      Situacao.co => c.co,
      Situacao.bloqueada => c.janFechada,
    });
    switch (s) {
      case Situacao.aprovada:
        r(2, 2, 10, 3, c.janLuz2);
      case Situacao.cursando:
        r(2, 8, 10, 6, c.plano);
      case Situacao.simulada:
        for (final (x, y) in [(4.0, 4.0), (8.0, 4.0), (4.0, 10.0), (8.0, 10.0), (6.0, 7.0)]) {
          r(x, y, 2, 2, c.janPonto);
        }
      case Situacao.co:
        r(6, 2, 2, 12, c.plano);
      case Situacao.bloqueada:
        for (final y in [4.0, 8.0, 12.0]) {
          r(2, y, 10, 2, c.janRipa);
        }
      case Situacao.disponivel:
        break;
    }
  }

  @override
  bool shouldRepaint(_PintorDeJanelinha antes) => antes.s != s || antes.c != c;
}

/// Barra com o nome e o valor escritos: a composição nunca é identificada só pela cor.
class Medidor extends StatelessWidget {
  const Medidor(this.comp, {super.key});
  final Composicao comp;

  @override
  Widget build(BuildContext context) {
    final c = context.cores;
    final cor = switch (comp.chave) {
      'NC' => c.serieNc,
      'NEO' => c.serieNeo,
      'OPT' => c.serieOpt,
      'NL' => c.serieNl,
      _ => c.serieAc,
    };
    return MergeSemantics(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.end,
            spacing: 12,
            children: [
              Text(comp.rotulo),
              Text('${inteiro(comp.horas)} de ${inteiro(comp.exigidas)} h', style: context.textos.labelMedium),
            ],
          ),
          const SizedBox(height: 6),
          Container(
            height: 12,
            decoration: BoxDecoration(
              color: c.plano2,
              border: Border.all(color: c.linha, width: 1.5),
            ),
            alignment: Alignment.centerLeft,
            child: FractionallySizedBox(
              widthFactor: (comp.pct / 100).clamp(0, 1),
              heightFactor: 1,
              child: ColoredBox(color: cor),
            ),
          ),
        ],
      ),
    );
  }
}

class Etiqueta extends StatelessWidget {
  const Etiqueta(this.texto, {super.key, required this.fundo, required this.cor, this.icone});
  final String texto;
  final Color fundo, cor;
  final String? icone;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: ShapeDecoration(color: fundo, shape: chanfro(5)),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icone case final i?)
            Padding(
              padding: const EdgeInsets.only(right: 5),
              child: Icone(i, tamanho: 15, cor: cor),
            ),
          Flexible(
            child: Text(texto, style: context.textos.labelMedium!.copyWith(color: cor)),
          ),
        ],
      ),
    ),
  );
}

class Falha extends StatelessWidget {
  const Falha(this.texto, {super.key, this.tentar});
  final String texto;
  final VoidCallback? tentar;

  @override
  Widget build(BuildContext context) {
    final c = context.cores;
    return Semantics(
      liveRegion: true,
      child: ColoredBox(
        color: c.perigoSuave,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icone(Icones.alerta, tamanho: 20, cor: c.perigoTexto),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(texto, style: TextStyle(color: c.perigoTexto)),
                  ),
                ],
              ),
              if (tentar != null)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Botao('Tentar de novo', variante: Variante.linha, icone: Icones.recarregar, aoTocar: tentar),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class Vazio extends StatelessWidget {
  const Vazio(this.titulo, {super.key, this.texto, this.acao});
  final String titulo;
  final String? texto;
  final Widget? acao;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 18),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(titulo, style: context.textos.titleMedium),
        if (texto != null)
          Padding(
            padding: const EdgeInsets.only(top: 4),
            child: Text(texto!, style: TextStyle(color: context.cores.tinta2)),
          ),
        if (acao != null) Padding(padding: const EdgeInsets.only(top: 14), child: acao),
      ],
    ),
  );
}

/// Mostra o valor de um [Recurso], ou o que está acontecendo com ele.
class Carga<T> extends StatelessWidget {
  const Carga(this.recurso, {super.key, required this.oQue, required this.pronto});
  final Recurso<T> recurso;

  /// "carregar a agenda": completa "Não deu para ...".
  final String oQue;
  final Widget Function(T) pronto;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: recurso,
    builder: (_, _) => switch (recurso) {
      Recurso(:final valor?) => pronto(valor),
      Recurso(:final erro?) when !recurso.carregando => Falha(explicar(erro, oQue), tentar: recurso.carregar),
      _ => const Padding(
        padding: EdgeInsets.symmetric(vertical: 40),
        child: Center(child: Passos()),
      ),
    },
  );
}

/// Aviso de que a tela mostra a cópia do aparelho, e de quando ela é.
class FaixaDeCopia extends StatelessWidget {
  const FaixaDeCopia(this.recursos, {super.key});
  final List<Recurso<Object?>> recursos;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge(recursos),
    builder: (context, _) {
      final c = context.cores;
      final copias = [
        for (final r in recursos)
          if (r.copiaDe != null && r.erro != null) r.copiaDe!.toLocal(),
      ]..sort();
      if (copias.isEmpty) return const SizedBox.shrink();
      final d = copias.first;
      return Semantics(
        liveRegion: true,
        child: ColoredBox(
          color: c.avisoSuave,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
            child: Row(
              children: [
                Icone(Icones.globo, tamanho: 20, cor: c.avisoTexto),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Sem conexão com o servidor. Estes dados são de ${diasAte(d) == 0 ? 'hoje' : dia(d)}, ${hora(d)}.',
                    style: context.textos.bodySmall!.copyWith(color: c.avisoTexto),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}

/// Uma tela: a cena com o título, a faixa de cópia e o conteúdo, com puxar para atualizar.
class Pagina extends StatelessWidget {
  const Pagina({
    super.key,
    required this.nome,
    required this.cena,
    required this.filhos,
    required this.aoAtualizar,
    this.recursos = const [],
  });

  /// Semente da serra: cada tela tem a sua.
  final String nome;
  final Widget cena;
  final List<Widget> filhos;
  final Future<void> Function() aoAtualizar;
  final List<Recurso<Object?>> recursos;

  @override
  Widget build(BuildContext context) => RefreshIndicator(
    onRefresh: aoAtualizar,
    color: context.cores.destaqueTexto,
    backgroundColor: context.cores.plano,
    child: ListView(
      padding: EdgeInsets.zero,
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        Ceu(
          nome: nome,
          child: Padding(
            padding: EdgeInsets.only(top: MediaQuery.paddingOf(context).top),
            child: cena,
          ),
        ),
        FaixaDeCopia(recursos),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 18, 16, 28),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (i, f) in filhos.indexed) ...[if (i > 0) const SizedBox(height: 18), f],
            ],
          ),
        ),
      ],
    ),
  );
}

/// Título da tela sobre o céu, com a peça do lugar à direita. Com letra grande em tela estreita, a
/// peça desce: lado a lado, as palavras quebrariam no meio.
class Cena extends StatelessWidget {
  const Cena(this.titulo, {super.key, required this.peca, this.descricao});
  final String titulo;
  final String? descricao;
  final Peca peca;

  static const _altura = 128.0;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, area) {
      final sobra = area.maxWidth - 32 - _altura * peca.largura / peca.altura;
      final textos = Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Semantics(
            header: true,
            child: Text(
              titulo,
              style: context.textos.headlineLarge!.copyWith(color: DefaultTextStyle.of(context).style.color),
            ),
          ),
          if (descricao != null) Padding(padding: const EdgeInsets.only(top: 6), child: Text(descricao!)),
        ],
      );
      final desenho = DesenhoDaPeca(peca, altura: _altura);
      return Padding(
        padding: const EdgeInsets.fromLTRB(20, 20, 12, 10),
        child: sobra >= MediaQuery.textScalerOf(context).scale(175)
            ? Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: Padding(padding: const EdgeInsets.only(bottom: 26), child: textos),
                  ),
                  desenho,
                ],
              )
            : Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  textos,
                  Align(alignment: Alignment.centerRight, child: desenho),
                ],
              ),
      );
    },
  );
}

/// Folha que sobe de baixo, com título e fechar. Devolve o que a folha passar ao fechar.
Future<T?> abrirFolha<T>(BuildContext context, {required String titulo, required WidgetBuilder corpo}) =>
    showModalBottomSheet<T>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (context) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 14, 8, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 9),
                      child: Semantics(header: true, child: Text(titulo, style: context.textos.headlineMedium)),
                    ),
                  ),
                  BotaoIcone(Icones.fechar, rotulo: 'Fechar', aoTocar: () => Navigator.pop(context)),
                ],
              ),
              Padding(
                padding: const EdgeInsets.only(right: 12, top: 8),
                child: Builder(builder: corpo),
              ),
            ],
          ),
        ),
      ),
    );

void avisar(BuildContext context, String texto) => ScaffoldMessenger.of(context)
  ..hideCurrentSnackBar()
  ..showSnackBar(SnackBar(content: Text(texto)));

/// Faz a ação e conta se não deu. Devolve se deu certo.
Future<bool> tentar(BuildContext context, String acao, Future<void> Function() fazer) async {
  final balcao = ScaffoldMessenger.of(context);
  try {
    await fazer();
    return true;
  } on SessaoEncerrada {
    return false; // a tela de entrada já explica
  } catch (e) {
    balcao
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(explicar(e, acao))));
    return false;
  }
}

extension TextosDoContexto on BuildContext {
  TextTheme get textos => Theme.of(this).textTheme;
}
