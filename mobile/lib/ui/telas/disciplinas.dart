import 'package:material_ui/material_ui.dart';

import '../../data/modelos.dart';
import '../../data/painel.dart';
import '../core/formatos.dart';
import '../core/kit.dart';
import '../core/pecas.g.dart';
import '../core/tema.dart';
import 'ficha.dart';

class Disciplinas extends StatefulWidget {
  const Disciplinas({super.key, required this.painel});
  final Painel painel;

  @override
  State<Disciplinas> createState() => _DisciplinasState();
}

class _DisciplinasState extends State<Disciplinas> {
  final _busca = TextEditingController();
  Situacao? _so;

  @override
  void dispose() {
    _busca.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final r = widget.painel.progresso;
    if (r == null) return const Center(child: Passos());
    return Pagina(
      nome: 'disciplinas',
      aoAtualizar: r.carregar,
      recursos: [r],
      cena: const Cena('Disciplinas', peca: estante, descricao: 'Toque para ver os requisitos e marcar.'),
      filhos: [
        Campo('Buscar por nome ou código', controle: _busca, aoMudar: (_) => setState(() {})),
        Carga(r, oQue: 'carregar as disciplinas', pronto: _lista),
      ],
    );
  }

  Widget _lista(Progresso p) {
    final termos = semAcento(_busca.text).split(' ').where((t) => t.isNotEmpty);
    final achadas = [
      for (final d in p.disciplinas)
        if (termos.every(semAcento('${d.nome} ${d.codigo}').contains)) d,
    ];
    final quantas = {for (final s in Situacao.values) s: achadas.where((d) => d.situacao == s).length};
    final visiveis = [
      for (final d in achadas)
        if (_so == null || d.situacao == _so) d,
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Escolha<Situacao?>(
          valor: _so,
          aoMudar: (s) => setState(() => _so = s),
          antes: (s) => s == null ? null : Janelinha(s, altura: 16),
          opcoes: {
            null: 'Todas ${achadas.length}',
            for (final s in Situacao.values)
              if (quantas[s]! > 0 || _so == s) s: '${s.rotulo} ${quantas[s]}',
          },
        ),
        const SizedBox(height: 18),
        if (visiveis.isEmpty)
          const Vazio('Nada com esse filtro', texto: 'Confira o nome ou escolha outra situação.')
        else
          Bloco(
            margem: EdgeInsets.zero,
            child: Column(
              children: [
                for (final (i, d) in visiveis.indexed) ...[
                  if (i > 0) Divider(height: 1, thickness: 1, color: context.cores.linha2),
                  _Linha(d, () => abrirFicha(context, widget.painel, d.seq)),
                ],
              ],
            ),
          ),
        const SizedBox(height: 10),
        Text(contar(visiveis.length, 'disciplina', 'disciplinas'), style: context.textos.bodySmall),
      ],
    );
  }
}

class _Linha extends StatelessWidget {
  const _Linha(this.d, this.aoTocar);
  final Disciplina d;
  final VoidCallback aoTocar;

  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: Semantics(
      button: true,
      child: InkWell(
        onTap: aoTocar,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
          child: Row(
            children: [
              Janelinha(d.situacao, altura: 24),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(d.nome, style: context.textos.labelLarge),
                    Text('${d.situacao.rotulo}, ${d.codigo}, ${d.horas} h', style: context.textos.bodySmall),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

/// "Cálculo" e "calculo" são a mesma busca.
String semAcento(String s) {
  const de = 'áàâãäéèêëíìîïóòôõöúùûüç', para = 'aaaaaeeeeiiiiooooouuuuc';
  final b = StringBuffer();
  for (final c in s.toLowerCase().split('')) {
    final i = de.indexOf(c);
    b.write(i < 0 ? c : para[i]);
  }
  return b.toString();
}
