"""As peças de cada página, como lugares de um campus inventado.

Cada função devolve uma Peca. O nome da função é o id do símbolo no sprite.
"""
from __future__ import annotations

import random

from iso import Peca

REG: list = []


def peca(f):
    REG.append(f)
    return f


@peca
def estante():
    """Disciplinas: uma estante de livros."""
    p = Peca("estante").sombra(-0.3, 0.4, 6.6, 2.6)
    r = random.Random(7)
    p.caixa(0, 0, 0, 6, 1.6, 6.4, "madeira")
    cores = ["dest-2", "vidro-2", "papel-2", "verde-2", "esc-2", "dest-1", "papel-1", "rubro-2"]
    for n in range(4):
        z = 0.35 + n * 1.5
        p.fe(1.6, 0.3, z, 5.7, z + 1.25, "esc-3")
        x = 0.4
        while x < 5.35:
            w = r.choice([0.24, 0.3, 0.38])
            if r.random() < 0.1:
                x += 0.4
                continue
            h = r.uniform(0.75, 1.12)
            if x + w > 5.6:
                break
            p.fe(1.6, x, z, x + w, z + h, r.choice(cores))
            if w > 0.28:
                p.fe(1.6, x + 0.06, z + h * 0.62, x + w - 0.06, z + h * 0.74, "papel-1")
            x += w + 0.04
    p.caixa(1.2, 0.4, 6.4, 1.5, 0.8, 0.28, "dest").caixa(1.35, 0.45, 6.68, 1.3, 0.75, 0.24, "papel")
    p.caixa(4.2, 0.3, 6.4, 0.9, 0.9, 0.7, "vidro")
    return p


@peca
def quadro():
    """Mapa curricular: um painel com o diagrama unifilar."""
    p = Peca("quadro").sombra(-0.3, 0.6, 7.6, 2.4)
    p.caixa(0.2, 0.2, 0, 0.5, 1, 1, "metal").caixa(6.2, 0.2, 0, 0.5, 1, 1, "metal")
    p.caixa(0, 0, 1, 7, 1.3, 5, "esc")
    y = 1.3
    p.fe(y, 0.3, 1.3, 6.7, 5.7, "tela")
    n = {"a": (1.0, 4.9), "b": (1.0, 3.4), "c": (1.0, 2.0), "d": (2.9, 4.2), "e": (2.9, 2.6), "f": (4.6, 4.9), "g": (4.6, 3.4), "h": (6.0, 4.2), "i": (6.0, 2.3)}
    for a, b, on in [("a", "d", 1), ("b", "d", 1), ("b", "e", 1), ("c", "e", 0), ("d", "f", 1), ("d", "g", 0), ("e", "g", 0), ("f", "h", 0), ("g", "h", 0), ("g", "i", 0)]:
        (x0, z0), (x1, z1) = n[a], n[b]
        m = (x0 + x1) / 2
        p.linha([(x0, y, z0), (m, y, z0), (m, y, z1), (x1, y, z1)], "dest-1" if on else "metal-3", 2 if on else 1.4)
    for k, (x, z) in n.items():
        p.disco("y", (x, y, z), 0.34, "dest-1" if k in "abdf" else "metal-2", 6)
    p.caixa(2.8, 0.3, 6, 1.4, 0.7, 0.35, "metal").linha([(3.5, 0.6, 6.35), (3.5, 0.6, 7.3)], "metal-3", 2)
    p.disco("y", (3.5, 0.6, 7.45), 0.22, "rubro-1", 14)
    return p


@peca
def torre():
    """Cronograma: a torre do relógio."""
    p = Peca("torre").sombra(-0.4, 0.4, 3.6, 3.4)
    p.caixa(-0.3, -0.3, 0, 3.2, 3.2, 0.4, "conc").caixa(0, 0, 0.4, 2.6, 2.6, 5.4, "conc")
    for z in (1.1, 2.0, 2.9):
        p.fe(2.6, 1.0, z, 1.6, z + 0.5, "esc-3").fd(2.6, 1.0, z, 1.6, z + 0.5, "esc-3")
    p.caixa(-0.15, -0.15, 4.1, 2.9, 2.9, 2.7, "dest")
    for eixo, c in (("y", (1.3, 2.75, 5.45)), ("x", (2.75, 1.3, 5.45))):
        p.disco(eixo, c, 1.08, "esc-2").disco(eixo, c, 0.92, "papel-1")
    p.linha([(1.3, 2.75, 5.45), (1.3, 2.75, 6.1)], "esc-3", 2.4).linha([(1.3, 2.75, 5.45), (1.78, 2.75, 5.2)], "esc-3", 2.4)
    p.linha([(2.75, 1.3, 5.45), (2.75, 1.3, 6.1)], "esc-3", 2.4).linha([(2.75, 1.3, 5.45), (2.75, 0.85, 5.2)], "esc-3", 2.4)
    p.caixa(-0.35, -0.35, 6.8, 3.3, 3.3, 0.3, "conc").caixa(0.7, 0.7, 7.1, 1.2, 1.2, 0.7, "esc")
    p.linha([(1.3, 1.3, 7.8), (1.3, 1.3, 9.0)], "metal-3", 2)
    return p


