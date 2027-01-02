// O céu do site (web/src/components/arte/pintar-ceu.ts) em Dart: baixa resolução, pontilhado
// ordenado com a matriz de Bayer 8x8, hora local → fase do dia, e a serra sorteada pelo nome da
// página, sempre a mesma. Aqui ele é pintado uma vez e guardado: nada se move, para poupar bateria.
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import 'tema.dart';

enum Fase { amanhecer, dia, entardecer, noite }

Fase faseDaHora(double h) => switch (h) {
  >= 5 && < 7.5 => Fase.amanhecer,
  >= 7.5 && < 16.5 => Fase.dia,
  >= 16.5 && < 18.75 => Fase.entardecer,
  _ => Fase.noite,
};

class _Ceu {
  const _Ceu(this.cores, this.longe, this.perto, this.chao, this.chao2, this.nuvem, this.astro, this.tinta);
  final List<int> cores;
  final int longe, perto, chao, chao2, astro, tinta;
  final int? nuvem;
}

const _escura = 0xFF01172F, _clara = 0xFFE8EEF6;
const _claro = {
  Fase.amanhecer: _Ceu(
    [0xFFA9C4EA, 0xFFCBC7EC, 0xFFEFC9DA, 0xFFFBD3BE, 0xFFFEE6BE],
    0xFFB9B4D3,
    0xFF7FA596,
    0xFFCDD6DD,
    0xFFB9C5CF,
    0xFFFFF3EA,
    0xFFFFF2CF,
    _escura,
  ),
  Fase.dia: _Ceu(
    [0xFF86C7EC, 0xFFA2D6F1, 0xFFBFE3F5, 0xFFDAF0F7, 0xFFEEF8F4],
    0xFF9DC4CD,
    0xFF6AA587,
    0xFFCDD6DD,
    0xFFB9C5CF,
    0xFFFFFFFF,
    0xFFFFF6D8,
    _escura,
  ),
  Fase.entardecer: _Ceu(
    [0xFF93A9E0, 0xFFC5A6DA, 0xFFF1A5AB, 0xFFF9B080, 0xFFFDCF7A],
    0xFFC58FA6,
    0xFF8D8F86,
    0xFFD3CFCF,
    0xFFBDB9BF,
    0xFFFFD9C9,
    0xFFFFF0B8,
    _escura,
  ),
  Fase.noite: _Ceu(
    [0xFF04142B, 0xFF0A2444, 0xFF133259, 0xFF1F4473, 0xFF2F5A8E],
    0xFF17395F,
    0xFF0C2C44,
    0xFF1B3350,
    0xFF142A45,
    null,
    0xFFF3DEB6,
    _clara,
  ),
};
const _escuro = {
  Fase.amanhecer: _Ceu(
    [0xFF071833, 0xFF1A2650, 0xFF372F62, 0xFF5F3A68, 0xFF874861],
    0xFF33305C,
    0xFF17304A,
    0xFF0F2B4B,
    0xFF0A2140,
    0xFF574575,
    0xFFFFD9A0,
    _clara,
  ),
  Fase.dia: _Ceu(
    [0xFF041A35, 0xFF0A2A52, 0xFF113D6C, 0xFF194F81, 0xFF236194],
    0xFF164468,
    0xFF0F3A4E,
    0xFF0F2B4B,
    0xFF0A2140,
    0xFF2C6292,
    0xFFDFEEFC,
    _clara,
  ),
  Fase.entardecer: _Ceu(
    [0xFF0A1533, 0xFF241F4D, 0xFF472959, 0xFF743856, 0xFF984A45],
    0xFF432A55,
    0xFF1F2C45,
    0xFF0F2B4B,
    0xFF0A2140,
    0xFF6D4166,
    0xFFFFCF7D,
    _clara,
  ),
  Fase.noite: _Ceu(
    [0xFF010B1A, 0xFF04142B, 0xFF071F3D, 0xFF0B2A50, 0xFF123764],
    0xFF0D2C4F,
    0xFF08233A,
    0xFF0F2B4B,
    0xFF0A2140,
    null,
    0xFFF3DEB6,
    _clara,
  ),
};

const _bayer = [
  0,
  32,
  8,
  40,
  2,
  34,
  10,
  42,
  48,
  16,
  56,
  24,
  50,
  18,
  58,
  26,
  12,
  44,
  4,
  36,
  14,
  46,
  6,
  38,
  60,
  28,
  52,
  20,
  62,
  30,
  54,
  22, //
  3,
  35,
  11,
  43,
  1,
  33,
  9,
  41,
  51,
  19,
  59,
  27,
  49,
  17,
  57,
  25,
  15,
  47,
  7,
  39,
  13,
  45,
  5,
  37,
  63,
  31,
  55,
  23,
  61,
  29,
  53,
  21,
];

