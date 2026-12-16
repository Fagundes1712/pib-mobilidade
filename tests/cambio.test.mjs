import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertUsd, units } from '../src/finance/cambio.ts';
import { parse, sample, simulate } from '../src/finance/roi.ts';

const usd = (overrides = {}) =>
  convertUsd({ amount: '1.234,56', quote: '5,1234', date: '2024-02-29', unit: 'monthly', ...overrides });

test('Conversão preserva moeda, data, período e precisão decimal da referência', () => {
  const { result, issues } = usd();
  assert.equal(issues.size, 0);
  assert.equal(result.cents, 632514n);
  assert.equal(result.summary, 'US$ 1.234,56 por mês × R$ 5,1234 por dólar em 29/02/2024 = R$ 6.325,14 por mês.');
  assert.equal(parse(result.value, 'money'), result.cents);
  assert.equal(usd({ amount: '0' }).result.cents, 0n);
});

test('Conversão arredonda uma só vez no centavo, inclusive no ponto médio', () => {
  assert.equal(usd({ amount: '0,01', quote: '5,4999' }).result.cents, 5n);
  assert.equal(usd({ amount: '0,01', quote: '5,5' }).result.cents, 6n);
  assert.equal(usd({ amount: '0,01', quote: '5,5001' }).result.cents, 6n);
  const dust = usd({ amount: '0,01', quote: '0,4999' }).result;
  assert.equal(dust.cents, 0n);
  assert.equal(dust.target, null);
  assert.match(dust.note, /arredondou para zero/);
});

test('Montantes acima do limite do ROI são exibidos sem perda de precisão e sem aplicação', () => {
  const amount = '999.999.999.999,99';
  assert.equal(usd({ amount, quote: '1' }).result.target, 'fee');
  const large = usd({ amount, quote: '999999999999,9999' }).result;
  assert.equal(large.cents, (99999999999999n * 9999999999999999n + 5000n) / 10000n);
  assert.equal(large.target, null);
  assert.match(large.note, /limite/);
});

test('Só mensalidade e implantação preenchem custos e a base anual mantém sua unidade', () => {
  for (const [unit, descriptor] of Object.entries(units)) {
    const { result } = usd({ unit });
    assert.equal(result.target, unit === 'monthly' ? 'fee' : unit === 'setup' ? 'adoption' : null);
    assert.ok(result.summary.endsWith(descriptor.suffix + '.'));
  }
  const month = usd({ amount: '100', quote: '5' }).result;
  const setup = usd({ amount: '150', quote: '5', unit: 'setup' }).result;
  const updated = simulate({ ...sample, [month.target]: month.value, [setup.target]: setup.value });
  assert.equal(updated.issues.size, 0);
  assert.equal(updated.results[0].total, 'R$ 6.750,00');
  assert.equal(simulate(sample).results[0].total, 'R$ 114.000,00');
});

test('Dados ausentes, calendário inválido, sinal e separadores ambíguos exigem correção', () => {
  const invalid = {
    date: ['', '2023-02-29', '2024-02-30', '2024-00-01', '2024-12-00', '0000-01-01', '29/02/2024'],
    amount: ['', 'US$ 52', '-1', '2,000', '1,200.00', '1000000000000'],
    quote: ['', '-1', '0', '0,0000', '1.001', '1,00001', '5.12', '1e2', '9'.repeat(1000)],
    unit: ['', 'once', 'constructor', '__proto__'],
  };
  for (const [key, cases] of Object.entries(invalid)) {
    for (const value of cases) {
      const { result, issues } = usd({ [key]: value });
      assert.equal(result, null);
      assert.deepEqual([...issues.keys()], [key]);
    }
  }
  assert.equal(usd({ amount: '', unit: '', date: '', quote: '' }).issues.size, 4);
});
