import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../config.dart';
import '../../data/api.dart';
import '../../data/modelos.dart';
import '../../data/painel.dart';
import '../../data/sessao.dart';
import '../core/desenho.dart';
import '../core/formatos.dart';
import '../core/icones.g.dart';
import '../core/kit.dart';
import '../core/paleta.g.dart';
import '../core/pecas.g.dart';
import '../core/tema.dart';
import 'curso.dart';

class Conta extends StatelessWidget {
  const Conta({super.key, required this.painel, required this.sessao});
  final Painel painel;
  final Sessao sessao;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: sessao,
    builder: (context, _) {
      final u = sessao.usuario;
      if (u == null) return const SizedBox.shrink(); // saindo
      return Pagina(
        nome: 'conta',
        aoAtualizar: () => Future.wait([sessao.atualizar(), painel.matriculas.carregar()]),
        cena: Cena(u.nome, peca: bancada, descricao: u.email),
        filhos: [
          _Cursos(painel: painel),
          _Aparencia(sessao: sessao, usuario: u),
          _Sessoes(painel: painel),
          Bloco(
            titulo: 'Segurança',
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                Botao(
                  'Trocar a senha',
                  variante: Variante.linha,
                  icone: Icones.chave,
                  aoTocar: () => abrirFolha<void>(
                    context,
                    titulo: 'Trocar a senha',
                    corpo: (_) => _TrocarSenha(sessao: sessao),
                  ),
                ),
                Botao('Sair', variante: Variante.linha, icone: Icones.sair, aoTocar: sessao.sair),
              ],
            ),
          ),
          Bloco(
            titulo: 'Excluir a conta',
            descricao: 'Apaga matrículas, notas, agenda e cronogramas. Não tem volta.',
            child: Align(
              alignment: Alignment.centerLeft,
              child: Botao(
                'Excluir minha conta',
                variante: Variante.linha,
                icone: Icones.lixo,
                aoTocar: () => abrirFolha<void>(
                  context,
                  titulo: 'Excluir a conta de vez?',
                  corpo: (_) => _Excluir(sessao: sessao),
                ),
              ),
            ),
          ),
          if (u.admin) Text('A administração fica no site.', style: context.textos.bodySmall),
          Align(
            alignment: Alignment.centerLeft,
            child: Botao(
              'Licenças',
              variante: Variante.liso,
              aoTocar: () => showLicensePage(context: context, applicationName: nomeDoApp),
            ),
          ),
        ],
      );
    },
  );
}

class _Cursos extends StatelessWidget {
  const _Cursos({required this.painel});
  final Painel painel;

  @override
  Widget build(BuildContext context) => Bloco(
    titulo: 'Curso',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 12,
      children: [
        if (painel.matricula case final atual?)
          Escolha<String>(
            valor: atual.id,
            opcoes: {for (final m in painel.matriculas.valor!) m.id: m.curso.curto},
            aoMudar: (id) => painel.abrir(painel.matriculas.valor!.firstWhere((m) => m.id == id)),
          ),
        Botao(
          'Acompanhar outro curso',
          variante: Variante.liso,
          icone: Icones.mais,
          aoTocar: () => abrirFolha<void>(
            context,
            titulo: 'Outro curso',
            corpo: (c) => ListaDeCursos(painel: painel, aoEscolher: () => Navigator.pop(c)),
          ),
        ),
      ],
    ),
  );
}

class _Aparencia extends StatelessWidget {
  const _Aparencia({required this.sessao, required this.usuario});
  final Sessao sessao;
  final Usuario usuario;

  static const _cores = {'orange': 'Ipê', 'blue': 'Azul', 'violet': 'Violeta', 'emerald': 'Verde', 'rose': 'Rosa'};

  @override
  Widget build(BuildContext context) {
    final tabela = context.escuro ? escuroPorDestaque : claroPorDestaque;
    return Bloco(
      titulo: 'Aparência',
      descricao: 'Vale também no site.',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 16,
        children: [
          Escolha(
            valor: usuario.tema,
            opcoes: const {'light': 'Claro', 'dark': 'Escuro', 'system': 'Igual ao do aparelho'},
            aoMudar: (t) => tentar(context, 'salvar o tema', () => sessao.mudarAparencia(tema: t)),
          ),
          Escolha(
            valor: usuario.destaque,
            opcoes: _cores,
            antes: (d) => Container(
              width: 16,
              height: 16,
              decoration: ShapeDecoration(
                color: tabela[d]!.destaque,
                shape: chanfro(4, linha: context.cores.linha, espessura: 1),
              ),
            ),
            aoMudar: (d) => tentar(context, 'salvar a cor', () => sessao.mudarAparencia(destaque: d)),
          ),
        ],
      ),
    );
  }
}

class _Sessoes extends StatefulWidget {
  const _Sessoes({required this.painel});
  final Painel painel;

  @override
  State<_Sessoes> createState() => _SessoesState();
}

class _SessoesState extends State<_Sessoes> {
  List<SessaoAberta>? _lista;
  Object? _erro;
  String? _encerrando;

  @override
  void initState() {
    super.initState();
    _carregar();
  }

