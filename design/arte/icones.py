#!/usr/bin/env python3
"""Recorta do pacote pixelarticons (MIT, Gerrit Halfmann) só os ícones que o Painel usa.

    npm pack pixelarticons && tar xzf pixelarticons-*.tgz
    python3 design/arte/icones.py package/svg

Grava web/src/components/kit/icones.ts (nome em português → caminho SVG de 24×24). O pacote
não vira dependência: para trocar ou somar um ícone, edite a tabela e rode de novo.
"""
import re
import sys
from pathlib import Path

VERSAO = "2.4.2"
NOMES = {
    # navegação
    "predio": "building-community", "livro": "book-open", "circuito": "circuit-board", "folha": "leaf",
    "arquivo": "archive", "placa": "road-sign", "semana": "calendar-weeks", "prancheta": "clipboard-note",
    "megafone": "megaphone", "maleta": "tool-case", "duvida": "circle-question", "monitor": "monitor",
    "pessoas": "users", "biblioteca": "library", "barras": "chart-bar-big", "periodo": "calendar-range",
    "servidor": "server", "escudo": "shield", "ajustes": "sliders-vertical", "mochila": "backpack",
    # ações
    "busca": "search", "mais": "plus", "menos": "minus", "fechar": "x", "certo": "check", "baixar": "download",
    "subir": "upload", "lixo": "trash", "lapis": "pencil", "copiar": "copy", "sair": "logout", "entrar": "login",
    "enviar": "send", "recarregar": "reload", "desfazer": "undo", "filtro": "filter", "externo": "external-link",
    "salvar": "save", "repetir": "repeat", "opcoes": "more-horizontal", "menu": "menu", "link": "link",
    "direita": "chevron-right", "esquerda": "chevron-left", "baixo": "chevron-down", "cima": "chevron-up",
    "trocar": "chevrons-vertical", "ordem": "sort-vertical", "seta": "arrow-right", "voltar": "arrow-left",
    "teclado": "keyboard", "quadros": "grid-2x2-2", "lista": "list-box", "play": "play", "pausa": "pause",
    # estado e objetos
    "alerta": "warning-diamond", "info": "info-box", "olho": "eye", "olho-fechado": "eye-off", "cadeado": "lock",
    "aberto": "unlock", "chave": "key", "carta": "mail", "carta-aberta": "mail-open", "nota": "note",
    "relogio": "clock", "ampulheta": "hourglass", "trofeu": "trophy", "estrela": "star", "alvo": "target",
    "marcador": "bookmark", "raio": "zap", "chip": "cpu", "banco": "database", "texto": "file-text",
    "pasta": "folder", "cracha": "membercard", "calendario": "calendar", "pessoa": "user", "pessoa-mais": "user-plus",
    "pessoa-menos": "user-minus", "pessoa-x": "user-x", "ensaio": "test-tube", "linha": "chart-line",
    "subindo": "trending-up", "cores": "colors-swatch", "sol": "sun", "lua": "moon", "computador": "laptop", "celular": "smartphone",
    "github": "github", "bandeira": "flag", "fogo": "fire", "chapeu": "crown", "festa": "party-popper",
    "ferramentas": "tools", "arvore": "tree", "mapa": "map", "meta": "goal", "globo": "globe", "sino": "bell",
    "moedas": "coins", "infinito": "infinity", "velocidade": "speed-medium", "script": "script", "aperto": "power",
    "cafe": "coffee", "tenda": "tent", "caixa": "package", "inbox": "inbox", "porta": "door-closed",
}


def main() -> None:
    origem = Path(sys.argv[1])
    saida = Path(__file__).resolve().parents[2] / "web/src/components/kit/icones.ts"
    linhas = [
        f"// GERADO por design/arte/icones.py a partir do pixelarticons {VERSAO} (MIT, (c) 2019 Gerrit Halfmann).",
        "// Não edite à mão. Licença em web/THIRD_PARTY_NOTICES.md.",
        "export const ICONES = {",
    ]
    for nome, fonte in NOMES.items():
        svg = (origem / f"{fonte}.svg").read_text(encoding="utf-8")
        d = re.findall(r'<path[^>]*\sd="([^"]+)"', svg)
        if not d or 'viewBox="0 0 24 24"' not in svg:
            raise SystemExit(f"formato inesperado: {fonte}.svg")
        linhas.append(f'  "{nome}": "{" ".join(d)}",')
    linhas += ["} as const;", "export type NomeIcone = keyof typeof ICONES;", ""]
    saida.parent.mkdir(parents=True, exist_ok=True)
    saida.write_text("\n".join(linhas), encoding="utf-8")
    print(f"{len(NOMES)} ícones, {saida.stat().st_size / 1024:.1f} kB")


if __name__ == "__main__":
    main()
