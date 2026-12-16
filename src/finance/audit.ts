import { audit, initial, reais, review, scenarios, type Line, type Scenario } from './example';
import { disposition, dossier, draft, summary } from './dossier';
import { dayMonth } from './shipment';

const root = document.querySelector<HTMLElement>('#audit-example')!;
const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
const sources = root.querySelector<HTMLDetailsElement>('#fontes')!;
const proof = find('#audit-proof');
let state = initial;
let copyAttempt = 0;

function updateTimeline(events: ReturnType<typeof audit>['events']) {
  const timeline = find('#audit-timeline');
  const items = events.map((event) => {
    const li = document.createElement('li');
    const marker = document.createElement(event.date ? 'time' : 'span');
    if (event.date) {
      marker.setAttribute('datetime', event.date);
      marker.textContent = dayMonth(event.date);
    } else {
      marker.className = 'unknown';
      marker.textContent = 'Data pendente';
    }
    const title = document.createElement('strong');
    title.textContent = event.title;
    const description = document.createElement('span');
    description.textContent = event.detail;
    li.append(marker, title, description);
    return li;
  });
  timeline.replaceChildren(...items);
}

function render(scenarioChanged = false) {
  const report = audit(state.scenario);
  const selected = report.rows.find((row) => row.id === state.line)!;
  const decision = disposition(selected);
  copyAttempt++;
  find('#copy-notice').textContent = '';
  find('#download-status').textContent = '';
  if (scenarioChanged) {
    find('#report-scenario').textContent = scenarios[state.scenario];
    updateTimeline(report.events);
    const fullTitle = 'Uma fatura, ' + (report.alerts === 2 ? 'dois' : 'três') + ' pontos para conferir';
    find('#audit-title').textContent = fullTitle;
    root.querySelectorAll<HTMLButtonElement>('[data-scenario][aria-pressed]').forEach((button) => {
      button.setAttribute('aria-pressed', String(state.scenario === button.dataset.scenario));
    });
  }
  let x = 0;
  find('figure svg').setAttribute('viewBox', '0 0 ' + report.flagged + ' 18');
  for (const row of report.rows) {
    const active = row.id === state.line;
    const link = find('[data-item="' + row.id + '"]');
    if (active) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
    const tr = find('[data-row="' + row.id + '"]');
    tr.querySelector('[data-value="expected"]')!.textContent = reais(row.expected);
    tr.querySelector('[data-value="delta"]')!.textContent =
      row.delta === null ? 'Pendente' : reais(row.delta);

    const rect = root.querySelector('rect[data-part="' + row.id + '"]');
    if (rect) {
      const width = row.delta ?? 0;
      rect.setAttribute('width', String(width));
      rect.setAttribute('x', String(x));
      find('li[data-part="' + row.id + '"]').hidden = width === 0;
      x += width;
    }
    const record = find('[data-record="' + row.id + '"]');
    const lineDecision = disposition(row);
    tr.querySelector('[data-classification]')!.textContent = lineDecision.status;
    record.querySelector('[data-state]')!.textContent = lineDecision.status;
    record.querySelector('[data-resolution]')!.textContent = lineDecision.resolution;
    record.querySelector('[data-equation]')!.textContent = summary(row);
    const documents = root.querySelectorAll<HTMLElement>('[data-source="' + row.id + '"]');
    documents.forEach((element) => element.toggleAttribute('data-selected', active));
    for (const container of [record, ...documents]) {
      container.querySelectorAll<HTMLElement>('[data-field]').forEach((field) => {
        field.textContent = String(row[field.dataset.field as keyof typeof row]);
      });
    }
  }
  if (scenarioChanged) {
    for (const key of ['billed', 'expected', 'flagged'] as const) {
      find('[data-total="' + key + '"]').textContent = reais(report[key]);
    }
    find('#audit-status').textContent =
      scenarios[state.scenario] + ' · ' + report.alerts + ' pontos a conferir';
    find('#audit-total').textContent = reais(report.flagged);
    find('#audit-coverage').textContent =
      report.covered +
      ' de 5 linhas comparáveis.' +
      (report.pending
        ? ' Os ' + reais(report.pending) + ' da devolução ficam fora da comparação.'
        : state.scenario === 'extra'
          ? ' O segundo serviço está documentado em E1.d.'
          : '');
  }
  find('#audit-line').textContent = selected.item + ' · ' + selected.label;
  find('#audit-equation').textContent = summary(selected);
  find('#draft-title').textContent = decision.action;
  find('#draft-kind').textContent =
    selected.delta === 0
      ? 'Nota interna fictícia. Nenhuma cobrança foi aprovada para pagamento.'
      : 'Minuta fictícia para revisão humana. Nenhum envio será feito.';
  find('#audit-close').textContent = decision.resolution;
  find('#audit-draft').textContent = draft(selected);
  for (const key of ['clause', 'invoice', 'proof', 'formula', 'owner', 'next'] as const) {
    proof.querySelector('[data-field="' + key + '"]')!.textContent = selected[key];
  }
}