int _semente(String s) => s.codeUnits.fold(2166136261, (h, c) => ((h ^ c) * 16777619) & 0xFFFFFFFF);

/// Gerador determinístico (mulberry32), o mesmo do site.
double Function() _sorteio(int s) {
  var a = s;
  return () {
    a = (a + 0x6D2B79F5) & 0xFFFFFFFF;
    var t = ((a ^ (a >> 15)) * (1 | a)) & 0xFFFFFFFF;
    t = ((t + (((t ^ (t >> 7)) * (61 | t)) & 0xFFFFFFFF)) & 0xFFFFFFFF) ^ t;
    return (t ^ (t >> 14)) / 4294967296;
  };
}

Uint32List _pintar(int w, int h, _Ceu p, Fase fase, double hora, String nome, double calmo, double chao) {
  final px = Uint32List(w * h);
  final chaoY = (h * chao).round();
  double limiar(int x, int y) => (_bayer[(y & 7) * 8 + (x & 7)] + 0.5) / 64;
  void por(int x, int y, int cor) => px[y * w + x] = cor;

  for (var y = 0; y < h; y++) {
    final v = min(0.999, y / chaoY) * (p.cores.length - 1), i = v.floor();
    for (var x = 0; x < w; x++) {
      por(x, y, p.cores[v - i > limiar(x, y) ? min(i + 1, p.cores.length - 1) : i]);
    }
  }
  final r = _sorteio(_semente(nome));

  if (fase == Fase.noite) {
    for (var i = 0; i < w * h / 260; i++) {
      final x = (r() * w).floor(), y = (r() * chaoY * 0.75).floor(), brilho = r();
      por(x, y, brilho > 0.6 && x >= calmo * w ? p.astro : p.cores.last);
    }
  }

  // sol ou lua num arco: nasce à esquerda e se põe à direita, sempre fora da área do texto, que à
  // noite é claro como a lua
  final t = (fase == Fase.noite ? ((hora + 24 - 18.75) % 24) / 10.25 : (hora - 5) / 13.75).clamp(0.0, 1.0);
  final ax = (w * (calmo + (1 - calmo) * (0.2 + 0.65 * t))).round();
  final ay = (chaoY * (0.78 - 0.56 * sin(pi * t))).round();
  final raio = (h * 0.07).round().clamp(4, 9);
  for (var y = max(0, ay - raio * 2); y < min(chaoY, ay + raio * 2); y++) {
    for (var x = max(0, ax - raio * 2); x < min(w, ax + raio * 2); x++) {
      final d = sqrt(pow(x - ax, 2) + pow(y - ay, 2)) / raio;
      final mordida =
          fase == Fase.noite && sqrt(pow(x - ax - raio * 0.55, 2) + pow(y - ay - raio * 0.3, 2)) < raio * 0.85;
      if (d <= 1 ? !mordida : d <= 2 && (2 - d) * 0.35 > limiar(x, y)) por(x, y, p.astro);
    }
  }

  if (p.nuvem case final nuvem?) {
    for (var n = 0; n < max(2, (w / 70).round()); n++) {
      final tam = 5 + r() * 9, base = (chaoY * (0.14 + r() * 0.42)).round();
      final cx = r() * (w + tam * 8) - tam * 4;
      final bolhas = [
        for (var i = 0; i < 5; i++)
          (
            x: cx + (i - 2) * tam * (0.7 + r() * 0.25),
            y: base - r() * tam * 0.35,
            r: tam * (0.45 + r() * 0.45) * (i == 0 || i == 4 ? 0.65 : 1),
          ),
      ];
      for (var y = max(0, (base - tam * 1.6).floor()); y <= min(chaoY - 1, base + 1); y++) {
        for (var x = max(0, (cx - tam * 3).floor()); x < min(w.toDouble(), cx + tam * 3); x++) {
          final dentro = bolhas.fold(0.0, (m, b) => max(m, 1 - sqrt(pow(x - b.x, 2) + pow((y - b.y) * 1.25, 2)) / b.r));
          if (dentro > 0 && dentro * 3.2 + (base - y) / (tam * 3) > limiar(x, y)) por(x, y, nuvem);
        }
      }
    }
  }

  // serra ao longe, mata perto e o piso
  double Function(int) relevo(List<double> ondas) {
    final f = [for (final o in ondas) (k: 2 * pi / o, p: r() * 7, a: 0.6 + r() * 0.4)];
    final total = f.fold(0.0, (s, o) => s + o.a);
    return (x) => f.fold(0.0, (s, o) => s + o.a * sin(x * o.k + o.p)) / total;
  }

  final s1 = relevo([w * 0.9, w * 0.41, 37]), s2 = relevo([w * 0.6, 23, 9]);
  final copas = [for (var i = 0; i < w ~/ 9; i++) (x: r() * w, r: 2 + r() * h * 0.045)];
  for (var x = 0; x < w; x++) {
    final y1 = (chaoY - h * (0.13 + 0.06 * s1(x))).round();
    var y2 = chaoY - h * (0.035 + 0.015 * s2(x));
    for (final c in copas) {
      final d = (x - c.x).abs();
      if (d < c.r) y2 = min(y2, chaoY - h * 0.03 - sqrt(c.r * c.r - d * d) * 0.9);
    }
    for (var y = max(0, y1); y < chaoY; y++) {
      if (y >= y2.round()) {
        por(x, y, p.perto);
      } else if ((y - y1 + 1) / 3 > limiar(x, y)) {
        por(x, y, p.longe);
      }
    }
    for (var y = chaoY; y < h; y++) {
      por(x, y, (y - chaoY) / max(1, h - chaoY) > limiar(x, y) ? p.chao2 : p.chao);
    }
  }
  return px;
}

