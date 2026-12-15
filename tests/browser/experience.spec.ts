import { test, expect } from '@playwright/test';
import axe from 'axe-core';
import { readdirSync } from 'node:fs';

const routes = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .filter((x) => x.endsWith('.html'))
  .map((x) => '/' + x.replace(/\/?index\.html$/, '').replace('404.html', 'pagina-ausente'));

test('rota inicial, menus, teclado e busca com recuperação', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Sua fatura de frete bate com o contrato?');
  for (const summary of await page.locator('.wide-menu summary').all()) {
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(summary.locator('+ .group-panel')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(summary).toBeFocused();
  }
  await page.locator('.search-open').click();
  const input = page.locator('#busca-desktop');
  await expect(input).toBeFocused();
  await page.route('**/_astro/pages.*.json', (route) => route.abort(), { times: 1 });
  await input.fill('detention');
  await input.press('Enter');
  await page.locator('#pesquisa [data-retry]').click();
  await expect(page.locator('#pesquisa a[href*="demurrage"]').first()).toBeVisible();
  await input.fill('termoqa123');
  await input.press('Enter');
  await expect(page.locator('#busca-desktop-count')).toContainText('Nenhum resultado');
  await page.keyboard.press('Escape');
  await expect(page.locator('.search-open')).toBeFocused();
  expect(
    requests.every((x) => x.startsWith('http://127.0.0.1:4687/') && !x.includes('termoqa123')),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});

test('abertura compacta, voltar um nível, saída e carrossel', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Abrir menu' }).click();
  const group = page.locator('#menu button.drawer-entry').first();
  await group.click();
  await expect(page.locator('#painel-0 a')).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(group).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('header .burger')).toBeFocused();
  const prev = page.getByRole('button', { name: 'Decisão anterior' });
  const next = page.getByRole('button', { name: 'Próxima decisão' });
  await expect(prev).toBeDisabled();
  for (let i = 2; i <= 4; i++) {
    await next.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#slide-status')).toContainText('Decisão ' + i);
  }
  await expect(next).toBeDisabled();
  await expect(prev).toBeFocused();
  await page.setViewportSize({ width: 1024, height: 768 });
  for (let i = 3; i >= 1; i--) await prev.click();
  await expect(prev).toBeDisabled();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.pause')).toBeHidden();
});

test('as três contas do embarque e o retorno ficam locais', async ({ page }) => {
  await page.goto('/exemplo#movimentacao');
  await page.locator('[data-item=detention]').click();
  await expect(page).toHaveURL(/#detention$/);
  await page.reload();
  await expect(page.locator('[data-item=detention]')).toHaveAttribute('aria-current', 'true');
  const total = page.locator('#audit-total');
  await expect(total).toContainText('1.870');
  await page.locator('[data-scenario=missing]').click();
  await expect(total).toContainText('1.870');
  await expect(page.locator('#audit-coverage')).toContainText('4 de 5');
  await page.locator('[data-scenario=extra]').click();
  await expect(total).toContainText('950');
  await page.locator('[data-scenario=base]').click();
  await expect(total).toContainText('1.870');
  await page.goto('/simulador');
  const requests: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') requests.push(r.url());
  });
  await page.locator('#roi-load').click();
  await page.getByRole('button', { name: 'Calcular cenários' }).click();
  await expect(page.locator('#roi-results')).toContainText('9,47');
  await page.getByRole('button', { name: 'Limpar valores' }).click();
  await expect(page.locator('#roi-results')).toBeHidden();
  expect(requests).toEqual([]);
});

for (const javaScriptEnabled of [true, false])
  test(
    'pedido confirmado uma única vez, JavaScript ' + javaScriptEnabled,
    async ({ browser, browserName, baseURL }) => {
      const context = await browser.newContext({ javaScriptEnabled, baseURL });
      const p = await context.newPage();
      try {
        await p.goto('/contato');
        const submit = p.locator('#form-diagnosticos button[type=submit]');
        if (javaScriptEnabled) {
          await submit.click();
          await expect(p.locator('#form-diagnosticos [aria-invalid=true]')).toHaveCount(4);
        }
        await p.fill('#campo-nome', 'Contato Fictício');
        await p.fill('#campo-empresa', 'Importadora de Exemplo');
        await p.fill('#campo-email', browserName + '-' + Number(javaScriptEnabled) + '@example.com');
        await p.selectOption('#campo-funcao', 'financeiro');
        await submit.click();
        await expect(p).toHaveURL(/\/contato\/recebido\/?$/);
        await expect(p.locator('h1 [data-verified]')).toBeVisible();
        await p.reload();
        await expect(p.locator('h1 [data-verified]')).toBeHidden();
      } finally {
        await context.close();
      }
    },
  );

