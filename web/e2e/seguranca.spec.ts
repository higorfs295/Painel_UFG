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

test("encerrar um aparelho pela lista derruba só ele, na hora", async ({ page, browser }) => {
  const outro = await browser.newContext({ userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0" });
  const la = await outro.newPage();
  await login(la);
  await login(page);
  await page.goto("/config#seguranca");
  const botoes = page.getByRole("button", { name: "Encerrar a sessão Firefox no Windows" });
  await expect(botoes.first()).toBeVisible(); // a lista chega depois da tela
  const quantos = await botoes.count();
  await botoes.first().click();               // a mais recente vem primeiro
  await expect(botoes).toHaveCount(quantos - 1);
  await expect(page.getByText("É esta sessão")).toBeVisible();
  // o outro aparelho cai no próximo carregamento; este continua
  await la.reload();
  await expect(la).toHaveURL(/\/entrar/, { timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Ajustes" })).toBeVisible({ timeout: 15_000 });
  await outro.close();
});

test("três abas renovando a sessão ao mesmo tempo continuam logadas", async ({ page, context }) => {
  await login(page);
  const abas = await Promise.all([context.newPage(), context.newPage(), context.newPage()]);
  await Promise.all(abas.map((a) => a.goto("/config"))); // cada carga manda o mesmo cookie para /auth/refresh
  for (const a of abas) await expect(a.getByRole("heading", { level: 1, name: "Ajustes" })).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.getByRole("navigation", { name: "Navegação principal" })).toBeVisible({ timeout: 15_000 });
});

test("a pessoa exclui a própria conta, com a senha", async ({ page }) => {
  const email = `sair.${Date.now()}@teste.local`, senha = "vou-embora-daqui-1";
  await page.goto("/cadastro");
  await page.getByLabel("Nome").fill("Quem vai embora");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(senha);
  await page.getByLabel("Confirmar senha").fill(senha);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.waitForURL(/\/painel/, { timeout: 15_000 });

  await page.goto("/config#seguranca");
  await page.getByRole("button", { name: "Excluir minha conta" }).click();
  const janela = page.getByRole("dialog");
  await janela.getByLabel("Sua senha, para confirmar").fill("senha-errada-1");
  await janela.getByRole("button", { name: "Excluir de vez" }).click();
  await expect(janela.getByText("A senha não confere.")).toBeVisible();
  await janela.getByLabel("Sua senha, para confirmar").fill(senha);
  await janela.getByRole("button", { name: "Excluir de vez" }).click();
  await expect(page).toHaveURL(/\/entrar/, { timeout: 15_000 });

  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(senha);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByText("E-mail ou senha inválidos.")).toBeVisible();
});