function select(line: Line, focus = true, scenarioChanged = false) {
  state = review(state, { type: 'line', line });
  render(scenarioChanged);
  if (focus) {
    proof.focus({ preventScroll: true });
    proof.scrollIntoView({ block: 'start' });
  }
}

function fragment() {
  switch (location.hash) {
    case '#fontes':
      sources.open = true;
      sources.querySelector('summary')!.focus();
      break;
    case '#evidencias':
      state = review(state, { type: 'step', step: 'relatorio' });
      find('#evidencias').focus();
      break;
    case '#sem-recibo':
      state = review(state, { type: 'scenario', scenario: 'missing' });
      select('detention', true, true);
      break;
    case '#frete':
    case '#primeira':
    case '#movimentacao':
    case '#demurrage':
    case '#detention':
    case '#diarias':
      select(location.hash === '#diarias' ? 'detention' : (location.hash.slice(1) as Line));
      break;
  }
}
sources.addEventListener('toggle', () => {
  if (sources.open) state = review(state, { type: 'step', step: 'fontes' });
});
const items = Array.from(root.querySelectorAll<HTMLAnchorElement>('[data-item]'));
function switchLine(link: HTMLAnchorElement, focus = true) {
  history.replaceState(history.state, '', '#' + link.dataset.item);
  select(link.dataset.item as Line, focus);
}

function advance(direction: number) {
  const index = items.findIndex((link) => link.dataset.item === state.line);
  const target = items[(index + direction + items.length) % items.length]!;
  switchLine(target, false);
}
find('#audit-prev').addEventListener('click', () => advance(-1));
find('#audit-next').addEventListener('click', () => advance(1));
items.forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    switchLine(link);
  });
});
root.querySelectorAll<HTMLButtonElement>('[data-scenario]').forEach((button) => {
  button.addEventListener('click', () => {
    if (location.hash === '#sem-recibo') history.replaceState(history.state, '', '#detention');
    state = review(state, { type: 'scenario', scenario: button.dataset.scenario as Scenario });
    render(true);
  });
});
find('#audit-copy').addEventListener('click', async () => {
  const attempt = ++copyAttempt;
  const status = find('#copy-notice');
  status.textContent = '';
  try {
    await navigator.clipboard.writeText(find('#audit-draft').textContent ?? '');
    if (attempt === copyAttempt) status.textContent = 'Texto copiado.';
  } catch {
    if (attempt === copyAttempt) status.textContent = 'Selecione o texto acima e copie manualmente.';
  }
});
find('#audit-download').addEventListener('click', () => {
  const status = find('#download-status');
  try {
    const file = new Blob([dossier(state.scenario)], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(file);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'Bordak-EX-01-' + state.scenario + '.txt';
    try {
      anchor.click();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }
    status.textContent = 'Relatório preparado no dispositivo. Cenário · ' + scenarios[state.scenario] + '.';
  } catch {
    status.textContent = 'Não foi possível criar o arquivo. Use Imprimir exemplo para salvar em PDF.';
  }
});
find('#audit-print').addEventListener('click', () => window.print());
find('a[href="#fontes"]').addEventListener('click', () => {
  sources.open = true;
});
render();
for (const id of ['#audit-print', '#audit-download', '#scenarios', '#scenario-jump', '#audit-proof']) {
  find(id).hidden = false;
}
window.addEventListener('hashchange', fragment);
if (location.hash) {
  // Aguarde a rolagem nativa até o relatório antes de focar o comparativo interativo.
  if (document.readyState === 'complete') requestAnimationFrame(fragment);
  else window.addEventListener('load', () => requestAnimationFrame(fragment), { once: true });
}
