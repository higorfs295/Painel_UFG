// Números e datas em português, sem depender de localização do aparelho.
const _meses = ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'];
const _semana = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];

/// 4132 → "4.132"
String inteiro(num n) => n.round().toString().replaceAllMapped(RegExp(r'\B(?=(\d{3})+$)'), (_) => '.');

/// 17.42 → "17,4%"; 20.0 → "20%"
String porcento(double p) => '${p.toStringAsFixed(1).replaceFirst('.0', '').replaceFirst('.', ',')}%';

/// "2 de jan." ou, em outro ano, "2 de jan. de 2026"
String dia(DateTime d, {DateTime? hoje}) =>
    '${d.day} de ${_meses[d.month - 1]}${d.year == (hoje ?? DateTime.now()).year ? '' : ' de ${d.year}'}';

String hora(DateTime d) => '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';

/// Dias de calendário até a data, sem olhar a hora. UTC evita que o horário de verão encurte um dia.
int diasAte(DateTime d, {DateTime? hoje}) {
  final h = hoje ?? DateTime.now();
  return DateTime.utc(d.year, d.month, d.day).difference(DateTime.utc(h.year, h.month, h.day)).inDays;
}

String prazo(DateTime d, {DateTime? hoje}) => switch (diasAte(d, hoje: hoje)) {
  < -1 && final n => 'venceu há ${-n} dias',
  -1 => 'venceu ontem',
  0 => 'hoje',
  1 => 'amanhã',
  < 7 => _semana[d.weekday - 1],
  final n => 'em $n dias',
};

String haQuanto(DateTime d, {DateTime? agora}) {
  final n = agora ?? DateTime.now(), s = n.difference(d).inSeconds;
  if (s < 45) return 'agora';
  if (s < 3570) return 'há ${(s / 60).round()} min';
  if (s < 84600) return 'há ${(s / 3600).round()} h';
  final dias = (s / 86400).round();
  return dias == 1
      ? 'ontem'
      : dias < 7
      ? 'há $dias dias'
      : dia(d, hoje: n);
}

String contar(int n, String um, String muitos) => n == 1 ? '1 $um' : '${inteiro(n)} $muitos';
