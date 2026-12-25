"""O ipê do Painel, por colonização do espaço.

Método: Runions, Lane e Prusinkiewicz, "Modeling Trees with a Space Colonization
Algorithm" (Eurographics Workshop on Natural Phenomena, 2007). Pontos de atração enchem a
copa; cada galho cresce na direção média dos pontos que estão mais perto dele e apaga os que
alcança. A espessura vem do modelo de tubos: r^n do pai = soma de r^n dos filhos.

As flores saem ordenadas: mostrar as k primeiras dá uma copa rala, porém espalhada, e é
assim que a floração acompanha as horas do aluno.
"""
from __future__ import annotations

import math
import random

from iso import fmt


def copa(r: random.Random, n: int):
    """Pontos de atração dentro de uma copa feita de elipses irregulares."""
    blobs = [(0, -168, 96, 56), (-82, -128, 62, 42), (84, -134, 64, 44), (-34, -208, 62, 36), (46, -202, 58, 38), (122, -100, 34, 24), (-124, -98, 36, 24)]
    out = []
    while len(out) < n:
        bx, by, rx, ry = r.choice(blobs)
        a, d = r.uniform(0, 2 * math.pi), math.sqrt(r.random())
        out.append((bx + rx * d * math.cos(a), by + ry * d * math.sin(a)))
    return out


def crescer(semente=12, n_atr=760, passo=5.2, alcance=58.0, morte=11.0):
    r = random.Random(semente)
    atr = copa(r, n_atr)
    nos = [(0.0, 0.0)]
    pai = [-1]
    # tronco levemente torto até a copa (como nas árvores do cerrado)
    x, y = 0.0, 0.0
    while y > -58:
        x += 1.7 * math.sin(y / 13.0) + 0.2
        y -= passo
        pai.append(len(nos) - 1)
        nos.append((x, y))
    for _ in range(260):
        if not atr:
            break
        soma: dict[int, list[float]] = {}
        for ax, ay in atr:
            melhor, bd = -1, alcance * alcance
            for i, (nx, ny) in enumerate(nos):
                d = (ax - nx) ** 2 + (ay - ny) ** 2
                if d < bd:
                    melhor, bd = i, d
            if melhor >= 0:
                nx, ny = nos[melhor]
                d = math.sqrt(bd) or 1
                s = soma.setdefault(melhor, [0, 0])
                s[0] += (ax - nx) / d
                s[1] += (ay - ny) / d
        if not soma:
            alcance *= 1.3
            continue
        novos = []
        for i, (dx, dy) in soma.items():
            dx += r.uniform(-0.25, 0.25)
            dy += r.uniform(-0.25, 0.25) + 0.06  # um pouco de peso: a ponta cai
            m = math.hypot(dx, dy) or 1
            novos.append((nos[i][0] + dx / m * passo, nos[i][1] + dy / m * passo, i))
        for nx, ny, i in novos:
            if min((nx - a) ** 2 + (ny - b) ** 2 for a, b in nos) > 2.0:
                pai.append(i)
                nos.append((nx, ny))
        atr = [(ax, ay) for ax, ay in atr if min((ax - a) ** 2 + (ay - b) ** 2 for a, b in nos) > morte * morte]
    return nos, pai


