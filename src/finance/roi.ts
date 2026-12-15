// Valores monetários em centavos, taxas em pontos-base e tempo em centésimos de hora.
// Todos os produtos conservam o denominador original até a apresentação.
const rate = 10_000n;
const scale = rate * rate;
const number = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const absolute = (value: bigint) => (value < 0n ? -value : value);

export function round(numerator: bigint, denominator = 1n): bigint {
  if (denominator <= 0n) throw new RangeError('Denominador inválido.');
  const value = (2n * absolute(numerator) + denominator) / (2n * denominator);
  return numerator < 0n ? -value : value;
}

function decimal(hundredths: bigint) {
  const digits = absolute(hundredths);
  return (
    (hundredths < 0n ? '−' : '') + number.format(digits / 100n) + ',' + String(digits % 100n).padStart(2, '0')
  );
}

export function money(cents: bigint, divisor = 1n) {
  const rounded = round(cents, divisor);
  if (cents !== 0n && rounded === 0n) {
    return (cents < 0n ? 'Perda' : 'Valor') + ' inferior a R$ 0,005';
  }
  return (rounded < 0n ? '−' : '') + 'R$ ' + decimal(absolute(rounded));
}

function percent(a: bigint, b: bigint) {
  if (b === 0n) return 'Sem base';
  const scaled = round(a * rate, b);
  if (scaled === 0n && a !== 0n) return a < 0n ? 'Entre −0,005% e 0%' : 'Menos de 0,005%';
  return decimal(scaled) + '%';
}

export type Kind = 'money' | 'hours' | 'count' | 'percent';
const errors: Record<Kind, string> = {
  percent: 'Revise o percentual. Use um valor de 0 a 100 com até duas casas decimais.',
  money: 'Use até 12 dígitos inteiros e duas casas decimais, como 1.500,50.',
  count: 'Use um número inteiro de até 9 dígitos.',
  hours: 'Use até 9 dígitos inteiros e duas casas decimais, como 120,50.',
};

export function parse(value: string, kind: Kind): bigint {
  const text = value.trim();
  if (!text) throw new RangeError('Preencha este campo.');
  const integerLimit = kind === 'money' ? 12 : kind === 'percent' ? 3 : 9;
  const invalid = new RangeError(errors[kind]);
  if (text.length > 18 || !/^(?:\d+|[1-9]\d{0,2}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text)) {
    throw invalid;
  }
  const [whole, fraction] = text.replaceAll('.', '').split(',');
  if (!whole || whole.length > integerLimit) throw invalid;
  if (kind === 'count') {
    if (fraction !== undefined) throw invalid;
    return BigInt(whole);
  }
  const result = BigInt(whole) * 100n + BigInt((fraction ?? '').padEnd(2, '0'));
  if (kind === 'percent' && result > rate) throw invalid;
  return result;
}

export type Base = {
  spend: bigint;
  monthly: boolean;
  fee: bigint;
  adoption: bigint;
  hours?: bigint;
  hourly?: bigint;
  imports?: bigint;
  shipments?: bigint;
  documents?: bigint;
};

export type Hypothesis = {
  name: string;
  flagged: bigint;
  recovered: bigint;
  released?: bigint;
};

export const annual = (base: Base) => base.spend * (base.monthly ? 12n : 1n);

function payback(adoption: bigint, margin: bigint) {
  if (adoption === 0n) return 'Sem investimento inicial';
  if (margin <= 0n) return 'Não há margem positiva';
  for (let month = 1n; month <= 12n; month++) {
    if (month * margin >= 12n * adoption * scale) return month + 'º mês';
  }
  return 'Não recuperado em 12 meses';
}

export function calculate(base: Base, hypothesis: Hypothesis) {
  const { flagged, recovered, released } = hypothesis;
  const { fee, adoption, hours, hourly } = base;
  const spend = annual(base);
  const signal = spend * flagged; // centavos × 10⁴
  const credit = signal * recovered; // centavos × 10⁸
  const total = adoption + 12n * fee;
  const net = credit - total * scale;
  const recoverable = spend * recovered;
  const time = hours !== undefined && released !== undefined ? 12n * hours * released : undefined;
  const limit = total * rate;
  const breakeven = limit > recoverable ? 'Inatingível com estas premissas' : percent(limit, recoverable);
  return {
    name: hypothesis.name,
    flagged: decimal(flagged) + '%',
    recovered: decimal(recovered) + '%',
    signal: money(signal, rate),
    credit: money(credit, scale),
    total: money(total),
    net: money(net, scale),
    netScaled: net,
    roi: total === 0n ? 'ROI não calculável com custo zero' : percent(net, total * scale),
    breakeven,
    payback: payback(adoption, credit - 12n * fee * scale),
    released: released === undefined ? '—' : decimal(released) + '%',
    time: time === undefined ? '—' : decimal(round(time, rate)) + ' h',
    capacity: time === undefined || hourly === undefined ? '—' : money(time * hourly, rate * 100n),
  };
}

