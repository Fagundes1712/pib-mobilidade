import { checkGate } from './criterios.mjs';
import { cash, s, base } from './state.js';

const policies = {
  ok: 'Dentro da alçada',
  limit: 'Limite de R$ 750',
  contact: 'Canal não validado',
  repeat: 'Protocolo já existente',
};
const entries = {
  ok: 'Lançamento correto',
  key: 'Referência divergente',
  value: 'Valor R$ 50 menor',
  twice: 'Crédito duplicado',
  absent: 'Sem lançamento',
};
function gateInfo(r) {
  const g = checkGate(r, s.policy, s.entry);
  if (r.stage === 0) {
    const issued = {
      limit:
        'O limite de R$ 750 é inferior ao pedido de R$ 950. A Controladoria deve autorizar o valor integral antes de prosseguir.',
      contact:
        'O canal do fornecedor não foi validado. Importação deve confirmar o canal com Compras antes de compartilhar os anexos.',
      repeat:
        'Já existe um protocolo para F1.1 e F1.4. Localize o original e acompanhe o retorno sem repetir o pedido.',
    };
    return {
      pass: g.permit,
      label: 'Autorização do pedido',
      key: 'policy',
      owner: s.policy === 'limit' ? 'Controladoria' : 'Importação',
      items: policies,
      cta: 'Conferir alçada',
      note:
        issued[s.policy] ||
        'Pedido de R$ 950 dentro da alçada de R$ 1.000. Cadastro do canal disponível. Confirme o destinatário e a ausência de protocolo antes de aprovar.',
      rows: [
        ['Pedido', 'F1.1 + F1.4', cash(g.dispute)],
        ['Alçada', 'Por protocolo', cash(g.limit)],
        ['Destinatário', 'Cadastro de Compras', s.policy === 'contact' ? 'Pendente' : 'Cadastrado'],
        ['Repetição', 'F1 · Itens 1 e 4', s.policy === 'repeat' ? 'Encontrada' : 'Nenhuma'],
      ],
    };
  }
  if (r.stage === 2 && r.recognized) {
    const issue = {
      key: 'A fatura cita NC-71. Solicite ao fornecedor a correção da referência para NC-17.',
      value:
        'O lançamento deixa R$ 50 sem correspondência. Solicite o demonstrativo corrigido antes de dar baixa.',
      twice: 'A nota aparece duas vezes. Peça ao fornecedor a correção e confira novamente o saldo.',
      absent: 'Ainda não há lançamento. Acompanhe a próxima fatura com o Financeiro.',
    };
    return {
      pass: g.release,
      label: 'Conferência de F2',
      key: 'entry',
      owner: 'Financeiro',
      items: entries,
      cta: 'Testar abatimento',
      note:
        issue[s.entry] ||
        'A prévia de F2 mostra um único lançamento de ' +
          cash(r.recognized) +
          ' para NC-17. Confirme o abatimento para concluir esta etapa.',
      rows: [
        ['Crédito emitido', 'NC-17', cash(r.recognized)],
        ...(g.postings.length
          ? g.postings.map((x, i) => ['F2 · Linha ' + (i + 1), x.reference, cash(x.amount)])
          : [['F2', 'Pendente', '—']]),
      ],
    };
  }
  return null;
}
function blocked(r) {
  const g = gateInfo(r);
  return !!g && !g.pass;
}
function decision(r, i) {
  const cred = (i === 0 && r.recognized > 0) || (i === 3 && r.recognized === 950);
  const status = cred
    ? r.applied
      ? 'Abatido em F2'
      : 'Crédito emitido'
    : r.stage >= 2
      ? 'Revisão humana'
      : r.stage === 1
        ? 'Contestado'
        : 'A contestar';
  const data = [
    [
      'C1 §1',
      'US$ 2.400 por contêiner, a R$ 5,00 por dólar.',
      'A fatura usa a mesma taxa de câmbio. Os US$ 120 a mais vêm da tarifa do contêiner.',
      '(US$ 2.520 − US$ 2.400) × 5 = R$ 600',
      'Compras',
      'Conferir se existe um aditivo válido. Sem aditivo, solicitar a diferença de US$ 120.',
      'E1.a · BL-01',
      status,
    ],
    [
      'C1 §2',
      'Cada movimentação autorizada custa R$ 920.',
      'O terminal registrou o serviço M01 em 01/04 às 09h20 para o contêiner CX-01.',
      'R$ 920 − (1 × R$ 920) = R$ 0',
      'Logística',
      'Manter o vínculo entre M01 e F1.2. O mesmo registro não comprova outro serviço.',
      'E1.a · M01',
      'Conforme',
    ],
    [
      'C1 §2',
      'Cada nova movimentação precisa de um registro próprio.',
      r.extra
        ? 'A OS-02 autorizou a movimentação M02 em 02/04 às 14h10. Os dois serviços são distintos.'
        : 'O registro M01 já comprova a primeira cobrança. Falta uma ordem para a segunda.',
      r.extra ? 'R$ 920 − (1 × R$ 920) = R$ 0' : 'R$ 920 sem vínculo documental · valor devido em aberto',
      'Logística',
      r.extra
        ? 'Manter a cobrança e vincular M02 à segunda linha de serviço.'
        : 'Pedir a ordem e o horário do segundo serviço antes de questionar o valor.',
      r.extra ? 'E1.d · OS-02' : 'E1.a · M01',
      r.extra ? 'Comprovado' : 'Pedir evidência',
    ],
    [
      'C1 §3',
      'Dois dias livres no terminal. Cada dia adicional custa R$ 350.',
      'De 01/04 a 04/04 foram três dias, dois livres. A fatura inclui duas diárias em vez de uma.',
      'R$ 700 − (3 − 2) × R$ 350 = R$ 350',
      'Importação',
      'Anexar os registros de entrada e retirada para pedir a correção de uma diária.',
      'E1.a + E1.b',
      status,
    ],
    [
      'C1 §4',
      'Três dias livres fora do terminal. Cada dia adicional custa R$ 250.',
      r.receipt
        ? 'Da retirada em 04/04 à devolução em 08/04 foram quatro dias. Há uma diária devida.'
        : 'Sem o recibo de devolução, não há data final. Os R$ 250 ficam fora do cálculo.',
      r.receipt ? 'R$ 250 − (4 − 3) × R$ 250 = R$ 0' : 'Cálculo suspenso até a entrega do recibo.',
      'Operações',
      r.receipt
        ? 'Arquivar o recibo de devolução com a retirada do mesmo contêiner.'
        : 'Localizar o recibo de entrega do vazio para confirmar a data.',
      r.receipt ? 'E1.b + E1.c' : 'E1.c ausente',
      r.receipt ? 'Conforme' : 'Sem recibo',
    ],
  ][i];
  if (i === 0 || i === 3) {
    if (cred) data[4] = 'Financeiro';
    if (r.stage === 1) data[4] = 'Importação';
    if (r.stage === 1) data[5] = 'Acompanhar o protocolo D1 e verificar a resposta. Não repetir o pedido.';
    if (r.stage >= 2)
      data[5] = cred
        ? r.applied
          ? 'Arquivar o vínculo entre NC-17 e o abatimento confirmado em F2.'
          : 'Vincular a nota NC-17 à próxima fatura e verificar o abatimento.'
        : 'Encaminhar a recusa ao responsável com o contrato e os registros. Não baixar a diferença.';
  }
  if ((i === 0 || i === 3) && blocked(r) && (r.stage === 0 || cred)) {
    data[7] = 'Bloqueado';
    const gate = gateInfo(r);
    data[4] = gate.owner;
    data[5] = gate.note;
  }
  const [clause, rule, proof, formula, owner, next, ref, state] = data;
  return { clause, rule, proof, formula, owner, next, ref, state, cred };
}
function draft() {
  return [
    'Assunto · Revisão de F1 — BL-01 / CX-01',
    'Olá, equipe de faturamento.',
    'Solicitamos a revisão de R$ 950 na fatura F1, paga em 09/04/2026, referente ao embarque Xangai–Santos.',
    '1. Frete marítimo (F1.1). O contrato C1 §1 prevê US$ 2.400 e a fatura registra US$ 2.520. Ao câmbio acordado de R$ 5,00, a diferença é de R$ 600. Se houver aditivo aplicável, solicitamos uma cópia.',
    '2. Demurrage (F1.4). Entre 01/04 e 04/04, o contrato C1 §3 prevê uma diária após dois dias livres. Foram cobradas duas. Solicitamos a revisão de R$ 350.',
    ...(!s.extra
      ? [
          'Em separado, pedimos a ordem de serviço com data e hora da segunda movimentação (F1.3). A primeira já está associada a M01. O valor de R$ 920 não integra o pedido de crédito.',
        ]
      : []),
    ...(!s.receipt
      ? ['Pedimos também o recibo da devolução do vazio. Os R$ 250 de F1.5 permanecem fora da contestação.']
      : []),
    'Por favor, indiquem o parecer por item e a referência da nota de crédito para os valores aceitos.',
    'Equipe de importação · EX-01',
  ].join('\n\n');
}
function conclusion(r) {
  if (blocked(r))
    return r.stage
      ? 'Existe um crédito de ' +
          cash(r.recognized) +
          ', mas a conferência impediu a baixa. Nenhum valor foi conciliado.' +
          (r.escalated ? ' Permanecem ' + cash(r.escalated) + ' em revisão.' : '')
      : 'O pedido de R$ 950 permanece em minuta. A equipe precisa resolver o bloqueio antes de avançar.';
  if (!r.stage)
    return (
      'A fatura já foi paga. Há base para questionar R$ 600 de frete e R$ 350 de diária.' +
      (!r.extra ? ' A segunda movimentação de R$ 920 ainda precisa de prova.' : '')
    );
  if (r.stage === 1)
    return 'A contestação D1 reúne dois itens. Ainda não há nota de crédito. A equipe de Importação acompanha o retorno do fornecedor.';
  if (!r.recognized)
    return 'O fornecedor recusou os dois itens. Compras e Importação precisam revisar a justificativa. Nenhum crédito foi contabilizado.';
  return (
    (r.applied
      ? 'A nota NC-17 reduziu a fatura seguinte de R$ 8.200 para ' +
        cash(r.balance) +
        '. Não houve depósito em conta.'
      : 'O fornecedor emitiu a nota NC-17 de ' +
        cash(r.recognized) +
        '. O financeiro ainda precisa confirmar o abatimento.') +
    (r.escalated ? ' A diária de R$ 350 segue em análise.' : '')
  );
}
function nextAction(r) {
  if (blocked(r)) return gateInfo(r).note;
  if (!r.stage)
    return (
      'Validar destinatário, alçada e ausência de pedido anterior. Autorizar a minuta de R$ 950.' +
      (!r.extra ? ' Pedir a ordem da segunda movimentação separadamente.' : '') +
      (!r.receipt ? ' Solicitar o recibo de devolução.' : '')
    );
  if (r.stage === 1)
    return 'Conferir o parecer por item no retorno de 13/04. Evitar uma nova contestação para o mesmo protocolo.';
  if (r.recognized && !r.applied)
    return (
      'Verificar em F2 um único abatimento de NC-17 e conferir o saldo.' +
      (r.escalated ? ' Manter a diária de R$ 350 em revisão até 20/04.' : '')
    );
  if (r.escalated)
    return 'Revisar os itens recusados com os responsáveis até 20/04. Preservar o saldo em discussão até uma decisão documentada.';
  return 'Arquivar F1, o parecer R1, a nota NC-17 e F2. Na próxima importação, validar a tarifa e os dias livres antes do pagamento.';
}
function statusText(r) {
  if (blocked(r)) return 'Etapa bloqueada';
  return !r.stage
    ? 'Diagnóstico pronto'
    : r.stage === 1
      ? 'Aguardando resposta'
      : r.escalated
        ? 'Revisão humana'
        : r.stage === 2
          ? 'Crédito a aplicar'
          : 'Caso conciliado';
}
function progressData(r) {
  return [
    [
      '10 abr',
      'Conferência',
      cash(base().review) + ' em revisão' + (base().pending ? ' e R$ 250 sem recibo.' : '.'),
    ],
    ['10 abr', 'Contestação', 'R$ 950 solicitados em D1.'],
    [
      '13 abr',
      'Resposta',
      r.recognized ? cash(r.recognized) + ' reconhecidos em NC-17.' : 'Recusa integral de D1.',
    ],
    ['17 abr', 'Conciliação', cash(r.applied) + ' abatidos em F2.'],
  ].slice(0, r.stage + 1);
}
function explanation(r) {
  const start = base();
  if (r.stage < 2 || (s.extra && s.receipt)) return '';
  const reason = [
    !s.extra ? 'a OS-02 confirmou outro serviço de R$ 920' : '',
    !s.receipt ? 'o recibo permitiu incluir R$ 250 na base' : '',
  ]
    .filter(Boolean)
    .join(' e ');
  return (
    'A base documental passou de ' +
    cash(start.expected) +
    ' para ' +
    cash(r.expected) +
    ' porque ' +
    reason +
    '.'
  );
}

export { gateInfo, blocked, decision, draft, conclusion, nextAction, statusText, progressData, explanation };
