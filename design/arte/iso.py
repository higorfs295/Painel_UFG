"""Motor isométrico 2:1 mínimo: caixas e desenhos sobre as faces, com saída em SVG.

Eixos: x cresce para a direita-baixo, y para a esquerda-baixo, z para cima. O observador
está em (+x, +y, +z), então de cada caixa se veem o topo, a face "e" (esquerda, plano y
máximo, corre em x) e a face "d" (direita, plano x máximo, corre em y).

Nenhuma cor sai fixa daqui: cada polígono recebe uma variável CSS (--m-<material>-<1|2|3>),
e o tema claro/escuro e a cor de destaque são resolvidos no navegador.
"""
from __future__ import annotations

import math

U = 16.0  # pixels por unidade do mundo


def proj(x: float, y: float, z: float) -> tuple[float, float]:
    return ((x - y) * U, (x + y) * U / 2 - z * U)


def fmt(v: float) -> str:
    s = f"{v:.1f}"
    return s[:-2] if s.endswith(".0") else s


def pts(ps) -> str:
    return " ".join(f"{fmt(a)},{fmt(b)}" for a, b in ps)


class Peca:
    """Uma peça: lista de elementos SVG desenhados do fundo para a frente."""

    def __init__(self, nome: str):
        self.nome = nome
        self.el: list[str] = []
        self.ext: list[tuple[float, float]] = []

    # ── primitivas ────────────────────────────────────────────────────────────
    def poli(self, p3, cor: str, extra: str = "") -> "Peca":
        p = [proj(*q) for q in p3]
        self.ext += p
        self.el.append(f'<path style="fill:var(--m-{cor})"{extra} d="M{pts(p)}z"/>')
        return self

    def linha(self, p3, cor: str, esp: float = 1.5) -> "Peca":
        p = [proj(*q) for q in p3]
        self.ext += p
        self.el.append(
            f'<path style="fill:none;stroke:var(--m-{cor})" stroke-width="{fmt(esp)}" '
            f'stroke-linecap="round" stroke-linejoin="round" d="M{pts(p)}"/>')
        return self

    def caixa(self, x, y, z, w, d, h, mat: str) -> "Peca":
        self.poli([(x, y, z + h), (x + w, y, z + h), (x + w, y + d, z + h), (x, y + d, z + h)], f"{mat}-1")
        self.poli([(x, y + d, z), (x + w, y + d, z), (x + w, y + d, z + h), (x, y + d, z + h)], f"{mat}-2")
        self.poli([(x + w, y, z), (x + w, y + d, z), (x + w, y + d, z + h), (x + w, y, z + h)], f"{mat}-3")
        return self

    # desenhos sobre uma face: (a0,b0)-(a1,b1) = ao longo da face × altura
    def fe(self, y, x0, z0, x1, z1, cor) -> "Peca":
        return self.poli([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], cor)

    def fd(self, x, y0, z0, y1, z1, cor) -> "Peca":
        return self.poli([(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)], cor)

    def topo(self, z, x0, y0, x1, y1, cor) -> "Peca":
        return self.poli([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], cor)

    def disco(self, eixo, c, r, cor, n=28) -> "Peca":
        """Círculo no plano perpendicular a `eixo` ('x', 'y' ou 'z')."""
        cx, cy, cz = c
        ps = []
        for i in range(n):
            a = 2 * math.pi * i / n
            u, v = r * math.cos(a), r * math.sin(a)
            ps.append({"x": (cx, cy + u, cz + v), "y": (cx + u, cy, cz + v), "z": (cx + u, cy + v, cz)}[eixo])
        return self.poli(ps, cor)

    def cilindro(self, x, y, z, r, h, mat, n=28) -> "Peca":
        """Cilindro em pé: a lateral é cortada em claro (esquerda) e escuro (direita)."""
        a0 = math.pi / 4  # a silhueta 2:1 vira no eixo x = -y
        borda = [(x + r * math.cos(a0 + math.pi * (0.5 - i / n)), y + r * math.sin(a0 + math.pi * (0.5 - i / n))) for i in range(n + 1)]
        meio = n // 2
        esq, dir_ = borda[: meio + 1], borda[meio:]
        for lado, t in ((esq, 2), (dir_, 3)):
            self.poli([(a, b, z) for a, b in lado] + [(a, b, z + h) for a, b in reversed(lado)], f"{mat}-{t}")
        return self.disco("z", (x, y, z + h), r, f"{mat}-1", n)

    def sombra(self, x0, y0, x1, y1) -> "Peca":
        """Sombra chapada no chão (plano, sem desfoque)."""
        return self.poli([(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], "sombra")

    # ── saída ─────────────────────────────────────────────────────────────────
    def moldura(self, folga=2.0):
        xs = [p[0] for p in self.ext]
        ys = [p[1] for p in self.ext]
        return min(xs) - folga, min(ys) - folga, max(xs) - min(xs) + 2 * folga, max(ys) - min(ys) + 2 * folga

    def simbolo(self) -> str:
        x, y, w, h = self.moldura()
        return (f'<symbol id="{self.nome}" viewBox="{fmt(x)} {fmt(y)} {fmt(w)} {fmt(h)}">' + "".join(self.el) + "</symbol>")
