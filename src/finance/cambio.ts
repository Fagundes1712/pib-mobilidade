import { money, parse, round } from './roi.ts';

// Só os dois custos com a mesma unidade podem ser copiados para as premissas.
export const units = {
  monthly: { label: 'Por mês', suffix: 'por mês', target: 'fee' },
  setup: { label: 'Implantação única', suffix: 'por implantação', target: 'adoption' },
  annual: { label: 'Por ano', suffix: 'por ano', target: null },
  shipment: { label: 'Por embarque', suffix: 'por embarque', target: null },
  document: { label: 'Por documento', suffix: 'por documento', target: null },
  hour: { label: 'Por hora', suffix: 'por hora', target: null },
} as const;
export type Unit = keyof typeof units;
export type ExchangeInput = { amount: string; quote: string; date: string; unit: string };

const scale = 10_000n;
const upperLimit = 99_999_999_999_999n;

function validDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function convertUsd(input: ExchangeInput) {
  const issues = new Map<keyof ExchangeInput, string>();
  let dollars = 0n;
  try {
    dollars = parse(input.amount, 'money');
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    issues.set('amount', error.message);
  }
  const quote = input.quote.trim();
  const parts = /^(\d{1,12})(?:,(\d{1,4}))?$/.exec(quote);
  const rate = parts ? BigInt(parts[1]) * scale + BigInt((parts[2] ?? '').padEnd(4, '0')) : 0n;
  if (!rate) issues.set('quote', 'Use uma cotação positiva, sem pontos, com até 12 dígitos inteiros e quatro casas após a vírgula.');
  if (!validDay(input.date)) issues.set('date', 'Informe uma data de referência válida.');
  if (!Object.hasOwn(units, input.unit)) issues.set('unit', 'Escolha a unidade da referência em dólar.');
  if (issues.size) return { issues, result: null };

  const unit = units[input.unit as Unit];
  // Centavos de dólar × cotação em unidades de 0,0001 real por dólar → centavos de real.
  const cents = round(dollars * rate, scale);
  const rateText = String(rate / scale) + ',' + String(rate % scale).padStart(4, '0');
  const day = input.date.split('-').reverse().join('/');
  const original = money(dollars).replace('R$', 'US$') + ' ' + unit.suffix;
  const converted = money(cents) + ' ' + unit.suffix;
  const summary = original + ' × R$ ' + rateText + ' por dólar em ' + day + ' = ' + converted + '.';
  const exceedsLimit = cents > upperLimit;
  const belowCent = dollars > 0n && !cents;
  return {
    issues,
    result: {
      cents, summary,
      value: money(cents).replace(/^R\$ /, ''),
      target: exceedsLimit || belowCent ? null : unit.target,
      note: exceedsLimit ? 'O total ultrapassa o limite de 12 dígitos do simulador.' :
        belowCent ? 'O valor positivo arredondou para zero. Não será aplicado como custo zero.' :
        !unit.target ? 'Somente um custo mensal ou de implantação pode preencher a simulação.' : '',
    },
  };
}
