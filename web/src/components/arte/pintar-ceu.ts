// O céu das cenas: um canvas de baixa resolução pintado com pontilhado ordenado (matriz de
// Bayer 8×8), o mesmo truque das telas de poucas cores. Hora local → fase do dia; o nome da
// página é a semente do horizonte, então cada tela tem a sua serra e é sempre a mesma.

export type Fase = "amanhecer" | "dia" | "entardecer" | "noite";
export function faseDaHora(h: number): Fase {
  if (h >= 5 && h < 7.5) return "amanhecer";
  if (h >= 7.5 && h < 16.5) return "dia";
  if (h >= 16.5 && h < 18.75) return "entardecer";
  return "noite";
}

type RGB = [number, number, number];
type Paleta = { ceu: string[]; longe: string; perto: string; chao: string; chao2: string; nuvem: string | null; astro: string; tinta: "#01172f" | "#e8eef6" };

// `tinta` é a cor do texto que vai sobre o céu; as cores foram escolhidas para dar ≥ 4,5:1 em
// qualquer altura do degradê (conferido em docs/DESIGN.md).
export const PALETAS: Record<"claro" | "escuro", Record<Fase, Paleta>> = {
  claro: {
    amanhecer: { ceu: ["#a9c4ea", "#cbc7ec", "#efc9da", "#fbd3be", "#fee6be"], longe: "#b9b4d3", perto: "#7fa596", chao: "#cdd6dd", chao2: "#b9c5cf", nuvem: "#fff3ea", astro: "#fff2cf", tinta: "#01172f" },
    dia: { ceu: ["#86c7ec", "#a2d6f1", "#bfe3f5", "#daf0f7", "#eef8f4"], longe: "#9dc4cd", perto: "#6aa587", chao: "#cdd6dd", chao2: "#b9c5cf", nuvem: "#ffffff", astro: "#fff6d8", tinta: "#01172f" },
    entardecer: { ceu: ["#93a9e0", "#c5a6da", "#f1a5ab", "#f9b080", "#fdcf7a"], longe: "#c58fa6", perto: "#8d8f86", chao: "#d3cfcf", chao2: "#bdb9bf", nuvem: "#ffd9c9", astro: "#fff0b8", tinta: "#01172f" },
    noite: { ceu: ["#04142b", "#0a2444", "#133259", "#1f4473", "#2f5a8e"], longe: "#17395f", perto: "#0c2c44", chao: "#1b3350", chao2: "#142a45", nuvem: null, astro: "#f3deb6", tinta: "#e8eef6" },
  },
  escuro: {
    amanhecer: { ceu: ["#071833", "#1a2650", "#372f62", "#5f3a68", "#874861"], longe: "#33305c", perto: "#17304a", chao: "#0f2b4b", chao2: "#0a2140", nuvem: "#574575", astro: "#ffd9a0", tinta: "#e8eef6" },
    dia: { ceu: ["#041a35", "#0a2a52", "#113d6c", "#194f81", "#236194"], longe: "#164468", perto: "#0f3a4e", chao: "#0f2b4b", chao2: "#0a2140", nuvem: "#2c6292", astro: "#dfeefc", tinta: "#e8eef6" },
    entardecer: { ceu: ["#0a1533", "#241f4d", "#472959", "#743856", "#984a45"], longe: "#432a55", perto: "#1f2c45", chao: "#0f2b4b", chao2: "#0a2140", nuvem: "#6d4166", astro: "#ffcf7d", tinta: "#e8eef6" },
    noite: { ceu: ["#010b1a", "#04142b", "#071f3d", "#0b2a50", "#123764"], longe: "#0d2c4f", perto: "#08233a", chao: "#0f2b4b", chao2: "#0a2140", nuvem: null, astro: "#f3deb6", tinta: "#e8eef6" },
  },
};

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((v) => (v + 0.5) / 64);

const hex = (c: string): RGB => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

