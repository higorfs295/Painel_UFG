# Painel no celular

Aplicativo Flutter para Android e iOS, com a mesma API e a mesma conta do site. Mostra a
integralização, a matriz com requisitos, a agenda e os avisos, e abre sem internet com a última
cópia que recebeu.

![Início, disciplinas, ficha de uma disciplina, agenda e conta, nos temas claro e escuro](telas.png)

A administração, o cronograma, as notas e o histórico continuam só no site.

## Rodar

Precisa do Flutter 3.50.4 (Dart 3.14) e da API no ar (`docs/CONTRIBUINDO.md`).

```bash
cd mobile
flutter pub get
flutter run
```

Sem configuração, o emulador Android procura a API em `http://10.0.2.2:3333` e o simulador de iOS em
`http://localhost:3333`. Num aparelho de verdade, aponte para o computador:

```bash
flutter run --dart-define=API_URL=http://192.168.0.10:3333
```

`http://` só funciona em modo de depuração. Fora dele o aplicativo recusa abrir sem um endereço
`https://`, para a senha nunca viajar em claro.

## Gerar para instalar

**Pelo GitHub, sem instalar nada:** Actions > Aplicativo > Run workflow, com o endereço da API. O APK
sai como artefato `painel-apk`. Ele é assinado com uma chave de depuração criada naquela hora:
serve para testar, a loja não aceita, e para instalar outro por cima é preciso remover o anterior.

**Na sua máquina**, com a chave de publicação:

```bash
keytool -genkey -v -keystore ~/painel.jks -keyalg RSA -keysize 2048 -validity 10000 -alias painel
```

Crie `mobile/android/key.properties` (o `.gitignore` já o deixa fora do repositório):

```properties
storeFile=/caminho/para/painel.jks
storePassword=...
keyAlias=painel
keyPassword=...
```

```bash
flutter build appbundle --dart-define=API_URL=https://sua-api.exemplo.br
```

Guarde o `.jks` e as senhas em dois lugares. Sem eles não dá para atualizar o aplicativo publicado.
A versão vem de `version` no `pubspec.yaml`, e o número depois do `+` sobe a cada envio à loja.

**iOS:** só compila num Mac com Xcode, e instalar num iPhone exige conta no programa de
desenvolvedores da Apple. O CI compila sem assinatura, o que prova o código e não a publicação.

## Como está organizado

| Pasta | O que tem |
|---|---|
| `lib/data/` | API, cofre do token, cópia no aparelho, sessão e os dados do painel. Não conhece a tela. |
| `lib/ui/core/` | Tema, kit de componentes, prédio, céu e o leitor dos desenhos. |
| `lib/ui/telas/` | Uma tela por arquivo. |
| `test/` | Testes sem rede, com um servidor de mentira. |
| `test_contrato/` | O aplicativo contra a API de verdade, com uma conta descartável. |

Os arquivos `*.g.dart`, os ícones do aplicativo e as telas de abertura são gerados a partir das cores
e das peças do site. Não edite à mão:

```bash
python3 design/arte/flutter.py
```

O estado usa `ChangeNotifier` do próprio Flutter. São quatro dependências: `http`,
`flutter_secure_storage`, `path_provider` e `material_ui`.

## Decisões de segurança

- **O token que renova a sessão** fica no Keystore (Android) ou no Keychain (iOS). A senha nunca é
  guardada, e o token de acesso só existe na memória.
- **Backup e troca de aparelho** não levam nada do aplicativo.
- **A cópia para uso sem internet** fica na pasta de cache, privada do aplicativo, e some ao sair.
  Ela não é cifrada à parte: quem tem acesso de root ao aparelho consegue ler.
- **Redirecionamento** não é seguido: levaria a senha e o token a outro endereço.
- **Servidor ocupado ou fora do ar** não desloga ninguém. Só um 401 na renovação encerra a sessão.
- **Keychain depois de reinstalar:** o iOS o mantém. Na primeira abertura o aplicativo o limpa, para
  não abrir na conta de quem usava antes.

## Testes

```bash
flutter analyze
```

```bash
flutter test
```

```bash
API_URL=http://localhost:3333 flutter test test_contrato
```

O último cria uma conta, usa tudo e a exclui. Rode contra uma API de desenvolvimento, com o cadastro
aberto, sem restrição de domínio e sem confirmação de e-mail.
