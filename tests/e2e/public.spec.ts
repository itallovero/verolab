import { test, expect } from "@playwright/test";

// Estes testes rodam sem Supabase real: verificam páginas públicas, estados vazios,
// navegação, SEO e proteção do painel. Nenhum dado é gravado.

test("home mostra a proposta e a navegação", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/VERO LAB/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Nós testamos");
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toContainText("VERO LAB");
});

for (const path of ["/experimentos", "/prompts", "/ranking", "/modelos"]) {
  test(`${path} carrega com estado vazio honesto`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
}

for (const path of ["/metodologia", "/privacidade", "/termos", "/sobre"]) {
  test(`${path} tem conteúdo`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("main")).not.toBeEmpty();
  });
}

test("/admin sem login redireciona para /entrar", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/entrar\?next=(%2F|\/)admin/);
  await expect(page.getByRole("heading", { name: "Entrar no VERO LAB" })).toBeVisible();
});

test("experimento inexistente mostra 'não encontrada' e não é indexado", async ({ page }) => {
  // Com streaming (loading.tsx) o Next pode responder 200; o conteúdo e o robots noindex é que contam.
  await page.goto("/experimentos/nao-existe");
  await expect(page.getByRole("heading", { name: "Página não encontrada" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

test("robots, sitemap e cabeçalhos de segurança", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.ok()).toBeTruthy();
  expect(await robots.text()).toContain("Disallow: /admin");
  expect((await request.get("/sitemap.xml")).ok()).toBeTruthy();
  const home = await request.get("/");
  expect(home.headers()["x-frame-options"]).toBe("DENY");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");
  expect(home.headers()["x-powered-by"]).toBeUndefined();
});

test("sem rolagem horizontal no celular", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile");
  for (const path of ["/", "/experimentos", "/ranking", "/metodologia"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});
