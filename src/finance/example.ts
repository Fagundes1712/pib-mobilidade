/** EX-01. Valores em reais inteiros, com câmbio exclusivo deste caso fictício. */
export const scenarios = {
  base: 'Documentos originais',
  missing: 'Sem comprovante de devolução',
  extra: 'Segundo serviço comprovado',
} as const;

export type Scenario = keyof typeof scenarios;
export type Line = 'frete' | 'primeira' | 'movimentacao' | 'demurrage' | 'detention';
export type Step = 'fontes' | 'regra' | 'excecao' | 'cenario' | 'relatorio';
export type Review = { scenario: Scenario; line: Line; step: Step };
export const initial: Review = { scenario: 'base', line: 'frete', step: 'fontes' };

type Action =
  { type: 'scenario'; scenario: Scenario } | { type: 'line'; line: Line } | { type: 'step'; step: Step };

export function review(state: Review, action: Action): Review {
  switch (action.type) {
    case 'scenario':
      return {
        ...state,
        scenario: action.scenario,
        step: action.scenario === 'missing' ? 'excecao' : 'cenario',
      };
    case 'step':
      return { ...state, step: action.step };
    case 'line':
      return { ...state, line: action.line, step: 'regra' };
  }
}

interface Charge {
  id: Line;
  item: string;
  label: string;
  clause: string;
  invoice: string;
  proof: string;
  formula: string;
  owner: string;
  next: string;
  billed: number;
  expected: number | null;
}

function charges(scenario: Scenario): Charge[] {
  const extra = scenario === 'extra';
  const missing = scenario === 'missing';
  return [
    {
      id: 'frete',
      item: 'F1.1',
      label: 'Frete marítimo',
      clause: 'C1 §1 · US$ 2.400 por contêiner a R$ 5,00 por dólar.',
      invoice: 'US$ 2.520 × R$ 5,00 = R$ 12.600.',
      proof: 'E1.a · Um contêiner na rota Xangai–Santos.',
      formula: 'US$ 2.400 × R$ 5,00 = R$ 12.000',
      owner: 'Compras',
      next: 'Procure um aditivo válido para a data e a rota ou peça a justificativa da tarifa.',
      billed: 2520 * 5,
      expected: 2400 * 5,
    },
    {
      id: 'primeira',
      item: 'F1.2',
      label: 'Movimentação portuária',
      clause: 'C1 §2 · R$ 920 por movimentação autorizada.',
      invoice: 'Uma movimentação de R$ 920.',
      proof: 'E1.a · O terminal registrou o serviço em 01/04.',
      formula: '1 × R$ 920 = R$ 920',
      owner: 'Logística',
      next: 'Vincule o registro ao contêiner e à primeira linha da fatura.',
      billed: 920,
      expected: 920,
    },
    {
      id: 'movimentacao',
      item: 'F1.3',
      label: 'Segunda movimentação',
      clause: 'C1 §2 · Cada novo serviço exige um registro próprio.',
      invoice: 'Mais R$ 920 para o mesmo contêiner e prestador.',
      proof: extra
        ? 'E1.d · O terminal registrou outro serviço autorizado em 02/04.'
        : 'E1.a · O único registro já foi usado em F1.2.',
      formula: extra ? '1 × R$ 920 = R$ 920' : '0 × R$ 920 = R$ 0',
      owner: 'Logística',
      next: extra
        ? 'Vincule E1.d à segunda cobrança. O serviço está documentado.'
        : 'Peça outro registro com data, hora e serviço. Valores iguais podem corresponder a serviços distintos.',
      billed: 920,
      expected: extra ? 920 : 0,
    },
    {
      id: 'demurrage',
      item: 'F1.4',
      label: 'Demurrage',
      clause: 'C1 §3 · Dois dias livres no terminal. Cada dia adicional custa R$ 350.',
      invoice: '2 diárias × R$ 350 = R$ 700.',
      proof: 'E1.b · De 01/04 a 04/04, o contêiner ficou três dias no terminal.',
      formula: '(3 − 2) × R$ 350 = R$ 350',
      owner: 'Importação',
      next: 'Confira os marcos do terminal, os dias livres e eventuais suspensões antes de contestar uma diária.',
      billed: 2 * 350,
      expected: (3 - 2) * 350,
    },
    {
      id: 'detention',
      item: 'F1.5',
      label: 'Detention',
      clause: 'C1 §4 · Três dias livres fora do terminal. Cada dia adicional custa R$ 250.',
      invoice: '1 diária × R$ 250 = R$ 250.',
      proof: missing
        ? 'E1.c ausente · A saída em 04/04 está registrada, mas a devolução não tem comprovante.'
        : 'E1.c · Da retirada em 04/04 até a devolução em 08/04 passaram quatro dias.',
      formula: missing ? 'Sem evidência para contar os dias' : '(4 − 3) × R$ 250 = R$ 250',
      owner: 'Operações',
      next: missing
        ? 'Obtenha o recibo de devolução. Os R$ 250 ficam fora da comparação até a confirmação da data.'
        : 'Vincule os recibos de retirada e devolução à diária cobrada.',
      billed: 250,
      expected: missing ? null : (4 - 3) * 250,
    },
  ];
}

export function audit(scenario: Scenario) {
  const rows = charges(scenario).map((row) => {
    const delta = row.expected === null ? null : row.billed - row.expected;
    return { ...row, delta };
  });
  let billed = 0,
    expected = 0,
    pending = 0,
    flagged = 0,
    below = 0,
    alerts = 0,
    covered = 0;
  const confirmed = 0; // Nenhum cenário deste exemplo contém comprovante de crédito.
  for (const row of rows) {
    if (row.expected === null || row.delta === null) {
      pending += row.billed;
      continue;
    }
    covered++;
    billed += row.billed;
    expected += row.expected;
    if (row.delta > 0) {
      flagged += row.delta;
      alerts++;
    } else {
      below -= row.delta;
    }
  }
  return { rows, billed, expected, pending, flagged, below, alerts, covered, confirmed };
}

const format = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});
export function reais(value: number | null) {
  return value === null ? 'Sem evidência' : format.format(value);
}
