// Rótulo legível de onde a sessão foi aberta, para a pessoa reconhecer na lista de Ajustes.
// Grosseiro de propósito: navegador e sistema, sem versão nem modelo. Não é identificação.

const BROWSERS: [RegExp, string][] = [
  [/\bEdg(e|A|iOS)?\//, "Edge"], [/\bOPR\//, "Opera"], [/SamsungBrowser\//, "Samsung Internet"],
  [/(Firefox|FxiOS)\//, "Firefox"], [/(Chrome|CriOS)\//, "Chrome"], [/Safari\//, "Safari"],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone|iPad|iPod/, "iOS"], [/Android/, "Android"], [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"], [/CrOS/, "ChromeOS"], [/Linux/, "Linux"],
];
const pick = (ua: string, list: [RegExp, string][]) => list.find(([re]) => re.test(ua))?.[1];

export function deviceFromUserAgent(ua: string | undefined): string | null {
  if (!ua) return null;
  const browser = pick(ua, BROWSERS), system = pick(ua, SYSTEMS);
  if (browser && system) return `${browser} no ${system}`;
  return browser ?? system ?? null;
}

/** Nome que o aplicativo informa ("Pixel 8"): sem caracteres de controle e curto. */
export const cleanDevice = (name: string | undefined): string | null =>
  name?.replace(/[\p{Cc}\p{Cf}]/gu, "").trim().slice(0, 60) || null;
