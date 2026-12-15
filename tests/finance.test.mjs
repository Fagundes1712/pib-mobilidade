import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audit, initial, review } from '../src/finance/example.ts';
import { calculate, chart, context, money, parse, round, sample, simulate } from '../src/finance/roi.ts';

test('EX-01, cinco cobranças e três diferenças em reais inteiros', () => {
  const report = audit('base');
  assert.deepEqual(
    report.rows.map(({ billed, expected, delta }) => [billed, expected, delta]),
    [
      [12600, 12000, 600],
      [920, 920, 0],
      [920, 0, 920],
      [700, 350, 350],
      [250, 250, 0],
    ],
  );
  assert.equal(report.billed, 15390);
  assert.equal(report.expected, 13520);
  assert.equal(report.flagged, 1870);
  assert.equal(report.alerts, 3);
  assert.equal(report.pending, 0);
  assert.equal(report.confirmed, 0);
});

test('EX-01, ausência de recibo afeta cobertura sem alterar o alerta', () => {
  const result = audit('missing');
  assert.equal(result.rows[4].expected, null);
  assert.equal(result.rows[4].delta, null);
  assert.equal(result.covered, 4);
  assert.equal(result.pending, 250);
  assert.equal(result.billed, 15140);
  assert.equal(result.expected, 13270);
  assert.equal(result.flagged, 1870);
  assert.equal(result.confirmed, 0);
});

test('EX-01, segundo serviço autorizado explica R$ 920 e os cenários são exclusivos', () => {
  const selected = review(initial, { type: 'line', line: 'movimentacao' });
  const partial = review(selected, { type: 'scenario', scenario: 'missing' });
  const extra = review(partial, { type: 'scenario', scenario: 'extra' });
  const result = audit(extra.scenario);
  assert.equal(result.rows[2].expected, 920);
  assert.equal(result.rows[4].expected, 250);
  assert.equal(result.covered, 5);
  assert.equal(result.billed, 15390);
  assert.equal(result.expected, 14440);
  assert.equal(result.alerts, 2);
  assert.equal(result.flagged, 950);
  assert.equal(result.confirmed, 0);
  const reset = review(extra, { type: 'scenario', scenario: 'base' });
  assert.equal(reset.line, 'movimentacao');
  assert.deepEqual(audit(reset.scenario), audit('base'));
  assert.equal(initial.line, 'frete');
});

test('Precisão brasileira, limites e rejeição de formatos inválidos', () => {
  assert.equal(parse('999.999.999.999,99', 'money'), 99999999999999n);
  assert.equal(parse('0,05', 'percent'), 5n);
  assert.equal(parse('100,00', 'percent'), 10000n);
  assert.equal(parse('12,3', 'hours'), 1230n);
  assert.equal(parse('999.999.999', 'count'), 999999999n);
  for (const bad of [
    '',
    ' ',
    '-1',
    '1,333',
    '1.23',
    '1,000.00',
    'NaN',
    'Infinity',
    '+1',
    '0.00',
    '1 000',
    '12,5x',
    '1e2',
    '1.000.000.000.000',
    '1..000',
    '1,',
  ]) {
    assert.throws(() => parse(bad, 'money'), RangeError);
  }
  assert.throws(() => parse('100,01', 'percent'), RangeError);
  assert.throws(() => parse('1,0', 'count'), RangeError);
  assert.throws(() => parse('1000000000', 'count'), RangeError);
});

test('Centavos fracionários, sem arredondar valores intermediários', () => {
  assert.equal(round(5n, 2n), 3n);
  assert.equal(round(-5n, 2n), -3n);
  assert.equal(round(-4n, 3n), -1n);
  assert.equal(money(1n, 2n), 'R$ 0,01');
  assert.equal(money(-1n, 2n), '−R$ 0,01');
  const { results } = simulate({ spend: '0,01', fee: '0', adoption: '0', flagged0: '50', recovered0: '50' });
  assert.equal(results[0].signal, 'R$ 0,01');
  assert.equal(results[0].credit, 'Valor inferior a R$ 0,005');
  assert.equal(results[0].netScaled, 25000000n);
});

