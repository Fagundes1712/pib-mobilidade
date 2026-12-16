// Amostra fictícia. Cada registro descreve uma operação independente do EX-01.
// Todas as datas são datas civis de Santos. As quantias são inteiras em BRL,
// exceto a tarifa marítima de origem em USD. A baixa reduz uma fatura posterior.
export function historyCases() {
  // O extrato financeiro é um dado de entrada, separado do cálculo contratual.
  // mês | entrada, saída, devolução, pagamento, encerramento | frete USD,
  // serviços documentados, diárias cobradas dentro e fora | Fatura BRL, baixa BRL
  const archive = [
    [1, 2, 4, 7, 8, 9, 2400, 1, 0, 0, 12920, 0],
    [1, 5, 8, 12, 13, 21, 2480, 1, 1, 1, 13920, 400],
    [1, 12, 16, 20, 21, 22, 2400, 2, 2, 1, 14790, 0],
    [1, 16, 19, 24, 26, 27, 2400, 1, 1, 2, 13770, 0],
    [2, 1, 4, 7, 9, 19, 2400, 1, 2, 0, 13620, 350],
    [2, 3, 5, 9, 10, 11, 2400, 1, 0, 1, 13170, 0],
    [2, 8, 12, 15, 19, 25, 2520, 1, 2, 0, 14220, 600],
    [2, 14, 17, 21, 23, 24, 2400, 2, 1, 1, 14440, 0],
    [3, 1, 4, 8, 9, 17, 2520, 2, 2, 1, 15390, 950],
    [3, 4, 8, 13, 16, 23, 2400, 1, 3, 2, 14470, 350],
    [3, 10, 12, 16, 17, 25, 2520, 1, 0, 1, 13770, 600],
    [3, 16, 19, 23, 24, 26, 2400, 1, 1, 1, 13520, 0],
  ];
  const pad = (n) => String(n).padStart(2, '0');
  const brl = (n) => 'R$ ' + n.toLocaleString('pt-BR');
  const usd = (n) => 'US$ ' + n.toLocaleString('pt-BR');
  return archive.map(
    (
      [month, entry, out, back, pay, close, freight, moves, insideDays, outsideDays, invoice, applied],
      index,
    ) => {
      const key = pad(index + 1);
      const id = 'H-' + key,
        invoiceId = 'FH-' + key,
        bl = 'BL-H' + key,
        container = 'CX-H' + key;
      const creditId = applied ? 'NC-H' + key : '',
        offsetId = applied ? 'AB-H' + key : '';
      const iso = (day) => '2026-' + pad(month) + '-' + pad(day);
      const stamp = (day) => pad(day) + '/' + pad(month);
      const row = (i, label, billed, expected, formula, source) => ({
        ref: invoiceId + '.' + i,
        label,
        billed,
        expected,
        delta: billed - expected,
        formula,
        source,
      });
      function service(i, label) {
        const done = i <= moves;
        const amount = done ? 920 : 0;
        const tag = 'H' + key + '-' + i;
        return row(
          i + 1,
          label,
          amount,
          amount,
          done ? 'R$ 920 − 1 × R$ 920 = R$ 0' : 'R$ 0 − 0 × R$ 920 = R$ 0',
          done
            ? 'C1 §2 · OS-' + tag + ' · M-' + tag + ' · ' + stamp(entry + i - 1)
            : 'C1 §2 · E-H' + key + ' · Apenas um serviço, sem nova cobrança',
        );
      }
      function daily(i, label, quantity, first, last, free, rate, events) {
        const days = last - first;
        const due = Math.max(0, days - free);
        return row(
          i,
          label,
          quantity * rate,
          due * rate,
          '(' +
            quantity +
            ' − (' +
            days +
            ' − ' +
            free +
            ')) × ' +
            brl(rate) +
            ' = ' +
            brl((quantity - due) * rate),
          'C1 §' + (i - 1) + ' · E-H' + key + events + ' · ' + stamp(first) + ' a ' + stamp(last),
        );
      }
      const rows = [
        row(
          1,
          'Frete marítimo',
          freight * 5,
          2400 * 5,
          '(' + usd(freight) + ' − US$ 2.400) × 5 = ' + brl((freight - 2400) * 5),
          'C1 §1 · ' + bl + ' · 40’ HC · US$ 1 = R$ 5,00',
        ),
        service(1, 'Primeira movimentação'),
        service(2, 'Segunda movimentação'),
        daily(4, 'Demurrage', insideDays, entry, out, 2, 350, '.a/b'),
        daily(5, 'Detention', outsideDays, out, back, 3, 250, '.b/c'),
      ];
      const expected = rows.reduce((sum, item) => sum + item.expected, 0);
      if (invoice !== rows.reduce((sum, item) => sum + item.billed, 0) || invoice - applied !== expected) {
        throw new Error('Extrato histórico sem conciliação em ' + id);
      }
      return {
        id,
        invoiceId,
        bl,
        container,
        month,
        start: iso(entry),
        exit: iso(out),
        returned: iso(back),
        paid: iso(pay),
        closed: iso(close),
        creditId,
        offsetId,
        invoice,
        expected,
        applied,
        rows,
      };
    },
  );
}
