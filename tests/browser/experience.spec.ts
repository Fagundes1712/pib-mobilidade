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
  // Cada documento público deve estar na lista aprovada e ser servido com o tipo correto.
  for (const path of readdirSync('dist/downloads')) {
    const url = '/downloads/' + path;
    const response = await page.request.get(url);
    expect(response.status(), url).toBe(200);
    expect(response.headers()['content-type']).toBe(
      path.endsWith('.pdf')
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(links.has(url)).toBe(true);
    targets.add(url);
  }
  await page.goto('/conteudos');
  for (const select of ['#tema option', '#tipo input']) {
    const field = select.split(' ')[0].slice(1);
    const values = await page
      .locator(select)
      .evaluateAll((options) => options.map((el) => (el as HTMLInputElement).value).filter(Boolean));
    for (const value of values) targets.add('/conteudos#' + field + '=' + value);
  }
  expect([...links].filter((h) => !targets.has(h))).toEqual([]);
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

test('a biblioteca filtra por tipo, restaura o histórico e recupera a busca vazia', async ({ page }) => {
  await page.goto('/');
  await page.locator('footer .subscribe a[href$="tipo=artigo"]').click();
  const cards = page.locator('.cards .card:visible');
  await expect(page.locator('#tipo input[value="artigo"]')).toBeChecked();
  const count = await cards.count();
  expect(count).toBeGreaterThan(0);
  await expect(cards.locator('.label')).toHaveText(Array(count).fill('Artigo'));
  await page.locator('#tipo label').filter({ hasText: 'Guias' }).click();
  await expect(page).toHaveURL(/#tipo=guia$/);
  const guides = await cards.count();
  expect(guides).toBeGreaterThan(0);
  await expect(cards.locator('.label')).toHaveText(Array(guides).fill('Guia'));
  await page.goBack();
  await expect(page.locator('#tipo input[value="artigo"]')).toBeChecked();
  await page.fill('#consulta', 'zzzzsemresultado');
  await expect(cards).toHaveCount(0);
  await expect(page.locator('.empty')).toBeVisible();
  await page.locator('#filtros [type=reset]').click();
  await expect(cards).toHaveCount(count + guides);
  await page.fill('#consulta', 'rateio');
  await page.locator('.card[data-slug="rateio-de-frete-por-produto"]').click();
  await expect(page.locator('main h1')).toContainText('Quanto do frete pertence a cada produto?');
});

test('ações do destaque mantêm nome e área de toque em todas as larguras', async ({ page }) => {
  await page.goto('/');
  for (const width of [320, 390, 480, 640, 768, 820, 992, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const actions = page.locator('.pitch .actions a');
    await expect(actions.first()).toHaveAccessibleName('Diagnóstico');
    await expect(actions.last()).toHaveAccessibleName(/exemplo/i);
    for (const link of await actions.all()) {
      const box = await link.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
    }
  }
});

test('proposta em USD e conversão opcional preservam a unidade do custo', async ({ page }) => {
  await page.goto('/contato');
  await expect(page.locator('.quote')).toContainText('Preço sob consulta em US$');
  await page.goto('/simulador');
  await page.locator('#fx-panel summary').click();
  await page.locator('#fx-convert').click();
  await expect(page.locator('#fx-unit')).toBeFocused();
  await page.selectOption('#fx-unit', 'shipment');
  await page.fill('#fx-amount', '100,25');
  await page.fill('#fx-date', '2026-02-10');
  await page.fill('#fx-quote', '5,1200');
  await page.locator('#fx-convert').click();
  await expect(page.locator('#fx-summary')).toContainText('513,28 por embarque');
  await expect(page.locator('#fx-apply')).toBeHidden();
  await page.selectOption('#fx-unit', 'monthly');
  await expect(page.locator('#fx-summary')).toBeEmpty();
  await page.locator('#fx-convert').click();
  await page.locator('#fx-apply').click();
  await expect(page.locator('#fee')).toHaveValue('513,28');
  await expect(page.locator('#fx-context')).toContainText('10/02/2026');
  await page.fill('#fee', '85');
  await expect(page.locator('#fx-context')).toBeEmpty();
});

test('rótulos ampliados, diagrama e controles do rodapé não se encobrem', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await page.setViewportSize({ width: 320, height: 640 });
  await page.locator('.pause-notice').click();
  await expect(page.locator('.banner')).toHaveAttribute('data-paused', 'true');
  await page.locator('header .burger').click();
  await page.locator('#menu button.drawer-entry').first().click();
  for (const item of ['#menu', '.drawer-body']) {
    const overflow = await page.locator(item).evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow, item).toBeLessThanOrEqual(1);
  }
  await page.locator('#menu .drawer-head button').click();
  for (const width of [320, 375, 390, 768, 1119, 1200, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const failures = await page.evaluate(() => {
      const result: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>(
        '.pitch .action, .guides, .subscribe .btn, .banner-item, .number',
      )) {
        const box = el.getBoundingClientRect();
        if (box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 2)
          result.push(el.className);
      }
      const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      if (rect('.cap-tab').bottom > rect('.level').top + 1) result.push('diagrama');
      const text = document.createRange();
      text.selectNodeContents(document.querySelector('.guides')!.firstChild!);
      const label = text.getBoundingClientRect();
      const button = rect('.subscribe .btn');
      if (button.top < label.bottom && button.left < label.right) result.push('biblioteca');
      return result;
    });
    expect(failures, 'largura ' + width).toEqual([]);
  }
});
test('a decisão sobre a devolução abre o cenário sem recibo', async ({ page }) => {
  await page.goto('/exemplo#sem-recibo');
  await expect(page.locator('[data-scenario=missing]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#audit-coverage')).toContainText('4 de 5');
  await page.locator('[data-scenario=base]').click();
  await expect(page.locator('#audit-coverage')).toContainText('5 de 5');
});
