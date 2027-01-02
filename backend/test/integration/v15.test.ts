// v15: sessão por aparelho, login do aplicativo (refresh no corpo), e-mail sem diferença de
// maiúsculas, exclusão da própria conta, limites de conteúdo e teto de requisições por conta.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { makeApp, createUser, authHeader, uniqueEmail, uniqueSlug } from "./helpers.js";
import { env } from "../../src/env.js";
import { issueInvite } from "../../src/lib/invite.js";
import { assertNotLastAdmin } from "../../src/lib/accounts.js";
import { backgroundIdle } from "../../src/lib/background.js";
import { pruneAudit } from "../../src/lib/audit.js";

let app: FastifyInstance;
beforeAll(async () => { app = await makeApp(); });
afterAll(async () => { await app.close(); });

const SENHA = "senha-certa-123";
let n = 0;
const ip = () => `10.15.${(n >> 8) & 255}.${n++ & 255}`; // um IP novo por chamada: o teto por IP não interfere
type Corpo = Record<string, unknown>;
const post = (url: string, payload?: Corpo, headers: Record<string, string> = {}) =>
  app.inject({ method: "POST", url, headers: { "x-forwarded-for": ip(), ...headers }, ...(payload ? { payload } : {}) });
const get = (url: string, token: string) => app.inject({ method: "GET", url, headers: authHeader(token) });
/** Login do site: o refresh vem no cookie. */
const login = async (email: string, password: string) => {
  const r = await post("/auth/login", { email, password });
  expect(r.statusCode).toBe(200);
  return { accessToken: r.json().accessToken as string, refreshCookie: `rt=${r.cookies.find((c) => c.name === "rt")!.value}` };
};
const entrarNoApp = async (email: string, device = "Pixel 8") => {
  const r = await post("/auth/login", { email, password: SENHA, client: "mobile", device });
  expect(r.statusCode).toBe(200);
  return { resposta: r, ...(r.json() as { accessToken: string; refreshToken: string; refreshExpiresAt: string }) };
};

async function aluno() {
  const curso = await app.prisma.course.create({
    data: { slug: uniqueSlug("v15"), name: "Curso v15", totalHours: 100,
      subjects: { create: { seq: 1, code: "V15", name: "Uma", hours: 60, nucleus: "NC", groupOpt: 0 } } },
    include: { subjects: true },
  });
  const user = await createUser(app, { password: SENHA });
  const enr = await app.prisma.enrollment.create({ data: { userId: user.id, courseId: curso.id } });
  const { accessToken } = await login(user.email, SENHA);
  return { user, curso, enr, h: authHeader(accessToken), accessToken };
}

describe("sessão do aplicativo", () => {
  it("entrega o refresh no corpo, sem cookie, e renova por ele", async () => {
    const u = await createUser(app, { password: SENHA });
    const s = await entrarNoApp(u.email);
    expect(s.resposta.cookies).toEqual([]);
    expect(new Date(s.refreshExpiresAt).getTime()).toBeGreaterThan(Date.now());
    const r = await post("/auth/refresh", { refreshToken: s.refreshToken });
    expect(r.statusCode).toBe(200);
    expect(r.cookies).toEqual([]);
    expect(r.json().refreshToken).not.toBe(s.refreshToken);
    expect((await get("/me", r.json().accessToken)).statusCode).toBe(200);
    expect((await post("/auth/logout", { refreshToken: r.json().refreshToken })).statusCode).toBe(204);
    expect((await get("/me", r.json().accessToken)).statusCode).toBe(401); // sair vale na hora
  });

  it("página web não consegue usar o modo que expõe o token", async () => {
    const u = await createUser(app, { password: SENHA });
    const origin = { origin: new URL(env.CORS_ORIGIN.split(",")[0]!).origin }; // até a origem PERMITIDA
    expect((await post("/auth/login", { email: u.email, password: SENHA, client: "mobile" }, origin)).statusCode).toBe(403);
    const s = await entrarNoApp(u.email);
    expect((await post("/auth/refresh", { refreshToken: s.refreshToken }, origin)).statusCode).toBe(403);
    // e o cookie não vira token no corpo: só volta como cookie
    const web = await login(u.email, SENHA);
    const r = await post("/auth/refresh", undefined, { cookie: web.refreshCookie, ...origin });
    expect(r.statusCode).toBe(200);
    expect(Object.keys(r.json())).toEqual(["accessToken"]);
  });

  it("trocar a senha no aplicativo devolve o refresh novo e mantém o aparelho logado", async () => {
    const u = await createUser(app, { password: SENHA });
    const web = await login(u.email, SENHA);
    const s = await entrarNoApp(u.email);
    const r = await post("/me/password", { current: SENHA, next: "outra-senha-456" }, authHeader(s.accessToken));
    expect(r.json()).toMatchObject({ revoked: 1, refreshToken: expect.any(String) });
    expect((await get("/me", s.accessToken)).statusCode).toBe(200);
    expect((await get("/me", web.accessToken)).statusCode).toBe(401);
    expect((await post("/auth/refresh", { refreshToken: r.json().refreshToken })).statusCode).toBe(200);
  });
});

