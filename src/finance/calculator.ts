import { chart, context, sample, simulate } from './roi';

const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const form = find<HTMLFormElement>('#roi-form');
const period = find<HTMLSelectElement>('#period');
const extra = find<HTMLDetailsElement>('#roi-extra');
const fields = [...form.querySelectorAll<HTMLInputElement>('[data-key]')];
const results = find('#roi-results');
const message = find('#roi-message');
const errors = find('#roi-errors');
const announcement = find('#roi-announcement');
let origin: 'sample' | 'adjusted' | 'manual' = 'manual';
let calculated = false;

function showErrors(issues: Map<string, string>) {
  const list = errors.querySelector('ul')!;
  list.replaceChildren();
  for (const input of fields) {
    const issue = issues.get(input.id);
    input.setAttribute('aria-invalid', String(Boolean(issue)));
    find('#error-' + input.id).textContent = issue ?? '';
    if (!issue) continue;
    if (extra.contains(input)) extra.open = true;
    const link = document.createElement('a');
    link.href = '#' + input.id;
    link.textContent = input.labels![0]!.textContent + ' — ' + issue;
    const li = document.createElement('li');
    li.append(link);
    list.append(li);
  }
  errors.hidden = !issues.size;
}

function update(explicit: boolean) {
  const values = Object.fromEntries(fields.map((input) => [input.id, input.value]));
  const monthly = period.value === 'monthly';
  const model = simulate(values, monthly);
  const { issues, base, results: variants } = model;
  if (explicit || !errors.hidden) showErrors(issues);
  if (issues.size) {
    results.hidden = true;
    message.textContent = calculated ? 'Resultado desatualizado. Revise as premissas para recalcular.' : '';
    if (explicit) errors.focus();
    return;
  }

  calculated = true;
  find('#roi-origin').textContent =
    {
      manual: 'Premissas informadas por você.',
      sample: 'Exemplo fictício. Estes valores não constituem uma cotação nem uma previsão da Bordak.',
      adjusted: 'Exemplo fictício com ajustes feitos por você.',
    }[origin] + (monthly ? ' A média mensal foi multiplicada por 12.' : ' A despesa informada é anual.');
  const summary = variants
    .map(({ name, net, netScaled, roi }) => {
      const term = netScaled > 0n ? 'ganho de ' : netScaled < 0n ? 'perda de ' : 'equilíbrio em ';
      const amount = net.startsWith('Perda') || net.startsWith('Valor') ? net : term + net.replace('−', '');
      return name + ' · ' + amount + ' (' + roi + ').';
    })
    .join(' ');
  find('#roi-summary').textContent = summary;
  const low = variants.find((entry) => entry.name === 'Conservador');
  const high = variants.find((entry) => entry.name === 'Otimista');
  find('#roi-warning').hidden = !(low && high && low.netScaled > high.netScaled);

  const bars = chart(variants);
  results.querySelectorAll<HTMLElement>('[data-result]').forEach((card, i) => {
    const result = variants[i];
    const bar = results.querySelectorAll<HTMLElement>('[data-bar]')[i]!;
    card.hidden = bar.hidden = !result;
    if (!result) return;
    bar.toggleAttribute('data-negative', result.netScaled < 0n);
    bar.querySelector('strong')!.textContent = result.name;
    bar.querySelector('span')!.textContent = result.net;
    const rect = bar.querySelector('rect')!;
    rect.setAttribute('x', String(bars[i]!.x));
    rect.setAttribute('width', String(bars[i]!.size));
    card.querySelector('h3')!.textContent = result.name;
    card.querySelector('caption')!.textContent = 'Cenário ' + result.name + ' em 12 meses';
    card.querySelector<HTMLElement>('.capacity')!.hidden = result.time === '—';
    card.querySelectorAll<HTMLElement>('[data-stat]').forEach((el) => {
      el.textContent = String(result[el.dataset.stat as keyof typeof result]);
    });
  });

  const premises = find('#roi-context');
  premises.replaceChildren();
  for (const [name, value] of context(base)) {
    const group = document.createElement('div');
    const label = document.createElement('dt');
    const amount = document.createElement('dd');
    label.textContent = name!;
    amount.textContent = value!;
    group.append(label, amount);
    premises.append(group);
  }
  results.hidden = false;
  if (explicit) {
    message.textContent = '';
    announcement.textContent = summary;
    find('#roi-title').focus({ preventScroll: true });
    find('#roi-form .tool-actions').scrollIntoView({ block: 'start' });
    document.dispatchEvent(new Event('bordak:roi'));
  }
}

function reset() {
  calculated = false;
  announcement.textContent = '';
  results
    .querySelectorAll('[data-stat], [data-bar] span, #roi-context, #roi-summary, #roi-origin')
    .forEach((el) => el.replaceChildren());
  results.querySelectorAll('rect').forEach((el) => {
    el.removeAttribute('x');
    el.removeAttribute('width');
  });
  origin = 'manual';
  results.hidden = true;
  extra.open = false;
  showErrors(new Map());
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  update(true);
});
form.addEventListener('input', () => {
  if (origin === 'sample') origin = 'adjusted';
  message.textContent = '';
  announcement.textContent = '';
  update(false);
});
form.addEventListener('reset', () => {
  reset();
  message.textContent = 'Valores removidos.';
  find('#spend').focus();
});
find('#roi-load').addEventListener('click', () => {
  reset();
  origin = 'sample';
  period.value = 'annual';
  for (const input of fields) input.value = sample[input.id] ?? '';
  extra.open = true;
  update(true);
});
find('#roi-print').addEventListener('click', () => {
  update(false);
  if (!results.hidden) window.print();
});
find('#roi-no-script').hidden = true;
find('#roi-start').hidden = form.hidden = false;
