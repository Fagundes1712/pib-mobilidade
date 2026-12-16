import test from 'node:test';
import assert from 'node:assert/strict';
import { historyCases } from '../src/finance/case/historico.mjs';

const cases = historyCases();
const total = (items, field) => items.reduce((acc, item) => acc + item[field], 0);
const daysBetween = (start, end) => (Date.parse(end) - Date.parse(start)) / 86400000;

test('Doze operações distintas no trimestre, quatro por mês, todas encerradas', () => {
  assert.equal(cases.length, 12);
  assert.deepEqual(
    cases.map((c) => c.month),
    [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3],
  );
  const ids = new Set(['EX-01', 'F1', 'F2', 'BL-01', 'CX-01', 'NC-17']);
  for (const c of cases) {
    for (const id of [
      c.id,
      c.invoiceId,
      c.bl,
      c.container,
      c.creditId,
      c.offsetId,
      ...c.rows.map((r) => r.ref),
    ].filter(Boolean)) {
      assert.equal(ids.has(id), false, 'ID repetido em ' + c.id);
      ids.add(id);
    }
    const dates = [c.start, c.exit, c.returned, c.paid, c.closed];
    dates.forEach((date, i) => {
      assert.equal(new Date(date).toISOString().slice(0, 10), date);
      assert.equal(date.slice(0, 7), '2026-0' + c.month);
      if (i) assert.ok(date > dates[i - 1]);
    });
    assert.ok(c.start >= '2026-01-01' && c.closed <= '2026-03-31');
  }
});

test('As tarifas, datas civis e ordens de serviço reproduzem as sessenta rubricas', () => {
  for (const c of cases) {
    assert.equal(c.rows.length, 5);
    const extraService = ['H-03', 'H-08', 'H-09'].includes(c.id);
    const agreed = [
      12000,
      920,
      extraService ? 920 : 0,
      Math.max(0, daysBetween(c.start, c.exit) - 2) * 350,
      Math.max(0, daysBetween(c.exit, c.returned) - 3) * 250,
    ];
    assert.deepEqual(
      c.rows.map((r) => r.expected),
      agreed,
    );
    if (extraService) {
      assert.match(c.rows[2].source, /OS-H\d\d-2/);
      assert.match(c.rows[2].source, /M-H\d\d-2/);
      assert.notEqual(c.rows[1].source, c.rows[2].source);
    } else assert.match(c.rows[2].source, /sem nova cobrança/);
    for (const [i, row] of c.rows.entries()) {
      assert.equal(row.ref, c.invoiceId + '.' + (i + 1));
      assert.ok(row.source.includes('C1 §' + [1, 2, 2, 3, 4][i]));
      assert.ok([row.billed, row.expected, row.delta].every((n) => Number.isSafeInteger(n) && n >= 0));
      assert.equal(row.delta, row.billed - agreed[i]);
      assert.ok(row.formula.endsWith('= R$ ' + row.delta));
    }
  }
  assert.equal(cases.flatMap((c) => c.rows).filter((x) => x.billed > 0).length, 45);
});

test('O pagamento original e a baixa reproduzem o valor devido, sem crédito artificial', () => {
  for (const c of cases) {
    assert.equal(total(c.rows, 'billed'), c.invoice);
    assert.equal(total(c.rows, 'expected'), c.expected);
    assert.equal(total(c.rows, 'delta'), c.applied);
    assert.equal(c.invoice - c.applied, c.expected);
    if (c.applied) {
      assert.match(c.creditId, /^NC-H\d{2}$/);
      assert.match(c.offsetId, /^AB-H\d{2}$/);
      assert.ok(daysBetween(c.paid, c.closed) >= 1);
    } else {
      assert.equal(c.creditId, '');
      assert.equal(c.offsetId, '');
    }
  }
});

test('A contagem de casos usa a fatura, sem duplicar H-09 pelas duas divergências', () => {
  assert.deepEqual(
    cases.filter((c) => c.applied > 0).map((c) => c.id),
    ['H-02', 'H-05', 'H-07', 'H-09', 'H-10', 'H-11'],
  );
  assert.deepEqual(
    cases.map((c) => c.rows[0].delta),
    [0, 400, 0, 0, 0, 0, 600, 0, 600, 0, 600, 0],
  );
  assert.deepEqual(
    cases.map((c) => c.rows[3].delta),
    [0, 0, 0, 0, 350, 0, 0, 0, 350, 350, 0, 0],
  );
  for (const [month, billed, applied] of [
    [1, 55400, 400],
    [2, 55450, 950],
    [3, 57150, 1900],
  ]) {
    const group = cases.filter((c) => c.month === month);
    assert.equal(total(group, 'invoice'), billed);
    assert.equal(total(group, 'applied'), applied);
    assert.equal(group.filter((c) => c.applied > 0).length, month);
  }
  assert.equal(total(cases, 'invoice'), 168000);
  assert.equal(total(cases, 'expected'), 164750);
  assert.equal(total(cases, 'applied'), 3250);
});

test('Cada chamada recompõe um histórico isolado da navegação e dos cenários', () => {
  const copy = historyCases();
  copy[0].rows[0].billed = 0;
  copy.pop();
  assert.deepEqual(historyCases(), cases);
});
