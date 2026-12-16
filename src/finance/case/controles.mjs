// EX-01. Datas e registros fictícios, abril de 2026, horário de Santos.
// O prazo de uma tarefa aberta é interno. Nenhuma ação externa é disparada.
export function controlDesk(r, start) {
  const tasks = [];
  const add = (owner, due, status, title, detail, evidence) =>
    tasks.push({ owner, due, status, title, detail, evidence });
  const money = (n) => 'R$ ' + n.toLocaleString('pt-BR');
  const [freight, , move, terminal, empty] = r.rows;
  const amount = money(freight.delta + terminal.delta);
  const answered = r.stage >= 2;
  const sent = r.stage >= 1;

  if (!sent) {
    add(
      'Controladoria',
      '10/04',
      'Pendente',
      'Autorizar a minuta',
      'Limitar o pedido a ' + amount + ' por frete e diária. Excluir acordos, quitação e pagamentos.',
      'C1',
    );
    add(
      'Importação',
      '10/04',
      'Pendente',
      'Validar o destinatário',
      'Confirmar o canal do fornecedor e pesquisar pedidos anteriores para F1.1 e F1.4.',
      'F1',
    );
  } else if (!answered) {
    add(
      'Importação',
      '13/04',
      'Aguardando',
      'Obter o parecer por item',
      'Vincular a resposta a D1. Se faltar retorno, cobrar no mesmo protocolo sem repetir o pedido.',
      'D1',
    );
  }

  if (!answered) {
    const state = sent ? 'Aguardando' : 'Pendente';
    if (!start.extra)
      add(
        'Logística',
        '13/04',
        state,
        'Comprovar o serviço adicional',
        'Exigir ordem e horário próprios para F1.3. Os ' + money(move.billed) + ' ficam fora da disputa.',
        'E1',
      );
    if (!start.receipt)
      add(
        'Operações',
        '13/04',
        state,
        'Localizar o recibo do vazio',
        'Vincular a devolução a CX-01 antes de calcular a diária de ' + money(empty.billed) + '.',
        'E1',
      );
    add(
      'Compras',
      '10/04',
      'Concluído',
      'Conferir o contrato',
      'C1 cobre a rota e o equipamento. O frete excede a tarifa em ' +
        money(freight.delta) +
        ' ao câmbio contratado.',
      'C1',
    );
  }

  if (r.recognized && !r.applied) {
    add(
      'Financeiro',
      '17/04',
      'Aguardando',
      'Verificar o abatimento',
      'Confirmar um único uso de NC-17 por ' + money(r.recognized) + ' na próxima fatura antes da baixa.',
      'NC-17',
    );
  }
  if (r.escalated) {
    if (!r.recognized)
      add(
        'Compras',
        '20/04',
        'Pendente',
        'Reexaminar o frete recusado',
        'Solicitar o aditivo vigente na data do embarque. Manter ' +
          money(freight.delta) +
          ' em aberto até decisão formal.',
        'R1',
      );
    add(
      'Importação',
      '20/04',
      'Pendente',
      'Reexaminar a diária recusada',
      'Confrontar a contagem do fornecedor com E1.a e E1.b. Manter ' +
        money(terminal.delta) +
        ' em aberto até decisão formal.',
      'R1',
    );
  }
  if (r.applied) {
    add(
      'Financeiro',
      '17/04',
      'Concluído',
      'Conciliar a nota de crédito',
      'F2 registra um único abatimento de ' +
        money(r.applied) +
        ' por NC-17. Saldo a pagar de ' +
        money(r.balance) +
        '.',
      'F2',
    );
    add(
      'Compras',
      '17/04',
      'Concluído',
      'Registrar recomendação',
      'No próximo embarque, conferir a tarifa e os dias livres de C1 antes de liberar a fatura.',
      'C1',
    );
  }
  if (answered) {
    add(
      'Logística',
      '13/04',
      'Concluído',
      'Validar os comprovantes',
      'A OS-02 comprova M02. O recibo de 08/04 confirma uma diária fora do terminal. Manter F1.3 e F1.5.',
      'E1',
    );
  }
  if (sent)
    add(
      'Controladoria',
      '10/04',
      'Concluído',
      'Delimitar a autorização',
      'Aprovação simulada de ' + amount + ' em D1 para F1.1 e F1.4. Acordos e pagamentos excluídos.',
      'D1',
    );

  const records = [];
  const record = (id, system, collected, key, usage, version = 'v1') =>
    records.push({ id, system, version, collected, key, usage });
  const missing = [!start.extra && 'OS-02', !start.receipt && 'recibo'].filter(Boolean).join(' e ');
  record(
    'F1',
    'ERP financeiro',
    '10/04 08:10',
    'F1 · BL-01',
    'Cinco cobranças e pagamento de ' + money(r.invoice) + ' em 09/04.',
  );
  record(
    'C1',
    'Contratos',
    '10/04 08:20',
    'C1 · 40’ HC',
    'Tarifas, câmbio e dias livres vigentes de 01/01 a 30/06.',
  );
  record(
    'E1',
    'Terminal',
    answered ? '13/04 09:25' : '10/04 08:35',
    'BL-01 · CX-01',
    answered
      ? 'v1 de 10/04 08:35. ' +
          (missing ? 'R1 completou o extrato com ' + missing + '.' : 'R1 confirmou os eventos sem alteração.')
      : 'Entrada e retirada confirmadas. ' + (missing ? 'Sem ' + missing + '.' : 'OS-02 e recibo presentes.'),
    answered ? 'v2' : 'v1',
  );
  if (sent)
    record(
      'D1',
      'Protocolo',
      '10/04 10:15',
      'D1 · F1',
      'Canal validado. Pedido único de ' + money(r.disputed) + ' por F1.1 e F1.4.',
    );
  if (answered)
    record(
      'R1',
      'Fornecedor',
      '13/04 09:20',
      'R1 · D1',
      money(r.recognized) + ' em crédito e ' + money(r.escalated) + ' em revisão humana.',
    );
  if (r.recognized)
    record(
      'NC-17',
      'Fornecedor',
      '13/04 09:32',
      'NC-17 · R1',
      'Nota de ' + money(r.recognized) + ' para compensação em fatura posterior.',
    );
  if (r.applied)
    record(
      'F2',
      'ERP financeiro',
      '17/04 11:05',
      'F2 · NC-17',
      'Bruto de ' + money(r.f2) + ' menos ' + money(r.applied) + '. Saldo de ' + money(r.balance) + '.',
    );
  return { tasks, records };
}
