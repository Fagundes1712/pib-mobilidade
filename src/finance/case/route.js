import { proofs } from './provas.mjs';
import { historyTotals } from './criterios.mjs';
import { historyCases } from './historico.mjs';
import {
  cash,
  pct,
  icon,
  btn,
  arrow,
  phases,
  dates,
  drop,
  s,
  base,
  kpi,
} from './state.js';
import { decision, gateInfo, nextAction, statusText, progressData } from './decisions.js';
import { currentDesk } from './desk.js';

const archiveData = historyCases();
const months = ['Trimestre', 'Janeiro', 'Fevereiro', 'Março'];
const totalsQ = historyTotals(archiveData);
const monthsQ = months.slice(1).map((_, i) => historyTotals(archiveData.filter((x) => x.month === i + 1)));
const shortDay = (d) => d.slice(-2) + '/' + d.slice(5, 7);
const filterNames = ['Todos', 'Com ajuste', 'Sem ajuste', 'Frete', 'Diária'];
const selectCases = () =>
  archiveData.filter(
    (x) =>
      (!s.month || x.month === s.month) &&
      [true, x.applied > 0, x.applied === 0, x.rows[0].delta > 0, x.rows[3].delta > 0][s.filter],
  );
function bars() {
  const peak = Math.max(...monthsQ.map((m) => m.applied));
  return `<div class="barchart">${monthsQ
    .map(
      (x, i) => `<div>
 <div class="xlabel"><b>${months[i + 1]}</b><span>${x.affected} de ${x.count} faturas</span></div>
 <div class="band"><svg width="100%" height="22" aria-hidden="true"><rect width="${(x.byType[0].amount / peak) * 100}%" height="100%" fill="#076962"/><rect x="${(x.byType[0].amount / peak) * 100}%" width="${(x.byType[3].amount / peak) * 100}%" height="100%" fill="#ffbd19"/></svg></div>
 <div class="xlabel"><b>${cash(x.applied)}</b><span>${pct(x.applied, x.billed)} do pago</span></div>
 <span class="sr">Frete ${cash(x.byType[0].amount)}, diária ${cash(x.byType[3].amount)}</span>
 </div>`,
    )
    .join('')}</div>`;
}
function routeHead() {
  const q = totalsQ,
    f = q.byType[0];
  return `<div class="hero routehead"><div class="sea compact"><div><h1>Histórico da rota</h1>
 <div class="flight"><span>${icon('ship', 17)} Xangai → Santos</span><span>${icon('calendar-days', 17)} Jan – mar 2026</span></div></div></div>
 <div class="metrics"><div class="kpi"><div><span>Com ajuste</span><b>${q.affected} de ${q.count} faturas</b></div></div>${kpi('Valor pago', q.billed)}${kpi('Custo após créditos', q.expected)}${kpi('Total abatido', q.applied, '', 'good')}</div></div>
 <div class="duo chartarea"><section class="panel"><div class="paneltop"><h2>Abatimentos por mês</h2><div class="legend"><span>Frete</span><span>Diária</span></div></div>${bars()}
 <div class="between chartfoot"><span>Valores por mês de pagamento · 12 embarques fictícios</span>${btn('methods', icon('info', 15) + 'Método', 'quiet')}</div></section>
 <section class="panel cause"><div class="paneltop"><h2>Onde agir primeiro</h2>${icon('route', 21)}</div>
 <div class="share"><strong>${pct(f.amount, q.applied)}</strong><span>dos abatimentos vieram do frete</span></div>
 <p>A tarifa excedeu o contrato em ${f.count} embarques, somando ${cash(f.amount)}. Compras deve comparar cada cotação com os US$ 2.400 de C1 antes de liberar a fatura.</p>
 ${btn('historyfilter:3', 'Abrir as quatro ocorrências ' + icon('arrow-down', 17), 'link')}</section></div>`;
}
function routeTable() {
  const list = selectCases(),
    t = historyTotals(list);
  return `<section id="population" class="panel historypanel" tabindex="-1"><div class="paneltop"><h2>Embarques do trimestre</h2>
 <div class="inline">${drop('month', 'Mês de pagamento', months, s.month)}${drop('filter', 'Tipo de ajuste', filterNames, s.filter)}</div></div>
 <div class="substatus" aria-live="polite"><span>${t.count} de 12 embarques &nbsp;·&nbsp; ${t.affected} com ajuste</span><b>${s.filter >= 3 ? cash(t.byType[s.filter === 3 ? 0 : 3].amount) + ' em ' + (s.filter === 3 ? 'frete' : 'diárias') + ' · ' + cash(t.applied) + ' nas faturas' : cash(t.applied) + ' em abatimentos'}</b></div>
 ${
   list.length
     ? `<div class="records"><div class="titles"><span>Embarque</span><span>Pagamento</span><span>Origem do ajuste</span><span>Pago</span><span>Devido</span><span>Abatido</span><span></span></div>
 ${list
   .map((x) =>
     btn(
       'historycase:' + x.id,
       `<span><b>${x.id}</b><small>${x.invoiceId}</small></span><span>${shortDay(x.paid)}</span>
 <span><span class="state ${x.applied ? 'ok' : 'wait'}">${!x.applied ? 'Conforme' : [x.rows[0].delta ? 'Frete' : '', x.rows[3].delta ? 'Diária' : ''].filter(Boolean).join(' + ')}</span></span>
 <span>${cash(x.invoice)}</span><span>${cash(x.expected)}</span><span><b>${cash(x.applied)}</b></span>${icon('chevron-right', 17)}`,
       'historyrow',
     ),
   )
   .join('')}
 <div class="hsum"><b>Faturas</b><span></span><span></span><b>${cash(t.billed)}</b><b>${cash(t.expected)}</b><b>${cash(t.applied)}</b><span></span></div></div>`
     : '<div class="nohits">Nenhum embarque para esta seleção. ' +
       btn('historyfilter:0', 'Limpar filtros', 'link') +
       '</div>'
 }
 <div class="between tablefoot"><span>${s.filter >= 3 ? 'A tabela e o CSV incluem todas as rubricas das faturas selecionadas.' : 'Abra um embarque para consultar as cinco rubricas e a baixa.'}</span>${btn('historycsv', icon('download', 17) + 'Baixar seleção', 'ghost small', !list.length ? 'disabled' : '')}</div></section>`;
}
function routeView() {
  return (
    routeHead() +
    routeTable() +
    `<div class="tail"><span>Amostra fictícia independente do caso EX-01 de abril.</span>${btn('view:0', 'Abrir diagnóstico de abril ' + arrow, 'link')}</div>`
  );
}
function csvData(rows) {
  return (
    '\ufeff' +
    rows.map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(';')).join('\r\n')
  );
}
function historyCSV(list) {
  return csvData([
    [
      'Base fictícia',
      'Embarque',
      'BL',
      'Contêiner',
      'Entrada',
      'Retirada',
      'Devolução',
      'Pagamento',
      'Referência',
      'Rubrica',
      'Faturado BRL',
      'Devido BRL',
      'Abatido BRL',
      'Cálculo',
      'Provas',
      'Nota do item',
      'Baixa do item',
      'Encerramento',
      'Tipo de ajuste',
    ],
    ...list.flatMap((x) =>
      x.rows.map((y) => [
        'T1 2026',
        x.id,
        x.bl,
        x.container,
        x.start,
        x.exit,
        x.returned,
        x.paid,
        y.ref,
        y.label,
        y.billed,
        y.expected,
        y.delta,
        y.formula,
        y.source,
        y.delta ? x.creditId : '',
        y.delta ? x.offsetId : '',
        x.closed,
        y.delta ? y.label : 'Sem ajuste',
      ]),
    ),
  ]);
}
function taskCSV(r) {
  return csvData([
    ['Caso fictício', 'Etapa', 'Responsável', 'Data interna', 'Estado', 'Ação', 'Critério', 'Evidência'],
    ...currentDesk(r).tasks.map((x) => [
      'EX-01',
      phases[r.stage],
      x.owner,
      x.due + '/2026',
      x.status,
      x.title,
      x.detail,
      x.evidence,
    ]),
  ]);
}
function archiveJSON(r) {
  const { invoice, expected, pending, review, disputed, recognized, applied, open, escalated } = r;
  return JSON.stringify(
    {
      caso: 'EX-01',
      simulacao: true,
      moeda: 'BRL',
      etapa: phases[r.stage],
      data: dates[r.stage],
      situacao: statusText(r),
      proximaAcao: nextAction(r),
      valores: {
        faturado: invoice,
        baseDocumental: expected,
        semRecibo: pending,
        diferenca: review,
        contestado: disputed,
        reconhecido: recognized,
        abatido: applied,
        emAnalise: open,
        revisaoHumana: escalated,
        reembolso: 0,
        ...(applied ? { faturaSeguinte: r.f2, saldo: r.balance } : {}),
      },
      evidenciasIniciais: proofs(base()),
      itens: r.rows.map((x, i) => ({ ...x, ...decision(r, i) })),
      documentos: proofs(r),
      rastreio: currentDesk(r),
      controle: gateInfo(r)
        ? {
            regra: gateInfo(r).label,
            condicao: gateInfo(r).items[s[gateInfo(r).key]],
            liberado: gateInfo(r).pass,
            detalhe: gateInfo(r).note,
            conferencia: gateInfo(r).rows,
          }
        : null,
      historico: progressData(r),
    },
    null,
    2,
  );
}

export {
  archiveData,
  totalsQ,
  shortDay,
  selectCases,
  bars,
  routeView,
  months,
  historyCSV,
  taskCSV,
  archiveJSON,
};
