import { test as base, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// As decisões, a minuta e os arquivos da simulação devem permanecer no navegador.
const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const unexpected: string[] = [];
    page.on('pageerror', (error) => unexpected.push(error.message));
    page.on('websocket', () => unexpected.push('WebSocket'));
    page.on('popup', () => unexpected.push('Janela externa'));
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol === 'blob:' || url.protocol === 'data:') return;
      const api = url.pathname.startsWith('/api/') && url.pathname !== '/api/v1/preferencias';
      if (request.method() !== 'GET' || url.origin !== baseURL || api || url.search)
        unexpected.push(request.method() + ' ' + url.pathname);
    });
    await page.goto('/exemplo');
    await use(page);
    expect(unexpected).toEqual([]);
  },
});

const button = (page: Page, action: string) => page.locator('button[data-act="' + action + '"]:visible');
const view = (page: Page, n: number) => page.locator('nav [data-act="view:' + n + '"]').click();
const step = (page: Page, n: number) => page.locator('button.step[data-act="stage:' + n + '"]');
const modal = (page: Page) => page.locator('dialog[open]');

async function dismiss(page: Page) {
  await page.keyboard.press('Escape');
  await expect(modal(page)).toHaveCount(0);
}

async function download(page: Page, action: string, name: string) {
  if (action !== 'historycsv') await button(page, 'export').first().click();
  const trigger =
    action === 'historycsv' ? button(page, action) : modal(page).locator('[data-act="' + action + '"]');
  const [file] = await Promise.all([page.waitForEvent('download'), trigger.click()]);
  expect(file.suggestedFilename()).toBe('Bordak-EX-01-' + name);
  const content = await readFile(await file.path(), 'utf8');
  if (name.endsWith('.csv')) expect(content).not.toMatch(/(?:^|;)"\s*[=+@-]/m);
  if (await modal(page).isVisible()) await dismiss(page);
  return content;
}

test('o teclado abre a memória e retorna ao item escolhido no roteiro', async ({ page }) => {
  await button(page, 'plan').press('Enter');
  const plans = new Set<string>();
  for (const focus of ['servico', 'documentos', 'diarias', 'tarifa']) {
    await modal(page).locator('#focus').selectOption(focus);
    for (const scope of ['periodo', 'rota', 'embarque']) {
      await modal(page).locator('#scope').selectOption(scope);
      await expect(modal(page).locator('.planlist p')).toHaveCount(6);
      plans.add(await modal(page).locator('.planlist').innerText());
    }
  }
  expect(plans.size).toBe(12);
  await button(page, 'gotoLine').press('Enter');
  await expect(page.locator('#detail')).toContainText('F1.1');
  const evidence = button(page, 'evidence');
  await evidence.press('Enter');
  await expect(modal(page).getByRole('heading', { name: 'Memória de cálculo' })).toBeFocused();
  await expect(modal(page)).toContainText('US$ 2.520');
  await modal(page).locator('[data-act="doc:C1"]').press('Enter');
  await expect(modal(page)).toContainText('Tabela contratual');
  await dismiss(page);
  await expect(evidence).toBeFocused();
  expect(await download(page, 'downloadplan', 'roteiro.txt')).toContain('Tarifa de frete · Um embarque');
});

test('histórico no celular separa o ajuste filtrado do total da fatura e exporta a seleção', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await view(page, 3);
  const list = page.locator('#population');
  await expect(list.locator('.historyrow')).toHaveCount(12);
  await expect(list).toContainText('R$ 3.250 em abatimentos');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  await button(page, 'methods').click();
  await expect(modal(page)).toContainText('45 cobranças');
  await dismiss(page);
  await button(page, 'historyfilter:3').click();
  await expect(list.locator('.historyrow')).toHaveCount(4);
  await expect(list).toContainText('R$ 2.200 em frete');
  await expect(list).toContainText('R$ 2.550 nas faturas');
  await button(page, 'historycase:H-09').click();
  await expect(modal(page).locator('.pastitems > div')).toHaveCount(5);
  await expect(modal(page)).toContainText('NC-H09');
  await expect(modal(page)).toContainText('AB-H09');
  expect(await modal(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await dismiss(page);
  const selection = await download(page, 'historycsv', 'selecao.csv');
  expect(selection.trimEnd().split(/\r?\n/)).toHaveLength(21);
  expect(selection).toContain('FH-09.4');
  expect(selection).not.toContain('FH-05.4');
  await list.locator('#filter').selectOption('4');
  await expect(list).toContainText('R$ 1.050 em diárias');
  await expect(list).toContainText('R$ 1.650 nas faturas');
  await list.locator('#month').selectOption('1');
  await expect(list).toContainText('Nenhum embarque');
  await expect(button(page, 'historycsv')).toBeDisabled();
  await button(page, 'historyfilter:0').click();
  await expect(list.locator('.historyrow')).toHaveCount(12);
});

test('alçada, protocolo anterior e canal inválido bloqueiam o envio e preservam as pendências', async ({
  page,
}) => {
  await button(page, 'scenario').click();
  await modal(page).locator('#receipt').uncheck();
  await button(page, 'apply').click();
  await view(page, 1);
  const tasks = page.locator('main .tasklist');
  for (const policy of ['limit', 'repeat', 'contact']) {
    await button(page, 'gate').first().click();
    await modal(page).locator('#policy').selectOption(policy);
    await expect(modal(page)).toContainText('Avanço bloqueado');
    await dismiss(page);
    await expect(step(page, 1)).toBeDisabled();
    await expect(tasks).toContainText('Comprovar o serviço adicional');
    await expect(tasks).toContainText('Localizar o recibo do vazio');
  }
  await button(page, 'gate').first().click();
  await modal(page).locator('#policy').selectOption('ok');
  await dismiss(page);
  await step(page, 1).click();
  await page.locator('#outcome').selectOption('rejected');
  await step(page, 2).click();
  await expect(step(page, 3)).toBeDisabled();
  await expect(tasks).toContainText('Reexaminar o frete recusado');
  await expect(tasks).toContainText('Reexaminar a diária recusada');
  const file = JSON.parse(await download(page, 'archive', 'dossie.json'));
  expect(file.valores).toMatchObject({ reconhecido: 0, abatido: 0, revisaoHumana: 950 });
  expect(file.documentos.map((d: { id: string }) => d.id)).toEqual(['F1', 'C1', 'E1', 'D1', 'R1']);
});

test('aceite parcial mantém a diária em revisão e exige um único abatimento válido', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await view(page, 1);
  await step(page, 1).click();
  await page.locator('#outcome').selectOption('partial');
  await step(page, 2).click();
  for (const entry of ['value', 'key', 'absent', 'twice']) {
    await button(page, 'gate').first().click();
    await modal(page).locator('#entry').selectOption(entry);
    await expect(modal(page)).toContainText('Avanço bloqueado');
    await dismiss(page);
    await expect(step(page, 3)).toBeDisabled();
    await expect(page.locator('main .tasklist')).toContainText('Reexaminar a diária recusada');
    await expect(page.locator('main .tasklist')).toContainText('20/04');
  }
  // Voltar ao protocolo não corrige um lançamento duplicado.
  await step(page, 1).click();
  await step(page, 2).click();
  await expect(step(page, 3)).toBeDisabled();
  const blocked = JSON.parse(await download(page, 'archive', 'dossie.json'));
  expect(blocked.controle.liberado).toBe(false);
  expect(blocked.valores).toMatchObject({ reconhecido: 600, abatido: 0, revisaoHumana: 350 });
  await button(page, 'gate').first().click();
  await expect(modal(page).locator('#entry')).toHaveValue('twice');
  await modal(page).locator('#entry').selectOption('ok');
  await dismiss(page);
  await step(page, 3).click();
  await expect(page.locator('main')).toContainText('R$ 7.600');
  await view(page, 2);
  await expect(page.locator('main')).toContainText('Revisão humana');
  const tasks = await download(page, 'tasks', 'acoes.csv');
  expect(tasks).toContain('20/04/2026');
  expect(tasks).toContain('Reexaminar a diária recusada');
});

test('aceite integral reconcilia os documentos, os arquivos e as seis folhas de impressão', async ({
  page,
  browserName,
}) => {
  await view(page, 1);
  const draft = await download(page, 'letter', 'minuta.txt');
  expect(draft).toContain('R$ 950');
  expect(draft).toContain('R$ 920 não integra o pedido');
  for (const stage of [1, 2, 3]) await step(page, stage).click();
  await expect(page.locator('main')).toContainText('R$ 7.250');
  await view(page, 2);
  await expect(page.locator('main')).toContainText('Caso conciliado');
  await button(page, 'doc:F1').click();
  for (const id of ['F1', 'C1', 'E1', 'D1', 'R1', 'NC-17', 'F2']) {
    const tab = modal(page).locator('[data-act="doc:' + id + '"]');
    await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
    await expect(modal(page).locator('.dochead')).toContainText(id);
  }
  await expect(modal(page)).toContainText('R$ 7.250');
  await modal(page).locator('[data-act="origin"]').click();
  await expect(modal(page)).toContainText('Terminal · v2');
  await dismiss(page);
  const file = JSON.parse(await download(page, 'archive', 'dossie.json'));
  expect(file.simulacao).toBe(true);
  expect(file.valores).toMatchObject({
    faturado: 15390,
    baseDocumental: 14440,
    contestado: 950,
    reconhecido: 950,
    abatido: 950,
    emAnalise: 0,
    reembolso: 0,
    faturaSeguinte: 8200,
    saldo: 7250,
  });
  expect(await download(page, 'csv', 'conferencia.csv')).toContain('"Saldo de F2";"7250"');
  const history = await download(page, 'fullcsv', 'historico.csv');
  expect(history.trimEnd().split(/\r?\n/)).toHaveLength(61);
  await page.emulateMedia({ media: 'print' });
  const sheets = page.locator('.sheet:visible');
  await expect(sheets).toHaveCount(6);
  await expect(sheets.first()).toContainText('R$ 7.250');
  await expect(sheets.last()).toContainText('R$ 3.250');
  if (browserName === 'chromium') {
    const pdf = await page.pdf({ format: 'A4', preferCSSPageSize: true, printBackground: true });
    expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(6);
  }
});
