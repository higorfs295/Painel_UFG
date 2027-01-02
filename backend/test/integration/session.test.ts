import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";
import { makeApp, createUser } from "./helpers.js";
import {
  listSessions, openSession, pruneRefreshTokens, revokeSessions, rotateRefreshToken, type RotationResult,
} from "../../src/lib/session.js";
import { hashToken } from "../../src/lib/crypto.js";

let app: FastifyInstance;
beforeAll(async () => { app = await makeApp(); });
afterAll(async () => { await app.close(); });

const WEB = { client: "WEB" } as const;
const abertos = (userId: string) => app.prisma.refreshToken.count({ where: { userId, revokedAt: null } });
const novo = (r: RotationResult) => { if (!r.ok) throw new Error(`esperava ok, veio ${r.reason}`); return r.plain; };
/** Envelhece a troca: simula o token antigo voltando depois da tolerância. */
const passarTolerancia = (userId: string) => app.prisma.refreshToken.updateMany({
  where: { userId, rotatedAt: { not: null } }, data: { rotatedAt: new Date(Date.now() - 61_000) },
});

describe("renovação da sessão", () => {
  it("dois pedidos simultâneos com o mesmo token (duas abas) renovam os dois, na MESMA sessão", async () => {
    const user = await createUser(app);
    const { plain, familyId } = await openSession(app.prisma, user.id, WEB);
    const r = await Promise.all([rotateRefreshToken(app.prisma, plain, "WEB"), rotateRefreshToken(app.prisma, plain, "WEB")]);
    expect(r.map((x) => x.ok && x.familyId)).toEqual([familyId, familyId]);
    expect(novo(r[0]!)).not.toBe(novo(r[1]!));
    expect(await listSessions(app.prisma, user.id)).toHaveLength(1); // para a pessoa, um aparelho só
  });

  it("resposta perdida: o token antigo, logo em seguida, ainda renova", async () => {
    const user = await createUser(app);
    const { plain } = await openSession(app.prisma, user.id, WEB);
    novo(await rotateRefreshToken(app.prisma, plain, "WEB")); // esta resposta "não chegou"
    novo(await rotateRefreshToken(app.prisma, plain, "WEB"));
  });

  it("passada a tolerância, o token antigo é vazamento: derruba aquela sessão inteira, e só ela", async () => {
    const user = await createUser(app);
    const casa = await openSession(app.prisma, user.id, WEB);
    const celular = await openSession(app.prisma, user.id, { client: "MOBILE", device: "Pixel" });
    const atual = novo(await rotateRefreshToken(app.prisma, casa.plain, "WEB"));
    await passarTolerancia(user.id);

    expect(await rotateRefreshToken(app.prisma, casa.plain, "WEB")).toMatchObject({ ok: false, reason: "reuse" });
    expect((await rotateRefreshToken(app.prisma, atual, "WEB")).ok).toBe(false); // o de quem roubou também cai
    expect((await listSessions(app.prisma, user.id)).map((s) => s.id)).toEqual([celular.familyId]);
    novo(await rotateRefreshToken(app.prisma, celular.plain, "MOBILE"));
  });

  it("a tolerância não ressuscita sessão encerrada", async () => {
    const user = await createUser(app);
    const { plain } = await openSession(app.prisma, user.id, WEB);
    novo(await rotateRefreshToken(app.prisma, plain, "WEB"));
    expect(await revokeSessions(app.prisma, user.id)).toBe(1);
    expect((await rotateRefreshToken(app.prisma, plain, "WEB")).ok).toBe(false);
    expect(await abertos(user.id)).toBe(0);
  });

  it("token do site não vale no caminho do aplicativo, nem o contrário", async () => {
    const user = await createUser(app);
    const web = await openSession(app.prisma, user.id, WEB);
    const app_ = await openSession(app.prisma, user.id, { client: "MOBILE" });
    expect(await rotateRefreshToken(app.prisma, web.plain, "MOBILE")).toEqual({ ok: false, reason: "invalid" });
    expect(await rotateRefreshToken(app.prisma, app_.plain, "WEB")).toEqual({ ok: false, reason: "invalid" });
    novo(await rotateRefreshToken(app.prisma, web.plain, "WEB")); // a tentativa errada não queimou o token
  });
});

describe("expurgo de tokens", () => {
  it("remove vencidos e revogados antigos", async () => {
    const user = await createUser(app, { password: "senha-forte-123" });
    await app.prisma.refreshToken.create({
      data: {
        userId: user.id, familyId: `vencida-${user.id}`, tokenHash: hashToken("vencido-" + user.id),
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    expect(await pruneRefreshTokens(app.prisma, 30)).toBeGreaterThanOrEqual(1);
  });
});
