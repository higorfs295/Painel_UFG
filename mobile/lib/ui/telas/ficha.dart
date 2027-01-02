import 'package:material_ui/material_ui.dart';

import '../../data/modelos.dart';
import '../../data/painel.dart';
import '../core/desenho.dart';
import '../core/formatos.dart';
import '../core/icones.g.dart';
import '../core/kit.dart';
import '../core/tema.dart';

/// A ficha de uma disciplina: situação, marcação, o que ela exige e o que ela libera.
Future<void> abrirFicha(BuildContext context, Painel painel, int seq) async {
  final d = painel.progresso?.valor?.porSeq[seq];
  if (d == null) return;
  final outra = await abrirFolha<int>(
    context,
    titulo: d.nome,
    corpo: (_) => _Ficha(painel: painel, seq: seq),
  );
  // tocar num requisito troca de ficha
  if (outra != null && context.mounted) await abrirFicha(context, painel, outra);
}

class _Ficha extends StatefulWidget {
  const _Ficha({required this.painel, required this.seq});
  final Painel painel;
  final int seq;

  @override
  State<_Ficha> createState() => _FichaState();
}

class _FichaState extends State<_Ficha> {
  Object? _enviando;
  String? _erro;

  Future<void> _marcar(Marca? m) async {
    setState(() {
      _enviando = m ?? 'limpar';
      _erro = null;
    });
    final ok = await tentar(context, 'salvar a marcação', () => widget.painel.marcar(widget.seq, m));
    if (mounted) {
      setState(() {
        _enviando = null;
        // a mensagem de baixo fica escondida atrás da folha
        _erro = ok ? null : 'A marcação não foi salva. Confira a conexão e tente de novo.';
      });
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.painel.progresso!,
    builder: (context, _) {
      final p = widget.painel.progresso!.valor!, d = p.porSeq[widget.seq]!;
      final libera = p.liberadasPor(d.seq), exige = [...d.exige, ...d.junto];
      final marcos = [
        for (final m in p.marcos)
          if (d.marcos.contains(m.chave)) m,
      ];
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Janelinha(d.situacao),
              const SizedBox(width: 9),
              Expanded(child: Text(d.situacao.rotulo, style: context.textos.labelLarge)),
            ],
          ),
          const SizedBox(height: 4),
          Text('${d.codigo}, ${d.horas} h, ${d.nomeDoNucleo}', style: TextStyle(color: context.cores.tinta2)),
          const SizedBox(height: 12),
          Text(d.situacao.explica),
          const SizedBox(height: 16),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final m in Marca.values)
                Botao(
                  m.rotulo,
                  variante: d.marcada == m ? Variante.principal : Variante.linha,
                  carregando: _enviando == m,
                  aoTocar: _enviando != null || d.marcada == m ? (d.marcada == m ? () {} : null) : () => _marcar(m),
                ),
              if (d.marcada != null)
                Botao(
                  'Limpar',
                  variante: Variante.liso,
                  carregando: _enviando == 'limpar',
                  aoTocar: _enviando == null ? () => _marcar(null) : null,
                ),
            ],
          ),
          if (_erro case final e?) Padding(padding: const EdgeInsets.only(top: 14), child: Falha(e)),
          const SizedBox(height: 24),
          _Ligadas(
            'Exige',
            [for (final s in exige) ?p.porSeq[s]],
            nenhuma: marcos.isEmpty ? 'Nada. Pode ser cursada a qualquer momento.' : null,
            junto: d.junto,
          ),
          for (final m in marcos)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(
                children: [
                  Icone(m.alcancado ? Icones.certo : Icones.bandeira, tamanho: 18, cor: context.cores.tinta2),
                  const SizedBox(width: 9),
                  Expanded(
                    child: Text(
                      m.alcancado
                          ? '${inteiro(m.horas)} h integralizadas, já alcançadas'
                          : '${inteiro(m.horas)} h integralizadas. Você tem ${inteiro(p.horas)} h.',
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 20),
          _Ligadas('Libera', libera, nenhuma: 'Nenhuma disciplina depende diretamente desta.'),
        ],
      );
    },
  );
}

class _Ligadas extends StatelessWidget {
  const _Ligadas(this.titulo, this.lista, {this.nenhuma, this.junto = const []});
  final String titulo;
  final String? nenhuma;
  final List<Disciplina> lista;
  final List<int> junto;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Semantics(header: true, child: Text(titulo, style: context.textos.titleMedium)),
      if (lista.isEmpty && nenhuma != null) Text(nenhuma!, style: TextStyle(color: context.cores.tinta2)),
      for (final d in lista)
        InkWell(
          onTap: () => Navigator.pop(context, d.seq),
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: Row(
              children: [
                Janelinha(d.situacao, altura: 18),
                const SizedBox(width: 11),
                Expanded(child: Text(junto.contains(d.seq) ? '${d.nome} (junto)' : d.nome)),
                const SizedBox(width: 8),
                Text(d.situacao.rotulo, style: context.textos.bodySmall),
              ],
            ),
          ),
        ),
    ],
  );
}