@peca
def mural():
    """Agenda: o mural de prazos."""
    p = Peca("mural").sombra(-0.2, 0.8, 7.4, 2)
    p.caixa(0.5, 0.5, 0, 0.35, 0.35, 5.8, "madeira").caixa(6.1, 0.5, 0, 0.35, 0.35, 5.8, "madeira")
    p.caixa(0, 0.4, 1.7, 7, 0.55, 4.2, "madeira").fe(0.95, 0.3, 2.0, 6.7, 5.6, "conc-2")
    y = 0.96
    p.fe(y, 0.7, 2.6, 3.5, 5.3, "papel-1").fe(y, 0.7, 4.75, 3.5, 5.3, "rubro-2")
    for i in range(4):
        for j in range(3):
            x, z = 0.95 + i * 0.63, 2.8 + j * 0.62
            p.fe(y, x, z, x + 0.42, z + 0.42, "dest-1" if (i, j) == (2, 1) else "conc-1")
    p.poli([(3.9, y, 3.9), (5.0, y, 4.0), (4.9, y, 5.2), (3.8, y, 5.1)], "dest-1").poli([(5.2, y, 4.1), (6.4, y, 3.95), (6.5, y, 5.2), (5.3, y, 5.35)], "vidro-1")
    p.fe(y, 4.0, 2.3, 6.3, 3.5, "papel-2")
    for z in (2.6, 2.9, 3.2):
        p.linha([(4.25, y, z), (5.9 if z > 2.7 else 5.2, y, z)], "metal-3", 1.4)
    for x, z in ((2.1, 5.35), (4.4, 5.05), (5.9, 5.15), (5.1, 3.45)):
        p.disco("y", (x, y + 0.02, z), 0.13, "rubro-1", 12)
    p.caixa(-0.2, 0.2, 5.9, 7.4, 0.95, 0.25, "esc")
    return p


def muda(p, x, y, z, h, flor):
    p.linha([(x, y, z), (x, y, z + h)], "verde-3", 2)
    for k, s in ((0.45, -1), (0.65, 1), (0.82, -1)):
        zz = z + h * k
        p.poli([(x, y, zz), (x + 0.42 * s, y - 0.1 * s, zz + 0.34), (x + 0.62 * s, y - 0.2 * s, zz + 0.12), (x + 0.3 * s, y, zz - 0.06)], "verde-2" if s > 0 else "verde-1")
    if flor:
        for dx, dz in ((0, 0.14), (0.2, 0), (-0.2, 0), (0.1, -0.16), (-0.1, -0.16)):
            p.disco("y", (x + dx, y, z + h + dz), 0.15, "dest-1", 10)
        p.disco("y", (x, y + 0.01, z + h), 0.1, "dest-3", 10)


@peca
def canteiro():
    """Extras: o canteiro de mudas de ipê."""
    p = Peca("canteiro").sombra(-0.2, 0.6, 7.4, 4)
    p.caixa(0, 0, 0, 6.8, 3.2, 1.1, "conc").topo(1.1, 0.3, 0.3, 6.5, 2.9, "terra-1")
    for i, (x, h, f) in enumerate([(0.9, 1.6, 0), (2.2, 2.4, 1), (3.6, 1.2, 0), (4.8, 3.1, 1), (6.0, 1.9, 0)]):
        muda(p, x, 1.0, 1.1, h, f)
    for x, h, f in [(1.5, 0.9, 0), (3.0, 1.5, 1), (5.4, 1.1, 0)]:
        muda(p, x, 2.2, 1.1, h, f)
    # regador
    p.cilindro(6.4, 4.5, 0, 0.62, 1.1, "vidro").linha([(6.0, 4.9, 0.6), (5.0, 5.4, 1.35)], "vidro-3", 4).linha([(6.9, 4.1, 0.3), (7.5, 3.8, 0.9), (6.9, 4.1, 1.3)], "vidro-3", 3)
    return p


