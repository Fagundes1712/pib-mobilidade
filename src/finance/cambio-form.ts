import { convertUsd } from './cambio';

const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const panel = find<HTMLDetailsElement>('fx-panel');
const inputs = {
  amount: find<HTMLInputElement>('fx-amount'),
  quote: find<HTMLInputElement>('fx-quote'),
  date: find<HTMLInputElement>('fx-date'),
  unit: find<HTMLSelectElement>('fx-unit'),
};
const destination = {
  fee: { field: find<HTMLInputElement>('fee'), label: 'custo mensal da análise' },
  adoption: { field: find<HTMLInputElement>('adoption'), label: 'custo único de adoção' },
};
const summary = find('fx-summary');
const apply = find<HTMLButtonElement>('fx-apply');
const applied = find('fx-applied');
const notes = find('fx-context');
const readable = (value: string) => value.replace(/((?:US|R)\$) /g, '$1\u00a0');
const entries = new Map<keyof typeof destination, string>();

function renderNotes() {
  notes.replaceChildren();
  for (const [key, text] of entries) {
    const item = document.createElement('p');
    item.textContent = 'Conversão para o ' + destination[key].label + ' · ' + text;
    notes.append(item);
  }
}

function invalidate() {
  summary.textContent = '';
  applied.textContent = '';
  apply.hidden = true;
  for (const field of Object.values(inputs)) {
    field.removeAttribute('aria-invalid');
    find(field.id + '-error').textContent = '';
  }
}

function preview() {
  invalidate();
  const { issues, result } = convertUsd({
    amount: inputs.amount.value,
    quote: inputs.quote.value,
    date: inputs.date.value,
    unit: inputs.unit.value,
  });
  for (const [key, error] of issues) {
    inputs[key].setAttribute('aria-invalid', 'true');
    find(inputs[key].id + '-error').textContent = error;
  }
  if (!result) {
    panel.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    return null;
  }
  summary.textContent = [readable(result.summary), result.note].filter(Boolean).join(' ');
  if (result.target) {
    apply.textContent = 'Aplicar ao ' + destination[result.target].label;
    apply.hidden = false;
  }
  return result;
}

// Rascunhos de câmbio não alteram o ROI. Uma cópia explícita dispara o cálculo normal.
panel.addEventListener('input', (event) => {
  event.stopPropagation();
  invalidate();
});
panel.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && event.target instanceof HTMLInputElement && !event.isComposing) {
    event.preventDefault();
    preview();
  }
});
find('fx-convert').addEventListener('click', preview);
apply.addEventListener('click', () => {
  const result = preview();
  if (!result?.target) return;
  const { field, label } = destination[result.target];
  field.value = result.value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  entries.set(result.target, readable(result.summary));
  renderNotes();
  applied.textContent = 'Valor aplicado ao ' + label + '.';
});
for (const key of ['fee', 'adoption'] as const) {
  destination[key].field.addEventListener('input', () => {
    entries.delete(key);
    applied.textContent = '';
    renderNotes();
  });
}
function clearExchange() {
  invalidate();
  for (const field of Object.values(inputs)) field.value = '';
  entries.clear();
  renderNotes();
  panel.open = false;
}

find('roi-form').addEventListener('reset', clearExchange);
find('roi-load').addEventListener('click', clearExchange);
