// Desenho vetorial do projeto: os ícones de pixel e as peças isométricas do site. Os caminhos só
// têm linha reta (M, L implícito, H, V, Z), então um leitor pequeno dispensa biblioteca de SVG.
import 'package:flutter/widgets.dart';

import 'tema.dart';

/// Uma face ou um fio de uma peça: qual tinta da paleta e por onde passa.
class Traco {
  const Traco(this.tinta, this.caminho, [this.espessura]);
  final int tinta;
  final String caminho;

  /// Nulo = preenchido.
  final double? espessura;
}

class Peca {
  const Peca(this.x, this.y, this.largura, this.altura, this.tracos);
  final double x, y, largura, altura;
  final List<Traco> tracos;
}

final _lidos = <String, Path>{};
final _ficha = RegExp(r'[A-Za-z]|-?\d*\.?\d+');

/// Lê um caminho de SVG feito só de retas. Guarda o resultado: os caminhos são constantes.
Path lerCaminho(String d) => _lidos.putIfAbsent(d, () {
  final p = Path();
  final fichas = [for (final m in _ficha.allMatches(d)) m[0]!];
  var i = 0, comando = '';
  var x = 0.0, y = 0.0, inicioX = 0.0, inicioY = 0.0;
  double numero() => double.parse(fichas[i++]);
  while (i < fichas.length) {
    final c = fichas[i].codeUnitAt(0);
    final letra = c >= 65;
    if (letra) comando = fichas[i++];
    switch (comando) {
      case 'M' || 'm':
        final rel = comando == 'm';
        x = (rel ? x : 0) + numero();
        y = (rel ? y : 0) + numero();
        p.moveTo(inicioX = x, inicioY = y);
        comando = rel ? 'l' : 'L'; // os pares seguintes são retas
      case 'L' || 'l':
        final rel = comando == 'l';
        x = (rel ? x : 0) + numero();
        y = (rel ? y : 0) + numero();
        p.lineTo(x, y);
      case 'H' || 'h':
        x = (comando == 'h' ? x : 0) + numero();
        p.lineTo(x, y);
      case 'V' || 'v':
        y = (comando == 'v' ? y : 0) + numero();
        p.lineTo(x, y);
      case 'Z' || 'z':
        p.close();
        x = inicioX;
        y = inicioY;
      default:
        throw FormatException('caminho com comando não previsto', d);
    }
  }
  return p;
});

class Icone extends StatelessWidget {
  const Icone(this.caminho, {super.key, this.tamanho = 24, this.cor});
  final String caminho;
  final double tamanho;
  final Color? cor;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CustomPaint(
      size: Size.square(tamanho),
      painter: _PintorDeIcone(caminho, cor ?? DefaultTextStyle.of(context).style.color ?? context.cores.tinta),
    ),
  );
}

class _PintorDeIcone extends CustomPainter {
  const _PintorDeIcone(this.caminho, this.cor);
  final String caminho;
  final Color cor;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 24);
    canvas.drawPath(lerCaminho(caminho), Paint()..color = cor);
  }

  @override
  bool shouldRepaint(_PintorDeIcone antes) => antes.caminho != caminho || antes.cor != cor;
}

class DesenhoDaPeca extends StatelessWidget {
  const DesenhoDaPeca(this.peca, {super.key, required this.altura});
  final Peca peca;
  final double altura;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
    child: CustomPaint(
      size: Size(altura * peca.largura / peca.altura, altura),
      painter: _PintorDePeca(peca, context.cores.materiais),
    ),
  );
}

class _PintorDePeca extends CustomPainter {
  const _PintorDePeca(this.peca, this.tintas);
  final Peca peca;
  final List<Color> tintas;

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..scale(size.height / peca.altura)
      ..translate(-peca.x, -peca.y);
    for (final t in peca.tracos) {
      final tinta = Paint()..color = tintas[t.tinta];
      if (t.espessura case final e?) {
        tinta
          ..style = PaintingStyle.stroke
          ..strokeWidth = e
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round;
      }
      canvas.drawPath(lerCaminho(t.caminho), tinta);
    }
  }

  @override
  bool shouldRepaint(_PintorDePeca antes) => antes.peca != peca || antes.tintas != tintas;
}
