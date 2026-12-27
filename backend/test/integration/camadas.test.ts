// v14: trava de login por conta, papel de admin conferido no banco, origem das rotas de cookie,
// sessões depois de trocar a senha e os caches (matriz do curso, relatório).
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { makeApp, createUser, login, authHeader, uniqueEmail, uniqueSlug } from "./helpers.js";
import { env, corsOrigins } from "../../src/env.js";
import { issueInvite } from "../../src/lib/invite.js";

let app: FastifyInstance;
beforeAll(async () => { app = await makeApp(); });
afterAll(async () => { await app.close(); });

const SENHA = "senha-certa-123";
const MAX = env.LOGIN_MAX_FAILURES;
let n = 0;
const ip = () => `10.${(n >> 8) & 255}.${n++ & 255}.7`; // um IP novo por chamada: o teto por IP não interfere
const tentar = (email: string, password: string, de: string) =>
  app.inject({ method: "POST", url: "/auth/login", headers: { "x-forwarded-for": de }, payload: { email, password } });
const errar = async (email: string, vezes: number, de?: string) => {
  const r: number[] = [];
  for (let i = 0; i < vezes; i++) r.push((await tentar(email, "errada", de ?? ip())).statusCode);
  return r;
};

describe("trava de login por conta", () => {
  it("trava no mesmo IP até com a senha certa, diz quanto esperar e não atinge outro IP", async () => {
    const u = await createUser(app, { password: SENHA });
    const aqui = ip();
    expect(await errar(u.email, MAX, aqui)).toEqual(Array(MAX).fill(401));
    const r = await tentar(u.email, SENHA, aqui);
    expect(r.statusCode).toBe(429);
    expect(Number(r.headers["retry-after"])).toBeGreaterThan(14 * 60);
    expect((await tentar(u.email, SENHA, ip())).statusCode).toBe(200);
  });

  it("trocar de IP não adianta: a conta tem teto próprio, menos para o IP conhecido do dono", async () => {
    const u = await createUser(app, { password: SENHA });
    const casa = ip();
    expect((await tentar(u.email, SENHA, casa)).statusCode).toBe(200);
    expect(new Set(await errar(u.email, MAX * 4))).toEqual(new Set([401]));
    expect((await tentar(u.email, "errada", ip())).statusCode).toBe(429);
    expect((await tentar(u.email, SENHA, casa)).statusCode).toBe(200);
  });

  it("e-mail sem conta trava igual (não revela quem tem cadastro)", async () => {
    const u = await createUser(app, { password: SENHA });
    const existe = ip(), falso = ip(), fantasma = uniqueEmail("fantasma");
    await errar(u.email, MAX, existe); await errar(fantasma, MAX, falso);
    const [a, b] = [await tentar(u.email, "errada", existe), await tentar(fantasma, "errada", falso)];
    expect([a.statusCode, a.json()]).toEqual([b.statusCode, b.json()]);
    expect(a.statusCode).toBe(429);
  });

  it("rajada simultânea não fura a contagem", async () => {
    const u = await createUser(app, { password: SENHA });
    const aqui = ip();
    const r = await Promise.all(Array.from({ length: Math.min(MAX + 4, env.AUTH_RATE_LIMIT_MAX) }, () => tentar(u.email, "errada", aqui)));
    expect(r.filter((x) => x.statusCode === 401)).toHaveLength(MAX);
  });

  it("entrar com a senha certa zera a contagem", async () => {
    const u = await createUser(app, { password: SENHA });
    const aqui = ip();
    await errar(u.email, MAX - 1, aqui);
    expect((await tentar(u.email, SENHA, aqui)).statusCode).toBe(200);
    expect(await errar(u.email, 2, aqui)).toEqual([401, 401]); // zerou: sem isso, a 2ª seria 429
  });

  it("redefinir a senha solta na hora, e a janela de 15 min também", async () => {
    const u = await createUser(app, { password: SENHA });
    const aqui = ip();
    expect(await errar(u.email, MAX, aqui)).toEqual(Array(MAX).fill(401));
    expect((await tentar(u.email, SENHA, aqui)).statusCode).toBe(429);

    const { token } = await issueInvite(app.prisma, u.id, "RESET_PASSWORD");
    const nova = await app.inject({ method: "POST", url: "/auth/invite/accept", headers: { "x-forwarded-for": ip() }, payload: { token, password: "senha-nova-456" } });
    expect(nova.statusCode).toBe(204);
    expect((await tentar(u.email, "senha-nova-456", aqui)).statusCode).toBe(200);

    const outro = ip();
    await errar(u.email, MAX, outro);
    await app.prisma.auditLog.updateMany({ where: { ip: outro }, data: { createdAt: new Date(Date.now() - 16 * 60_000) } });
    expect((await tentar(u.email, "senha-nova-456", outro)).statusCode).toBe(200);
  });
});

describe("papel conferido no banco", () => {
  it("admin rebaixado ou removido perde o acesso com o token ainda válido", async () => {
    const a = await createUser(app, { role: "ADMIN", password: SENHA });
    const h = authHeader((await login(app, a.email, SENHA)).accessToken);
    const stats = () => app.inject({ url: "/admin/stats", headers: h });
    expect((await stats()).statusCode).toBe(200);
    const aviso = await app.prisma.announcement.create({ data: { title: "só gestão", body: "x", audience: "ADMINS", authorId: a.id } });
    const ve = async () => (await app.inject({ url: "/announcements?limit=50", headers: h })).json().some((x: { id: string }) => x.id === aviso.id);
    expect(await ve()).toBe(true);

    await app.prisma.user.update({ where: { id: a.id }, data: { role: "USER" } });
    expect((await stats()).statusCode).toBe(403);
    expect(await ve()).toBe(false);
    await app.prisma.announcement.delete({ where: { id: aviso.id } });
    await app.prisma.user.delete({ where: { id: a.id } });
    expect((await stats()).statusCode).toBe(401);
  });
});