@peca
def arquivo():
    """Histórico: os arquivos de aço."""
    p = Peca("arquivo").sombra(-0.2, 0.6, 6.8, 3.4)
    for i in range(3):
        x = i * 2.05
        mat = "metal" if i != 1 else "esc"
        p.caixa(x, 0, 0, 2, 2, 5.2, mat)
        for j in range(4):
            z = 0.25 + j * 1.24
            if i == 2 and j == 2:
                continue
            p.fe(2, x + 0.15, z, x + 1.85, z + 1.08, f"{mat}-1").fe(2, x + 0.6, z + 0.62, x + 1.4, z + 0.86, "papel-1").fe(2, x + 0.75, z + 0.28, x + 1.25, z + 0.4, "esc-3")
    # gaveta aberta
    z = 0.25 + 2 * 1.24
    p.fe(2, 4.25, z, 5.95, z + 1.08, "esc-3")
    p.caixa(4.3, 2, z, 1.6, 1.5, 0.75, "metal")
    for k in range(5):
        yy = 2.2 + k * 0.24
        p.poli([(4.45, yy, z + 0.6), (5.75, yy, z + 0.6), (5.75, yy, z + 1.15 + 0.1 * (k % 2)), (4.45, yy, z + 1.15 + 0.1 * (k % 2))], "papel-1" if k % 2 else "dest-1")
    p.fe(3.5, 4.2, z - 0.05, 6.0, z + 1.0, "metal-1").fe(3.51, 4.7, z + 0.6, 5.5, z + 0.82, "papel-1").fe(3.51, 4.85, z + 0.25, 5.35, z + 0.38, "esc-3")
    p.caixa(0.3, 0.4, 5.2, 1.4, 1.2, 0.3, "dest").caixa(0.4, 0.5, 5.5, 1.2, 1.0, 0.26, "papel").caixa(0.35, 0.45, 5.76, 1.3, 1.1, 0.3, "vidro")
    return p


@peca
def placas():
    """Recomendações: o poste de direções."""
    p = Peca("placas").sombra(1.6, 1.4, 5.4, 2.4)
    p.caixa(1.6, 0.6, 0, 1.2, 1.2, 0.35, "conc").caixa(2.0, 1.0, 0.35, 0.4, 0.4, 7.4, "metal")

    def seta(z, x0, x1, mat, sent):
        y, h, t = 1.45, 1.15, 0.28
        ponta = x1 + 0.7 if sent > 0 else x0 - 0.7
        if sent > 0:
            front = [(x0, z), (x1, z), (ponta, z + h / 2), (x1, z + h), (x0, z + h)]
        else:
            front = [(ponta, z + h / 2), (x0, z), (x1, z), (x1, z + h), (x0, z + h)]
        p.poli([(a, y, b) for a, b in front] , f"{mat}-3")
        if sent > 0:
            p.poli([(x0, y, z + h), (x1, y, z + h), (x1, y + t, z + h), (x0, y + t, z + h)], f"{mat}-1")
            p.poli([(x1, y, z + h), (ponta, y, z + h / 2), (ponta, y + t, z + h / 2), (x1, y + t, z + h)], f"{mat}-1")
            p.poli([(x1, y, z), (ponta, y, z + h / 2), (ponta, y + t, z + h / 2), (x1, y + t, z)], f"{mat}-3")
        else:
            p.poli([(x0, y, z + h), (x1, y, z + h), (x1, y + t, z + h), (x0, y + t, z + h)], f"{mat}-1")
            p.poli([(x1, y, z), (x1, y, z + h), (x1, y + t, z + h), (x1, y + t, z)], f"{mat}-3")
        p.poli([(a, y + t, b) for a, b in front], f"{mat}-2")
        a, b = (x0 + 0.4, x1 - 0.1) if sent > 0 else (x0 + 0.1, x1 - 0.4)
        ink = "esc-3" if mat in ("dest", "papel") else "papel-1"
        p.linha([(a, y + t, z + 0.72), (b, y + t, z + 0.72)], ink, 2.2).linha([(a, y + t, z + 0.4), (a + (b - a) * 0.55, y + t, z + 0.4)], ink, 2.2)

    seta(6.0, 0.7, 4.4, "dest", 1)
    seta(4.4, -0.4, 3.0, "vidro", -1)
    seta(2.8, 1.2, 4.0, "papel", 1)
    return p


