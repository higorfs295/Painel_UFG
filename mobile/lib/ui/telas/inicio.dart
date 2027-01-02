import 'package:material_ui/material_ui.dart';

import '../../data/modelos.dart';
import '../../data/painel.dart';
import '../../data/sessao.dart';
import '../core/desenho.dart';
import '../core/formatos.dart';
import '../core/icones.g.dart';
import '../core/kit.dart';
import '../core/predio.dart';
import '../core/tema.dart';
import 'agenda.dart';
import 'ficha.dart';

class Inicio extends StatelessWidget {
  const Inicio({super.key, required this.painel, required this.sessao, required this.irPara});
  final Painel painel;
  final Sessao sessao;
  final void Function(int tela) irPara;

  @override
  Widget build(BuildContext context) {
    final progresso = painel.progresso, tarefas = painel.tarefas;
    return Pagina(
      nome: 'inicio',
      aoAtualizar: painel.recarregar,
      recursos: [painel.matriculas, painel.avisos, ?progresso, ?tarefas],
      cena: progresso == null
          ? const SizedBox(height: 380, child: Center(child: Passos()))
          : ListenableBuilder(
              listenable: progresso,
              builder: (_, _) => _Campus(painel: painel, usuario: sessao.usuario, prog: progresso.valor),
            ),
      filhos: [
        if (progresso != null)
          Carga(
            progresso,
            oQue: 'carregar seu progresso',
            pronto: (p) => Bloco(
              titulo: 'Carga horária',
              child: Column(
                spacing: 16,
                children: [
                  for (final c in p.composicoes) Medidor(c),
                  if (p.marcos.where((m) => !m.alcancado).firstOrNull case final m?)
                    _Linha(
                      Icones.bandeira,
                      'Faltam ${inteiro(m.horas - p.horas)} h para o próximo marco, de ${inteiro(m.horas)} h. ${m.descricao}${m.descricao.isEmpty || m.descricao.endsWith('.') ? '' : '.'}',
                    ),
                ],
              ),
            ),
          ),
        if (tarefas != null)
          Bloco(
            titulo: 'Próximos prazos',
            acao: Botao('Ver agenda', variante: Variante.liso, aoTocar: () => irPara(2)),
            child: Carga(
              tarefas,
              oQue: 'carregar a agenda',
              pronto: (l) {
                final proximas = l.where((t) => !t.feita && t.prazo != null).take(3).toList();
                if (proximas.isEmpty) return const Text('Nenhum prazo anotado.');
                return Column(spacing: 4, children: [for (final t in proximas) LinhaDeTarefa(t, painel: painel)]);
              },
            ),
          ),
        ListenableBuilder(
          listenable: painel.avisos,
          builder: (context, _) {
            final a = painel.avisos.valor?.firstOrNull;
            if (a == null) return const SizedBox.shrink();
            return Bloco(
              titulo: a.titulo,
              descricao: haQuanto(a.em),
              acao: Botao('Ver avisos', variante: Variante.liso, aoTocar: () => irPara(3)),
              margem: const EdgeInsets.fromLTRB(18, 10, 18, 18),
              child: Text(a.texto, maxLines: 4, overflow: TextOverflow.ellipsis),
            );
          },
        ),
      ],
    );
  }
}

/// O número à esquerda, onde o céu é calmo, e o prédio do curso à direita. Com letra grande em tela
/// estreita não cabem lado a lado: o prédio desce.
class _Campus extends StatelessWidget {
  const _Campus({required this.painel, required this.usuario, required this.prog});
  final Painel painel;
  final Usuario? usuario;
  final Progresso? prog;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, area) {
      final predio = prog == null
          ? null
          : Predio(disciplinas: prog!.obrigatorias, altura: 340, aoTocar: (d) => abrirFicha(context, painel, d.seq));
      if (area.maxWidth * 0.44 < MediaQuery.textScalerOf(context).scale(140)) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(padding: const EdgeInsets.fromLTRB(20, 22, 20, 12), child: _numeros(context)),
            if (predio != null)
              Center(
                child: FittedBox(fit: BoxFit.scaleDown, child: predio),
              ),
            const SizedBox(height: 10),
          ],
        );
      }
      return ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 380),
        child: Stack(
          children: [
            if (predio != null) Positioned(right: 2, bottom: 10, child: predio),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 22, 0, 24),
              child: FractionallySizedBox(widthFactor: 0.44, alignment: Alignment.topLeft, child: _numeros(context)),
            ),
          ],
        ),
      );
    },
  );

  Widget _numeros(BuildContext context) {
    final p = prog, t = context.textos, tinta = DefaultTextStyle.of(context).style.color;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Semantics(
          header: true,
          child: Text(
            usuario == null ? 'Início' : 'Oi, ${usuario!.primeiroNome}',
            style: t.headlineMedium!.copyWith(color: tinta),
          ),
        ),
        if (painel.matricula case final m?) Text(m.curso.curto),
        if (usuario?.periodo case final per?) Text(per),
        const SizedBox(height: 22),
        if (p == null)
          const Passos()
        else ...[
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(porcento(p.pct), style: t.headlineLarge!.copyWith(color: tinta, fontSize: 46, height: 1)),
          ),
          const SizedBox(height: 4),
          Text('${inteiro(p.horas)} de ${inteiro(p.exigidas)} h integralizadas'),
        ],
      ],
    );
  }
}

class _Linha extends StatelessWidget {
  const _Linha(this.icone, this.texto);
  final String icone, texto;

  @override
  Widget build(BuildContext context) => Row(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Icone(icone, tamanho: 20, cor: context.cores.tinta2),
      const SizedBox(width: 10),
      Expanded(
        child: Text(texto, style: TextStyle(color: context.cores.tinta2)),
      ),
    ],
  );
}
