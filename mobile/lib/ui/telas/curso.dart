import 'package:material_ui/material_ui.dart';

import '../../data/modelos.dart';
import '../../data/painel.dart';
import '../core/formatos.dart';
import '../core/kit.dart';
import '../core/pecas.g.dart';

/// Conta nova, sem matrícula: o painel precisa saber qual matriz acompanhar.
class EscolherCurso extends StatelessWidget {
  const EscolherCurso({super.key, required this.painel});
  final Painel painel;

  @override
  Widget build(BuildContext context) => Pagina(
    nome: 'curso',
    aoAtualizar: painel.matriculas.carregar,
    cena: const Cena('Escolha seu curso', peca: placas, descricao: 'A matriz dele vira o seu painel.'),
    filhos: [Bloco(child: ListaDeCursos(painel: painel))],
  );
}

class ListaDeCursos extends StatefulWidget {
  const ListaDeCursos({super.key, required this.painel, this.aoEscolher});
  final Painel painel;
  final VoidCallback? aoEscolher;

  @override
  State<ListaDeCursos> createState() => _ListaDeCursosState();
}

class _ListaDeCursosState extends State<ListaDeCursos> {
  late Future<List<Curso>> _cursos = widget.painel.cursos();
  String? _enviando;

  Future<void> _matricular(Curso c) async {
    setState(() => _enviando = c.slug);
    final ok = await tentar(context, 'criar a matrícula', () => widget.painel.matricular(c));
    if (!mounted) return;
    setState(() => _enviando = null);
    if (ok) widget.aoEscolher?.call();
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: _cursos,
    builder: (context, r) {
      if (r.hasError) {
        return Falha('A lista de cursos não carregou.', tentar: () => setState(() => _cursos = widget.painel.cursos()));
      }
      if (!r.hasData) return const Center(child: Passos());
      final meus = {for (final m in widget.painel.matriculas.valor ?? const <Matricula>[]) m.curso.slug};
      final livres = [
        for (final c in r.data!)
          if (!meus.contains(c.slug)) c,
      ];
      if (livres.isEmpty) return const Text('Não há outro curso cadastrado nesta instância.');
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: 16,
        children: [
          for (final c in livres)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(c.curto, style: context.textos.titleMedium),
                Text('${c.nome}, ${inteiro(c.horas)} h', style: context.textos.bodySmall),
                const SizedBox(height: 8),
                Botao(
                  'Acompanhar',
                  variante: Variante.linha,
                  carregando: _enviando == c.slug,
                  aoTocar: _enviando == null ? () => _matricular(c) : null,
                ),
              ],
            ),
        ],
      );
    },
  );
}