/// Pontos da mesma cor vão num desenho só: são poucas cores, então são poucas chamadas.
ui.Image _imagem(Uint32List px, int w, int h) {
  final porCor = <int, List<double>>{};
  for (var i = 0; i < px.length; i++) {
    (porCor[px[i]] ??= [])
      ..add(i % w + 0.5)
      ..add(i ~/ w + 0.5);
  }
  final gravador = ui.PictureRecorder(), tela = Canvas(gravador);
  porCor.forEach((cor, pontos) {
    final tinta = Paint()
      ..color = Color(cor)
      ..strokeWidth = 1
      ..isAntiAlias = false;
    tela.drawRawPoints(ui.PointMode.points, Float32List.fromList(pontos), tinta);
  });
  final quadro = gravador.endRecording();
  final img = quadro.toImageSync(w, h);
  quadro.dispose();
  return img;
}

/// Trocado só nos testes: a hora decide o céu.
@visibleForTesting
DateTime Function() relogioDoCeu = DateTime.now;

/// Céu com o conteúdo por cima. A cor do texto do conteúdo é a que tem contraste com aquele céu.
class Ceu extends StatefulWidget {
  const Ceu({super.key, required this.nome, required this.child, this.calmo = 0.6, this.chao = 0.86});
  final String nome;
  final Widget child;

  /// Fração da largura, à esquerda, onde há texto e as estrelas ficam apagadas.
  final double calmo;

  /// Fração da altura em que o chão começa.
  final double chao;

  @override
  State<Ceu> createState() => _CeuState();
}

class _CeuState extends State<Ceu> {
  ui.Image? _img;
  Object? _chave;

  ui.Image _para(Size s, bool escuro, Fase fase, double hora) {
    final w = max(8, (s.width / 3).ceil()), h = max(8, (s.height / 3).ceil());
    final chave = (w, h, escuro, fase, hora.floor(), widget.nome, widget.chao);
    if (_img == null || chave != _chave) {
      _img?.dispose();
      _img = _imagem(
        _pintar(w, h, (escuro ? _escuro : _claro)[fase]!, fase, hora, widget.nome, widget.calmo, widget.chao),
        w,
        h,
      );
      _chave = chave;
    }
    return _img!;
  }

  @override
  void dispose() {
    _img?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final agora = relogioDoCeu(),
        hora = agora.hour + agora.minute / 60,
        fase = faseDaHora(hora),
        escuro = context.escuro;
    final tinta = Color((escuro ? _escuro : _claro)[fase]!.tinta);
    return CustomPaint(
      painter: _PintorDeCeu((s) => _para(s, escuro, fase, hora), (escuro, fase, hora.floor(), widget.nome)),
      child: DefaultTextStyle.merge(
        style: TextStyle(color: tinta),
        child: widget.child,
      ),
    );
  }
}

class _PintorDeCeu extends CustomPainter {
  const _PintorDeCeu(this.imagem, this.chave);
  final ui.Image Function(Size) imagem;
  final Object chave;

  @override
  void paint(Canvas canvas, Size size) {
    final i = imagem(size);
    canvas.drawImageRect(
      i,
      Offset.zero & Size(i.width.toDouble(), i.height.toDouble()),
      Offset.zero & size,
      Paint()..filterQuality = FilterQuality.none,
    );
  }

  @override
  bool shouldRepaint(_PintorDeCeu antes) => antes.chave != chave;
}