describe("sessões por aparelho", () => {
  it("lista de onde são, marca a atual e encerra só a escolhida", async () => {
    const u = await createUser(app, { password: SENHA });
    const ua = "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/140.0 Safari/537.36";
    const web = (await post("/auth/login", { email: u.email, password: SENHA }, { "user-agent": ua })).json();
    const cel = await entrarNoApp(u.email, "Moto G");
    const lista = (await get("/me/sessions", web.accessToken)).json().sessions as { id: string; device: string; client: string; current: boolean }[];
    expect(lista.map((s) => [s.client, s.device, s.current]).sort()).toEqual([["MOBILE", "Moto G", false], ["WEB", "Chrome no Windows", true]]);

    const alvo = lista.find((s) => !s.current)!.id;
    const outro = await createUser(app, { password: SENHA });
    const intruso = await login(outro.email, SENHA);
    const apagar = (t: string) => app.inject({ method: "DELETE", url: `/me/sessions/${alvo}`, headers: authHeader(t) });
    expect((await apagar(intruso.accessToken)).statusCode).toBe(404); // sessão de outra pessoa não existe para ela
    expect((await get("/me", cel.accessToken)).statusCode).toBe(200);
    expect((await apagar(web.accessToken)).statusCode).toBe(204);
    expect((await get("/me", cel.accessToken)).statusCode).toBe(401);
    expect((await get("/me", web.accessToken)).statusCode).toBe(200);
  });
});

describe("e-mail", () => {
  it("maiúsculas não atrapalham o login nem criam conta repetida", async () => {
    const email = uniqueEmail("caixa");
    const r = await post("/auth/register", { name: "Ana", email: ` ${email.toUpperCase()} `, password: SENHA });
    expect(r.statusCode).toBe(201);
    expect(r.json().user.email).toBe(email);
    expect((await post("/auth/login", { email: email[0]!.toUpperCase() + email.slice(1), password: SENHA })).statusCode).toBe(200);
    expect((await post("/auth/register", { name: "Ana", email, password: SENHA })).statusCode).toBe(409);
  });
  it("contas antigas que só diferem na caixa continuam entrando cada uma na sua", async () => {
    const baixo = uniqueEmail("legado"), alto = baixo.replace("legado", "Legado");
    const [a, b] = [await createUser(app, { email: baixo, password: SENHA }), await createUser(app, { email: alto, password: SENHA })];
    expect((await post("/auth/login", { email: baixo, password: SENHA })).json().user.id).toBe(a.id);
    expect((await post("/auth/login", { email: alto, password: SENHA })).json().user.id).toBe(b.id);
  });
});

