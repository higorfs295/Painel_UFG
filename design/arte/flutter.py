#!/usr/bin/env python3
"""Leva a identidade do site para o aplicativo, para existir uma fonte só.

    python3 design/arte/flutter.py

Lê      web/src/app/globals.css          cores dos dois temas e dos cinco destaques
        web/public/arte/pecas.svg        peças isométricas (rode gerar.py antes, se mudou a arte)
        web/src/components/kit/icones.ts ícones
Grava   mobile/lib/ui/core/paleta.g.dart, pecas.g.dart e icones.g.dart
        os ícones de abertura do Android e do iOS (esta parte precisa do Pillow)
"""
import json
import re
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
SAIDA = RAIZ / "mobile/lib/ui/core"
AVISO = "// GERADO por design/arte/flutter.py. Não edite à mão: mude o site e rode de novo.\n"
DESTAQUES = ["orange", "blue", "violet", "emerald", "rose"]
# peças que o aplicativo usa; as outras ficam de fora para não pesar
PECAS = ["estante", "mural", "altofalante", "bancada", "catraca", "capivara", "canteiro", "placas"]


def camelo(nome: str) -> str:
    a, *resto = nome.split("-")
    return a + "".join(p.capitalize() for p in resto)


# ── cores ────────────────────────────────────────────────────────────────────
def blocos(css: str) -> dict[str, dict[str, str]]:
    """Junta as declarações de cada seletor que interessa, na ordem em que aparecem."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    r: dict[str, dict[str, str]] = {}
    for seletor, corpo in re.findall(r"([^{};]+)\{([^{}]*)\}", css):
        seletor = " ".join(seletor.split())
        if seletor in (":root", ".dark") or re.fullmatch(r'(\.dark)?\[data-accent="\w+"\]', seletor):
            r.setdefault(seletor, {}).update(re.findall(r"--([\w-]+):\s*([^;]+);", corpo))
    return r


def cor(v: str) -> str | None:
    v = v.strip()
    if m := re.fullmatch(r"#([0-9a-fA-F]{6})", v):
        return f"0xFF{m[1].upper()}"
    if m := re.fullmatch(r"rgb\((\d+) (\d+) (\d+) / ([\d.]+)\)", v):
        return "0x%02X%02X%02X%02X" % (round(float(m[4]) * 255), int(m[1]), int(m[2]), int(m[3]))
    return None  # var(...), fontes: não são cor direta


def gerar_paleta() -> list[str]:
    b = blocos((RAIZ / "web/src/app/globals.css").read_text("utf8"))
    nomes = [n for n, v in b[":root"].items() if cor(v)]
    materiais = [n for n in nomes if n.startswith("m-")]
    comuns = [n for n in nomes if n not in materiais]
    linhas = [AVISO, "import 'dart:ui';\n\n",
              "/// As cores do site, com os mesmos nomes de web/src/app/globals.css.\n",
              "class Paleta {\n  const Paleta({\n"]
    linhas += [f"    required this.{camelo(n)},\n" for n in comuns]
    linhas += ["    required this.materiais,\n  });\n\n"]
    linhas += [f"  final Color {camelo(n)};\n" for n in comuns]
    linhas += ["\n  /// Tintas das peças, na ordem que pecas.g.dart usa.\n  final List<Color> materiais;\n"]
    for i, n in enumerate(materiais):
        linhas.append(f"  Color get {camelo(n)} => materiais[{i}];\n")
    linhas.append("}\n\n")
    for tema, base in (("claro", ":root"), ("escuro", ".dark")):
        linhas.append(f"const Map<String, Paleta> {tema}PorDestaque = {{\n")
        for d in DESTAQUES:
            v = {**b[":root"], **(b[".dark"] if tema == "escuro" else {})}
            v |= b.get(f'[data-accent="{d}"]', {}) if tema == "claro" else b.get(f'.dark[data-accent="{d}"]', {})
            linhas.append(f"  '{d}': Paleta(\n")
            linhas += [f"    {camelo(n)}: Color({cor(v[n])}),\n" for n in comuns]
            linhas.append("    materiais: [\n")
            linhas += [f"      Color({cor(v[n])}),\n" for n in materiais]
            linhas.append("    ],\n  ),\n")
        linhas.append("};\n\n" if tema == "claro" else "};\n")
    (SAIDA / "paleta.g.dart").write_text("".join(linhas), "utf8")
    return materiais


# ── peças ────────────────────────────────────────────────────────────────────
def gerar_pecas(materiais: list[str]) -> None:
    svg = (RAIZ / "web/public/arte/pecas.svg").read_text("utf8")
    linhas = [AVISO, "import 'desenho.dart';\n"]
    for nome in PECAS:
        m = re.search(rf'<symbol id="{nome}" viewBox="([^"]+)"[^>]*>(.*?)</symbol>', svg, re.S)
        assert m, nome
        caixa = [float(x) for x in m[1].split()]
        linhas.append(f"\nconst {nome} = Peca({', '.join(f'{x:g}' for x in caixa)}, [\n")
        for atributos in re.findall(r"<path ([^>]+?)/?>", m[2]):
            estilo = re.search(r'style="([^"]+)"', atributos)[1]
            d = re.search(r'\bd="([^"]+)"', atributos)[1]
            if t := re.search(r"stroke:var\(--([\w-]+)\)", estilo):
                largura = float(re.search(r'stroke-width="([\d.]+)"', atributos)[1])
                linhas.append(f"  Traco({materiais.index(t[1])}, '{d}', {largura:g}),\n")
            else:
                f = re.search(r"fill:var\(--([\w-]+)\)", estilo)
                linhas.append(f"  Traco({materiais.index(f[1])}, '{d}'),\n")
        linhas.append("]);\n")
    (SAIDA / "pecas.g.dart").write_text("".join(linhas), "utf8")


def gerar_icones() -> None:
    ts = (RAIZ / "web/src/components/kit/icones.ts").read_text("utf8")
    linhas = [AVISO, "// Desenhos do pixelarticons 2.4.2 (MIT, (c) 2019 Gerrit Halfmann), em 24x24.\n\n",
              "abstract final class Icones {\n"]
    for nome, d in re.findall(r'"([\w-]+)":\s*"([Mm][^"]+)"', ts):
        linhas.append(f"  static const {camelo(nome)} =\n      '{d}';\n")
    linhas.append("}\n")
    (SAIDA / "icones.g.dart").write_text("".join(linhas), "utf8")


# ── ícone do aplicativo: a marca do site (web/src/components/brand.tsx) ──────
NOITE, VIDRO, LUZ = "#01172F", "#E8EEF6", "#FFC53D"
MARCA = [  # polígonos em 24x24; o fundo é a própria cor do ícone
    (VIDRO, [(7, 3), (11, 3), (11, 11), (3, 11), (3, 7)]),
    (VIDRO, [(13, 3), (21, 3), (21, 11), (13, 11)]),
    (VIDRO, [(3, 13), (11, 13), (11, 21), (3, 21)]),
    (LUZ, [(13, 13), (21, 13), (21, 17), (17, 21), (13, 21)]),
]


def gerar_icone_do_app() -> None:
    from PIL import Image, ImageDraw

    def pintar(lado: int, ocupacao: float) -> "Image.Image":
        escala = 4
        im = Image.new("RGB", (lado * escala, lado * escala), NOITE)
        d = ImageDraw.Draw(im)
        k = lado * escala * ocupacao / 24
        o = lado * escala * (1 - ocupacao) / 2
        for c, pontos in MARCA:
            d.polygon([(o + x * k, o + y * k) for x, y in pontos], fill=c)
        return im.resize((lado, lado), Image.LANCZOS)

    res = RAIZ / "mobile/android/app/src/main/res"
    for pasta, lado in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96), ("xxhdpi", 144), ("xxxhdpi", 192)):
        pintar(lado, 0.78).save(res / f"mipmap-{pasta}/ic_launcher.png", optimize=True)
    # Android 8+: o sistema recorta na forma do aparelho, então o desenho fica na área segura (66/108)
    k, o = 54 / 24, 27
    caminhos = "".join(
        f'    <path android:fillColor="{c}" android:pathData="M'
        + " L".join(f"{o + x * k:g},{o + y * k:g}" for x, y in p) + ' Z" />\n' for c, p in MARCA)
    (res / "drawable/ic_marca.xml").write_text(
        '<!-- GERADO por design/arte/flutter.py -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
        '    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n'
        + caminhos + "</vector>\n", "utf8")
    (res / "mipmap-anydpi-v26").mkdir(exist_ok=True)
    (res / "mipmap-anydpi-v26/ic_launcher.xml").write_text(
        '<!-- GERADO por design/arte/flutter.py -->\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@color/marca" />\n    <foreground android:drawable="@drawable/ic_marca" />\n'
        '    <monochrome android:drawable="@drawable/ic_marca" />\n</adaptive-icon>\n', "utf8")
    (res / "values/colors.xml").write_text(
        f'<!-- GERADO por design/arte/flutter.py -->\n<resources>\n    <color name="marca">{NOITE}</color>\n</resources>\n', "utf8")

    ios = RAIZ / "mobile/ios/Runner/Assets.xcassets"
    for i in json.loads((ios / "AppIcon.appiconset/Contents.json").read_text())["images"]:
        if "filename" in i:
            lado = round(float(i["size"].split("x")[0]) * int(i["scale"][0]))
            pintar(lado, 0.78).save(ios / "AppIcon.appiconset" / i["filename"], optimize=True)
    for sufixo, lado in (("", 96), ("@2x", 192), ("@3x", 288)):
        pintar(lado, 0.9).save(ios / f"LaunchImage.imageset/LaunchImage{sufixo}.png", optimize=True)


if __name__ == "__main__":
    mats = gerar_paleta()
    gerar_pecas(mats)
    gerar_icones()
    gerar_icone_do_app()
    print(f"{len(mats)} materiais, {len(PECAS)} peças; arquivos em {SAIDA.relative_to(RAIZ)}")