@peca
def altofalante():
    """Avisos: o poste com alto-falantes."""
    p = Peca("altofalante").sombra(0.9, 1.2, 4.6, 2.2)
    p.caixa(0.8, 0.6, 0, 1.4, 1.4, 0.4, "conc").caixa(1.3, 1.1, 0.4, 0.42, 0.42, 7.6, "metal")
    p.caixa(0.9, 0.8, 1.6, 1.2, 1.0, 1.7, "esc").fe(1.8, 1.1, 2.4, 1.9, 3.0, "dest-1").fe(1.8, 1.1, 1.9, 1.5, 2.15, "vidro-1")

    def corneta(z, dirx):
        if dirx:
            p.poli([(1.7, 1.15, z), (3.4, 0.4, z - 0.5), (3.4, 0.4, z + 1.3), (1.7, 1.15, z + 0.6)], "dest-2")
            p.poli([(1.7, 1.15, z + 0.6), (3.4, 0.4, z + 1.3), (3.4, 2.0, z + 1.3), (1.7, 1.45, z + 0.6)], "dest-1")
            p.disco("x", (3.4, 1.2, z + 0.4), 0.98, "dest-3").disco("x", (3.42, 1.2, z + 0.4), 0.8, "esc-3").disco("x", (3.2, 1.2, z + 0.4), 0.26, "metal-1")
        else:
            p.poli([(1.35, 1.5, z + 0.6), (0.6, 3.2, z + 1.3), (2.2, 3.2, z + 1.3), (1.65, 1.5, z + 0.6)], "conc-1")
            p.poli([(1.65, 1.5, z), (2.2, 3.2, z - 0.5), (2.2, 3.2, z + 1.3), (1.65, 1.5, z + 0.6)], "conc-3")
            p.disco("y", (1.4, 3.2, z + 0.4), 0.98, "conc-2").disco("y", (1.4, 3.22, z + 0.4), 0.8, "esc-3").disco("y", (1.4, 3.0, z + 0.4), 0.26, "metal-1")

    corneta(6.3, True)
    corneta(4.6, False)
    p.linha([(1.5, 1.3, 8.0), (1.5, 1.3, 9.0)], "metal-3", 2).disco("y", (1.5, 1.3, 9.1), 0.18, "rubro-1", 12)
    return p


@peca
def bancada():
    """Ajustes: a bancada de eletrônica."""
    p = Peca("bancada").sombra(-0.2, 0.8, 7.6, 3.6)
    p.caixa(0.1, 0.1, 0, 0.35, 0.35, 2.4, "metal").caixa(6.6, 0.1, 0, 0.35, 0.35, 2.4, "metal")
    p.caixa(0, 0, 2.7, 7, 0.3, 3.4, "conc")
    for x, z, w, h, c in [(0.6, 3.6, 0.35, 1.7, "rubro-2"), (1.3, 3.9, 0.3, 1.4, "dest-1"), (1.95, 3.4, 0.3, 1.9, "metal-3"), (4.2, 3.6, 1.1, 1.1, "vidro-2"), (5.6, 3.5, 0.9, 1.7, "esc-2")]:
        p.fe(0.31, x, z, x + w, z + h, c)
    p.disco("y", (3.1, 0.31, 4.5), 0.55, "esc-2").disco("y", (3.1, 0.32, 4.5), 0.32, "conc-2")
    p.fe(0.32, 5.75, 4.5, 6.35, 5.0, "dest-1").linha([(5.8, 0.32, 4.2), (6.3, 0.32, 4.2)], "vidro-1", 2)
    p.caixa(-0.1, 0, 2.4, 7.2, 3, 0.3, "madeira")
    p.caixa(0.1, 2.5, 0, 0.35, 0.35, 2.4, "metal").caixa(6.6, 2.5, 0, 0.35, 0.35, 2.4, "metal").caixa(4.4, 1.6, 0.0, 2.0, 1.2, 1.5, "dest")
    p.fe(2.8, 4.6, 0.85, 6.2, 1.3, "dest-1").fe(2.8, 5.2, 1.0, 5.6, 1.12, "esc-3")
    # placa, ferro de solda, lupa
    p.caixa(2.0, 1.1, 2.7, 1.9, 1.3, 0.12, "verde")
    for x, y in ((2.3, 1.4), (2.9, 1.9), (3.4, 1.35)):
        p.caixa(x, y, 2.82, 0.3, 0.3, 0.14, "esc")
    p.linha([(2.2, 2.2, 2.83), (3.7, 2.2, 2.83)], "dest-1", 1.4)
    p.cilindro(1.0, 1.4, 2.7, 0.3, 0.55, "metal", 16).linha([(1.0, 1.4, 3.3), (1.5, 1.9, 4.3)], "rubro-1", 3.4)
    p.caixa(5.0, 1.0, 2.7, 1.2, 0.9, 0.8, "vidro").fe(1.9, 5.15, 2.9, 6.05, 3.3, "tela").linha([(5.2, 1.91, 3.05), (5.4, 1.91, 3.22), (5.6, 1.91, 2.98), (5.8, 1.91, 3.2), (6.0, 1.91, 3.08)], "dest-1", 1.6)
    return p


