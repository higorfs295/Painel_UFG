import 'package:material_ui/material_ui.dart';

import '../../data/modelos.dart';
import '../../data/painel.dart';
import '../core/desenho.dart';
import '../core/formatos.dart';
import '../core/icones.g.dart';
import '../core/kit.dart';
import '../core/pecas.g.dart';
import '../core/tema.dart';

/// Os mesmos grupos do site (web/src/app/painel/agenda).
enum Grupo {
  atrasadas('Atrasadas'),
  semana('Próximos 7 dias'),
  depois('Mais adiante'),
  feitas('Concluídas');

  const Grupo(this.rotulo);
  final String rotulo;

  static Grupo de(Tarefa t, {DateTime? hoje}) {
    if (t.feita) return feitas;
    if (t.prazo == null) return depois;
    final d = diasAte(t.prazo!, hoje: hoje);
    return d < 0
        ? atrasadas
        : d <= 7
        ? semana
        : depois;
  }
}

class Agenda extends StatefulWidget {
  const Agenda({super.key, required this.painel});
  final Painel painel;

  @override
  State<Agenda> createState() => _AgendaState();
}

class _AgendaState extends State<Agenda> {
  bool _verFeitas = false;

  @override
  Widget build(BuildContext context) {
    final r = widget.painel.tarefas;
    if (r == null) return const Center(child: Passos());
    return Pagina(
      nome: 'agenda',
      aoAtualizar: r.carregar,
      recursos: [r],
      cena: const Cena('Agenda', peca: mural, descricao: 'Provas, trabalhos e entregas.'),
      filhos: [
        Align(
          alignment: Alignment.centerLeft,
          child: Botao('Nova tarefa', icone: Icones.mais, aoTocar: () => editarTarefa(context, widget.painel)),
        ),
        Carga(
          r,
          oQue: 'carregar a agenda',
          pronto: (l) {
            final grupos = {
              for (final g in Grupo.values)
                g: [
                  for (final t in l)
                    if (Grupo.de(t) == g) t,
                ],
            };
            if (l.isEmpty) {
              return const Vazio(
                'Nada anotado',
                texto: 'Anote a próxima prova ou entrega. Ela aparece também no site.',
              );
            }
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: 18,
              children: [
                for (final MapEntry(key: g, value: tarefas) in grupos.entries)
                  if (tarefas.isNotEmpty)
                    Bloco(
                      titulo: '${g.rotulo} (${tarefas.length})',
                      acao: g == Grupo.feitas
                          ? Botao(
                              _verFeitas ? 'Esconder' : 'Mostrar',
                              variante: Variante.liso,
                              aoTocar: () => setState(() => _verFeitas = !_verFeitas),
                            )
                          : null,
                      margem: const EdgeInsets.fromLTRB(18, 8, 18, 14),
                      child: Column(
                        spacing: 4,
                        children: [
                          if (g != Grupo.feitas || _verFeitas)
                            for (final t in tarefas) LinhaDeTarefa(t, key: ValueKey(t.id), painel: widget.painel),
                        ],
                      ),
                    ),
              ],
            );
          },
        ),
      ],
    );
  }
}

class LinhaDeTarefa extends StatefulWidget {
  const LinhaDeTarefa(this.tarefa, {super.key, required this.painel});
  final Tarefa tarefa;
  final Painel painel;

  @override
  State<LinhaDeTarefa> createState() => _LinhaDeTarefaState();
}

class _LinhaDeTarefaState extends State<LinhaDeTarefa> {
  bool _enviando = false;

