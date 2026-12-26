#!/usr/bin/env python3
"""Gera a arte vetorial do Painel. Só biblioteca padrão.

    python3 design/arte/gerar.py

Escreve:
  web/public/arte/pecas.svg            sprite com um <symbol> por peça (e os bitmaps)
  web/src/components/arte/pecas-indice.ts  nome → proporção de cada símbolo
  web/src/components/arte/ipe-dados.ts     galhos e flores do ipê
  web/src/components/site/matriz-demo.ts   obrigatórias de EngComp 2021, para a página pública
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

import bichos
import ipe
import pecas
from iso import fmt

RAIZ = Path(__file__).resolve().parents[2]
SPRITE = RAIZ / "web/public/arte/pecas.svg"
INDICE = RAIZ / "web/src/components/arte/pecas-indice.ts"
IPE = RAIZ / "web/src/components/arte/ipe-dados.ts"
DEMO = RAIZ / "web/src/components/site/matriz-demo.ts"
MATRIZ = RAIZ / "backend/src/seed/matriz-engcomp-2021.json"


def demo() -> str:
    """Obrigatórias da matriz real, em ordem possível de cursar (pré-requisito sempre antes)."""
    m = json.loads(MATRIZ.read_text(encoding="utf-8"))
    obrig = {d["seq"]: d for d in m["subjects"] if d["groupOpt"] == 0}
    marcos = {k["key"]: k["hours"] for k in m["milestones"]}
    # laboratório anda junto com a teoria: herda os pré-requisitos do correquisito
    for d in obrig.values():
        d["pre"] = sorted({*d["pre"], *(p for c in d["co"] if c in obrig for p in obrig[c]["pre"])}, key=str)
    prof: dict[int, int] = {}

    def nivel(q: int) -> int:
        if q not in prof:
            pre = [p for p in obrig[q]["pre"] if p in obrig]
            horas = max((marcos[p] for p in obrig[q]["pre"] if p in marcos), default=0)
            # um marco de horas empurra a disciplina para mais tarde (~400 h por período)
            prof[q] = max([1 + nivel(p) for p in pre] + [horas // 400])
        return prof[q]

    ordem = sorted(obrig, key=lambda q: (nivel(q), q))
    linhas = [[q, obrig[q]["name"], obrig[q]["hours"], [p for p in obrig[q]["pre"] if p in obrig], max((marcos[p] for p in obrig[q]["pre"] if p in marcos), default=0)] for q in ordem]
    outras = sum(r["hours"] for r in m["requirements"] if r["key"] in ("OPT", "NL", "AC"))
    return "\n".join([
        "// GERADO por design/arte/gerar.py a partir de backend/src/seed/matriz-engcomp-2021.json.",
        f'export const CURSO = {json.dumps({"nome": m["course"]["name"], "total": m["totalHours"], "outras": outras}, ensure_ascii=False)} as const;',
        "/** [seq, nome, horas, pré-requisitos, horas mínimas (marco)] numa ordem possível de cursar. */",
        "export const OBRIGATORIAS: readonly (readonly [number, string, number, readonly number[], number])[] = [",
        *[f"  {json.dumps(x, ensure_ascii=False)}," for x in linhas],
        "];",
        "",
    ])


def main() -> None:
    simbolos, indice = [], []
    for f in pecas.REG:
        p = f()
        _, _, w, h = p.moldura()
        simbolos.append(p.simbolo())
        indice.append((p.nome, w, h, (f.__doc__ or "").strip()))
    for nome, mapa in bichos.BICHOS.items():
        simbolos.append(bichos.svg_bitmap(nome, mapa))
        indice.append((nome, max(map(len, mapa)), len(mapa), "Bitmap em texto (bichos.py)."))

    SPRITE.parent.mkdir(parents=True, exist_ok=True)
    INDICE.parent.mkdir(parents=True, exist_ok=True)
    sprite = '<svg xmlns="http://www.w3.org/2000/svg">\n' + "\n".join(simbolos) + "\n</svg>\n"
    SPRITE.write_text(sprite, encoding="utf-8")
    versao = hashlib.sha256(sprite.encode()).hexdigest()[:10]
    linhas = ["// GERADO por design/arte/gerar.py. Não edite à mão.", "/** A versão é o hash do conteúdo: o navegador guarda o sprite por um ano (next.config.ts) e só baixa outro quando a arte muda. */", f'export const SPRITE = "/arte/pecas.svg?v={versao}";', "/** Nome do símbolo em /arte/pecas.svg → [largura, altura] da moldura. */", "export const PECAS = {"]
    linhas += [f"  /** {d} */\n  {n}: [{fmt(w)}, {fmt(h)}]," for n, w, h, d in indice]
    linhas += ["} as const;", "export type NomePeca = keyof typeof PECAS;", ""]
    INDICE.write_text("\n".join(linhas), encoding="utf-8")
    IPE.write_text(ipe.gerar_ts(), encoding="utf-8")
    DEMO.parent.mkdir(parents=True, exist_ok=True)
    DEMO.write_text(demo(), encoding="utf-8")
    for a in (SPRITE, INDICE, IPE, DEMO):
        print(f"{a.relative_to(RAIZ)}  {a.stat().st_size / 1024:.1f} kB")


if __name__ == "__main__":
    main()
