// Fluxos que dependem de SMTP. O ambiente de teste não tem; aqui ele existe, com o envio trocado
// por uma caixa de saída em memória.
import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { FastifyInstance } from "fastify";

type Mensagem = { to: string; subject: string; text: string };
const caixa: Mensagem[] = [];
vi.hoisted(() => { process.env.SMTP_HOST = "smtp.teste.local"; });
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: async (m: Mensagem) => { caixa.push(m); } }) },
}));

const { makeApp, createUser, uniqueEmail } = await import("./helpers.js");
const { updateSettings, resetSettingsCache } = await import("../../src/lib/settings.js");
const { backgroundIdle } = await import("../../src/lib/background.js");

let app: FastifyInstance;
let admin: { id: string };
beforeAll(async () => { app = await makeApp(); admin = await createUser(app, { role: "ADMIN" }); });
afterAll(async () => {
  await app.prisma.instanceSetting.deleteMany({ where: { key: "registrationDomains" } });
  resetSettingsCache();
  await app.close();
});
beforeEach(() => { caixa.length = 0; });

let n = 0;
const post = async (url: string, payload: Record<string, unknown>) => {
  const r = await app.inject({ method: "POST", url, headers: { "x-forwarded-for": `10.16.0.${n++}` }, payload });
  await backgroundIdle();
  return r;
};
const token = (m: Mensagem) => /\/(convite|reset)\/([\w-]+)/.exec(m.text)![2]!;

describe("cadastro restrito a domínios", () => {
  beforeAll(async () => { await updateSettings(app.prisma, { registrationOpen: true, registrationDomains: ["test.local"] }, admin.id); });

  it("digitar o e-mail não basta: a conta só abre pelo link que chega nele", async () => {
    expect((await app.inject({ url: "/settings/public" })).json()).toMatchObject({ confirmEmail: true, emailEnabled: true });
    const email = uniqueEmail("dominio");
    const r = await post("/auth/register", { name: "Ana", email, password: "escolhida-por-outro-1" });
    expect(r.statusCode).toBe(202);
    expect(r.json()).toEqual({ pending: true });
    expect(r.cookies).toEqual([]);
    // a senha mandada no cadastro não vale: quem cadastrou pode não ser o dono do e-mail
    expect((await post("/auth/login", { email, password: "escolhida-por-outro-1" })).statusCode).toBe(401);

    expect(caixa).toHaveLength(1);
    expect(caixa[0]).toMatchObject({ to: email, text: expect.stringContaining("72 horas") });
    expect((await post("/auth/invite/accept", { token: token(caixa[0]!), password: "minha-de-verdade-1" })).statusCode).toBe(204);
    expect((await post("/auth/login", { email, password: "minha-de-verdade-1" })).statusCode).toBe(200);
  });

  it("e-mail que já tem conta recebe a mesma resposta, e o dono recebe o link de redefinir", async () => {
    const u = await createUser(app);
    const r = await post("/auth/register", { name: "Outra", email: u.email });
    expect([r.statusCode, r.json()]).toEqual([202, { pending: true }]);
    expect(caixa[0]).toMatchObject({ to: u.email, subject: expect.stringContaining("Redefinição") });
    expect((await app.prisma.user.findUniqueOrThrow({ where: { id: u.id } })).name).toBe(u.name);
  });

  it("outro domínio é recusado e não recebe nada", async () => {
    expect((await post("/auth/register", { name: "Ana", email: "ana@fora.example" })).statusCode).toBe(403);
    expect(caixa).toEqual([]);
  });
});

describe("esqueci a senha", () => {
  it("responde igual com ou sem conta e informa o prazo certo no e-mail", async () => {
    const u = await createUser(app);
    const [a, b] = [await post("/auth/password/forgot", { email: u.email }), await post("/auth/password/forgot", { email: uniqueEmail("ninguem") })];
    expect([a.statusCode, a.json()]).toEqual([b.statusCode, b.json()]);
    expect(caixa).toHaveLength(1);
    expect(caixa[0]!.text).toContain("60 minutos");
    expect((await post("/auth/invite/accept", { token: token(caixa[0]!), password: "redefinida-por-mim" })).statusCode).toBe(204);
  });
});