describe("origem nas rotas de cookie", () => {
  it("site alheio não renova nem encerra a sessão; a origem do site e o mesmo host passam", async () => {
    const u = await createUser(app, { password: SENHA });
    const { refreshCookie: cookie } = await login(app, u.email, SENHA);
    const post = (url: string, headers: Record<string, string>) => app.inject({ method: "POST", url, headers: { cookie, ...headers } });
    for (const origin of ["https://malicioso.example", "null"])
      for (const url of ["/auth/refresh", "/auth/logout"])
        expect((await post(url, { origin })).statusCode).toBe(403);
    // o token continua vivo: nada foi rotacionado pelas tentativas acima
    const ok = await post("/auth/refresh", { origin: corsOrigins[0]! });
    expect(ok.statusCode).toBe(200);
    const novo = `rt=${ok.cookies.find((c) => c.name === "rt")!.value}`;
    const mesmo = await post("/auth/refresh", { cookie: novo, origin: "https://painel.local:8443", host: "painel.local:8443" });
    expect(mesmo.statusCode).toBe(200);
  });
});

describe("sessões", () => {
  const renovar = (cookie: string) => app.inject({ method: "POST", url: "/auth/refresh", headers: { cookie } });
  const rt = (r: { cookies: { name: string; value: string; path?: string }[] }) => r.cookies.find((c) => c.name === "rt")!;

  it("encerrar as outras e trocar a senha mantêm quem pediu e derrubam o resto", async () => {
    const u = await createUser(app, { password: SENHA });
    for (const acao of ["revoke", "senha"] as const) {
      const outro = await login(app, u.email, SENHA);
      const eu = await login(app, u.email, SENHA);
      // como no navegador: o cookie tem path=/auth e não vai para /me
      const r = acao === "revoke"
        ? await app.inject({ method: "POST", url: "/api/me/sessions/revoke-others", headers: authHeader(eu.accessToken) })
        : await app.inject({ method: "POST", url: "/me/password", headers: authHeader(eu.accessToken), payload: { current: SENHA, next: "senha-trocada-9" } });
      expect(r.statusCode).toBeLessThan(300);
      expect(rt(r).path).toBe(acao === "revoke" ? "/api/auth" : "/auth");
      expect((await renovar(`rt=${rt(r).value}`)).statusCode).toBe(200);
      expect((await renovar(outro.refreshCookie)).statusCode).toBe(401);
    }
  });

  it("redefinir pelo link derruba as sessões abertas e os outros links", async () => {
    const u = await createUser(app, { password: SENHA });
    const { refreshCookie } = await login(app, u.email, SENHA);
    const a = await issueInvite(app.prisma, u.id, "RESET_PASSWORD");
    const b = await issueInvite(app.prisma, u.id, "RESET_PASSWORD");
    const usar = (token: string) => app.inject({ method: "POST", url: "/auth/invite/accept", headers: { "x-forwarded-for": ip() }, payload: { token, password: "senha-nova-456" } });
    expect((await usar(b.token)).statusCode).toBe(204);
    expect((await usar(a.token)).statusCode).toBe(400);
    expect((await renovar(refreshCookie)).statusCode).toBe(401);
  });
});

describe("otimização", () => {
  it("preflight fica guardado por 2 h", async () => {
    const r = await app.inject({ method: "OPTIONS", url: "/me", headers: { origin: corsOrigins[0]!, "access-control-request-method": "GET", "access-control-request-headers": "authorization" } });
    expect(r.headers["access-control-max-age"]).toBe("7200");
  });

  it("matriz em cache muda na hora em que o curso é editado; relatório some abaixo do mínimo", async () => {
    const a = await createUser(app, { role: "ADMIN", password: SENHA });
    const h = authHeader((await login(app, a.email, SENHA)).accessToken);
    const slug = uniqueSlug();
    const curso = await app.prisma.course.create({ data: { slug, name: "Antes", totalHours: 100 } });
    const nome = async () => (await app.inject({ url: `/courses/${slug}`, headers: h })).json().name;
    expect(await nome()).toBe("Antes");
    await app.inject({ method: "PATCH", url: `/courses/${slug}`, headers: h, payload: { name: "Depois" } });
    expect(await nome()).toBe("Depois");

    const alunos = await Promise.all(Array.from({ length: 5 }, () => createUser(app, { password: null })));
    await app.prisma.enrollment.createMany({ data: alunos.map((x) => ({ userId: x.id, courseId: curso.id })) });
    const rel = async () => (await app.inject({ url: `/admin/reports/courses/${slug}`, headers: h })).json();
    const um = await rel(), dois = await rel();
    expect(um.suppressed).toBe(false);
    expect(dois.generatedAt).toBe(um.generatedAt); // veio do cache
    await app.prisma.user.delete({ where: { id: alunos[0]!.id } });
    expect(await rel()).toMatchObject({ students: 4, suppressed: true });
    await app.prisma.enrollment.deleteMany({ where: { courseId: curso.id } });
    await app.prisma.course.delete({ where: { id: curso.id } });
  });
});
