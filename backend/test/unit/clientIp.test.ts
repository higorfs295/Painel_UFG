import { describe, it, expect } from "vitest";
import Fastify from "fastify";
import { ipKey, isInternalAddress, parseTrustProxy } from "../../src/lib/clientIp.js";

/** IP que a API enxerga, dado quem conectou e o que veio no X-Forwarded-For. */
async function ipVisto(config: string, peer: string, xff?: string): Promise<string> {
  const app = Fastify({ trustProxy: parseTrustProxy(config) });
  app.get("/", (req) => req.ip);
  const r = await app.inject({ url: "/", remoteAddress: peer, headers: xff ? { "x-forwarded-for": xff } : {} });
  await app.close();
  return r.body;
}

describe("TRUST_PROXY", () => {
  const cliente = "203.0.113.9", forjado = "1.2.3.4", borda = "198.51.100.7";

  it("número conta os proxies e ignora o que o cliente forjou no começo", async () => {
    expect(await ipVisto("1", "10.0.0.5", `${forjado}, ${cliente}`)).toBe(cliente);
    expect(await ipVisto("2", "10.0.0.5", `${forjado}, ${cliente}, ${borda}`)).toBe(cliente);
    expect(await ipVisto("1", "::ffff:172.18.0.4", cliente)).toBe(cliente); // rede do compose
  });
  it("número não vale para quem conecta direto de fora da rede interna", async () => {
    expect(await ipVisto("1", cliente, forjado)).toBe(cliente);
  });
  it("true aceita o endereço forjado (por isso não é o padrão); false ignora o cabeçalho", async () => {
    expect(await ipVisto("true", "10.0.0.5", `${forjado}, ${cliente}`)).toBe(forjado);
    expect(await ipVisto("false", "10.0.0.5", cliente)).toBe("10.0.0.5");
  });
  it("padrão: só um proxy na mesma máquina", async () => {
    expect(await ipVisto("loopback", "127.0.0.1", `${forjado}, ${cliente}`)).toBe(cliente);
    expect(await ipVisto("loopback", "10.0.0.5", forjado)).toBe("10.0.0.5");
  });
  it("lista de faixas; valor sem sentido impede a API de subir", async () => {
    expect(await ipVisto("10.0.0.0/8, 198.51.100.0/24", "10.0.0.5", `${forjado}, ${cliente}, ${borda}`)).toBe(cliente);
    expect(() => Fastify({ trustProxy: parseTrustProxy("sim") })).toThrow();
  });
  it("reconhece rede interna", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.31.0.1", "192.168.0.9", "100.64.0.1", "::1", "fd00::1", "::ffff:10.0.0.1"])
      expect(isInternalAddress(ip), ip).toBe(true);
    for (const ip of ["8.8.8.8", "172.32.0.1", "100.128.0.1", "2001:db8::1", "", "lixo"])
      expect(isInternalAddress(ip), ip).toBe(false);
  });
});

describe("chave do limite por IP", () => {
  it("IPv6 conta a rede /64: trocar o final do endereço não dá contador novo", () => {
    expect(ipKey("2001:db8:1:2:aaaa::1")).toBe(ipKey("2001:0db8:0001:0002:ffff:1:2:3"));
    expect(ipKey("2001:db8:1:2::1")).not.toBe(ipKey("2001:db8:1:3::1"));
    expect(ipKey("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipKey("::1")).toBe("0:0:0:0::/64");
  });
  it("IPv4 fica inteiro, também quando vem embrulhado em IPv6", () => {
    expect(ipKey("203.0.113.9")).toBe("203.0.113.9");
    expect(ipKey("::ffff:203.0.113.9")).toBe("203.0.113.9");
  });
});
