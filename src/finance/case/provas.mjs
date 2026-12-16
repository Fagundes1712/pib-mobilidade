// Extratos fictícios do caso EX-01. O documento de origem permanece intacto em cada etapa.
export function proofs(r) {
  const reais = (value) => 'R$ ' + value.toLocaleString('pt-BR');
  const documents = [
    {
      id: 'F1',
      title: 'Fatura de importação',
      type: 'Fatura',
      date: '08 abr 2026',
      description: 'EX-01 · Xangai → Santos · BL-01 · Contêiner CX-01 de 40’ HC.',
      columns: ['Cobrança', 'Base faturada', 'Valor'],
      rows: [
        ['F1.1 · Frete marítimo', 'US$ 2.520 × R$ 5,00', 'R$ 12.600'],
        ['F1.2 · Movimentação 01', '1 × R$ 920', 'R$ 920'],
        ['F1.3 · Movimentação 02', '1 × R$ 920', 'R$ 920'],
        ['F1.4 · Demurrage', '2 diárias × R$ 350', 'R$ 700'],
        ['F1.5 · Detention', '1 diária × R$ 250', 'R$ 250'],
      ],
      note: 'Total pago em 09/04/2026 · R$ 15.390. A conferência começou em 10/04, após o pagamento.',
    },
    {
      id: 'C1',
      title: 'Tabela contratual',
      type: 'Contrato',
      date: '01 jan a 30 jun 2026',
      description:
        'Tarifas para a rota Xangai → Santos, por contêiner de 40’ HC. Câmbio de R$ 5,00 por dólar.',
      columns: ['Cláusula', 'Condição', 'Tarifa'],
      rows: [
        ['§1 · Frete marítimo', 'Por contêiner', 'US$ 2.400'],
        ['§2 · Movimentação', 'Por serviço autorizado e registrado', 'R$ 920'],
        ['§3 · Demurrage', 'Após 2 dias livres no terminal', 'R$ 350 por dia'],
        ['§4 · Detention', 'Após 3 dias livres fora do terminal', 'R$ 250 por dia'],
      ],
      note: 'A contagem usa dias corridos. Inclui o dia inicial e exclui o final de cada período. O dia da retirada conta apenas fora do terminal.',
    },
    {
      id: 'E1',
      title: 'Eventos do contêiner',
      type: 'Registros operacionais',
      date: r.stage >= 2 ? '13 abr 2026' : '10 abr 2026',
      description:
        'Extrato de CX-01 no porto de Santos. O conhecimento BL-01 vincula os eventos à fatura F1.',
      columns: ['Evento', 'Data', 'Comprovante'],
      rows: [
        ['E1.a · Entrada', '01/04 · 09h20', 'Movimentação M01'],
        ...(r.extra ? [['E1.d · Novo serviço', '02/04 · 14h10', 'M02 autorizada pela OS-02']] : []),
        ['E1.b · Retirada', '04/04', 'Saída do terminal'],
        [
          'E1.c · Devolução',
          r.receipt ? '08/04' : 'Pendente',
          r.receipt ? 'Recibo do contêiner vazio' : 'Sem recibo',
        ],
      ],
      note: [
        r.extra
          ? 'M01 e M02 comprovam serviços distintos.'
          : 'M01 sustenta apenas F1.2. Falta comprovar F1.3.',
        r.receipt
          ? 'São 3 dias no terminal e 4 fora dele.'
          : 'Sem a data de devolução, os R$ 250 de F1.5 ficam fora da comparação.',
      ].join(' '),
    },
  ];

  if (r.stage >= 1)
    documents.push({
      id: 'D1',
      title: 'Contestação de cobrança',
      type: 'Protocolo',
      date: '10 abr 2026',
      description:
        'Solicitamos a revisão de dois itens da fatura F1, vinculada a BL-01. O pedido de crédito totaliza R$ 950.',
      columns: ['Item', 'Memória de cálculo', 'Contestado'],
      rows: [
        ['F1.1 · C1 §1', '(US$ 2.520 − US$ 2.400) × R$ 5,00', 'R$ 600'],
        ['F1.4 · C1 §3', '2 diárias cobradas − 1 devida', 'R$ 350'],
      ],
      note: 'O pedido inclui apenas tarifa de frete e diária no terminal. Eventuais solicitações de comprovantes para F1.3 e F1.5 ficam fora da contestação.',
    });

  if (r.stage >= 2)
    documents.push({
      id: 'R1',
      title: 'Resposta do fornecedor',
      type: 'Parecer sobre D1',
      date: '13 abr 2026',
      description:
        'A OS-02 confirma a segunda movimentação. O recibo de 08/04 confirma uma diária fora do terminal. O parecer cobre os dois itens de D1.',
      columns: ['Item', 'Parecer', 'Crédito'],
      rows: [
        [
          'F1.1 · Frete',
          r.outcome === 'rejected'
            ? 'Recusado. Fornecedor menciona aditivo sem anexá-lo.'
            : 'Aceito. Tarifa de C1 confirmada.',
          r.outcome === 'rejected' ? 'R$ 0' : 'R$ 600',
        ],
        [
          'F1.4 · Demurrage',
          r.outcome === 'accepted'
            ? 'Aceito. Retirada excluída da contagem.'
            : 'Recusado. Fornecedor incluiu a retirada no período.',
          r.outcome === 'accepted' ? 'R$ 350' : 'R$ 0',
        ],
      ],
      note: r.escalated
        ? 'Crédito reconhecido de ' +
          reais(r.recognized) +
          '. A equipe responsável deve revisar a recusa de ' +
          reais(r.escalated) +
          ' antes de encerrar o caso.'
        : 'O fornecedor reconheceu os R$ 950 e emitiu a nota de crédito NC-17. A nota, por si só, não comprova o abatimento.',
    });

  if (r.recognized > 0)
    documents.push({
      id: 'NC-17',
      title: 'Nota de crédito',
      type: 'Crédito do fornecedor',
      date: '13 abr 2026',
      description:
        'Crédito de ' + reais(r.recognized) + ' sobre a fatura F1, conforme a resposta R1 ao protocolo D1.',
      columns: ['Origem', 'Ajuste', 'Crédito'],
      rows: [
        ['F1.1 · Frete', 'US$ 120 × R$ 5,00', 'R$ 600'],
        ...(r.outcome === 'accepted' ? [['F1.4 · Demurrage', '1 diária × R$ 350', 'R$ 350']] : []),
      ],
      note: 'Utilização por abatimento em fatura posterior. A nota não prevê depósito em conta.',
    });

  if (r.applied > 0)
    documents.push({
      id: 'F2',
      title: 'Conciliação do abatimento',
      type: 'Fatura posterior',
      date: '17 abr 2026',
      description:
        'A fatura F2 registra o uso da nota NC-17. O crédito aplicado coincide com o valor reconhecido em R1.',
      columns: ['Lançamento', 'Referência', 'Valor'],
      rows: [
        ['Valor bruto', 'F2', reais(r.f2)],
        ['Abatimento', 'NC-17', '− ' + reais(r.applied)],
        ['Saldo a pagar', 'F2 após abatimento', reais(r.balance)],
      ],
      note:
        'Crédito conciliado de ' +
        reais(r.applied) +
        ' em 17/04. O abatimento reduziu o valor a pagar. Não houve entrada de dinheiro em conta.',
    });
  return documents;
}