describe("links de senha", () => {
  it("dois pedidos simultâneos com o mesmo link: só um define a senha", async () => {
    const u = await createUser(app, { password: null });
    const { token } = await issueInvite(app.prisma, u.id);
    const r = await Promise.all(["primeira-senha-1", "segunda-senha-2"].map((password) => post("/auth/invite/accept", { token, password })));
    expect(r.map((x) => x.statusCode).sort()).toEqual([204, 400]);
  });
  it("o link pedido pela própria pessoa vale pouco, e há teto por hora", async () => {
    const u = await createUser(app, { password: SENHA });
    for (let i = 0; i < 5; i++) expect((await post("/auth/password/forgot", { email: u.email })).statusCode).toBe(200);
    await backgroundIdle();
    const links = await app.prisma.inviteToken.findMany({ where: { userId: u.id } });
    expect(links).toHaveLength(3);
    for (const l of links) expect(l.expiresAt.getTime() - l.createdAt.getTime()).toBeLessThanOrEqual(env.RESET_EXPIRES_MINUTES * 60_000 + 1000);
  });
});

describe("excluir a própria conta", () => {
  const excluir = (token: string, password: string) =>
    app.inject({ method: "DELETE", url: "/me", headers: authHeader(token), payload: { password } });

  it("pede a senha, apaga tudo, derruba o acesso e limpa a trilha", async () => {
    const { user, enr, accessToken } = await aluno();
    await post("/auth/login", { email: user.email, password: "errada" });
    expect((await excluir(accessToken, "errada")).statusCode).toBe(401);
    expect((await excluir(accessToken, SENHA)).statusCode).toBe(204);
    expect(await app.prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
    expect(await app.prisma.enrollment.findUnique({ where: { id: enr.id } })).toBeNull();
    expect((await get("/me", accessToken)).statusCode).toBe(401);
    const [{ total }] = await app.prisma.$queryRaw<[{ total: bigint }]>`SELECT count(*) AS total FROM "AuditLog" WHERE "meta"::text LIKE ${`%${user.email}%`}`;
    expect(Number(total)).toBe(0);
  });
  it("a última conta de administração não sai nem é rebaixada", async () => {
    const admin = await createUser(app, { role: "ADMIN" });
    const desfazer = new Error("desfazer"); // a transação volta atrás: o banco de teste tem outros admins
    await expect(app.prisma.$transaction(async (tx) => {
      await expect(assertNotLastAdmin(tx, admin.id)).resolves.toBeUndefined();
      await tx.user.updateMany({ where: { role: "ADMIN", id: { not: admin.id } }, data: { role: "USER" } });
      await expect(assertNotLastAdmin(tx, admin.id)).rejects.toThrow("única conta de administração");
      throw desfazer;
    })).rejects.toBe(desfazer);
  });
});

describe("limites de conteúdo", () => {
  it("cor, célula e tamanho são conferidos; passar da quantidade dá 409", async () => {
    const { enr, h } = await aluno();
    const criar = (name: string) => app.inject({ method: "POST", url: `/me/enrollments/${enr.id}/scenarios`, headers: h, payload: { name } });
    expect((await criar("x".repeat(81))).statusCode).toBe(400);
    const sid = (await criar("Um")).json().id as string;
    const disciplina = (color: string) => app.inject({ method: "POST", url: `/me/scenarios/${sid}/disciplines`, headers: h, payload: { name: "Cálculo", sigla: "CAL", color, sigaaCode: "24M12" } });
    expect((await disciplina("url(https://fora.example/x)")).statusCode).toBe(400);
    expect((await disciplina("#a1B2c3")).statusCode).toBe(201);
    const pintar = (cellKey: string) => app.inject({ method: "PUT", url: `/me/scenarios/${sid}/paint`, headers: h, payload: { cellKey, category: "estudo" } });
    expect((await pintar("2-M1")).statusCode).toBe(200);
    expect((await pintar("qualquer coisa")).statusCode).toBe(400);
    await app.prisma.scenario.createMany({ data: Array.from({ length: 19 }, (_, i) => ({ enrollmentId: enr.id, name: `C${i}` })) });
    expect((await criar("o 21º")).statusCode).toBe(409);
  });

  it("backup leva agenda e anotações, aceita arquivo da versão 1 e recusa o que passa do limite", async () => {
    const { enr, curso, h } = await aluno();
    await app.inject({ method: "POST", url: `/me/enrollments/${enr.id}/tasks`, headers: h, payload: { title: "Prova 1", kind: "PROVA", dueAt: "2027-03-01T12:00:00Z" } });
    await app.inject({ method: "PUT", url: `/me/enrollments/${enr.id}/subjects/${curso.subjects[0]!.id}/note`, headers: h, payload: { text: "levar calculadora" } });
    const importar = (payload: Corpo) => app.inject({ method: "POST", url: "/me/import", headers: h, payload });
    const backup = (await app.inject({ method: "GET", url: "/me/export", headers: h })).json();
    await app.prisma.studyTask.deleteMany({ where: { enrollmentId: enr.id } });
    await app.prisma.subjectNote.deleteMany({ where: { enrollmentId: enr.id } });
    expect((await importar(backup)).json()).toEqual({ restored: 1, skippedCourses: [] });
    expect(await app.prisma.studyTask.findFirst({ where: { enrollmentId: enr.id } })).toMatchObject({ title: "Prova 1", kind: "PROVA", dueAt: new Date("2027-03-01T12:00:00Z") });
    expect(await app.prisma.subjectNote.count({ where: { enrollmentId: enr.id } })).toBe(1);

    const v1 = { version: 1, user: {}, enrollments: [{ courseSlug: curso.slug, subjects: [{ seq: 1, state: "APPROVED" }, { seq: 1, state: "ENROLLED" }], extras: [], scenarios: [] }] };
    expect((await importar(v1)).statusCode).toBe(200);
    expect(await app.prisma.studyTask.count({ where: { enrollmentId: enr.id } })).toBe(1); // v1 não conhece agenda: fica a que há
    const muitos = Array.from({ length: 21 }, (_, i) => ({ name: `C${i}`, disciplines: [], paints: [] }));
    expect((await importar({ ...v1, enrollments: [{ ...v1.enrollments[0], scenarios: muitos }] })).statusCode).toBe(400);
  });

  it("backup não matricula em curso que está na lixeira", async () => {
    const { curso } = await aluno();
    await app.prisma.course.update({ where: { id: curso.id }, data: { deletedAt: new Date() } });
    const u = await createUser(app, { password: SENHA });
    const { accessToken } = await login(u.email, SENHA);
    const r = await post("/me/import", { version: 1, user: {}, enrollments: [{ courseSlug: curso.slug }] }, authHeader(accessToken));
    expect(r.json()).toEqual({ restored: 0, skippedCourses: [curso.slug] });
  });
});

describe("teto de requisições", () => {
  const resta = (r: { headers: Record<string, unknown> }) => Number(r.headers["x-ratelimit-remaining"]);

  it("logado conta por conta: colegas atrás do mesmo IP não dividem o teto", async () => {
    const mesmoIp = ip();
    const [a, b] = await Promise.all([aluno(), aluno()]);
    const ver = (token: string) => app.inject({ method: "GET", url: "/me/enrollments", headers: { ...authHeader(token), "x-forwarded-for": mesmoIp } });
    for (let i = 0; i < 5; i++) await ver(a.accessToken);
    expect(resta(await ver(b.accessToken))).toBe(env.RATE_LIMIT_MAX - 1);
    // trocar de IP não zera o contador da conta
    const deOutroIp = await app.inject({ method: "GET", url: "/me/enrollments", headers: { ...a.h, "x-forwarded-for": ip() } });
    expect(resta(deOutroIp)).toBe(env.RATE_LIMIT_MAX - 6);
  });
  it("no login, mandar um token válido não compra um contador novo", async () => {
    const { accessToken } = await aluno();
    const mesmoIp = ip();
    const tentar = (h: Record<string, string> = {}) => app.inject({ method: "POST", url: "/auth/login", headers: { "x-forwarded-for": mesmoIp, ...h }, payload: { email: uniqueEmail("x"), password: "errada" } });
    const antes = resta(await tentar());
    expect(resta(await tentar(authHeader(accessToken)))).toBe(antes - 1);
    // token falso também não: cai no contador do IP
    expect(resta(await tentar(authHeader("a.b.c")))).toBe(antes - 2);
  });
  it("rota que não existe também conta", async () => {
    const r = await app.inject({ method: "GET", url: "/wp-admin.php", headers: { "x-forwarded-for": ip() } });
    expect(r.statusCode).toBe(404);
    expect(resta(r)).toBe(env.RATE_LIMIT_MAX - 1);
  });
});

describe("operação", () => {
  it("sonda de prontidão consulta o banco", async () => {
    expect((await app.inject({ url: "/health/ready" })).json()).toEqual({ ok: true });
  });
  it("auditoria além do prazo é apagada; a recente fica", async () => {
    const velho = await app.prisma.auditLog.create({ data: { action: "teste.velho", createdAt: new Date(Date.now() - (env.AUDIT_RETENTION_DAYS + 1) * 86_400_000) } });
    const novo = await app.prisma.auditLog.create({ data: { action: "teste.novo" } });
    expect(await pruneAudit(app.prisma)).toBeGreaterThanOrEqual(1);
    const ids = (await app.prisma.auditLog.findMany({ where: { id: { in: [velho.id, novo.id] } } })).map((x) => x.id);
    expect(ids).toEqual([novo.id]);
  });
});

// No zod 4, `.partial()` mantém os `.default()`: um PATCH de um campo só zeraria os outros.
describe("editar um campo não mexe nos outros", () => {
  it("tarefa, hora complementar, disciplina do cronograma e aviso", async () => {
    const a = await aluno();
    const envia = async (method: "POST" | "PATCH", url: string, payload: Corpo, headers = a.h) => {
      const r = await app.inject({ method, url, headers, payload });
      expect(r.statusCode, r.body).toBeLessThan(300);
      return r.json() as Corpo;
    };
    const base = `/me/enrollments/${a.enr.id}`;
    const admin = await createUser(app, { role: "ADMIN", password: SENHA });
    const comoAdmin = authHeader((await login(admin.email, SENHA)).accessToken);
    const cenario = await envia("POST", `${base}/scenarios`, { name: "Cenário" });

    for (const [criar, editar, corpo, mudanca, h] of [
      [`${base}/tasks`, (id: unknown) => `/me/tasks/${id}`,
        { title: "Prova 1", kind: "PROVA", done: true }, { title: "Prova 2" }, a.h],
      [`${base}/extras`, (id: unknown) => `/me/extras/${id}`,
        { name: "Liga", hours: 30, category: "AC", status: "PLANNED" }, { hours: 40 }, a.h],
      [`/me/scenarios/${cenario.id}/disciplines`, (id: unknown) => `/me/scenarios/${cenario.id}/disciplines/${id}`,
        { name: "Cálculo", sigla: "CAL", hours: 64, sigaaCode: "24M12", color: "#2563eb" }, { sigla: "CALC" }, a.h],
      ["/admin/announcements", (id: unknown) => `/admin/announcements/${id}`,
        { title: "Aviso", body: "Texto", audience: "STUDENTS", pinned: true }, { title: "Aviso novo" }, comoAdmin],
    ] as const) {
      const antes = await envia("POST", criar, corpo, h);
      const depois = await envia("PATCH", editar(antes.id), mudanca, h);
      expect(depois, criar).toMatchObject({ ...corpo, ...mudanca });
    }
  });
});