@peca
def guiche():
    """Ajuda: o guichê de atendimento."""
    p = Peca("guiche").sombra(-0.2, 0.8, 6.2, 4.4)
    p.caixa(0, 0, 0, 5.4, 3.2, 5.0, "conc")
    p.fe(3.2, 0.5, 1.9, 4.9, 4.1, "esc-3").fe(3.2, 0.7, 2.0, 2.6, 4.0, "vidro-1").fe(3.2, 2.8, 2.0, 4.7, 4.0, "vidro-1")
    p.poli([(0.9, 3.21, 2.0), (1.5, 3.21, 2.0), (2.5, 3.21, 4.0), (1.9, 3.21, 4.0)], "papel-1")
    p.fd(5.4, 0.6, 0, 1.9, 3.4, "esc-2").fd(5.4, 0.75, 2.0, 1.75, 3.2, "vidro-2")
    p.caixa(0.2, 3.2, 1.55, 5.0, 0.7, 0.3, "madeira")
    n = 6
    for i in range(n):
        x0, x1 = -0.2 + i * 5.8 / n, -0.2 + (i + 1) * 5.8 / n
        p.poli([(x0, 3.2, 4.8), (x1, 3.2, 4.8), (x1, 4.5, 4.15), (x0, 4.5, 4.15)], "dest-1" if i % 2 == 0 else "papel-1")
        p.fe(4.5, x0, 3.85, x1, 4.15, "dest-2" if i % 2 == 0 else "papel-2")
    p.caixa(-0.2, -0.2, 5.0, 5.8, 3.6, 0.3, "conc")
    p.caixa(1.9, 1.4, 5.3, 1.7, 0.4, 1.8, "esc")
    p.linha([(2.4, 1.81, 6.45), (2.45, 1.81, 6.75), (2.75, 1.81, 6.9), (3.05, 1.81, 6.72), (3.05, 1.81, 6.42), (2.75, 1.81, 6.2), (2.75, 1.81, 5.98)], "dest-1", 3)
    p.disco("y", (2.75, 1.81, 5.65), 0.12, "dest-1", 10)
    return p


@peca
def controle():
    """Visão do sistema: a sala de controle."""
    p = Peca("controle").sombra(-0.2, 1.0, 8.2, 5)
    p.caixa(0, 0, 0, 7.4, 0.5, 5.6, "esc")
    telas = [(0.3, 3.0, 2.5, 5.2), (2.7, 3.0, 4.7, 5.2), (4.9, 3.0, 7.1, 5.2)]
    for a, b, c, d in telas:
        p.fe(0.5, a, b, c, d, "tela")
    y = 0.51
    for i, h in enumerate((0.6, 1.1, 0.8, 1.5, 1.2)):
        p.fe(y, 0.5 + i * 0.4, 3.2, 0.75 + i * 0.4, 3.2 + h, "dest-1" if i == 3 else "vidro-2")
    p.linha([(2.85, y, 3.6), (3.2, y, 4.1), (3.6, y, 3.8), (4.0, y, 4.6), (4.55, y, 4.3)], "dest-1", 2)
    p.disco("y", (5.6, y, 4.1), 0.55, "verde-2").disco("y", (5.6, y + 0.01, 4.1), 0.3, "tela", 20)
    for z in (4.6, 4.2, 3.8):
        p.linha([(6.35, y, z), (6.9, y, z)], "metal-1", 1.5)
    p.caixa(0.6, 1.9, 0, 6.2, 1.5, 1.7, "conc")
    p.poli([(0.6, 1.9, 2.2), (6.8, 1.9, 2.2), (6.8, 3.4, 1.7), (0.6, 3.4, 1.7)], "esc-1").poli([(6.8, 1.9, 1.7), (6.8, 1.9, 2.2), (6.8, 3.4, 1.7)], "esc-3")
    r = random.Random(3)
    for i in range(11):
        for j in range(3):
            x, yy = 0.95 + i * 0.53, 2.15 + j * 0.4
            zz = 2.2 - (yy - 1.9) / 3
            p.poli([(x, yy, zz), (x + 0.3, yy, zz), (x + 0.3, yy + 0.22, zz - 0.073), (x, yy + 0.22, zz - 0.073)], r.choice(["dest-1", "vidro-1", "metal-2", "metal-2", "rubro-1", "verde-1"]))
    p.fe(3.4, 1.0, 0.3, 3.4, 1.4, "conc-1").fe(3.4, 3.8, 0.3, 6.3, 1.4, "conc-1")
    p.cilindro(3.6, 4.7, 0, 0.5, 0.2, "metal").linha([(3.6, 4.7, 0.2), (3.6, 4.7, 1.0)], "metal-3", 3).cilindro(3.6, 4.7, 1.0, 0.62, 0.25, "dest")
    return p


