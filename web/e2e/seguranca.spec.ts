// As camadas de segurança vistas do navegador, com o cookie e a CSP de verdade. O passeio de
// fumaça já falha com qualquer violação de CSP nas telas (ela aparece como erro no console).
import { test, expect } from "@playwright/test";
import { login, requireCredentials } from "./helpers";

test.beforeAll(() => requireCredentials());

test("a CSP barra envio de dados para outro servidor", async ({ page }) => {
  const r = await page.goto("/entrar");
  expect(r!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  const barrado = await page.evaluate(() => new Promise<string>((ok) => {
    document.addEventListener("securitypolicyviolation", (e) => ok(e.effectiveDirective), { once: true });
    void fetch("https://exemplo.invalid/roubo").catch(() => undefined);
    setTimeout(() => ok("passou"), 3000);
  }));
  expect(barrado).toBe("connect-src");
});

test("senha errada demais trava a conta e a tela diz quanto esperar", async ({ page }) => {
  await page.goto("/entrar");
  // conta que não existe: a trava é igual, e as contas da suíte ficam livres
  await page.getByLabel("E-mail").fill(`ninguem.${Date.now()}@teste.local`);
  await page.getByLabel("Senha").fill("senha-errada-1");
  const entrar = page.getByRole("button", { name: "Entrar", exact: true });
  for (let i = 0; i < 5; i++) {
    const resposta = page.waitForResponse((x) => x.url().endsWith("/auth/login"));
    await entrar.click();
    expect((await resposta).status()).toBe(401);
    await expect(page.getByText("E-mail ou senha inválidos.")).toBeVisible();
  }
  await entrar.click();
  await expect(page.getByText(/Espere 15 minutos ou use/)).toBeVisible();
});

test("encerrar as outras sessões mantém a atual depois de recarregar", async ({ page, browser }) => {
  const outro = await browser.newContext(); // o "outro aparelho"
  await login(await outro.newPage());
  await outro.close();
  await login(page);
  await page.goto("/config#seguranca");
  // a espera começa antes do clique: a resposta pode chegar em poucos milissegundos
  const resposta = page.waitForResponse((x) => x.url().endsWith("/sessions/revoke-others") && x.request().method() === "POST");
  await page.getByRole("button", { name: /Encerrar as outras/ }).click();
  expect((await resposta).ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Ajustes" })).toBeVisible({ timeout: 15_000 });
});

test("o link de redefinir senha abre a tela certa e explica o link vencido", async ({ page }) => {
  await page.goto("/reset/link-que-nao-existe-123");
  await expect(page.getByRole("heading", { level: 1, name: "Redefinir senha" })).toBeVisible();
  await page.getByLabel("Nova senha").fill("senha-qualquer-1");
  await page.getByLabel("Confirmar senha").fill("senha-qualquer-1");
  await page.getByRole("button", { name: "Definir senha" }).click();
  await expect(page.getByText(/já foi usado ou venceu/)).toBeVisible();
});