  Future<void> _concluir() async {
    setState(() => _enviando = true);
    await tentar(context, 'salvar a tarefa', () => widget.painel.concluir(widget.tarefa, !widget.tarefa.feita));
    if (mounted) setState(() => _enviando = false);
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.tarefa, c = context.cores;
    final atrasada = Grupo.de(t) == Grupo.atrasadas;
    final (fundo, cor) = switch (t.tipo) {
      TipoDeTarefa.prova => (c.perigoSuave, c.perigoTexto),
      TipoDeTarefa.trabalho => (c.coSuave, c.coTexto),
      TipoDeTarefa.entrega => (c.avisoSuave, c.avisoTexto),
      TipoDeTarefa.outro => (c.plano2, c.tinta),
    };
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          checked: t.feita,
          label: t.feita ? 'Reabrir ${t.titulo}' : 'Concluir ${t.titulo}',
          child: InkResponse(
            onTap: _enviando ? null : _concluir,
            radius: 26,
            child: SizedBox.square(
              dimension: 48,
              child: Center(
                child: _enviando
                    ? const Passos()
                    : Container(
                        width: 24,
                        height: 24,
                        decoration: ShapeDecoration(
                          color: t.feita ? c.ok : c.plano,
                          shape: chanfro(5, linha: t.feita ? c.ok : c.linha),
                        ),
                        child: t.feita ? Icone(Icones.certo, tamanho: 20, cor: c.plano) : null,
                      ),
              ),
            ),
          ),
        ),
        Expanded(
          child: InkWell(
            onTap: () => editarTarefa(context, widget.painel, t),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(4, 8, 0, 8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                spacing: 5,
                children: [
                  Text(
                    t.titulo,
                    style: context.textos.labelLarge!.copyWith(
                      decoration: t.feita ? TextDecoration.lineThrough : null,
                      color: t.feita ? c.tinta2 : null,
                    ),
                  ),
                  Wrap(
                    spacing: 9,
                    runSpacing: 5,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Etiqueta(t.tipo.rotulo, fundo: fundo, cor: cor),
                      if (t.prazo case final p?)
                        Text(
                          t.feita ? dia(p) : '${prazo(p)}, ${dia(p)}',
                          style: context.textos.bodySmall!.copyWith(
                            color: atrasada ? c.perigoTexto : null,
                            fontWeight: atrasada ? FontWeight.w600 : null,
                          ),
                        ),
                      if (t.codigo case final cod? when cod.isNotEmpty) Text(cod, style: context.textos.bodySmall),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }
}

Future<void> editarTarefa(BuildContext context, Painel painel, [Tarefa? t]) => abrirFolha<void>(
  context,
  titulo: t == null ? 'Nova tarefa' : 'Editar tarefa',
  corpo: (_) => _Formulario(painel: painel, tarefa: t),
);

class _Formulario extends StatefulWidget {
  const _Formulario({required this.painel, this.tarefa});
  final Painel painel;
  final Tarefa? tarefa;

  @override
  State<_Formulario> createState() => _FormularioState();
}

class _FormularioState extends State<_Formulario> {
  late final _titulo = TextEditingController(text: widget.tarefa?.titulo);
  late final _codigo = TextEditingController(text: widget.tarefa?.codigo);
  late TipoDeTarefa _tipo = widget.tarefa?.tipo ?? TipoDeTarefa.prova;
  late DateTime? _prazo = widget.tarefa?.prazo;
  String? _erro, _ocupado;
  bool _confirmar = false;

  @override
  void dispose() {
    _titulo.dispose();
    _codigo.dispose();
    super.dispose();
  }

  Future<void> _escolherPrazo() async {
    final hoje = DateTime.now(), atual = _prazo ?? hoje;
    final d = await showDatePicker(
      context: context,
      initialDate: atual,
      firstDate: DateTime(atual.year < hoje.year ? atual.year : hoje.year - 1),
      lastDate: DateTime(hoje.year + 6),
    );
    // meio-dia, como no site: nenhum fuso do país muda o dia
    if (d != null) setState(() => _prazo = DateTime(d.year, d.month, d.day, 12));
  }

  Future<void> _fazer(String qual, String acao, Future<void> Function() f) async {
    setState(() {
      _ocupado = qual;
      _erro = null;
    });
    final ok = await tentar(context, acao, f);
    if (!mounted) return;
    if (ok) return Navigator.pop(context);
    setState(() {
      _ocupado = null;
      _erro = 'Não foi salvo. Confira a conexão e tente de novo.';
    });
  }

  void _salvar() {
    if (_titulo.text.trim().length < 2) return setState(() => _erro = 'Dê um título para a tarefa.');
    final codigo = _codigo.text.trim().toUpperCase();
    _fazer(
      'salvar',
      'salvar a tarefa',
      () => widget.painel.salvarTarefa(
        antes: widget.tarefa,
        titulo: _titulo.text,
        tipo: _tipo,
        prazo: _prazo,
        codigo: codigo.isEmpty ? null : codigo,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.tarefa;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 18,
      children: [
        Campo('Título', controle: _titulo, maximo: 160),
        Escolha(
          valor: _tipo,
          opcoes: {for (final x in TipoDeTarefa.values) x: x.rotulo},
          aoMudar: (x) => setState(() => _tipo = x),
        ),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            Botao(
              _prazo == null ? 'Escolher o prazo' : 'Prazo: ${dia(_prazo!)}',
              variante: Variante.linha,
              icone: Icones.calendario,
              aoTocar: _escolherPrazo,
            ),
            if (_prazo != null)
              Botao('Sem prazo', variante: Variante.liso, aoTocar: () => setState(() => _prazo = null)),
          ],
        ),
        Campo('Código da disciplina, se quiser', controle: _codigo, maximo: 20),
        if (_erro case final e?) Falha(e),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          alignment: WrapAlignment.end,
          children: [
            if (t != null)
              Botao(
                _confirmar ? 'Apagar mesmo' : 'Apagar',
                variante: _confirmar ? Variante.perigo : Variante.liso,
                icone: Icones.lixo,
                carregando: _ocupado == 'apagar',
                aoTocar: _ocupado != null
                    ? null
                    : _confirmar
                    ? () => _fazer('apagar', 'apagar a tarefa', () => widget.painel.apagarTarefa(t))
                    : () => setState(() => _confirmar = true),
              ),
            Botao(
              'Salvar',
              icone: Icones.salvar,
              carregando: _ocupado == 'salvar',
              aoTocar: _ocupado == null ? _salvar : null,
            ),
          ],
        ),
      ],
    );
  }
}