export function semente(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** Gerador pequeno e determinístico (mulberry32). */
export function sorteio(s: number) {
  let a = s >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Relevo: soma de senos com fases sorteadas (suave, sem repetição visível na largura da tela). */
function relevo(r: () => number, ondas: number[]) {
  const f = ondas.map((o) => ({ k: (2 * Math.PI) / o, p: r() * 7, a: 0.6 + r() * 0.4 }));
  const total = f.reduce((s, o) => s + o.a, 0);
  return (x: number) => f.reduce((s, o) => s + o.a * Math.sin(x * o.k + o.p), 0) / total;
}

export function pintarCeu(canvas: HTMLCanvasElement, o: {
  largura: number; altura: number; tema: "claro" | "escuro"; fase: Fase; hora: number; nome: string; tempo?: number; calmo?: number;
  /** fração da altura em que o chão começa */ chao?: number;
}) {
  const w = Math.max(8, o.largura), h = Math.max(8, o.altura);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const p = PALETAS[o.tema][o.fase];
  const img = ctx.createImageData(w, h);
  const px = img.data;
  const cores = p.ceu.map(hex);
  const chaoY = Math.round(h * (o.chao ?? 0.86));
  const por = (x: number, y: number, c: RGB) => { const i = (y * w + x) * 4; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; px[i + 3] = 255; };
  const limiar = (x: number, y: number) => BAYER[(y & 7) * 8 + (x & 7)]!;

  // degradê pontilhado
  for (let y = 0; y < h; y += 1) {
    const v = Math.min(0.999, y / chaoY) * (cores.length - 1);
    const i = Math.floor(v), f = v - i;
    for (let x = 0; x < w; x += 1) por(x, y, cores[f > limiar(x, y) ? Math.min(i + 1, cores.length - 1) : i]!);
  }

  const r = sorteio(semente(o.nome));
  const astro = hex(p.astro);

  if (o.fase === "noite") {
    const estrelas = Math.round((w * h) / 260);
    for (let i = 0; i < estrelas; i += 1) {
      const x = Math.floor(r() * w), y = Math.floor(r() * chaoY * 0.75), brilho = r();
      const pisca = brilho > 0.9 && Math.sin((o.tempo ?? 0) * 1.7 + i) < -0.6;
      if (!pisca) por(x, y, brilho > 0.6 && x >= (o.calmo ?? 0) ? astro : cores[cores.length - 1]!);
    }
  }

  // sol ou lua num arco: nasce à esquerda, se põe à direita
  const t = o.fase === "noite" ? (((o.hora + 24 - 18.75) % 24) / 10.25) : (o.hora - 5) / 13.75;
  const ax = Math.round(w * (0.12 + 0.76 * Math.min(1, Math.max(0, t))));
  const ay = Math.round(chaoY * (0.78 - 0.56 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))));
  const raio = Math.max(4, Math.min(9, Math.round(h * 0.09)));
  for (let y = Math.max(0, ay - raio * 2); y < Math.min(chaoY, ay + raio * 2); y += 1) {
    for (let x = Math.max(0, ax - raio * 2); x < Math.min(w, ax + raio * 2); x += 1) {
      const d = Math.hypot(x - ax, y - ay) / raio;
      const mordida = o.fase === "noite" && Math.hypot(x - ax - raio * 0.55, y - ay - raio * 0.3) < raio * 0.85;
      if (d <= 1 && !mordida) por(x, y, astro);
      else if (d <= 2 && (2 - d) * 0.35 > limiar(x, y)) por(x, y, astro);
    }
  }

  if (p.nuvem) {
    const nuvem = hex(p.nuvem);
    const quantas = Math.max(2, Math.round(w / 70));
    for (let n = 0; n < quantas; n += 1) {
      const tam = 5 + r() * 9, base = Math.round(chaoY * (0.14 + r() * 0.42)), vel = 0.25 + r() * 0.35;
      const volta = w + tam * 8;
      const cx = ((r() * volta + (o.tempo ?? 0) * vel) % volta) - tam * 4;
      const bolhas = Array.from({ length: 5 }, (_, i) => ({ x: cx + (i - 2) * tam * (0.7 + r() * 0.25), y: base - r() * tam * 0.35, r: tam * (0.45 + r() * 0.45) * (i === 0 || i === 4 ? 0.65 : 1) }));
      for (let y = Math.max(0, Math.floor(base - tam * 1.6)); y <= Math.min(chaoY - 1, base + 1); y += 1) {
        for (let x = Math.max(0, Math.floor(cx - tam * 3)); x < Math.min(w, cx + tam * 3); x += 1) {
          let dentro = 0;
          for (const b of bolhas) { const d = 1 - Math.hypot(x - b.x, (y - b.y) * 1.25) / b.r; if (d > dentro) dentro = d; }
          if (dentro > 0 && dentro * 3.2 + (base - y) / (tam * 3) > limiar(x, y)) por(x, y, nuvem);
        }
      }
    }
  }

  // serra ao longe, mata perto e o piso
  const longe = hex(p.longe), perto = hex(p.perto), chao = hex(p.chao), chao2 = hex(p.chao2);
  const s1 = relevo(r, [w * 0.9, w * 0.41, 37]), s2 = relevo(r, [w * 0.6, 23, 9]);
  const copas = Array.from({ length: Math.round(w / 9) }, () => ({ x: r() * w, r: 2 + r() * h * 0.045 }));
  for (let x = 0; x < w; x += 1) {
    const y1 = Math.round(chaoY - h * (0.13 + 0.06 * s1(x)));
    let y2 = chaoY - h * (0.035 + 0.015 * s2(x));
    for (const c of copas) { const d = Math.abs(x - c.x); if (d < c.r) y2 = Math.min(y2, chaoY - h * 0.03 - Math.sqrt(c.r * c.r - d * d) * 0.9); }
    y2 = Math.round(y2);
    for (let y = Math.max(0, y1); y < chaoY; y += 1) {
      if (y >= y2) por(x, y, perto);
      else if ((y - y1 + 1) / 3 > limiar(x, y)) por(x, y, longe);
    }
    for (let y = chaoY; y < h; y += 1) por(x, y, (y - chaoY) / Math.max(1, h - chaoY) > limiar(x, y) ? chao2 : chao);
  }
  ctx.putImageData(img, 0, 0);
}