def galhos(nos, pai, n=2.35, ponta=0.62):
    filhos = [[] for _ in nos]
    for i, p in enumerate(pai):
        if p >= 0:
            filhos[p].append(i)
    raio = [0.0] * len(nos)
    for i in range(len(nos) - 1, -1, -1):  # os filhos têm sempre índice maior
        raio[i] = ponta if not filhos[i] else sum(raio[f] ** n for f in filhos[i]) ** (1 / n)
    maior = raio[0]
    # engrossa mais a base do que as pontas (tronco de ipê é robusto, os ramos são finos)
    raio = [max(0.6, v * (1 + 0.75 * (v / maior) ** 1.5)) for v in raio]

    # cadeias: do nó de bifurcação seguindo sempre o filho mais grosso
    formas = []
    pilha = [(0, 0)]
    while pilha:
        ini, origem = pilha.pop()
        cad = [origem, ini] if origem != ini else [ini]
        cur = ini
        while filhos[cur]:
            fs = sorted(filhos[cur], key=lambda f: -raio[f])
            for f in fs[1:]:
                pilha.append((f, cur))
            cur = fs[0]
            cad.append(cur)
        if len(cad) >= 2:
            formas.append(cad)

    def contorno(cad):
        esq, dir_ = [], []
        passo = 1 if len(cad) < 8 else 2
        idx = list(range(0, len(cad), passo))
        if idx[-1] != len(cad) - 1:
            idx.append(len(cad) - 1)
        for k, j in enumerate(idx):
            x, y = nos[cad[j]]
            a = nos[cad[idx[max(0, k - 1)]]]
            b = nos[cad[idx[min(len(idx) - 1, k + 1)]]]
            dx, dy = b[0] - a[0], b[1] - a[1]
            m = math.hypot(dx, dy) or 1
            rr = raio[cad[j]] if j or cad[0] == 0 else raio[cad[min(1, len(cad) - 1)]]
            if j == len(cad) - 1:
                rr = 0.3
            esq.append((x - dy / m * rr, y + dx / m * rr))
            dir_.append((x + dy / m * rr, y - dx / m * rr))
        pts = esq + dir_[::-1]
        return "M" + " ".join(f"{fmt(a)},{fmt(b)}" for a, b in pts) + "z"

    # raízes: abre a base do tronco
    b = raio[0]
    # mesmo sentido do contorno do tronco, para a união não abrir um buraco
    base = f"M{fmt(b * 2.3)},5Q{fmt(b * 1.1)},-1 {fmt(b)},-15L{fmt(-b)},-15Q{fmt(-b * 1.15)},0 {fmt(-b * 2.1)},4Q0,1 {fmt(b * 2.3)},5z"
    return base + "".join(contorno(c) for c in formas), filhos, raio


def flores(nos, filhos, raio, semente=5):
    r = random.Random(semente)
    cand = [i for i, f in enumerate(filhos) if not f] + [i for i, f in enumerate(filhos) if f and raio[i] < 2.4 and nos[i][1] < -66]
    r.shuffle(cand)
    postas = []
    for i in cand:
        x, y = nos[i]
        for _ in range(2):
            fx, fy = x + r.uniform(-7, 7), y + r.uniform(-7, 7)
            if all((fx - a) ** 2 + (fy - b) ** 2 > 40 for a, b, *_ in postas):
                postas.append((fx, fy, r.uniform(5.2, 9.6)))
    # ordem espalhada: a próxima flor é sempre a mais distante das que já abriram
    ordem = [postas.pop(0)]
    dist = [math.inf] * len(postas)
    while postas:
        ux, uy, _ = ordem[-1]
        for k, (x, y, _) in enumerate(postas):
            dist[k] = min(dist[k], (x - ux) ** 2 + (y - uy) ** 2)
        k = max(range(len(postas)), key=lambda j: dist[j] * r.uniform(0.55, 1.0))
        ordem.append(postas.pop(k))
        dist.pop(k)
    out = []
    for x, y, t in ordem:
        # luz vem de cima, à esquerda: o tom depende da posição na copa
        luz = (-(y + 150) / 85) + (-x / 210) + r.uniform(-0.95, 0.95)
        tom = 1 if luz > 0.4 else 3 if luz < -0.65 else 2
        out.append((round(x), round(y), round(t, 1), tom, r.randrange(3), r.randrange(0, 360, 15)))
    return out


def petalas(semente=9, n=46):
    r = random.Random(semente)
    out = []
    for _ in range(n):
        x = r.gauss(0, 62)
        out.append((round(x), round(4 + abs(r.gauss(0, 7)) + abs(x) * 0.02, 1), round(r.uniform(1.6, 3.2), 1), r.choice([1, 1, 2, 3]), r.randrange(0, 180, 15)))
    return out


def gerar_ts() -> str:
    nos, pai = crescer()
    caminho, filhos, raio = galhos(nos, pai)
    fl = flores(nos, filhos, raio)
    pe = petalas()
    linhas = [
        "// GERADO por design/arte/gerar.py (colonização do espaço). Não edite à mão.",
        f"// {len(nos)} nós de galho, {len(fl)} cachos de flor, {len(pe)} pétalas no chão.",
        "/** Galhos e tronco num caminho só; a base do tronco fica em (0,0) e a copa sobe em y negativo. */",
        f'export const GALHOS = "{caminho}";',
        "/** [x, y, raio, tom 1–3, forma 0–2, giro] — em ordem de floração (as primeiras já se espalham pela copa). */",
        "export const FLORES: readonly (readonly [number, number, number, number, number, number])[] = " + str([list(f) for f in fl]).replace(" ", "") + ";",
        "/** [x, y, raio, tom, giro] das pétalas caídas. */",
        "export const PETALAS: readonly (readonly [number, number, number, number, number])[] = " + str([list(f) for f in pe]).replace(" ", "") + ";",
        "",
    ]
    return "\n".join(linhas)
