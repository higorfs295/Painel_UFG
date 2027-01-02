import 'package:material_ui/material_ui.dart';

import 'paleta.g.dart';

export 'paleta.g.dart' show Paleta;

/// Entrega a paleta do site para a árvore: `context.cores.destaque`.
class Cores extends InheritedWidget {
  const Cores({super.key, required this.paleta, required super.child});
  final Paleta paleta;

  @override
  bool updateShouldNotify(Cores antes) => antes.paleta != paleta;
}

extension CoresDoContexto on BuildContext {
  Paleta get cores => dependOnInheritedWidgetOfExactType<Cores>()!.paleta;
  bool get escuro => Theme.of(this).brightness == Brightness.dark;
}

Paleta paletaDe(Brightness brilho, String destaque) {
  final m = brilho == Brightness.dark ? escuroPorDestaque : claroPorDestaque;
  return m[destaque] ?? m['orange']!;
}

const placa = 'Chakra Petch'; // títulos e números
const _texto = 'Atkinson Hyperlegible Next';

/// O canto cortado de placa de circuito: alto à esquerda, embaixo à direita.
BeveledRectangleBorder chanfro(double corte, {Color? linha, double espessura = 1.5}) => BeveledRectangleBorder(
  side: linha == null ? BorderSide.none : BorderSide(color: linha, width: espessura),
  borderRadius: BorderRadius.only(topLeft: Radius.circular(corte), bottomRight: Radius.circular(corte)),
);

ThemeData temaDe(Brightness brilho, String destaque) {
  final c = paletaDe(brilho, destaque);
  TextStyle t(double tam, {FontWeight peso = FontWeight.w400, double? altura, Color? cor, String fonte = _texto}) =>
      TextStyle(fontFamily: fonte, fontSize: tam, fontWeight: peso, height: altura, color: cor ?? c.tinta);
  final esquema = ColorScheme(
    brightness: brilho,
    primary: c.destaque,
    onPrimary: c.sobreDestaque,
    primaryContainer: c.destaqueSuave,
    onPrimaryContainer: c.destaqueTexto,
    secondary: c.tinta,
    onSecondary: c.plano,
    surface: c.plano,
    onSurface: c.tinta,
    onSurfaceVariant: c.tinta2,
    surfaceContainerHighest: c.plano2,
    outline: c.linha,
    outlineVariant: c.linha2,
    error: c.perigoTexto,
    onError: c.plano,
  );
  return ThemeData(
    brightness: brilho,
    colorScheme: esquema,
    scaffoldBackgroundColor: c.fundo,
    fontFamily: _texto,
    splashFactory: InkRipple.splashFactory,
    textTheme: TextTheme(
      headlineLarge: t(30, peso: FontWeight.w600, altura: 1.12, fonte: placa),
      headlineMedium: t(23, peso: FontWeight.w600, altura: 1.18, fonte: placa),
      titleLarge: t(20, peso: FontWeight.w600, altura: 1.2, fonte: placa),
      titleMedium: t(17, peso: FontWeight.w600, altura: 1.25, fonte: placa),
      bodyLarge: t(16, altura: 1.45),
      bodyMedium: t(16, altura: 1.4),
      bodySmall: t(14, altura: 1.35, cor: c.tinta2),
      labelLarge: t(16, peso: FontWeight.w600),
      labelMedium: t(14, peso: FontWeight.w600),
      labelSmall: t(12, peso: FontWeight.w600),
    ),
    textSelectionTheme: TextSelectionThemeData(
      cursorColor: c.destaqueTexto,
      selectionColor: c.destaque.withValues(alpha: 0.35),
      selectionHandleColor: c.destaqueForte,
    ),
    datePickerTheme: DatePickerThemeData(
      backgroundColor: c.plano,
      shape: chanfro(18, linha: c.linha),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: c.tinta,
      contentTextStyle: t(15, cor: c.plano),
      shape: chanfro(10),
      behavior: SnackBarBehavior.floating,
      elevation: 0,
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: c.plano,
      modalBarrierColor: const Color(0x9901172F),
      elevation: 0,
      shape: BeveledRectangleBorder(
        side: BorderSide(color: c.linha, width: 1.5),
        borderRadius: const BorderRadius.only(topLeft: Radius.circular(20)),
      ),
    ),
  );
}
