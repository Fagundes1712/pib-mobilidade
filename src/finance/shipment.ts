/** As referências e datas pertencem apenas à simulação EX-01. */
export const shipment = {
  case: 'EX-01',
  route: 'Xangai → Santos',
  reference: 'BL-01',
  container: 'CX-01',
  currency: 'R$ 5,00 por dólar',
  quote: 2400,
  exchange: 5,
  charge: 2520,
  movement: 920,
  landed: '2026-04-01',
  released: '2026-04-04',
  returned: '2026-04-08',
  terminal: { free: 2, rate: 350, billedDays: 2 },
  outside: { free: 3, rate: 250, billedDays: 1 },
} as const;

export const notice =
  'Simulação com dados fictícios. Os valores ilustram o método. Não houve análise de uma operação real.';

export function dayMonth(date: string) {
  return date.slice(8, 10) + '/' + date.slice(5, 7);
}

/** Dias de calendário [início, fim). UTC serve como eixo de datas, sem conversão de fuso. */
export function period(
  start: string,
  end: string | null,
  terms: typeof shipment.terminal | typeof shipment.outside,
) {
  const billed = terms.billedDays * terms.rate;
  if (end === null) return { days: null, excess: null, expected: null, billed };
  const days = (Date.parse(end) - Date.parse(start)) / 86_400_000;
  if (!Number.isInteger(days) || days < 0) throw new RangeError('Intervalo de cobrança inválido.');
  const excess = Math.max(0, days - terms.free);
  return { days, excess, expected: terms.rate * excess, billed };
}

export function schedule(hasReturn: boolean, secondMove: boolean) {
  const atPort = period(shipment.landed, shipment.released, shipment.terminal);
  const outside = period(shipment.released, hasReturn ? shipment.returned : null, shipment.outside);
  const events = [
    {
      date: shipment.landed,
      title: 'Entrada no terminal',
      detail: 'E1.a · Movimentação M01 às 09h20. A contagem de dias começa à meia-noite de 01/04.',
    },
    ...(secondMove
      ? [
          {
            date: '2026-04-02',
            title: 'Serviço adicional',
            detail: 'E1.d · A ordem OS-02 autoriza a movimentação M02 das 14h10 do mesmo contêiner.',
          },
        ]
      : []),
    {
      date: shipment.released,
      title: 'Retirada do contêiner',
      detail:
        'E1.b · ' +
        atPort.days +
        ' dias no terminal, ' +
        shipment.terminal.free +
        ' livres. Uma diária de demurrage.',
    },
    {
      date: hasReturn ? shipment.returned : null,
      title: hasReturn ? 'Devolução do vazio' : 'Devolução sem recibo',
      detail: hasReturn
        ? 'E1.c · ' +
          outside.days +
          ' dias fora do terminal, ' +
          shipment.outside.free +
          ' livres. Uma diária de detention.'
        : 'Falta E1.c. A saída sozinha não permite determinar o prazo fora do terminal.',
    },
  ];
  return { atPort, outside, events };
}
