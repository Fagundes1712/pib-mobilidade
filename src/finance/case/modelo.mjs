/**
 * EX-01, embarque e documentos fictícios. Valores inteiros em reais.
 * F1 já foi paga. O crédito só reduz o saldo da fatura posterior F2.
 * Uma reavaliação recompõe o estado sem somar créditos de chamadas anteriores.
 */
export function calculate({ extra = false, receipt = true, stage = 0, outcome = 'accepted' } = {}) {
  if (typeof extra !== 'boolean' || typeof receipt !== 'boolean') {
    throw new TypeError('Informe a presença de cada comprovante com verdadeiro ou falso.');
  }
  if (!Number.isInteger(stage) || stage < 0 || stage > 3) {
    throw new RangeError('Etapa inválida.');
  }
  if (!['accepted', 'partial', 'rejected'].includes(outcome)) {
    throw new RangeError('Resposta inválida.');
  }

  // Não há abatimento a simular se o fornecedor recusou as duas rubricas.
  if (stage === 3 && outcome === 'rejected') stage = 2;
  const answered = stage >= 2;
  // Em todas as respostas, o fornecedor traz a OS-02 e o recibo E1.c.
  extra = extra || answered;
  receipt = receipt || answered;

  const exchange = 5;
  const move = 920;
  // Datas em abril de 2026. O dia de saída não entra no período anterior.
  const inPort = Math.max(0, 4 - 1 - 2);
  const outside = Math.max(0, 8 - 4 - 3);
  const line = (id, ref, label, billed, expected) => ({
    id,
    ref,
    label,
    billed,
    expected,
    delta: expected === null ? null : billed - expected,
  });
  const freight = line('frete', 'F1.1', 'Frete marítimo', 2520 * exchange, 2400 * exchange);
  const demurrage = line('demurrage', 'F1.4', 'Demurrage', 2 * 350, inPort * 350);
  const rows = [
    freight,
    line('primeira', 'F1.2', 'Movimentação portuária', move, move),
    line('movimentacao', 'F1.3', 'Segunda movimentação', move, extra ? move : 0),
    demurrage,
    line('detention', 'F1.5', 'Detention', 250, receipt ? outside * 250 : null),
  ];
  const comparable = rows.filter((row) => row.expected !== null);
  const sum = (items, key) => items.reduce((total, row) => total + row[key], 0);
  const invoice = sum(rows, 'billed');
  const covered = comparable.length;
  const expected = sum(comparable, 'expected');
  const review = sum(comparable, 'delta');
  const pending = invoice - sum(comparable, 'billed');

  // A movimentação sem prova exige esclarecimento e não integra a contestação.
  const disputed = stage >= 1 ? freight.delta + demurrage.delta : 0;
  const recognized =
    !answered || outcome === 'rejected' ? 0 : outcome === 'partial' ? freight.delta : disputed;
  const escalated = answered ? disputed - recognized : 0;
  const open = review - recognized;
  const applied = stage === 3 ? recognized : 0;
  const f2 = 8200;
  const balance = f2 - applied;

  return {
    invoice,
    expected,
    review,
    pending,
    covered,
    disputed,
    recognized,
    applied,
    open,
    escalated,
    f2,
    balance,
    extra,
    receipt,
    stage,
    outcome,
    rows,
  };
}