test('privacidade, recusa e revogação', async ({ page }) => {
  await page.goto('/');
  await page.locator('#cookie-note [data-choice=no]').click();
  await expect(page.locator('#cookie-note')).toBeHidden();
  const link = page.locator('footer a[href="/privacidade#preferencias"]');
  await link.click();
  await page.locator('#privacy-panel [data-choice=yes]').click();
  await expect(page.locator('#privacy-panel')).toBeHidden();
  await link.click();
  await expect(page.locator('#privacy-measure')).toBeChecked();
  await page.locator('#privacy-panel [data-choice=no]').click();
  await expect(page.locator('#privacy-panel')).toBeHidden();
  await link.click();
  await expect(page.locator('#privacy-measure')).not.toBeChecked();
});

test('integridade de rotas, imagens e fragmentos', async ({ page, baseURL }) => {
  test.setTimeout(100000);
  const links = new Set<string>();
  const targets = new Set<string>();
  const titles = new Set<string>();
  for (const path of routes) {
    const r = await page.goto(path);
    expect(r?.status()).toBe(path === '/pagina-ausente' ? 404 : 200);
    expect(r?.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
    const data = await page.evaluate(async () => {
      await Promise.all(
        [...document.images].map((i) => {
          i.loading = 'eager';
          return i.decode();
        }),
      );
      return {
        ids: [...document.querySelectorAll('[id]')].map((x) => x.id),
        links: [...document.links].map((x) => x.href),
        title: document.title,
      };
    });
    expect(data.ids.length).toBe(new Set(data.ids).size);
    await expect(page.locator('main h1')).toHaveCount(1);
    expect(titles.has(data.title)).toBeFalsy();
    titles.add(data.title);
    targets.add(path);
    data.ids.forEach((id) => targets.add(path + '#' + id));
    for (const href of data.links) {
      const url = new URL(href);
      if (url.origin === baseURL) links.add((url.pathname.replace(/\/$/, '') || '/') + url.hash);
    }
  }
  expect([...links].filter((h) => !targets.has(h) && !h.includes('#tema='))).toEqual([]);
});

test('estrutura acessível das duas páginas de referência', async ({ page, browserName }) => {
  test.setTimeout(65000);
  for (const url of ['/', '/conteudos/custos-de-importacao'])
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      // A verificação usa o documento principal inteiro. Um frame novo exige ampliar a cobertura.
      expect(page.frames()).toHaveLength(1);
      await page.evaluate(axe.source);
      const results = await page.evaluate(() =>
        window.axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
        }),
      );
      expect(
        results.violations.map((v) => v.id + ': ' + v.nodes.map((n) => n.target).join(', ')),
        browserName + ' ' + url + ' ' + width,
      ).toEqual([]);
    }
});

test('ponteiro no menu e leitura com texto ampliado', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  if (await page.evaluate(() => matchMedia('(hover:hover) and (pointer:fine)').matches)) {
    for (const group of await page.locator('.nav-group').all()) {
      await group.locator('summary').hover();
      await expect(group.locator('.group-panel')).toBeVisible();
      await group.locator('a').first().hover();
      await page.mouse.move(4, 350);
      await expect(group.locator('.group-panel')).toBeHidden();
    }
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  for (const width of [1440, 992, 480, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('.mast .burger')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(
      1,
    );
  }
  await page.locator('.mast .burger').click();
  await expect(page.locator('#menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.mast .burger')).toBeFocused();
});

test('a busca cobre as tarefas de documentação e pagamento', async ({ page }) => {
  await page.goto('/');
  await page.locator('.search-open').click();
  for (const [query, href] of [
    ['falta comprovante', '/exemplo'],
    ['pagamento', '/solucoes/auditoria-de-fretes'],
  ]) {
    const input = page.locator('#busca-desktop');
    await input.fill(query);
    await input.press('Enter');
    await expect(page.locator('#pesquisa a[href="' + href + '"]').first()).toBeVisible();
  }
});

test('aviso substituído preserva o pedido e exige nova confirmação', async ({ page, browserName }) => {
  let sends = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/diagnosticos')) sends++;
  });
  await page.goto('/contato');
  const notice = page.locator('#form-diagnosticos input[name=aviso]');
  const current = await notice.inputValue();
  await notice.evaluate((field: HTMLInputElement) => {
    field.value = 'antigo';
  });
  await page.fill('#campo-nome', 'Pessoa Fictícia');
  await page.fill('#campo-empresa', 'Importadora de Exemplo');
  await page.fill('#campo-email', 'aviso-' + browserName + '@example.com');
  await page.selectOption('#campo-funcao', 'financeiro');
  const submit = page.locator('#form-diagnosticos button[type=submit]');
  await submit.click();
  await expect(page.locator('.form-errors')).toBeFocused();
  await expect(page.locator('#review-notice')).toHaveAttribute('href', '/privacidade');
  await page.locator('#refresh-form').click();
  await expect(page.locator('#confirm-version')).toBeFocused();
  await expect(notice).toHaveValue(current);
  await expect(page.locator('#campo-nome')).toHaveValue('Pessoa Fictícia');
  await expect(submit).toBeDisabled();
  await page.locator('#confirm-version').check();
  await expect(submit).toBeEnabled();
  expect(sends).toBe(1);
  await submit.click();
  await expect(page.locator('h1 [data-verified]')).toBeVisible();
  expect(sends).toBe(2);
});
