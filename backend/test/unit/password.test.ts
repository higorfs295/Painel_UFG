import { describe, it, expect } from "vitest";
import { hashPassword, isOutdated, newPassword, verifyPassword } from "../../src/lib/password.js";
import { deviceFromUserAgent, cleanDevice } from "../../src/lib/device.js";
import { emailField } from "../../src/lib/email.js";

describe("senhas", () => {
  it("recusa as curtas, as enormes e as óbvias; aceita frase longa", () => {
    for (const ruim of ["curta", "x".repeat(129), "aaaaaaaaaaaa", "ababababab", "Senha12345", "1234567890"])
      expect(newPassword.safeParse(ruim).success, ruim).toBe(false);
    for (const boa of ["ipê amarelo na praça", "correto-cavalo-9", "x1!".repeat(40)])
      expect(newPassword.safeParse(boa).success, boa).toBe(true);
  });
  it("vinte pedidos juntos passam pela fila e todos conferem", async () => {
    const hash = await hashPassword("senha-certa-123");
    const r = await Promise.all(Array.from({ length: 20 }, (_, i) => verifyPassword(hash, i % 2 ? "senha-certa-123" : "errada")));
    expect(r.filter(Boolean)).toHaveLength(10);
    expect(isOutdated(hash)).toBe(false);
  });
  it("fila cheia responde 503 em vez de acumular memória", async () => {
    const r = await Promise.allSettled(Array.from({ length: 80 }, () => hashPassword("senha-certa-123")));
    const recusados = r.filter((x) => x.status === "rejected");
    expect(recusados.length).toBeGreaterThan(0);
    expect(recusados[0]).toMatchObject({ reason: { status: 503 } });
    expect(await verifyPassword(await hashPassword("depois-da-fila"), "depois-da-fila")).toBe(true); // a vaga foi devolvida
  }, 30_000);
});

describe("e-mail e aparelho", () => {
  it("apara e baixa para minúsculas", () => {
    expect(emailField.parse("  Ana.Silva@UFG.br ")).toBe("ana.silva@ufg.br");
    expect(emailField.safeParse("ana@").success).toBe(false);
  });
  it("rótulo do navegador, sem versão nem modelo", () => {
    expect(deviceFromUserAgent("Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0")).toBe("Firefox no Linux");
    expect(deviceFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605 Version/18.0 Mobile Safari/604")).toBe("Safari no iOS");
    expect(deviceFromUserAgent("curl/8")).toBeNull();
    expect(cleanDevice("  Pixel\u0000 8\u202e ")).toBe("Pixel 8");
    expect(cleanDevice("   ")).toBeNull();
  });
});