@peca
def catraca():
    """Usuários: a catraca com leitor de crachá."""
    p = Peca("catraca").sombra(-0.2, 0.4, 5.8, 5.2)
    p.caixa(0, 0, 0, 4.2, 1.2, 2.9, "metal").topo(2.9, 0.4, 0.2, 1.8, 1.0, "tela").poli([(0.7, 0.45, 2.91), (1.1, 0.75, 2.91), (1.6, 0.35, 2.91), (1.45, 0.3, 2.91), (1.1, 0.55, 2.91), (0.85, 0.35, 2.91)], "verde-1")
    p.fe(1.2, 0.3, 0.4, 3.9, 2.4, "metal-1").disco("y", (3.1, 1.21, 2.0), 0.42, "esc-2")
    for a, b in (((3.1, 1.3, 2.0), (3.1, 3.5, 2.0)), ((3.1, 1.3, 2.0), (3.9, 2.6, 0.9)), ((3.1, 1.3, 2.0), (2.3, 2.6, 0.9))):
        p.linha([a, b], "dest-2", 5)
    p.caixa(0, 3.7, 0, 4.2, 1.2, 2.9, "metal").topo(2.9, 0.4, 3.9, 1.8, 4.7, "tela").linha([(0.85, 4.1, 2.91), (1.35, 4.5, 2.91)], "rubro-1", 2.4).linha([(0.85, 4.5, 2.91), (1.35, 4.1, 2.91)], "rubro-1", 2.4)
    p.fe(4.9, 0.3, 0.4, 3.9, 2.4, "esc-2").fe(4.91, 0.6, 1.0, 1.9, 1.9, "papel-1").fe(4.92, 0.75, 1.3, 1.15, 1.75, "dest-1")
    for z in (1.65, 1.45, 1.2):
        p.linha([(1.3, 4.92, z), (1.75, 4.92, z)], "metal-3", 1.4)
    return p


def mini(p, x, y, z, w, d, n, mat, acesas):
    for i in range(n):
        zz = z + i * 0.42
        p.caixa(x, y, zz, w, d, 0.42, mat)
        k = 0
        while 0.15 + k * 0.32 + 0.2 < w:
            p.fe(y + d, x + 0.12 + k * 0.32, zz + 0.1, x + 0.32 + k * 0.32, zz + 0.32, "dest-1" if (i * 7 + k * 3) % 5 < acesas else "esc-3")
            k += 1