test('Vetores independentes de despesa anual e mensal, retorno e capacidade', () => {
  const result = simulate(sample);
  assert.equal(result.issues.size, 0);
  assert.deepEqual(result.results, simulate({ ...sample, spend: '2.000.000' }, true).results);
  assert.deepEqual(
    result.results.map((x) => [x.signal, x.credit, x.net, x.roi, x.breakeven, x.payback, x.time, x.capacity]),
    [
      [
        'R$ 72.000,00',
        'R$ 28.800,00',
        '−R$ 85.200,00',
        '−74,74%',
        '1,19%',
        'Não há margem positiva',
        '192,00 h',
        'R$ 19.200,00',
      ],
      [
        'R$ 192.000,00',
        'R$ 124.800,00',
        'R$ 10.800,00',
        '9,47%',
        '0,73%',
        '8º mês',
        '480,00 h',
        'R$ 48.000,00',
      ],
      [
        'R$ 288.000,00',
        'R$ 244.800,00',
        'R$ 130.800,00',
        '114,74%',
        '0,56%',
        '2º mês',
        '768,00 h',
        'R$ 76.800,00',
      ],
    ],
  );
  assert.deepEqual(chart(result.results), [
    { x: 349, size: 651 },
    { x: 1000, size: 83 },
    { x: 1000, size: 1000 },
  ]);
});

const single = { spend: '120', fee: '9', adoption: '12', flagged1: '100', recovered1: '100' };
const outcome = (change = {}) => simulate({ ...single, ...change }).results[0];

test('Limites de custo, igualdade, perda, ausência de base e horizonte do investimento', () => {
  assert.equal(outcome().roi, '0,00%');
  assert.equal(outcome().net, 'R$ 0,00');
  assert.equal(outcome().breakeven, '100,00%');
  assert.equal(outcome().payback, '12º mês');
  assert.equal(outcome({ adoption: '12,01' }).payback, 'Não recuperado em 12 meses');
  assert.equal(outcome({ adoption: '12,01' }).breakeven, 'Inatingível com estas premissas');
  assert.equal(outcome({ fee: '0', adoption: '0' }).roi, 'ROI não calculável com custo zero');
  assert.equal(outcome({ fee: '0', adoption: '0' }).payback, 'Sem investimento inicial');
  assert.equal(outcome({ flagged1: '0' }).roi, '−100,00%');
  assert.equal(outcome({ recovered1: '0' }).roi, '−100,00%');
  assert.equal(outcome({ spend: '0', fee: '0', adoption: '0' }).breakeven, 'Sem base');
  assert.equal(outcome({ spend: '999999999999,99' }).credit, 'R$ 999.999.999.999,99');
});

test('Volume mensal, valores opcionais e consistência de campos dependentes', () => {
  const monthly = context(simulate({ ...single, imports: '100', shipments: '2', documents: '7' }).base);
  assert.deepEqual(monthly.slice(-3), [
    ['Despesa sobre as importações', '10,00%'],
    ['Despesa por embarque', 'R$ 5,00'],
    ['Documentos por embarque', '3,50'],
  ]);
  const empty = context(simulate({ ...single, shipments: '0', imports: '0', documents: '7' }).base);
  assert.equal(empty.length, 7);
  assert.equal(simulate({ ...single, hourly: '45' }).issues.has('hours'), true);
  assert.equal(simulate({ ...single, hours: '45' }).issues.has('released1'), true);
  assert.equal(simulate({ ...single, flagged0: '0' }).issues.has('recovered0'), true);
  assert.equal(simulate({}).results.length, 0);
});

test('O saldo cresce com cada taxa e não muda com o tempo liberado', () => {
  const { base } = simulate(sample);
  for (const key of ['flagged', 'recovered']) {
    let last;
    for (let rate = 0n; rate <= 10000n; rate += 100n) {
      const item = { name: 'Base', flagged: 1000n, recovered: 5000n, [key]: rate };
      const value = calculate(base, item);
      if (last !== undefined) assert.ok(value.netScaled >= last);
      assert.equal(calculate(base, { ...item, released: 10000n }).roi, value.roi);
      last = value.netScaled;
    }
  }
});
