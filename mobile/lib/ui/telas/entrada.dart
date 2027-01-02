import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../config.dart';
import '../../data/api.dart';
import '../../data/modelos.dart';
import '../../data/sessao.dart';
import '../core/ceu.dart';
import '../core/icones.g.dart';
import '../core/kit.dart';
import '../core/pecas.g.dart';
import '../core/tema.dart';

/// Entrar e criar conta, na mesma tela.
class Entrada extends StatefulWidget {
  const Entrada({super.key, required this.sessao});
  final Sessao sessao;

  @override
  State<Entrada> createState() => _EntradaState();
}

class _EntradaState extends State<Entrada> {
  final _nome = TextEditingController(), _email = TextEditingController(), _senha = TextEditingController();
  bool _criando = false, _ocupado = false, _demorando = false;
  String? _erro, _recado;
  Instancia? _instancia;

  @override
  void initState() {
    super.initState();
    if (widget.sessao.foiEncerrada) _recado = 'Sua sessão neste aparelho foi encerrada. Entre de novo.';
    // só enfeita a tela (domínios aceitos, cadastro fechado): se falhar, o login continua
    widget.sessao.instancia().then((i) {
      if (mounted) setState(() => _instancia = i);
    }, onError: (_) {});
  }

  @override
  void dispose() {
    for (final c in [_nome, _email, _senha]) {
      c.dispose();
    }
    super.dispose();
  }

  bool get _confirma => _instancia?.confirmaEmail ?? false;

  Future<void> _enviar() async {
    if (_ocupado) return;
    final email = _email.text.trim(), dominios = _instancia?.dominios ?? const [];
    final falta = _criando && _nome.text.trim().length < 2
        ? 'Escreva seu nome.'
        : !email.contains('@')
        ? 'Escreva seu e-mail completo.'
        : _criando && dominios.isNotEmpty && !_aceito(email, dominios)
        ? 'Use um e-mail de ${dominios.map((d) => '@$d').join(' ou ')}.'
        : _criando && !_confirma && _senha.text.length < 10
        ? 'A senha precisa de pelo menos 10 caracteres.'
        : !_criando && _senha.text.isEmpty
        ? 'Escreva sua senha.'
        : null;
    if (falta != null) return setState(() => _erro = falta);
    setState(() {
      _ocupado = true;
      _erro = _recado = null;
    });
    // no plano gratuito a hospedagem hiberna; quem espera merece saber por quê
    final aviso = Timer(const Duration(seconds: 5), () {
      if (mounted) setState(() => _demorando = true);
    });
    try {
      if (!_criando) {
        await widget.sessao.entrar(email, _senha.text);
        TextInput.finishAutofillContext(); // oferece guardar a senha no gerenciador do aparelho
      } else if (!await widget.sessao.cadastrar(_nome.text, email, _confirma ? null : _senha.text)) {
        _recado = 'Mandamos um link para $email. Abra a mensagem, escolha a senha e volte para entrar.';
        _criando = false;
      }
    } on Recusa catch (e) {
      _erro = e.status == 401
          ? 'E-mail ou senha inválidos.' // igual para conta que não existe
          : e.status == 409
          ? 'Este e-mail já tem conta. Entre ou peça uma senha nova.'
          : explicar(e, 'entrar');
    } catch (e) {
      _erro = explicar(e, _criando ? 'criar a conta' : 'entrar');
    }
    aviso.cancel();
    if (mounted) setState(() => _ocupado = _demorando = false);
  }

  static bool _aceito(String email, List<String> dominios) {
    final d = email.split('@').last.toLowerCase();
    return dominios.any((x) => d == x || d.endsWith('.$x'));
  }

  Future<void> _esqueci() => abrirFolha<void>(
    context,
    titulo: 'Senha nova',
    corpo: (_) => _SenhaNova(sessao: widget.sessao, email: _email.text),
  );

