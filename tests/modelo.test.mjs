import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/finance/case/modelo.mjs';

test('EX-01 abre com a fatura paga e três diferenças para conferir', () => {
  const initial = calculate();
  assert.deepEqual(initial, {
    invoice: 15390,
    expected: 13520,
    review: 1870,
    pending: 0,
    covered: 5,
    disputed: 0,
    recognized: 0,
    applied: 0,
    open: 1870,
    escalated: 0,
    f2: 8200,
    balance: 8200,
    extra: false,
    receipt: true,
    stage: 0,
    outcome: 'accepted',
    rows: [
      { id: 'frete', ref: 'F1.1', label: 'Frete marítimo', billed: 12600, expected: 12000, delta: 600 },
      { id: 'primeira', ref: 'F1.2', label: 'Movimentação portuária', billed: 920, expected: 920, delta: 0 },
      {
        id: 'movimentacao',
        ref: 'F1.3',
        label: 'Segunda movimentação',
        billed: 920,
        expected: 0,
        delta: 920,
      },
      { id: 'demurrage', ref: 'F1.4', label: 'Demurrage', billed: 700, expected: 350, delta: 350 },
      { id: 'detention', ref: 'F1.5', label: 'Detention', billed: 250, expected: 250, delta: 0 },
    ],
  });
});

test('Os quatro conjuntos de provas conservam os totais antes da resposta', () => {
  for (const [extra, receipt, expected, review, pending, covered] of [
    [false, true, 13520, 1870, 0, 5],
    [false, false, 13270, 1870, 250, 4],
    [true, true, 14440, 950, 0, 5],
    [true, false, 14190, 950, 250, 4],
  ]) {
    for (const stage of [0, 1]) {
      const r = calculate({ extra, receipt, stage });
      assert.deepEqual([r.expected, r.review, r.pending, r.covered], [expected, review, pending, covered]);
      assert.equal(r.rows[4].delta, receipt ? 0 : null);
      assert.equal(r.rows[4].expected, receipt ? 250 : null);
      assert.equal(r.rows[2].delta, extra ? 0 : 920);
      assert.equal(r.disputed, stage === 1 ? 950 : 0);
      assert.equal(r.open, review);
    }
  }
});

test('Aceite, divergência parcial e recusa têm efeitos financeiros diferentes', () => {
  for (const [outcome, credit, open, balance] of [
    ['accepted', 950, 0, 7250],
    ['partial', 600, 350, 7600],
    ['rejected', 0, 950, 8200],
  ]) {
    const response = calculate({ receipt: false, stage: 2, outcome });
    const next = calculate({ receipt: false, stage: 3, outcome });
    assert.equal(response.recognized, credit);
    assert.equal(response.applied, 0);
    assert.equal(response.balance, 8200);
    assert.equal(next.balance, balance);
    assert.equal(next.applied, credit);
    assert.equal(next.stage, credit === 0 ? 2 : 3);
    for (const r of [response, next]) {
      assert.equal(r.disputed, 950);
      assert.equal(r.review, 950);
      assert.equal(r.open, open);
      assert.equal(r.escalated, open);
      assert.deepEqual(
        r.rows.map((row) => row.delta),
        [600, 0, 0, 350, 0],
      );
      assert.equal(r.expected, 14440);
      assert.equal(r.pending, 0);
    }
  }
});

test('48 combinações fecham as duas faturas e são idempotentes', () => {
  let count = 0;
  for (const extra of [false, true])
    for (const receipt of [false, true])
      for (const stage of [0, 1, 2, 3])
        for (const outcome of ['accepted', 'partial', 'rejected']) {
          count++;
          const input = Object.freeze({ extra, receipt, stage, outcome });
          const r = calculate(input);
          assert.deepEqual(calculate(input), r);
          assert.deepEqual(calculate(r), r);
          assert.equal(r.invoice, 15390);
          assert.equal(r.invoice, r.expected + r.review + r.pending);
          assert.equal(r.f2, 8200);
          assert.equal(r.f2, r.balance + r.applied);
          assert.equal(r.review, r.open + r.recognized);
          assert.equal(r.extra, stage >= 2 || extra);
          assert.equal(r.receipt, stage >= 2 || receipt);
          assert.equal(r.disputed, stage ? 950 : 0);
          assert.equal(r.escalated, stage >= 2 ? r.open : 0);
          assert.ok(0 <= r.applied && r.applied <= r.recognized && r.recognized <= r.disputed);
          if (stage < 2) assert.equal(r.recognized, 0);
          if (stage < 3) assert.equal(r.applied, 0);
          for (const value of Object.values(r).filter((v) => typeof v === 'number')) {
            assert.ok(Number.isSafeInteger(value) && value >= 0);
          }
        }
  assert.equal(count, 48);
});

test('Entradas inválidas não reconhecem crédito', () => {
  for (const input of [
    { extra: 1 },
    { receipt: 'yes' },
    { stage: 3.1 },
    { stage: -1 },
    { stage: 4 },
    { stage: '3' },
    { outcome: null },
    { outcome: 'yes' },
  ])
    assert.throws(() => calculate(input));
});