export function context(base: Base) {
  const { imports, shipments, documents, hours, hourly } = base;
  const rows = [
    ['Despesa anual coberta', money(annual(base))],
    ['Média mensal coberta', money(annual(base), 12n)],
    ['Custo mensal', money(base.fee)],
    ['Custo de adoção', money(base.adoption)],
  ];
  if (imports !== undefined) rows.push(['Importações por mês', money(imports)]);
  if (shipments !== undefined) rows.push(['Embarques por mês', number.format(shipments)]);
  if (documents !== undefined) rows.push(['Documentos por mês', number.format(documents)]);
  if (hours !== undefined) rows.push(['Horas de análise por mês', decimal(hours) + ' h']);
  if (hourly !== undefined) rows.push(['Custo por hora', money(hourly)]);
  if (imports) rows.push(['Despesa sobre as importações', percent(annual(base), imports * 12n)]);
  if (shipments) {
    rows.push(['Despesa por embarque', money(annual(base), shipments * 12n)]);
    if (documents !== undefined)
      rows.push(['Documentos por embarque', decimal(round(documents * 100n, shipments))]);
  }
  return rows;
}

export const variantNames = ['Conservador', 'Base', 'Otimista'] as const;
export const sample: Record<string, string> = {
  spend: '24.000.000',
  fee: '8.000',
  adoption: '18.000',
  hours: '160',
  hourly: '100',
  flagged0: '0,30',
  recovered0: '40',
  released0: '10',
  flagged1: '0,80',
  recovered1: '65',
  released1: '25',
  flagged2: '1,20',
  recovered2: '85',
  released2: '40',
};

export function simulate(inputs: Record<string, string>, monthly = false) {
  const issues = new Map<string, string>();
  const present = (key: string) => Boolean(inputs[key]?.trim());
  function field(key: string, kind: Kind, required = true) {
    if (!required && !present(key)) return undefined;
    try {
      return parse(inputs[key] ?? '', kind);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      issues.set(key, error.message);
      return undefined;
    }
  }
  const base: Base = {
    monthly,
    spend: field('spend', 'money') ?? 0n,
    fee: field('fee', 'money') ?? 0n,
    adoption: field('adoption', 'money') ?? 0n,
    hours: field('hours', 'hours', present('hourly') || variantNames.some((_, i) => present('released' + i))),
    hourly: field('hourly', 'money', false),
    imports: field('imports', 'money', false),
    shipments: field('shipments', 'count', false),
    documents: field('documents', 'count', false),
  };
  const hypotheses: Hypothesis[] = [];
  variantNames.forEach((name, i) => {
    if (!['flagged', 'recovered', 'released'].some((key) => present(key + i))) return;
    hypotheses.push({
      name,
      flagged: field('flagged' + i, 'percent') ?? 0n,
      recovered: field('recovered' + i, 'percent') ?? 0n,
      released: field('released' + i, 'percent', present('hours')),
    });
  });
  if (!hypotheses.length)
    issues.set(
      'flagged1',
      'Preencha pelo menos um cenário, incluindo os percentuais de diferença e de crédito.',
    );
  const results = issues.size ? [] : hypotheses.map((item) => calculate(base, item));
  return { issues, base, results };
}

export function chart(results: ReturnType<typeof calculate>[]) {
  const largest = results.reduce(
    (max, result) => (absolute(result.netScaled) > max ? absolute(result.netScaled) : max),
    0n,
  );
  return results.map(({ netScaled }) => {
    const size = largest ? Number(round(absolute(netScaled) * 1000n, largest)) : 0;
    return { size, x: netScaled >= 0n ? 1000 : 1000 - size };
  });
}
