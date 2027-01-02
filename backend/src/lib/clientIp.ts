// Qual proxy é confiável e como contar pedidos por endereço.
import { BlockList, isIPv6 } from "node:net";

// Faixas que só existem dentro da rede da hospedagem ou da própria máquina.
const internal = new BlockList();
internal.addSubnet("127.0.0.0", 8, "ipv4");
internal.addSubnet("10.0.0.0", 8, "ipv4");
internal.addSubnet("172.16.0.0", 12, "ipv4");
internal.addSubnet("192.168.0.0", 16, "ipv4");
internal.addSubnet("169.254.0.0", 16, "ipv4");
internal.addSubnet("100.64.0.0", 10, "ipv4"); // CGNAT, usada também por redes internas de nuvem
internal.addAddress("::1", "ipv6");
internal.addSubnet("fc00::", 7, "ipv6");
internal.addSubnet("fe80::", 10, "ipv6");

const unmap = (ip: string) => ip.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, "");

export function isInternalAddress(address: string): boolean {
  const ip = unmap(address);
  try { return internal.check(ip, isIPv6(ip) ? "ipv6" : "ipv4"); } catch { return false; }
}

/**
 * Traduz TRUST_PROXY para o Fastify. Número = quantos proxies há na frente.
 *
 * O Fastify 5.12 deixou de aceitar o número direto (passa a não confiar em ninguém): contar saltos
 * sem olhar quem conectou deixa um cliente que alcance a API direto forjar o endereço. Aqui o
 * número continua valendo, mas só se quem abriu a conexão estiver na rede interna.
 */
export function parseTrustProxy(raw: string): boolean | string[] | ((address: string, hop: number) => boolean) {
  if (raw === "true") return true;
  if (raw === "false") return false;
  if (/^\d$/.test(raw)) {
    const hops = Number(raw);
    return (address, hop) => hop < hops && (hop > 0 || isInternalAddress(address));
  }
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

/**
 * Chave do limite por IP. Em IPv6 conta a rede /64, que é o que um assinante recebe: contando o
 * endereço inteiro, trocar os últimos 64 bits a cada pedido dava um contador novo toda vez.
 */
export function ipKey(ip: string): string {
  const addr = unmap(ip).split("%")[0]!;
  if (!isIPv6(addr)) return addr;
  const [head = "", tail] = addr.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right];
  return `${groups.slice(0, 4).map((g) => parseInt(g || "0", 16).toString(16)).join(":")}::/64`;
}