  @override
  Widget build(BuildContext context) {
    final fechado = _criando && _instancia?.cadastroAberto == false;
    return Scaffold(
      body: ListView(
        padding: EdgeInsets.zero,
        children: [
          Ceu(
            nome: 'entrada',
            child: Padding(
              padding: EdgeInsets.only(top: MediaQuery.paddingOf(context).top),
              child: const Cena(nomeDoApp, peca: catraca),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 22, 20, 32),
            child: AutofillGroup(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                spacing: 18,
                children: [
                  Escolha<bool>(
                    valor: _criando,
                    opcoes: const {false: 'Entrar', true: 'Criar conta'},
                    aoMudar: _ocupado
                        ? null
                        : (v) => setState(() {
                            _criando = v;
                            _erro = _recado = null;
                          }),
                  ),
                  if (_instancia?.faixa case final f?) _Recado(f),
                  if (_recado case final r?) _Recado(r),
                  if (fechado)
                    const Vazio(
                      'O cadastro está fechado nesta instância',
                      texto: 'As contas são criadas por convite. Peça o seu a um administrador.',
                    )
                  else ...[
                    if (_criando)
                      Campo(
                        'Nome',
                        controle: _nome,
                        preenche: const [AutofillHints.name],
                        acao: TextInputAction.next,
                        maximo: 120,
                      ),
                    Campo(
                      'E-mail',
                      controle: _email,
                      teclado: TextInputType.emailAddress,
                      preenche: const [AutofillHints.email, AutofillHints.username],
                      acao: TextInputAction.next,
                      ajuda: _criando && (_instancia?.dominios.isNotEmpty ?? false)
                          ? 'Aceitos: ${_instancia!.dominios.map((d) => '@$d').join(', ')}'
                          : null,
                    ),
                    if (!_criando || !_confirma)
                      Campo(
                        'Senha',
                        controle: _senha,
                        senha: true,
                        preenche: [_criando ? AutofillHints.newPassword : AutofillHints.password],
                        acao: TextInputAction.done,
                        aoEnviar: _enviar,
                        ajuda: _criando ? 'Pelo menos 10 caracteres.' : null,
                      )
                    else
                      const Text('A senha você escolhe pelo link que vai chegar no seu e-mail.'),
                    if (_erro case final e?) Falha(e),
                    Botao(
                      !_criando
                          ? 'Entrar'
                          : _confirma
                          ? 'Mandar o link'
                          : 'Criar conta',
                      largo: true,
                      carregando: _ocupado,
                      aoTocar: _enviar,
                    ),
                    if (_demorando)
                      Semantics(
                        liveRegion: true,
                        child: Text(
                          'O servidor está acordando. Pode levar até um minuto.',
                          style: TextStyle(color: context.cores.tinta2),
                        ),
                      ),
                  ],
                  if (!_criando)
                    Align(
                      alignment: Alignment.centerLeft,
                      child: Botao('Esqueci minha senha', variante: Variante.liso, aoTocar: _ocupado ? null : _esqueci),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Recado extends StatelessWidget {
  const _Recado(this.texto);
  final String texto;

  @override
  Widget build(BuildContext context) {
    final c = context.cores;
    return Semantics(
      liveRegion: true,
      child: ColoredBox(
        color: c.coSuave,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Text(texto, style: TextStyle(color: c.coTexto)),
        ),
      ),
    );
  }
}

class _SenhaNova extends StatefulWidget {
  const _SenhaNova({required this.sessao, required this.email});
  final Sessao sessao;
  final String email;

  @override
  State<_SenhaNova> createState() => _SenhaNovaState();
}

class _SenhaNovaState extends State<_SenhaNova> {
  late final _email = TextEditingController(text: widget.email);
  bool _ocupado = false;
  String? _erro, _pronto;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _pedir() async {
    if (!_email.text.contains('@')) return setState(() => _erro = 'Escreva seu e-mail completo.');
    setState(() {
      _ocupado = true;
      _erro = null;
    });
    try {
      _pronto = await widget.sessao.pedirNovaSenha(_email.text)
          ? 'Se houver conta com este e-mail, o link chega em instantes. Ele abre no navegador e vale por pouco tempo.'
          : 'Esta instância não envia e-mail. Peça um link de senha a um administrador.';
    } catch (e) {
      _erro = explicar(e, 'pedir o link');
    }
    if (mounted) setState(() => _ocupado = false);
  }

  @override
  Widget build(BuildContext context) => _pronto != null
      ? Text(_pronto!)
      : Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: 16,
          children: [
            const Text('Mandamos um link para você escolher outra senha.'),
            Campo(
              'E-mail',
              controle: _email,
              teclado: TextInputType.emailAddress,
              preenche: const [AutofillHints.email],
              aoEnviar: _pedir,
              erro: _erro,
            ),
            Botao('Mandar o link', icone: Icones.enviar, carregando: _ocupado, aoTocar: _pedir),
          ],
        );
}
