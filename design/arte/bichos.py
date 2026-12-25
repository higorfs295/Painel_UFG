"""Bitmaps desenhados à mão em texto e convertidos em SVG (um retângulo por sequência de pixels).

Letras = cor: a letra vira a variável --m-<material>; ponto = transparente.
"""
from __future__ import annotations

CORES = {"e": "madeira-3", "m": "madeira-2", "c": "madeira-1", "o": "esc-3", "p": "papel-1", "d": "dest-1", "D": "dest-3", "v": "verde-2", "V": "verde-3"}

CAPIVARA = [
    "...............ee..ee...",
    "..............emmeemme..",
    "......eeeeeeeeemmmmmmme.",
    "...eeemmmmmmmmmmmommmmme",
    "..emmccccccmmmmmmmmmmmmo",
    ".emmcccccccccmmmmmmmmmme",
    ".emmmccccccccmmmmmmmmme.",
    "emmmmmmmmmmmmmmmmmeeee..",
    "emmmmmmmmmmmmmmmme......",
    "emmmmmmmmmmmmmmmme......",
    ".emmmmmmmmmmmmmmme......",
    ".eemmmeeeeeemmmee.......",
    "..emmme....emmme........",
    "..eeeee....eeeee........",
]


def svg_bitmap(nome: str, mapa: list[str]) -> str:
    larg = max(len(l) for l in mapa)
    out = []
    for y, linha in enumerate(mapa):
        x = 0
        while x < len(linha):
            c = linha[x]
            if c == ".":
                x += 1
                continue
            x0 = x
            while x < len(linha) and linha[x] == c:
                x += 1
            out.append(f'<path style="fill:var(--m-{CORES[c]})" d="M{x0} {y}h{x - x0}v1h-{x - x0}z"/>')
    return f'<symbol id="{nome}" viewBox="0 0 {larg} {len(mapa)}"><g shape-rendering="crispEdges">' + "".join(out) + "</g></symbol>"


BICHOS = {"capivara": CAPIVARA}
