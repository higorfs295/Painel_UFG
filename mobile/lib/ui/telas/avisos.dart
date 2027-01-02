import 'package:material_ui/material_ui.dart';

import '../../data/painel.dart';
import '../core/formatos.dart';
import '../core/icones.g.dart';
import '../core/kit.dart';
import '../core/pecas.g.dart';
import '../core/tema.dart';

class Avisos extends StatelessWidget {
  const Avisos({super.key, required this.painel});
  final Painel painel;

  @override
  Widget build(BuildContext context) {
    final c = context.cores;
    return Pagina(
      nome: 'avisos',
      aoAtualizar: painel.avisos.carregar,
      recursos: [painel.avisos],
      cena: const Cena('Avisos', peca: altofalante, descricao: 'Da administração do painel.'),
      filhos: [
        Carga(
          painel.avisos,
          oQue: 'carregar os avisos',
          pronto: (l) => l.isEmpty
              ? const Vazio('Nenhum aviso agora')
              : Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  spacing: 18,
                  children: [
                    for (final a in l)
                      Bloco(
                        titulo: a.titulo,
                        descricao: '${haQuanto(a.em)}${a.autor == null ? '' : ', por ${a.autor}'}',
                        margem: const EdgeInsets.fromLTRB(18, 10, 18, 18),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: 10,
                          children: [
                            if (a.fixado || a.curso != null)
                              Wrap(
                                spacing: 8,
                                runSpacing: 6,
                                children: [
                                  if (a.fixado)
                                    Etiqueta(
                                      'Fixado',
                                      icone: Icones.marcador,
                                      fundo: c.destaqueSuave,
                                      cor: c.destaqueTexto,
                                    ),
                                  if (a.curso case final x?) Etiqueta(x, fundo: c.plano2, cor: c.tinta),
                                ],
                              ),
                            SelectableText(a.texto),
                          ],
                        ),
                      ),
                  ],
                ),
        ),
      ],
    );
  }
}
