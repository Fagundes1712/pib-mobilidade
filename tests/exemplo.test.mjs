import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audit, scenarios, reais } from '../src/finance/example.ts';
import { disposition, draft, summary, dossier } from '../src/finance/dossier.ts';
import { notice, period, shipment } from '../src/finance/shipment.ts';

test('EX-01 · dias livres, datas ausentes e virada do mês seguem o intervalo do contrato', () => {
  assert.equal(period('2026-03-31', '2026-04-01', shipment.terminal).expected, 0);
  assert.equal(period('2026-03-31', '2026-04-02', shipment.terminal).expected, 0);
  assert.equal(period('2026-03-31', '2026-04-03', shipment.terminal).expected, 350);
  assert.equal(period('2026-03-31', null, shipment.outside).expected, null);
  assert.throws(() => period('2026-04-08', '2026-04-04', shipment.terminal), RangeError);
});

test('EX-01 · cada item aparece no dossiê com decisão, fonte e conciliação em sua moeda', () => {
  for (const [scenario, name] of Object.entries(scenarios)) {
    const report = audit(scenario);
    const text = dossier(scenario);
    assert.ok(text.includes(notice));
    assert.ok(text.includes(name));
    assert.equal(report.invoiceTotal, 15390);
    assert.equal(report.billed + report.pending, report.invoiceTotal);
    assert.equal(report.billed - report.expected, report.flagged - report.below);
    assert.ok(text.includes('Crédito comprovado · ' + reais(0)));
    assert.ok(text.includes('A conferir · ' + reais(report.flagged)));
    const requests = text.split('PENDÊNCIAS PARA REVISÃO HUMANA')[1];
    for (const row of report.rows) {
      const decision = disposition(row);
      const note = draft(row);
      for (const value of [row.item, row.formula, row.clause, row.invoice, row.proof, summary(row)]) {
        assert.ok(text.includes(value));
        assert.ok(note.includes(value));
      }
      assert.ok(note.includes(decision.instruction));
      assert.ok(text.includes(decision.resolution));
      assert.ok(text.includes(decision.status));
      assert.equal(requests.includes(decision.instruction), row.delta !== 0);
    }
  }
});

test('EX-01 · nenhuma data de devolução inventada ou ordem duplicada no dossiê', () => {
  assert.doesNotMatch(dossier('missing'), /08\/04|OS-02|M02/);
  assert.doesNotMatch(dossier('base'), /OS-02|M02/);
  assert.match(dossier('extra'), /OS-02/);
  assert.deepEqual(
    audit('extra').events.map((event) => event.date),
    ['2026-04-01', '2026-04-02', '2026-04-04', '2026-04-08'],
  );
  assert.equal(audit('missing').events.at(-1).date, null);
  assert.equal(disposition(audit('missing').rows.at(-1)).status, 'Documento insuficiente');
});