  Future<void> _carregar() async {
    try {
      final l = await widget.painel.sessoes();
      if (mounted) {
        setState(() {
          _lista = l;
          _erro = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _erro = e);
    }
  }

  Future<void> _encerrar(SessaoAberta s) async {
    setState(() => _encerrando = s.id);
    await tentar(context, 'encerrar a sessão', () => widget.painel.encerrarSessao(s));
    await _carregar();
    if (mounted) setState(() => _encerrando = null);
  }

  @override
  Widget build(BuildContext context) => Bloco(
    titulo: 'Onde sua conta está aberta',
    acao: BotaoIcone(Icones.recarregar, rotulo: 'Atualizar a lista de sessões', aoTocar: _carregar),
    child: _erro != null && _lista == null
        ? Falha(explicar(_erro!, 'carregar as sessões'), tentar: _carregar)
        : _lista == null
        ? const Center(child: Passos())
        : Column(
            children: [
              for (final s in _lista!)
                Row(
                  children: [
                    Icone(s.aplicativo ? Icones.celular : Icones.computador, cor: context.cores.tinta2),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Padding(
                        padding: const EdgeInsets.symmetric(vertical: 8),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(s.aparelho, style: context.textos.labelLarge),
                            Text(
                              s.atual ? 'É este aparelho' : 'Usada ${haQuanto(s.usada)}',
                              style: context.textos.bodySmall,
                            ),
                          ],
                        ),
                      ),
                    ),
                    if (!s.atual)
                      Flexible(
                        child: Semantics(
                          label: 'Encerrar a sessão ${s.aparelho}',
                          excludeSemantics: true,
                          button: true,
                          onTap: _encerrando == null ? () => _encerrar(s) : null,
                          child: Botao(
                            'Encerrar',
                            variante: Variante.liso,
                            carregando: _encerrando == s.id,
                            aoTocar: _encerrando == null ? () => _encerrar(s) : null,
                          ),
                        ),
                      ),
                  ],
                ),
            ],
          ),
  );
}

class _TrocarSenha extends StatefulWidget {
  const _TrocarSenha({required this.sessao});
  final Sessao sessao;

  @override
  State<_TrocarSenha> createState() => _TrocarSenhaState();
}

class _TrocarSenhaState extends State<_TrocarSenha> {
  final _atual = TextEditingController(), _nova = TextEditingController();
  bool _ocupado = false;
  String? _erro;

  @override
  void dispose() {
    _atual.dispose();
    _nova.dispose();
    super.dispose();
  }

  Future<void> _trocar() async {
    if (_nova.text.length < 10) return setState(() => _erro = 'A senha nova precisa de pelo menos 10 caracteres.');
    setState(() {
      _ocupado = true;
      _erro = null;
    });
    try {
      await widget.sessao.trocarSenha(_atual.text, _nova.text);
      if (!mounted) return;
      avisar(context, 'Senha trocada. As outras sessões foram encerradas.');
      return Navigator.pop(context);
    } on SessaoEncerrada {
      return;
    } catch (e) {
      if (mounted) setState(() => _erro = explicar(e, 'trocar a senha'));
    }
    if (mounted) setState(() => _ocupado = false);
  }

  @override
  Widget build(BuildContext context) => AutofillGroup(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: 14,
      children: [
        const Text('As sessões abertas em outros aparelhos serão encerradas.'),
        Campo('Senha atual', controle: _atual, senha: true, preenche: const [AutofillHints.password]),
        Campo(
          'Senha nova',
          controle: _nova,
          senha: true,
          preenche: const [AutofillHints.newPassword],
          ajuda: 'Pelo menos 10 caracteres.',
        ),
        if (_erro case final e?) Falha(e),
        Botao('Trocar a senha', carregando: _ocupado, aoTocar: _trocar),
      ],
    ),
  );
}

class _Excluir extends StatefulWidget {
  const _Excluir({required this.sessao});
  final Sessao sessao;

  @override
  State<_Excluir> createState() => _ExcluirState();
}

class _ExcluirState extends State<_Excluir> {
  final _senha = TextEditingController();
  bool _ocupado = false;
  String? _erro;

  @override
  void dispose() {
    _senha.dispose();
    super.dispose();
  }

  Future<void> _excluir() async {
    if (_senha.text.isEmpty) return setState(() => _erro = 'Escreva sua senha para confirmar.');
    setState(() {
      _ocupado = true;
      _erro = null;
    });
    final navegador = Navigator.of(context);
    try {
      await widget.sessao.excluirConta(_senha.text);
      await HapticFeedback.mediumImpact();
      return navegador.popUntil((r) => r.isFirst);
    } on SessaoEncerrada {
      return;
    } catch (e) {
      if (mounted) setState(() => _erro = explicar(e, 'excluir a conta'));
    }
    if (mounted) setState(() => _ocupado = false);
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    spacing: 14,
    children: [
      const Text(
        'Tudo o que você guardou aqui é apagado agora, no aplicativo e no site. Ninguém consegue recuperar, nem a administração. Se quiser uma cópia, baixe antes o backup pelo site, em Ajustes.',
      ),
      Campo('Sua senha, para confirmar', controle: _senha, senha: true, preenche: const [AutofillHints.password]),
      if (_erro case final e?) Falha(e),
      Botao('Excluir de vez', variante: Variante.perigo, icone: Icones.lixo, carregando: _ocupado, aoTocar: _excluir),
      Botao('Manter a conta', variante: Variante.linha, aoTocar: () => Navigator.pop(context)),
    ],
  );
}
