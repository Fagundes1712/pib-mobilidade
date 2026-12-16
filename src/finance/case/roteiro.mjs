/** Roteiros de conferência. Cada referência ilustra uma linha do caso fictício EX-01. */
export function planFor(focus = 'servico', scope = 'embarque') {
  const scopes = { embarque: 'Um embarque', rota: 'Uma rota', periodo: 'Um período' };
  const plans = {
    tarifa: {
      focus: 'Tarifa de frete',
      owner: 'Compras',
      line: 0,
      goal: 'Separar o efeito da tarifa do efeito do câmbio.',
      documents: ['Cotação aceita e aditivos', 'Regra de conversão cambial'],
      decision: 'Se nenhum aditivo cobrir a diferença, peça a memória de cálculo ao fornecedor.',
      caseRef:
        'EX-01 · F1.1 · US$ 2.520 faturados menos US$ 2.400 contratados dão R$ 600 de diferença a R$ 5,00 por dólar.',
      embarque: {
        source: 'Fatura e conhecimento de embarque',
        checks: [
          'Confirme a rota, o equipamento e a quantidade de contêineres.',
          'Compare a tarifa unitária na mesma moeda e vigência.',
          'Aplique o câmbio contratado e confira a conversão da fatura.',
        ],
        deliverable: 'Memória de cálculo com tarifa, câmbio e diferença em reais.',
      },
      rota: {
        source: 'Faturas por origem e destino',
        checks: [
          'Agrupe embarques do mesmo trecho, equipamento e modalidade.',
          'Separe os contratos por prestador e vigência.',
          'Recalcule cada frete e ordene as diferenças por contêiner.',
        ],
        deliverable: 'Comparativo do trecho por prestador, tarifa e custo unitário.',
      },
      periodo: {
        source: 'Faturas e créditos do período',
        checks: [
          'Delimite o período pela data de referência do contrato.',
          'Aplique a tabela vigente antes e depois de cada reajuste.',
          'Separe desvios de tarifa, câmbio e correções já conciliadas.',
        ],
        deliverable: 'Mapa de desvios por vigência com o saldo ainda em análise.',
      },
    },
    servico: {
      focus: 'Serviço repetido',
      owner: 'Logística',
      line: 2,
      goal: 'Verificar se cada cobrança corresponde a um serviço distinto.',
      documents: ['Ordens de serviço autorizadas', 'Eventos do terminal com data e hora'],
      decision: 'Se faltar um segundo registro, peça a comprovação antes de alegar duplicidade.',
      caseRef:
        'EX-01 · F1.3 · Se a OS-02 e o registro M02 comprovarem o segundo serviço, R$ 920 saem da revisão.',
      embarque: {
        source: 'Fatura detalhada do embarque',
        checks: [
          'Reúna as linhas do mesmo contêiner, prestador e serviço.',
          'Vincule cada linha à ordem e ao horário da movimentação.',
          'Confira se duas cobranças usam o mesmo registro do terminal.',
        ],
        deliverable: 'Quadro por cobrança com a ordem vinculada e as provas que faltam.',
      },
      rota: {
        source: 'Faturas e viagens da rota',
        checks: [
          'Agrupe os serviços por trecho, terminal e prestador.',
          'Separe viagens distintas do mesmo contêiner.',
          'Cruze as ordens com as faturas para localizar registros reutilizados.',
        ],
        deliverable: 'Relação de viagens com ordens repetidas ou serviços sem prova.',
      },
      periodo: {
        source: 'Faturas, estornos e reemissões',
        checks: [
          'Defina o intervalo pela data de execução de cada serviço.',
          'Cruze os números das ordens entre faturas de meses vizinhos.',
          'Desconte estornos vinculados antes de somar valores em revisão.',
        ],
        deliverable: 'Lista de repetições por prestador, líquida de estornos confirmados.',
      },
    },
    diarias: {
      focus: 'Sobre-estadia',
      owner: 'Importação',
      line: 3,
      goal: 'Separar os dias livres dos dias cobrados dentro e fora do terminal.',
      documents: ['Contrato e tabela de diárias', 'Registros de entrada, retirada e devolução'],
      decision: 'Com as datas confirmadas, peça a revisão das diárias que excedem a regra aplicável.',
      caseRef: 'EX-01 · F1.4 · De 01/04 a 04/04 são três dias. Com dois livres, cabe uma diária de R$ 350.',
      embarque: {
        source: 'Demonstrativo de diárias do armador',
        checks: [
          'Localize o início e o fim de cada prazo no contrato.',
          'Conte os dias por intervalo e confira suspensões documentadas.',
          'Aplique as franquias e tarifas, sem contar a retirada duas vezes.',
        ],
        deliverable: 'Calendário por contêiner com diárias previstas e faturadas.',
      },
      rota: {
        source: 'Demonstrativos por terminal',
        checks: [
          'Separe os embarques por terminal, armador e tipo de equipamento.',
          'Aplique o prazo livre de cada contrato ao trecho correspondente.',
          'Compare os dias excedentes por contêiner com as diárias faturadas.',
        ],
        deliverable: 'Comparativo de diárias por terminal e etapa da viagem.',
      },
      periodo: {
        source: 'Faturas de diárias por competência',
        checks: [
          'Identifique contêineres que atravessaram a virada do mês.',
          'Reconstrua a estadia completa antes de distribuir os dias por mês.',
          'Procure datas faturadas em duas competências para o mesmo evento.',
        ],
        deliverable: 'Conferência mensal com dias sobrepostos e valor por ocorrência.',
      },
    },
    documentos: {
      focus: 'Documento ausente',
      owner: 'Operações',
      line: 4,
      goal: 'Isolar o valor que depende de um comprovante ainda ausente.',
      documents: ['Conhecimento de embarque', 'Recibos de retirada e devolução'],
      decision: 'Mantenha a linha fora do cálculo até vincular o comprovante ao evento correto.',
      caseRef:
        'EX-01 · F1.5 · Sem o recibo E1.c, R$ 250 ficam fora da comparação. Quatro linhas seguem na comparação.',
      embarque: {
        source: 'Fatura com a linha questionada',
        checks: [
          'Cruze viagem, contêiner e número da fatura.',
          'Identifique qual data falta para concluir a contagem.',
          'Peça ao responsável o recibo com local, data e contêiner.',
        ],
        deliverable: 'Pedido de comprovante com referência do evento e valor pendente.',
      },
      rota: {
        source: 'Relação de embarques e terminais',
        checks: [
          'Associe cada trecho ao terminal que registrou o evento.',
          'Cruze os recibos por viagem e contêiner, sem reutilizar documentos.',
          'Agrupe os comprovantes ausentes por terminal responsável.',
        ],
        deliverable: 'Lista de documentos faltantes e valores pendentes por terminal.',
      },
      periodo: {
        source: 'Registro de pendências do período',
        checks: [
          'Separe as pendências anteriores das abertas no intervalo.',
          'Vincule cada recibo recebido à linha de cobrança correspondente.',
          'Recalcule as linhas comprovadas e ordene as demais por antiguidade.',
        ],
        deliverable: 'Saldo de pendências com data de abertura e responsável pela prova.',
      },
    },
  };
  if (!Object.hasOwn(plans, focus) || !Object.hasOwn(scopes, scope)) {
    throw new RangeError('Escolha uma prioridade e um escopo válidos.');
  }
  const plan = plans[focus];
  const selected = plan[scope];
  return {
    focus: plan.focus,
    scope: scopes[scope],
    owner: plan.owner,
    goal: plan.goal,
    documents: [selected.source, ...plan.documents],
    checks: selected.checks,
    decision: plan.decision,
    deliverable: selected.deliverable,
    caseRef: plan.caseRef,
    line: plan.line,
  };
}
