// O prédio do curso, igual ao do site (web/src/components/arte/predio.tsx): cada janela é uma
// disciplina obrigatória, na ordem da matriz, do térreo para cima. Não representa prédio real.
import 'dart:math';

import 'package:flutter/widgets.dart';

import '../../data/modelos.dart';
import 'tema.dart';

const _u = 15.0, _esq = 5, _dir = 4, _porAndar = _esq + _dir;
const _passo = 1.75, _margem = 0.55, _pilotis = 1.9, _pe = 1.75, _laje = 0.32;
const _l = _margem * 2 + _esq * _passo, _d = _margem * 2 + _dir * _passo;

Offset _p(double x, double y, double z) => Offset((x - y) * _u, (x + y) * _u / 2 - z * _u);
Path _poli(List<Offset> p) => Path()..addPolygon(p, true);

class Predio extends StatelessWidget {
  const Predio({super.key, required this.disciplinas, required this.altura, this.aoTocar});
  final List<Disciplina> disciplinas;
  final double altura;
  final void Function(Disciplina)? aoTocar;

  @override
  Widget build(BuildContext context) {
    final m = _Medidas(disciplinas.length), escala = altura / m.altura;
    final acesas = disciplinas.where((d) => d.situacao == Situacao.aprovada).length;
    return Semantics(
      image: true,
      label:
          'Prédio do curso: $acesas de ${disciplinas.length} janelas acesas, uma por disciplina obrigatória aprovada.',
      child: GestureDetector(
        onTapUp: aoTocar == null
            ? null
            : (t) {
                final alvo = t.localPosition / escala + Offset(m.minX, m.minY);
                for (var i = 0; i < disciplinas.length; i++) {
                  // a área de toque é maior que o vidro: no celular a janela tem poucos pixels
                  if (_vao(i, 0.25).getBounds().inflate(3).contains(alvo) && _vao(i, 0.25).contains(alvo)) {
                    return aoTocar!(disciplinas[i]);
                  }
                }
              },
        child: CustomPaint(
          size: Size(m.largura * escala, altura),
          painter: _Pintor([for (final d in disciplinas) d.situacao], context.cores),
        ),
      ),
    );
  }
}

class _Medidas {
  _Medidas(int n) : andares = max(3, (n / _porAndar).ceil());
  final int andares;
  late final double topo = _pilotis + andares * _pe + 0.5;
  final double minX = -_d * _u - 12, largura = (_l + _d) * _u + 24;
  late final double minY = -(topo + 3.4) * _u;
  late final double altura = (_l + _d) * _u / 2 + 14 - minY;
}

const _w = _passo - 0.45, _h = _pe - _laje - 0.42;

/// Ponto (u, v) da janela [i], em unidades do vidro.
Offset _pt(int i, double u, double v) {
  final z = _pilotis + (i ~/ _porAndar) * _pe + _laje + 0.22, k = i % _porAndar;
  if (k < _esq) return _p(_margem + k * _passo + 0.22 + u, _d, z + v);
  return _p(_l, _d - _margem - (k - _esq + 1) * _passo + 0.22 + _w - u, z + v);
}

Path _ret(int i, double u0, double v0, double u1, double v1) =>
    _poli([_pt(i, u0, v0), _pt(i, u1, v0), _pt(i, u1, v1), _pt(i, u0, v1)]);
Path _vao(int i, [double folga = 0.09]) => _ret(i, -folga, -folga, _w + folga, _h + folga);

class _Pintor extends CustomPainter {
  _Pintor(this.janelas, this.c);
  final List<Situacao> janelas;
  final Paleta c;

