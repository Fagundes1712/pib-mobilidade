import { audit, initial, reais, review, scenarios, type Line, type Scenario } from './example';

const root = document.querySelector<HTMLElement>('#audit-example')!;
const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
const sources = root.querySelector<HTMLDetailsElement>('#fontes')!;
const proof = find('#audit-proof');
let state = initial;

function render() {
  const report = audit(state.scenario);
  const selected = report.rows.find((row) => row.id === state.line)!;
  const fullTitle = 'Uma fatura, ' + (report.alerts === 2 ? 'dois' : 'três') + ' pontos para conferir';
  find('#audit-title').textContent = fullTitle;
  root.querySelectorAll<HTMLButtonElement>('[data-scenario][aria-pressed]').forEach((button) => {
    button.setAttribute('aria-pressed', String(state.scenario === button.dataset.scenario));
  });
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
    record.querySelector('[data-state]')!.textContent =
      row.delta === null ? 'Sem evidência' : row.delta ? 'Diferença em análise' : 'Conforme os registros';
    const documents = root.querySelectorAll<HTMLElement>('[data-source="' + row.id + '"]');
    documents.forEach((element) => element.toggleAttribute('data-selected', active));
    for (const container of [record, ...documents]) {
      container.querySelectorAll<HTMLElement>('[data-field]').forEach((field) => {
        field.textContent = String(row[field.dataset.field as keyof typeof row]);
      });
    }
  }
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
  find('#audit-line').textContent = selected.item + ' · ' + selected.label;
  for (const key of ['clause', 'invoice', 'proof', 'formula', 'owner', 'next'] as const) {
    proof.querySelector('[data-field="' + key + '"]')!.textContent = selected[key];
  }
}

function select(line: Line) {
  state = review(state, { type: 'line', line });
  render();
  proof.focus({ preventScroll: true });
  proof.scrollIntoView({ block: 'nearest' });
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
    case '#frete':
    case '#primeira':
    case '#movimentacao':
    case '#demurrage':
    case '#detention':
    case '#diarias':
      select(location.hash === '#diarias' ? 'detention' : (location.hash.slice(1) as Line));
      proof.scrollIntoView({ block: 'start' });
      break;
  }
}
sources.addEventListener('toggle', () => {
  if (sources.open) state = review(state, { type: 'step', step: 'fontes' });
});
root.querySelectorAll<HTMLAnchorElement>('[data-item]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    history.replaceState(history.state, '', '#' + link.dataset.item);
    select(link.dataset.item as Line);
  });
});
root.querySelectorAll<HTMLButtonElement>('[data-scenario]').forEach((button) => {
  button.addEventListener('click', () => {
    state = review(state, { type: 'scenario', scenario: button.dataset.scenario as Scenario });
    render();
  });
});
find('#audit-print').addEventListener('click', () => window.print());
find('a[href="#fontes"]').addEventListener('click', () => {
  sources.open = true;
});
find('#audit-print').hidden = find('#scenarios').hidden = proof.hidden = false;
render();
window.addEventListener('hashchange', fragment);
if (location.hash) {
  // Aguarde a rolagem nativa até o relatório antes de focar o comparativo interativo.
  window.addEventListener('load', () => requestAnimationFrame(fragment), { once: true });
}