@peca
def maquete():
    """Cursos: a mesa com as maquetes das matrizes."""
    p = Peca("maquete").sombra(0, 1, 8, 5.4)
    for x, y in ((0.2, 0.2), (6.4, 0.2)):
        p.caixa(x, y, 0, 0.4, 0.4, 2.2, "madeira")
    p.caixa(0, 0, 2.2, 7, 4.2, 0.35, "madeira")
    p.caixa(0.2, 3.6, 0, 0.4, 0.4, 2.2, "madeira").caixa(6.4, 3.6, 0, 0.4, 0.4, 2.2, "madeira")
    p.topo(2.56, 0.4, 0.5, 6.6, 3.8, "vidro-1")
    for i in range(1, 6):
        p.linha([(0.4 + i * 1.03, 0.5, 2.57), (0.4 + i * 1.03, 3.8, 2.57)], "papel-1", 0.8)
    for j in range(1, 4):
        p.linha([(0.4, 0.5 + j * 0.82, 2.57), (6.6, 0.5 + j * 0.82, 2.57)], "papel-1", 0.8)
    mini(p, 0.8, 0.9, 2.57, 1.5, 1.1, 8, "conc", 3)
    mini(p, 2.9, 0.8, 2.57, 1.2, 1.2, 5, "papel", 2)
    mini(p, 4.8, 1.0, 2.57, 1.3, 1.3, 6, "conc", 1)
    p.cilindro(2.2, 3.0, 2.57, 0.36, 0.3, "verde", 14).cilindro(4.4, 3.1, 2.57, 0.3, 0.42, "verde", 14)
    p.linha([(5.2, 3.3, 2.6), (6.4, 2.9, 2.6)], "dest-3", 3)
    return p


@peca
def projecao():
    """Relatórios: a tela de projeção."""
    p = Peca("projecao").sombra(0, 0.6, 7.4, 2.6)
    p.linha([(3.5, 0.3, 5.4), (3.5, 0.3, 0.3)], "metal-3", 3).linha([(3.5, 0.3, 1.4), (1.9, 0.9, 0)], "metal-3", 3).linha([(3.5, 0.3, 1.4), (5.1, 0.9, 0)], "metal-3", 3)
    p.caixa(0, 0.3, 1.6, 7, 0.22, 4.4, "esc").fe(0.52, 0.25, 1.85, 6.75, 5.75, "papel-1")
    y = 0.53
    p.linha([(0.8, y, 2.4), (6.2, y, 2.4)], "metal-3", 1.4)
    for i, h in enumerate((0.7, 1.2, 1.9, 2.7, 2.1, 1.3, 0.6)):
        p.fe(y, 0.95 + i * 0.75, 2.4, 1.45 + i * 0.75, 2.4 + h, "dest-1" if i == 3 else "vidro-2")
    p.caixa(-0.15, 0.2, 6.0, 7.3, 0.42, 0.3, "metal")
    p.caixa(5.4, 3.4, 0, 1.4, 1.2, 1.5, "madeira").caixa(5.6, 3.5, 1.5, 1.0, 1.0, 0.45, "esc").disco("x", (6.6, 4.0, 1.72), 0.16, "dest-1", 12)
    return p