  @override
  void paint(Canvas canvas, Size size) {
    final m = _Medidas(janelas.length);
    canvas
      ..scale(size.height / m.altura)
      ..translate(-m.minX, -m.minY);
    void cheio(Path p, Color cor) => canvas.drawPath(p, Paint()..color = cor);
    void fio(Offset a, Offset b, Color cor, double e) => canvas.drawLine(
      a,
      b,
      Paint()
        ..color = cor
        ..strokeWidth = e,
    );
    void solido(double x, double y, double z, double w, double d, double h, (Color, Color, Color) mat) {
      cheio(_poli([_p(x, y, z + h), _p(x + w, y, z + h), _p(x + w, y + d, z + h), _p(x, y + d, z + h)]), mat.$1);
      cheio(_poli([_p(x, y + d, z), _p(x + w, y + d, z), _p(x + w, y + d, z + h), _p(x, y + d, z + h)]), mat.$2);
      cheio(_poli([_p(x + w, y, z), _p(x + w, y + d, z), _p(x + w, y + d, z + h), _p(x + w, y, z + h)]), mat.$3);
    }

    final conc = (c.mConc1, c.mConc2, c.mConc3),
        esc = (c.mEsc1, c.mEsc2, c.mEsc3),
        metal = (c.mMetal1, c.mMetal2, c.mMetal3);
    final topo = m.topo;

    // calçada, térreo recuado e pilotis
    solido(-0.7, -0.7, 0, _l + 1.4, _d + 1.4, 0.22, conc);
    solido(1.1, 1.1, 0.22, _l - 2.2, _d - 2.2, _pilotis, esc);
    cheio(
      _poli([
        _p(_l * 0.42, _d - 1.1, 0.22),
        _p(_l * 0.62, _d - 1.1, 0.22),
        _p(_l * 0.62, _d - 1.1, 1.75),
        _p(_l * 0.42, _d - 1.1, 1.75),
      ]),
      c.mDest1,
    );
    for (final k in [0.1, 0.36, 0.64, 0.9]) {
      solido(_l * k - 0.22, _d - 0.62, 0.22, 0.44, 0.5, _pilotis, conc);
    }
    for (final k in [0.86, 0.5, 0.14]) {
      solido(_l - 0.62, _d * k - 0.22, 0.22, 0.5, 0.44, _pilotis, conc);
    }
    solido(0, 0, _pilotis, _l, _d, topo - _pilotis, conc);
    for (var i = 0; i < m.andares; i++) {
      final z = _pilotis + i * _pe;
      cheio(_poli([_p(0, _d, z), _p(_l, _d, z), _p(_l, _d, z + _laje), _p(0, _d, z + _laje)]), c.mConc1);
      cheio(_poli([_p(_l, 0, z), _p(_l, _d, z), _p(_l, _d, z + _laje), _p(_l, 0, z + _laje)]), c.mConc2);
    }

    for (var i = 0; i < janelas.length; i++) {
      final s = janelas[i];
      cheio(_vao(i), c.janVao);
      cheio(_ret(i, 0, 0, _w, _h), switch (s) {
        Situacao.aprovada => c.janLuz,
        Situacao.cursando => c.janCursando,
        Situacao.simulada => c.janSimulada,
        Situacao.disponivel => c.janVidro,
        Situacao.co => c.janCo,
        Situacao.bloqueada => c.janFechada,
      });
      switch (s) {
        case Situacao.bloqueada:
          for (final k in [0.2, 0.4, 0.6, 0.8]) {
            fio(_pt(i, 0, _h * k), _pt(i, _w, _h * k), c.janRipa, 1.6);
          }
        case Situacao.aprovada:
          cheio(_ret(i, 0, 0, _w, _h * 0.22), c.janLuz2);
        case Situacao.cursando:
          cheio(_ret(i, 0, 0, _w, _h * 0.45), c.janVidro);
        case Situacao.simulada:
          for (final (u, v) in [(0.25, 0.25), (0.75, 0.25), (0.5, 0.5), (0.25, 0.75), (0.75, 0.75)]) {
            cheio(_ret(i, _w * u - 0.1, _h * v - 0.09, _w * u + 0.1, _h * v + 0.09), c.janPonto);
          }
        case Situacao.disponivel || Situacao.co:
          cheio(
            _poli([_pt(i, _w * 0.12, 0), _pt(i, _w * 0.4, 0), _pt(i, _w * 0.86, _h), _pt(i, _w * 0.58, _h)]),
            c.janReflexo,
          );
      }
      if (s != Situacao.bloqueada) fio(_pt(i, _w / 2, 0), _pt(i, _w / 2, _h), c.janVao, 1.1);
    }

    // cobertura: platibanda, caixa d'água e antena
    cheio(
      _poli([
        _p(0.35, 0.35, topo),
        _p(_l - 0.35, 0.35, topo),
        _p(_l - 0.35, _d - 0.35, topo),
        _p(0.35, _d - 0.35, topo),
      ]),
      c.mConc2,
    );
    solido(1, 1, topo, 2.8, 2.6, 1.5, conc);
    solido(5.6, 1.6, topo, 1.2, 1.2, 0.7, metal);
    fio(_p(2.2, 2, topo + 1.5), _p(2.2, 2, topo + 3.1), c.mMetal3, 2);
    canvas.drawCircle(_p(2.2, 2, topo + 3.2), 2.6, Paint()..color = c.mRubro1);
  }

  @override
  bool shouldRepaint(_Pintor antes) => antes.c != c || antes.janelas.toString() != janelas.toString();
}
