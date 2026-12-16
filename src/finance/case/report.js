import { proofs } from './provas.mjs';
import { dataQuality } from './criterios.mjs';
import {
  cash,
  pct,
  icon,
  btn,
  arrow,
  printIcon,
  long,
  phases,
  dates,
  s,
  base,
  documentTable,
  hero,
} from './state.js';
import {
  gateInfo,
  blocked,
  decision,
  draft,
  conclusion,
  nextAction,
  statusText,
  progressData,
  explanation,
} from './decisions.js';
import { currentDesk, chronology, worklist, tasksBlock } from './desk.js';
import { billingTable, head } from './screens.js';
import { archiveData, totalsQ, shortDay, bars } from './route.js';

function breakdown(r) {
  const initial = base();
  const layers = [
    ['Abatimento conciliado', r.applied, '#05635e'],
    ['Crédito a aplicar', r.recognized - r.applied, '#31888b'],
    ['Serviço comprovado', initial.review - r.review, '#8199ad'],
    ['Valor em análise', r.open, '#f6b516'],
  ].filter((x) => x[1] > 0);
  return `<div class="breakdown"><div class="between"><h3>Destino das diferenças iniciais</h3><b>${cash(initial.review)}</b></div>
 <div class="bar" aria-hidden="true">${layers.map(([_, n, c]) => `<svg width="${(n / initial.review) * 100}%" height="100%"><rect width="100%" height="100%" fill="${c}"/></svg>`).join('')}</div>
 <div class="key">${layers.map(([title, n, c]) => `<span><svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="3" fill="${c}"/></svg>${title}<b>${cash(n)}</b></span>`).join('')}</div></div>`;
}
function totals(r) {
  return `<dl class="ledger">${[
    ['Fatura paga · F1', cash(r.invoice)],
    ['Fora da comparação', cash(r.pending)],
    ['Base documental', cash(r.expected)],
    ['Diferença apurada em F1', cash(r.review)],
    ['Contestado · D1', cash(r.disputed)],
    ['Crédito reconhecido', cash(r.recognized)],
    ['Abatimento conciliado', cash(r.applied)],
    ['Reembolso em conta', 'R$ 0'],
    ['Diferença em aberto', cash(r.open)],
    ['Crédito ainda não usado', cash(r.recognized - r.applied)],
  ]
    .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)
    .join('')}</dl>`;
}
function trail(r) {
  return `<div class="trail">${progressData(r)
    .map(([date, a, b]) => `<div><time>${date}</time><b>${a}</b><span>${b}</span></div>`)
    .join('')}</div>`;
}
function report(r) {
  return (
    hero(r, true) +
    head('Relatório da auditoria', btn('print', printIcon + 'Imprimir / PDF', 'ghost')) +
    `<div class="duo rep"><section class="panel reportmain"><div class="between"><h3>${statusText(r)}</h3><span class="ref">EX-01</span></div>
 <p>${conclusion(r)} ${explanation(r)}</p>${breakdown(r)}
 <h3>Histórico do caso</h3>${trail(r)}
 <div class="resolution">${icon('clipboard-check', 20)}<p><b>Próxima ação</b> &nbsp;${nextAction(r)}</p></div></section>
 <aside class="panel reportside"><h3>Conferência financeira</h3>${totals(r)}<p>Os valores mostram o mesmo caso em etapas distintas. O saldo em aberto exclui o crédito reconhecido.</p>
 ${btn('doc:F1', icon('files', 18) + 'Consultar documentos', 'ghost wide')}
 ${btn('export', icon('download', 18) + 'Exportar relatório', 'gold wide')}</aside></div>
 ${comparisonBlock(r)}${tasksBlock(r)}<div class="tail">${btn('view:1', icon('arrow-left', 17) + 'Voltar à execução', 'quiet')}<span>Fatura e documentos fictícios</span></div>`
  );
}
function printReport(r) {
  function sheet(n, html) {
    return `<article class="sheet"><div class="letterhead"><b class="brand">Bordak</b><span>Auditoria de fretes &nbsp; / &nbsp; EX-01</span><span>${dates[r.stage]}</span></div>${html}
 <div class="folio"><span>Simulação com dados fictícios &nbsp;·&nbsp; Uso ilustrativo</span><span>EX-01 &nbsp; / &nbsp; 0${n} de 06</span></div></article>`;
  }
  const first = base();
  const p1 = sheet(
    1,
    hero(r, true).replace('<h1>', '<div class="print-route">').replace('</h1>', '</div>') +
      `<h2>Resumo executivo</h2><div class="printlead"><div><span>${statusText(r)}</span><b>${cash(r.applied)}</b>Crédito conciliado</div><p>${conclusion(r)}</p></div>${breakdown(r)}
 <h3>Fatura original e resultado</h3>${totals(r)}
 <p class="fine">F1 foi paga em 09/04/2026. ${explanation(r)} Os valores de cada etapa não se somam. Somente o lançamento em F2 comprova o abatimento. ${r.pending ? 'A devolução sem recibo exclui R$ 250 da comparação.' : ''}</p>
 <h3>Histórico de execução</h3>${trail(r)}
 <div class="resolution">${icon('clipboard-check', 18)}<p><b>Próxima ação</b> &nbsp;${nextAction(r)}</p></div>`,
  );
  const p2 = sheet(
    2,
    `<h2>Conferência por cobrança</h2><p class="fine">F1 &nbsp;·&nbsp; BL-01 &nbsp;·&nbsp; CX-01, 40’ HC &nbsp;·&nbsp; C1 em vigor de 01/01 a 30/06/2026 &nbsp;·&nbsp; US$ 1 = R$ 5,00</p>
 ${billingTable(r, false)}<div class="printtotal">Base comparável &nbsp; ${cash(r.invoice - r.pending)} &nbsp; − &nbsp; ${cash(r.expected)} &nbsp; = &nbsp; ${cash(r.review)}</div>
 <p class="fine">${r.pending ? 'Sem o recibo de devolução, R$ 250 estão fora da base comparável. ' : ''}A base documental inclui apenas valores amparados pelas provas disponíveis. Zero comprovado não significa serviço indevido. F1 preserva a cobrança original.</p>
 <h3>Regras e evidências</h3>${r.rows
   .map((x, i) => {
     const d = decision(r, i);
     return `<div class="printitem"><div class="between"><b>${x.ref} &nbsp; ${long[i]}</b><em>${d.clause} &nbsp;·&nbsp; ${d.ref} &nbsp;·&nbsp; ${d.state}</em></div>
  <p>${d.rule} ${d.proof}</p><strong>${d.formula}</strong></div>`;
   })
   .join('')}
 <p class="fine">Regra do exemplo para os prazos de C1 §§3 e 4 &nbsp;·&nbsp; Dias corridos, incluindo a entrada e excluindo a data final de cada intervalo. A retirada pertence apenas à etapa fora do terminal.</p>`,
  );
  const p3 = sheet(
    3,
    `<h2>${r.stage >= 2 ? 'Do parecer à baixa' : 'Plano de resolução'}</h2>
 <p class="fine">Na primeira comparação entraram ${first.covered} de 5 itens. Havia prova suficiente para ${dataQuality(first).reliable}. ${!s.extra ? 'A segunda movimentação aguardava prova.' : 'A ordem OS-02 já constava do primeiro exame.'} ${!s.receipt ? 'Faltava o recibo de devolução.' : ''}</p>
 <h3>${r.stage ? 'Contestação · D1' : 'Minuta para revisão'} &nbsp;·&nbsp; R$ 950</h3>
 <div class="printdraft">${draft()
   .split('\n\n')
   .slice(1, -1)
   .map((t) => '<p>' + t + '</p>')
   .join('')}</div>
 <h3>${r.stage >= 2 ? 'Resposta de 13/04 · R1' : 'Provas a verificar no retorno'}</h3>
 ${r.stage >= 2 ? documentTable(proofs(r).find((x) => x.id === 'R1')) : `<p>Comparar o parecer com o contrato vigente e confirmar o valor aprovado por item. ${r.extra ? 'A OS-02 sustenta os dois serviços em conjunto com M01.' : 'Obter a ordem de movimentação e o registro de execução para distinguir um serviço de uma duplicidade.'} Qualquer recusa fica com o responsável interno.</p>`}
 ${r.stage >= 2 ? '<p class="fine">A ordem OS-02 confirma M02 em 02/04 às 14h10. O recibo E1.c registra a devolução do vazio em 08/04. Os dois itens são mantidos sem ajuste.</p>' : ''}
 <h3>${r.applied ? 'Conciliação · NC-17 e F2' : 'Controle de encerramento'}</h3>
 ${r.applied ? documentTable(proofs(r).find((x) => x.id === 'F2')) : '<p>' + nextAction(r) + '</p>'}
 <div class="resolution">${icon('shield-check', 17)}<p><b>${r.escalated ? 'Pendência de ' + cash(r.escalated) : 'Critério de baixa'}</b> &nbsp;${r.escalated ? 'Preservar o parecer e encaminhar cada item recusado para revisão humana.' : 'A resposta isolada não comprova o benefício. Verificar a referência da nota e o lançamento da fatura posterior antes de encerrar.'}</p></div>
 <p class="fine">Referências disponíveis &nbsp;·&nbsp; ${proofs(r)
   .map((x) => x.id)
   .join(' &nbsp; / &nbsp; ')}. Nenhuma mensagem, integração ou transação financeira foi realizada.</p>`,
  );
  return p1 + p2 + p3 + extraSheets(r, sheet);
}
function csv(r) {
  const data = [
    [
      'ID',
      'Cobrança',
      'Cobrado BRL',
      'Base documental BRL',
      'Diferença BRL',
      'Sem prova de prazo BRL',
      'Status',
      'Origem',
      'Regra',
      'Memória',
      'Equipe',
      'Próxima ação',
    ],
    ...r.rows.map((x, i) => {
      const d = decision(r, i);
      return [
        x.ref,
        long[i],
        x.billed,
        x.expected ?? '',
        x.delta ?? '',
        x.delta === null ? x.billed : 0,
        d.state,
        d.ref,
        d.clause,
        d.formula,
        d.owner,
        d.next,
      ];
    }),
    [],
    ['Momento', 'Valor em BRL'],
    ['F1', r.invoice],
    ['Base comparável', r.invoice - r.pending],
    ['Base documental', r.expected],
    ['Em revisão inicial', base().review],
    ['Contestado', r.disputed],
    ['Reconhecido', r.recognized],
    ['Abatido', r.applied],
    ['Em aberto', r.open],
    ['Fora da comparação', r.pending],
    ['Reembolso', 0],
    ...(r.applied
      ? [
          ['F2 bruta', r.f2],
          ['Saldo de F2', r.balance],
        ]
      : []),
    [],
    ['EX-01 · Dados fictícios', phases[r.stage]],
  ];
  return (
    '\ufeff' +
    data.map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(';')).join('\r\n')
  );
}
function planText(p) {
  return [
    'Bordak · Roteiro de diagnóstico',
    p.focus + ' · ' + p.scope,
    'Equipe · ' + p.owner,
    p.goal,
    '',
    'Documentos',
    ...p.documents.map((x) => '[ ] ' + x),
    '',
    'Conferência',
    ...p.checks.map((x) => '[ ] ' + x),
    '',
    'Critério de decisão',
    p.decision,
    '',
    'Entrega',
    p.deliverable,
    '',
    'Exemplo fictício',
    p.caseRef,
  ].join('\r\n');
}