@peca
def cancela():
    """Períodos: a cancela que abre e fecha o semestre."""
    p = Peca("cancela").sombra(-0.2, 0.6, 9, 2.8)
    p.caixa(0, 0, 0, 2.4, 2.2, 4.4, "conc").fe(2.2, 0.4, 1.8, 2.0, 3.6, "vidro-1").fd(2.4, 0.4, 1.8, 1.8, 3.6, "vidro-2").caixa(-0.3, -0.3, 4.4, 3.0, 2.8, 0.35, "dest")
    p.caixa(3.2, 0.8, 0, 0.9, 0.9, 2.0, "esc").fe(1.7, 3.4, 1.2, 3.9, 1.7, "dest-1")
    x0, z0, x1, z1 = 3.65, 1.75, 9.2, 4.0
    n = 8
    for i in range(n):
        a, b = i / n, (i + 1) / n
        xa, xb, za, zb = x0 + (x1 - x0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * a, z0 + (z1 - z0) * b
        p.poli([(xa, 1.75, za), (xb, 1.75, zb), (xb, 1.75, zb + 0.42), (xa, 1.75, za + 0.42)], "rubro-2" if i % 2 else "papel-1")
    p.disco("y", (3.65, 1.76, 1.95), 0.34, "metal-2")
    p.caixa(8.4, 1.2, 0, 0.3, 0.5, 1.2, "metal")
    return p


@peca
def rack():
    """Monitor: o rack de servidores."""
    p = Peca("rack").sombra(-0.2, 0.6, 5.2, 3.4)
    r = random.Random(11)
    for k, x in enumerate((0, 2.45)):
        p.caixa(x, 0, 0, 2.35, 2.2, 6.8, "esc").fe(2.2, x + 0.18, 0.3, x + 2.17, 6.5, "esc-3")
        z = 0.42
        while z < 6.3:
            h = r.choice([0.38, 0.38, 0.8])
            if z + h > 6.45:
                break
            p.fe(2.21, x + 0.28, z, x + 2.07, z + h, r.choice(["metal-3", "esc-2", "metal-3"]))
            for i in range(3):
                p.fe(2.22, x + 0.4 + i * 0.2, z + h - 0.24, x + 0.52 + i * 0.2, z + h - 0.12, r.choice(["verde-1", "verde-1", "dest-1", "vidro-1"]))
            if h > 0.5:
                for i in range(4):
                    p.fe(2.22, x + 0.42 + i * 0.38, z + 0.12, x + 0.7 + i * 0.38, z + 0.4, "esc-3")
            else:
                p.linha([(x + 1.2, 2.22, z + 0.18), (x + 1.95, 2.22, z + 0.18)], "metal-1", 1)
            z += h + 0.1
    for a, c in ((0.6, "dest-2"), (1.1, "vidro-2"), (3.0, "rubro-2")):
        p.linha([(a, 0.8, 6.8), (a, 0.8, 7.5), (a + 1.2, 0.3, 7.7), (a + 2.0, 0.0, 7.4)], c, 2.4)
    return p


@peca
def cofre():
    """Auditoria: o cofre com o livro de registros e a câmera."""
    p = Peca("cofre").sombra(-0.2, 0.6, 6.6, 4)
    p.caixa(0, 0, 0, 4.2, 3.2, 4.4, "metal").fe(3.2, 0.35, 0.35, 3.85, 4.05, "metal-1").fe(3.21, 0.6, 0.6, 3.6, 3.8, "esc-1")
    p.disco("y", (2.1, 3.22, 2.3), 0.78, "metal-1").disco("y", (2.1, 3.24, 2.3), 0.56, "esc-2")
    for dx, dz in ((0.95, 0), (-0.95, 0), (0, 0.95), (0, -0.95)):
        p.linha([(2.1, 3.25, 2.3), (2.1 + dx, 3.25, 2.3 + dz)], "dest-1", 3)
    p.disco("y", (2.1, 3.26, 2.3), 0.22, "dest-2", 14).fe(3.24, 2.95, 3.0, 3.35, 3.5, "tela")
    p.caixa(4.7, 2.2, 0, 1.5, 1.3, 1.4, "madeira").caixa(4.8, 2.3, 1.4, 1.3, 1.1, 0.3, "rubro").caixa(4.85, 2.35, 1.7, 1.2, 1.0, 0.18, "papel")
    p.linha([(0.6, 0.5, 4.4), (0.6, 0.5, 6.0), (1.2, 0.9, 6.2)], "metal-3", 3).caixa(0.9, 0.8, 5.9, 1.7, 0.7, 0.7, "papel").disco("x", (2.6, 1.15, 6.25), 0.26, "esc-3", 16).disco("x", (2.61, 1.15, 6.25), 0.12, "rubro-1", 12)
    return p


@peca
def disjuntores():
    """Configurações: o quadro de disjuntores."""
    p = Peca("disjuntores").sombra(-0.2, 0.6, 6.2, 2.8)
    p.caixa(0, 0, 0, 5.6, 1.5, 6.4, "metal").fe(1.5, 0.35, 0.5, 5.25, 6.0, "esc-3")
    for j in range(3):
        z = 0.8 + j * 1.75
        p.linha([(0.6, 1.51, z + 1.45), (5.0, 1.51, z + 1.45)], "dest-1", 2)
        for i in range(6):
            x = 0.6 + i * 0.76
            on = (i + j * 2) % 5 != 0
            p.fe(1.51, x, z, x + 0.6, z + 1.25, "papel-2").fe(1.52, x + 0.18, z + (0.6 if on else 0.2), x + 0.42, z + (1.05 if on else 0.65), "dest-2" if on else "metal-3")
            p.fe(1.52, x + 0.2, z + 0.08, x + 0.4, z + 0.16, "verde-2" if on else "rubro-2")
    p.poli([(5.6, 1.5, 0), (8.1, 1.2, 0), (8.1, 1.2, 6.4), (5.6, 1.5, 6.4)], "metal-1").poli([(6.1, 1.45, 3.4), (7.6, 1.27, 3.4), (6.85, 1.36, 5.0)], "dest-1").linha([(6.9, 1.37, 4.6), (6.7, 1.38, 4.1), (6.98, 1.36, 4.15), (6.8, 1.37, 3.7)], "esc-3", 2)
    return p
