import { audit, reais, scenarios, type Scenario } from './example.ts';
import { dayMonth, notice, shipment } from './shipment.ts';

type Report = ReturnType<typeof audit>;
type Row = Report['rows'][number];

export function disposition(row: Row) {
  if (row.delta === null) {
    return {
      status: 'Documento insuficiente',
      action: 'Localizar o recibo',
      instruction:
        'Aguardamos o recibo de devolução do vazio CX-01 com data, hora e local. A retirada de 04/04 já consta de E1.b.',
      resolution:
        'A data de devolução permite contar os dias fora do terminal. Até lá, mantenha a linha fora da comparação.',
    };
  }
  if (row.delta === 0) {
    return {
      status: 'Conforme os registros',
      action: 'Registrar a conferência',
      instruction:
        'O valor faturado confere com os documentos disponíveis. Arquive o vínculo entre a linha e o evento, sem abrir contestação.',
      resolution:
        'A conferência deste item pode ser encerrada. A liberação do pagamento segue as alçadas da empresa.',
    };
  }
  switch (row.id) {
    case 'frete':
      return {
        status: 'Tarifa acima do contrato',
        action: 'Pedir a tabela vigente',
        instruction:
          'Podem indicar o aditivo que autorizou US$ 2.520 por contêiner nesta rota e sua data de vigência? Se a tarifa aplicável for a de C1 §1, solicitamos a revisão de F1.1.',
        resolution:
          'Se o aditivo abranger a data e a rota, recalcule o frete. Caso contrário, confira a fatura corrigida antes de encerrar.',
      };
    case 'movimentacao':
      return {
        status: 'Possível repetição',
        action: 'Pedir outra ordem de serviço',
        instruction:
          'O registro M01 está vinculado a F1.2. Podem informar a ordem, o horário e o serviço que justificam F1.3 para o mesmo contêiner CX-01?',
        resolution:
          'Um segundo evento autorizado explica os R$ 920. Se o prestador confirmar a repetição, aguarde a correção na fatura.',
      };
    case 'demurrage':
      return {
        status: 'Diária adicional',
        action: 'Pedir a memória de cálculo',
        instruction:
          'Podem detalhar a contagem das duas diárias, com marcos inicial e final, franquia e eventuais suspensões? C1 §3 e E1.b sustentam uma diária.',
        resolution:
          'Valide os marcos e a franquia. Se a segunda diária não tiver fundamento, vincule a correção à linha F1.4.',
      };
    default:
      throw new RangeError('Falta uma regra para a diferença encontrada.');
  }
}

export function summary(row: Row) {
  return row.delta === null
    ? reais(row.billed) + ' sem base para comparação'
    : reais(row.billed) +
        ' cobrados − ' +
        reais(row.expected) +
        ' previstos = ' +
        reais(row.delta) +
        ' a conferir';
}

export function draft(row: Row) {
  const header = row.item + ' · ' + row.label + ' · ' + shipment.case + ' · ' + shipment.container;
  const note = disposition(row);
  return [header, row.invoice, row.clause, row.proof, row.formula, summary(row), '', note.instruction].join(
    '\n',
  );
}

/** Arquivo de texto simples, sem campos do visitante ou comandos de planilha. */
export function dossier(scenario: Scenario) {
  const result = audit(scenario);
  const lines = [
    'BORDAK · Relatório de conferência · 10/04/2026',
    notice,
    shipment.case + ' · ' + shipment.route + ' · ' + shipment.reference + ' · ' + shipment.container,
    'C1, F1 e E1 · Versão 1 · ' + shipment.currency,
    'Cenário · ' + scenarios[scenario],
    '',
    'Fatura integral · ' + reais(result.invoiceTotal),
    'Cobertura · ' + result.covered + ' de ' + result.rows.length + ' linhas',
    'Sem evidência · ' + reais(result.pending),
    'Cobrado comparável · ' + reais(result.billed),
    'Previsto comparável · ' + reais(result.expected),
    'A conferir · ' + reais(result.flagged),
    'Crédito comprovado · ' + reais(result.confirmed),
    '',
    'EVENTOS DO CONTÊINER',
    ...result.events.map((event) =>
      [event.date ? dayMonth(event.date) : 'Sem data', event.title, event.detail].join(' · '),
    ),
    'Dias corridos a partir da meia-noite local, incluindo o início e excluindo o fim. Sem tributos ou suspensões.',
  ];
  for (const row of result.rows) {
    const note = disposition(row);
    lines.push(
      '',
      [row.item, row.label, note.status].join(' · '),
      row.clause,
      row.invoice,
      row.proof,
      row.formula,
      summary(row),
      'Responsável · ' + row.owner,
      row.next,
      'Para encerrar · ' + note.resolution,
    );
  }
  lines.push('', 'PENDÊNCIAS PARA REVISÃO HUMANA');
  for (const row of result.rows.filter((item) => item.delta !== 0)) {
    lines.push('', row.item + ' · ' + row.owner, disposition(row).instruction);
  }
  lines.push(
    '',
    'Sem envio ou autorização de pagamento. Um ajuste prometido não comprova recuperação financeira.',
  );
  return lines.join('\r\n');
}
