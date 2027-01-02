# Avisos de terceiros

O que o site e o aplicativo copiam para dentro do repositório ou servem junto. As dependências do
`package.json` e do `pubspec.yaml` seguem as licenças dos próprios pacotes.

## pixelarticons 2.4.2

Os ícones de `src/components/kit/icones.ts` são um recorte do
[pixelarticons](https://github.com/halfmage/pixelarticons), feito por `design/arte/icones.py`.

    MIT License
    
    Copyright (c) 2019 Gerrit Halfmann
    
    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:
    
    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.
    
    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.

## Fontes

**Chakra Petch** e **Atkinson Hyperlegible Next**, baixadas do Google Fonts pelo `next/font`
durante o build e servidas pelo próprio site. As duas são distribuídas sob a SIL Open Font License
1.1 ([texto da licença](https://openfontlicense.org)). O site não guarda os arquivos; o aplicativo
guarda, em `mobile/assets/fontes/`, com a licença de cada uma em `mobile/assets/licencas/`.

## Arte

As ilustrações, o ipê, a capivara e o céu são originais deste projeto, gerados pelo código de
`design/arte/` e `src/components/arte/`, e seguem a licença do repositório.

## Versões anteriores

As versões v11 e v12 usavam componentes da Tremor (MIT, © 2025 Tremor Labs, Inc.). Esse código foi
retirado na v13; o aviso correspondente está neste mesmo arquivo nos commits daquela época.