function comparative(r) {
  const first = base(),
    q = dataQuality(r),
    q0 = dataQuality(first);
  const rows = [
    ['Itens com prova suficiente', q0.reliable + ' de 5', q.reliable + ' de 5'],
    ['Cobertura por valor', pct(q0.value, first.invoice), pct(q.value, r.invoice)],
    ['Base documental', cash(first.expected), cash(r.expected)],
    ['Aguardando ordem de serviço', cash(q0.unproven), cash(q.unproven)],
    ['Fora do cálculo por falta de recibo', cash(first.pending), cash(r.pending)],
    ['Em análise, sem crédito reconhecido', cash(first.open), cash(r.open)],
    ['Crédito pendente de uso', cash(0), cash(r.recognized - r.applied)],
    ['Abatimento verificado', cash(0), cash(r.applied)],
  ];
  return documentTable({ columns: ['Indicador', '10/04 · Início', phases[r.stage]], rows });
}
function comparisonBlock(r) {
  return `<section class="panel compblock"><div class="paneltop"><h2>O que mudou na conferência</h2>${btn('origin', 'Fontes ' + icon('files', 17), 'quiet')}</div>
 <div class="compgrid"><div>${comparative(r)}</div><div class="insight">
 <b>Impacto sobre F1</b><strong>${cash(r.invoice - r.applied)}</strong><p>Custo após abatimentos verificados, com F1 já paga. ${r.applied ? pct(r.applied, r.invoice) + ' do valor original foi compensado em F2.' : 'Sem abatimento confirmado até esta etapa.'}</p>
 <p>${explanation(r) || 'Só o registro na fatura posterior reduz o custo líquido. Um parecer favorável do fornecedor, isoladamente, não gera baixa.'}</p>
 ${btn('view:3', 'Consultar o trimestre anterior ' + arrow, 'link')}</div></div></section>`;
}
function extraSheets(r, sheet) {
  const q = dataQuality(r),
    c = currentDesk(r);
  const p4 = sheet(
    4,
    `<h2>Qualidade e origem dos dados</h2>
 <p class="fine">Valores na etapa de ${phases[r.stage].toLowerCase()} · Abril de 2026 · Horário de Santos</p>
 <h3>${q.reliable} de 5 itens com prova suficiente</h3>
 <p>Há suporte documental para avaliar ${cash(q.value)} de ${cash(r.invoice)} faturados (${pct(q.value, r.invoice)}). ${q.missing ? 'Falta comprovar ' + q.refs.join(' e ') + ', no total de ' + cash(q.missing) + '.' : 'As cinco cobranças já podem ser avaliadas.'} A cobertura mede o valor que pode ser verificado, inclusive quando há divergência.</p>
 <h3>Calendário do contêiner</h3>${chronology(r)}
 <h3>Registros de origem</h3>
 <div class="paperdocs">${c.records.map((x) => `<div><div><b>${x.id} · ${x.version}</b><span>${x.collected}</span></div><div><b>${x.system} &nbsp;·&nbsp; ${x.key}</b><p>${x.usage}</p></div></div>`).join('')}</div>
 <div class="resolution">${icon('file-search', 18)}<p>${explanation(r) || 'Para confirmar um segundo serviço, exija ordem específica e registro de execução. Sem a data de devolução, exclua a última diária da comparação.'}</p></div>`,
  );
  const p5 = sheet(
    5,
    `<h2>Controle de execução</h2>
 <p class="fine">Prazos de acompanhamento definidos para o exemplo. As datas das ações concluídas registram sua execução.</p>
 <h3>Responsáveis e critérios de conclusão</h3>${worklist(r, true)}
 <h3>Do diagnóstico à posição atual</h3>${comparative(r)}
 <div class="resolution ${blocked(r) ? 'hold' : ''}">${icon('shield-check', 18)}<p><b>${statusText(r)}</b> &nbsp;${gateInfo(r)?.note || nextAction(r)}</p></div>
 <p class="fine">O mandato fictício cobre apenas a contestação operacional. Acordos, alteração de contrato, quitação e pagamentos exigem autorização específica. Os indicadores acima descrevem o mesmo processo e não devem ser somados.</p>`,
  );
  const p6 = sheet(
    6,
    `<h2>Histórico da rota</h2>
 <p class="fine">Xangai → Santos &nbsp;·&nbsp; Jan a mar de 2026 &nbsp;·&nbsp; Amostra fictícia independente do EX-01 de abril</p>
 <div class="printlead qlead"><div><span>6 de 12 faturas ajustadas</span><b>${cash(totalsQ.applied)}</b>Abatimentos conciliados</div><p>Dos ${cash(totalsQ.billed)} pagos, o custo após créditos foi de ${cash(totalsQ.expected)}. A tarifa de frete explica ${pct(totalsQ.byType[0].amount, totalsQ.applied)} do valor abatido.</p></div>
 <div class="between"><h3>Abatimentos por mês</h3><div class="legend"><span>Frete</span><span>Diária</span></div></div>${bars()}
 <h3>Conciliação por embarque</h3>
 <table class="histprint"><thead><tr><th>Fatura</th><th>Paga em</th><th>Pago</th><th>Devido</th><th>Abatido</th><th>Baixa</th></tr></thead><tbody>${archiveData.map((x) => `<tr><td>${x.invoiceId}</td><td>${shortDay(x.paid)}</td><td>${cash(x.invoice)}</td><td>${cash(x.expected)}</td><td>${cash(x.applied)}</td><td>${x.offsetId || 'Conforme'}</td></tr>`).join('')}</tbody>
 <tfoot><tr><th colspan="2">Trimestre</th><th>${cash(totalsQ.billed)}</th><th>${cash(totalsQ.expected)}</th><th>${cash(totalsQ.applied)}</th><th></th></tr></tfoot></table>
 <div class="resolution">${icon('route', 18)}<p><b>Prevenção</b> &nbsp;Compras deve verificar a tarifa de US$ 2.400 antes do pagamento. Importação deve validar os dois dias livres no terminal. Frete e diária geraram, respectivamente, R$ 2.200 e R$ 1.050 em abatimentos.</p></div>
 <p class="fine">Os percentuais mensais usam o valor pago em cada mês. FH-09 reúne duas das sete ocorrências em seis faturas. As 60 rubricas, incluindo 15 zeradas, estão no CSV histórico. Esta amostra não permite projetar ganhos futuros.</p>`,
  );
  return p4 + p5 + p6;
}

export { report, printReport, csv, planText };
