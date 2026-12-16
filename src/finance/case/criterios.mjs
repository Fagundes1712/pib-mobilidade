// Regras locais do caso ilustrativo. As alçadas não são condições comerciais da Bordak.
export function dataQuality(r) {
  const weak = r.rows.filter((x, i) => x.expected === null || (i === 2 && !r.extra));
  const value = weak.reduce((a, x) => a + x.billed, 0);
  return {
    reliable: r.rows.length - weak.length,
    value: r.invoice - value,
    missing: value,
    refs: weak.map((x) => x.ref),
    reviewable: r.rows[0].delta + r.rows[3].delta,
    unproven: r.extra ? 0 : r.rows[2].billed,
  };
}
export function historyTotals(items) {
  const total = (k) => items.reduce((a, c) => a + c[k], 0);
  const byType = Array.from({ length: 5 }, (_, i) => {
    const rows = items.map((x) => x.rows[i]);
    return {
      i,
      amount: rows.reduce((a, c) => a + c.delta, 0),
      count: rows.filter((x) => x.delta > 0).length,
    };
  });
  return {
    count: items.length,
    affected: items.filter((x) => x.applied > 0).length,
    billed: total('invoice'),
    expected: total('expected'),
    applied: total('applied'),
    byType,
  };
}
export function checkGate(r, policy = 'ok', entry = 'ok') {
  const dispute = dataQuality(r).reviewable;
  const limit = policy === 'limit' ? 750 : 1000;
  const permit = policy === 'ok' && dispute <= limit;
  const line = {
    reference: entry === 'key' ? 'NC-71' : 'NC-17',
    amount: entry === 'value' ? r.recognized - 50 : r.recognized,
  };
  const postings = !r.recognized
    ? []
    : entry === 'twice'
      ? [line, { ...line }]
      : entry === 'absent'
        ? []
        : [line];
  const release =
    entry === 'ok' &&
    r.recognized > 0 &&
    postings.length === 1 &&
    postings[0].amount === r.recognized &&
    postings[0].reference === 'NC-17';
  return { permit, limit, dispute, release, postings };
}
