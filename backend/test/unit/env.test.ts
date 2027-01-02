// A API não sobe em produção com o segredo que está no repositório.
import { describe, expect, it } from "vitest";
import { schemaEnv } from "../../src/env.js";

const base = { NODE_ENV: "production", DATABASE_URL: "postgresql://a:b@localhost:5432/c" };
const erros = (extra: Record<string, string>) => {
  const r = schemaEnv.safeParse({ ...base, ...extra });
  return r.success ? [] : [...new Set(r.error.issues.map((i) => i.path.join(".")))];
};

describe("JWT_SECRET em produção", () => {
  it("recusa o exemplo, o repetitivo e o curto", () => {
    expect(erros({ JWT_SECRET: "troque-por-um-segredo-aleatorio-de-32+caracteres" })).toEqual(["JWT_SECRET"]);
    expect(erros({ JWT_SECRET: "ab".repeat(20) })).toEqual(["JWT_SECRET"]);
    expect(erros({ JWT_SECRET: "curto" })).toEqual(["JWT_SECRET"]);
  });
  it("aceita um segredo gerado, e o exemplo só fora de produção", () => {
    expect(erros({ JWT_SECRET: "fK2-9sQx7LmW0pZrT4vYb6NcH8uJd1GeAaSiOq3RtXw" })).toEqual([]);
    expect(erros({ JWT_SECRET: "troque-por-um-segredo-aleatorio-de-32+caracteres", NODE_ENV: "development" })).toEqual([]);
  });
});
