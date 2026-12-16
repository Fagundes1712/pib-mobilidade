import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../src/finance/case/modelo.mjs';
import { proofs } from '../src/finance/case/provas.mjs';
import { controlDesk } from '../src/finance/case/controles.mjs';

const cases = [];
for (const extra of [false, true])
  for (const receipt of [false, true])
    for (const stage of [0, 1, 2, 3])
      for (const outcome of ['accepted', 'partial', 'rejected']) {
        const start = calculate({ extra, receipt });
        const r = calculate({ extra, receipt, stage, outcome });
        cases.push({ start, r, ...controlDesk(r, start) });
      }
const asText = (obj) => JSON.stringify(obj);

test('Cada evidência está acessível na etapa atual e tem uma única origem', () => {
  assert.equal(cases.length, 48);
  for (const { r, start, tasks, records } of cases) {
    assert.deepEqual(controlDesk(r, start), { tasks, records });
    const ids = records.map((v) => v.id);
    assert.deepEqual(
      ids,
      proofs(r).map((v) => v.id),
    );
    assert.equal(ids.length, new Set(ids).size);
    const day = [10, 10, 13, 17][r.stage];
    for (const doc of records) {
      assert.match(doc.collected, /^\d{2}\/04 [0-2]\d:[0-5]\d$/);
      assert.ok(Number(doc.collected.substring(0, 2)) <= day);
      assert.ok([doc.id, doc.system, doc.version, doc.key, doc.usage].every((x) => x.trim()));
    }
    assert.ok(tasks.length >= 3 && tasks.length <= 5);
    for (const task of tasks) {
      assert.ok(ids.includes(task.evidence));
      assert.ok([task.owner, task.title, task.detail].every((x) => x.trim()));
      assert.ok(['Pendente', 'Aguardando', 'Concluído'].includes(task.status));
      assert.match(task.due, /^\d{2}\/04$/);
      const due = Number(task.due.substring(0, 2));
      assert.ok(task.status === 'Concluído' ? due <= day : due >= day);
    }
    assert.deepEqual(
      tasks.filter((t) => t.owner === 'Controladoria').map((t) => t.status),
      [r.stage ? 'Concluído' : 'Pendente'],
    );
    assert.ok(tasks.every((t) => t.status === 'Concluído') === (r.stage === 3 && !r.escalated));
  }
});

test('As versões do extrato distinguem prova recebida da que já estava disponível', () => {
  for (const { start, r, tasks, records } of cases) {
    const doc = records.find((d) => d.id === 'E1');
    if (r.stage < 2) {
      assert.equal(doc.version, 'v1');
      assert.equal(doc.collected, '10/04 08:35');
      assert.equal(
        tasks.some((t) => t.owner === 'Logística'),
        !start.extra,
      );
      assert.equal(
        tasks.some((t) => t.owner === 'Operações'),
        !start.receipt,
      );
      assert.doesNotMatch(asText({ tasks, records }), /R1|F2|NC-17/);
      if (!r.stage) assert.doesNotMatch(asText({ tasks, records }), /D1/);
    } else {
      assert.equal(doc.version, 'v2');
      assert.match(doc.usage, /v1 de 10\/04 08:35/);
      assert.equal(doc.usage.includes('OS-02'), !start.extra);
      assert.equal(doc.usage.includes('recibo'), !start.receipt);
      assert.equal(doc.usage.includes('sem alteração'), start.extra && start.receipt);
    }
  }
});

test('Recusas preservadas, nenhuma baixa sem abatimento e prevenção após conciliação', () => {
  for (const { r, tasks, records } of cases) {
    if (r.stage < 2) continue;
    const held = tasks.filter((t) => t.evidence === 'R1');
    assert.equal(held.length, r.escalated === 950 ? 2 : r.escalated === 350 ? 1 : 0);
    assert.ok(held.every((t) => t.status === 'Pendente' && t.due === '20/04'));
    assert.equal(
      held.some((t) => t.detail.includes('R$ 600')),
      r.escalated === 950,
    );
    assert.equal(
      held.some((t) => t.detail.includes('R$ 350')),
      r.escalated > 0,
    );
    const finance = tasks.filter((t) => t.owner === 'Financeiro');
    assert.equal(finance.length, r.recognized ? 1 : 0);
    if (!r.recognized) assert.doesNotMatch(asText({ tasks, records }), /NC-17/);
    if (!r.applied) assert.doesNotMatch(asText({ tasks, records }), /F2/);
    if (r.recognized) {
      const [t] = finance;
      assert.equal(t.status, r.applied ? 'Concluído' : 'Aguardando');
      assert.equal(t.evidence, r.applied ? 'F2' : 'NC-17');
      assert.ok(t.detail.includes('R$ ' + r.recognized));
      if (r.applied) assert.ok(t.detail.includes(r.balance.toLocaleString('pt-BR')));
    }
    assert.equal(
      tasks.some((t) => t.detail.includes('próximo embarque')),
      Boolean(r.applied),
    );
  }
});

test('Os responsáveis por rubrica e pelo bloqueio acompanham a execução no dossiê', async () => {
  const { s, initialState } = await import('../src/finance/case/state.js');
  const { archiveJSON } = await import('../src/finance/case/route.js');
  const owners = (params) => {
    Object.assign(s, initialState(), params);
    const file = JSON.parse(archiveJSON(calculate(s)));
    const rows = [file.itens[0], file.itens[3]];
    for (const item of rows.filter((x) => x.state === 'Bloqueado'))
      assert.equal(item.owner, file.rastreio.tasks[0].owner);
    return rows.map((x) => x.owner);
  };
  try {
    for (const policy of ['contact', 'repeat', 'limit']) {
      const owner = policy === 'limit' ? 'Controladoria' : 'Importação';
      assert.deepEqual(owners({ policy }), [owner, owner]);
    }
    assert.deepEqual(owners({ stage: 1 }), ['Importação', 'Importação']);
    for (const stage of [2, 3]) {
      assert.deepEqual(owners({ stage, outcome: 'rejected' }), ['Compras', 'Importação']);
      assert.deepEqual(owners({ stage, outcome: 'partial' }), ['Financeiro', 'Importação']);
      assert.deepEqual(owners({ stage }), ['Financeiro', 'Financeiro']);
    }
    for (const entry of ['key', 'value', 'twice', 'absent'])
      assert.deepEqual(owners({ stage: 2, entry }), ['Financeiro', 'Financeiro']);
  } finally {
    Object.assign(s, initialState());
  }
});
