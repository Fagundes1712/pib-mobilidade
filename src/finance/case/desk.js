import { dataQuality } from './criterios.mjs';
import { controlDesk } from './controles.mjs';
import { cash, pct, icon, btn, arrow, long, drop, s, base, documentTable } from './state.js';
import { gateInfo, blocked, conclusion, explanation } from './decisions.js';

function gatePanel(r) {
  const g = gateInfo(r);
  if (!g) return '';
  return `<div class="gate ${g.pass ? '' : 'hold'}">${icon(g.pass ? 'shield-check' : 'clock-3', 18)}<span>${g.pass ? (r.stage ? 'Conferir NC-17 antes da baixa' : 'Pedido dentro da alçada de R$ 1.000') : 'Etapa bloqueada · ' + g.items[s[g.key]]}</span>${btn('gate', g.pass ? g.cta : 'Revisar bloqueio', 'link')}</div>`;
}
function checkDialog(r) {
  const g = gateInfo(r);
  return `<div class="gateopts"><b>${g.label}</b>${drop(g.key, 'Condição simulada', g.items, s[g.key])}</div>
 <div aria-live="polite">${documentTable({ columns: ['Controle', 'Referência', 'Resultado'], rows: g.rows })}
 <div class="resolution ${g.pass ? '' : 'hold'}">${icon(g.pass ? 'shield-check' : 'clock-3', 20)}<div><b>${g.pass ? 'Controle atendido' : 'Avanço bloqueado'}</b><p>${g.note}</p></div></div></div>
 <p class="fine">Cenário ilustrativo. ${r.stage ? 'O valor conciliado permanece zerado até a confirmação da baixa. A política deste caso exige coincidência integral de valor e referência.' : 'A autorização permite questionar a fatura. Ficam fora do mandato acordos, pagamentos e alterações contratuais.'}</p>
 <div class="modalactions"><small>Não há comunicação com terceiros.</small>${btn('close', 'Voltar à execução', 'black')}</div>`;
}
function currentDesk(r) {
  const x = controlDesk(r, base());
  if (blocked(r)) {
    const g = gateInfo(r);
    const { owner } = g;
    const action = x.tasks.find((t) => t.owner === owner);
    x.tasks = [
      { ...action, status: 'Pendente', title: g.items[s[g.key]], detail: g.note },
      ...x.tasks.filter((t) => t !== action),
    ];
  }
  return x;
}
function diagnosisNote(r) {
  const q = dataQuality(r);
  const recommendation = !r.stage
    ? 'Contestar ' + cash(q.reviewable)
    : r.stage === 1
      ? 'Acompanhar ' + cash(r.disputed)
      : r.applied
        ? 'Abatimento de ' + cash(r.applied)
        : r.recognized
          ? 'Crédito de ' + cash(r.recognized)
          : 'Revisar a recusa de ' + cash(r.escalated);
  const brief =
    r.stage < 2
      ? 'A cobrança excede o contrato em R$ 600 no frete e R$ 350 nas diárias.' +
        (q.unproven
          ? ' Pedir a ordem do serviço de R$ 920 em separado.'
          : ' A OS-02 confirma a segunda movimentação.') +
        (r.pending ? ' R$ 250 dependem do recibo.' : '')
      : conclusion(r);
  return `<div class="opinion"><div class="insignia">${icon('clipboard-check', 22)}</div><div><b>${blocked(r) ? 'Etapa bloqueada' : recommendation}</b><p>${blocked(r) ? gateInfo(r).note : brief}</p></div>${btn('view:1', 'Ver execução ' + arrow, 'gold')}</div>`;
}
function chronology(r) {
  const blocks = [
    { name: 'No terminal', caption: '01 → 04 abr', fee: 'R$ 350', dates: ['01', '02', '03'], free: 2 },
    {
      name: 'Fora do terminal',
      caption: r.receipt ? '04 → 08 abr' : 'Desde 04 abr',
      fee: 'R$ 250',
      dates: r.receipt ? ['04', '05', '06', '07'] : [],
      free: 3,
    },
  ];
  return `<div class="cal">${blocks
    .map(
      (b) => `<div><div class="between"><b>${b.name}</b><small>${b.caption}</small></div>
 <div class="days">${b.dates.length ? b.dates.map((v, i) => `<div class="${i < b.free ? '' : 'charge'}"><b>${v}</b><span>${i < b.free ? 'Livre' : b.fee}</span></div>`).join('') : '<div class="unknown">Fim do período sem comprovação</div>'}</div></div>`,
    )
    .join('')}</div>
 <p class="fine">C1 §§3 e 4 &nbsp;·&nbsp; O dia da retirada conta só fora do terminal. ${r.receipt ? 'A devolução em 08/04 encerra a contagem sem gerar outra diária.' : 'A contagem externa aguarda o recibo E1.c.'}</p>`;
}
function dataPanel(r) {
  const q = dataQuality(r);
  return `<div class="duo quality" id="diarias"><section class="panel"><div class="paneltop"><h2>Diárias de abril</h2>${btn('doc:E1', 'Ver eventos ' + icon('calendar-days', 17), 'quiet')}</div>
 ${chronology(r)}
 <div class="resolution">${icon('calendar-clock', 18)}<p><b>Uma diária a mais no terminal.</b> A fatura traz duas diárias de R$ 350. Pelo contrato, apenas 03/04 gera cobrança.</p></div></section>
 <section class="panel"><div class="paneltop"><h2>Cobertura documental</h2>${btn('origin', 'Fontes ' + icon('files', 17), 'quiet')}</div>
 <div class="qualitybody"><div class="between"><strong>${pct(q.value, r.invoice)}</strong><b>${q.reliable} de 5 itens</b></div>
 <div class="seg">${r.rows.map((x, i) => btn('showline:' + i, x.ref, q.refs.includes(x.ref) ? 'weak' : 'solid', 'title="' + long[i] + '" aria-label="' + x.ref + ' · Examinar ' + long[i] + (q.refs.includes(x.ref) ? ', prova pendente' : ', com prova') + '"')).join('')}</div>
 <p>${cash(q.value)} de ${cash(r.invoice)} com documentação suficiente para decidir. ${q.missing ? 'Falta comprovar ' + q.refs.join(' e ') + '.' : 'Todos os itens têm suporte documental.'}</p>
 ${btn('origin', 'Ver origem e versão dos dados ' + icon('arrow-up-right', 17), 'link')}</div></section></div>`;
}
function originDialog(r) {
  const { records } = currentDesk(r);
  return `<p>EX-01 &nbsp;·&nbsp; Coletas ilustrativas de abril de 2026, em horário de Santos. Selecione uma fonte para ler o extrato.</p>
 <div class="origins">${records.map((d) => btn('doc:' + d.id, `<b>${d.id}</b><span><strong>${d.system} · ${d.version}</strong><small>${d.collected} &nbsp; / &nbsp; ${d.key}</small><span>${d.usage}</span></span>${icon('chevron-right', 17)}`, 'originrow')).join('')}</div>
 <div class="resolution">${icon('file-check', 18)}<p>${r.stage >= 2 ? explanation(r) || 'As provas já constavam da conferência inicial. A resposta manteve os valores previstos.' : 'A cobertura mede valores com prova suficiente para avaliar a cobrança. Um item comprovado ainda pode apresentar divergência.'}</p></div>`;
}
function worklist(r, paper = false) {
  const tasks = currentDesk(r).tasks;
  return `<div class="tasklist">${tasks
    .map(
      (
        x,
      ) => `<div><div class="owner"><b>${x.owner}</b><span>${x.status === 'Concluído' ? 'Em' : 'Até'} ${x.due}</span></div>
 <div><b>${x.title}</b><p>${x.detail.replaceAll('R$ ', 'R$ ')}</p></div><div class="tasktag"><span class="state ${x.status === 'Concluído' ? 'ok' : x.status === 'Aguardando' ? 'wait' : ''}">${x.status}</span>
 ${paper ? '<span>' + x.evidence + '</span>' : btn('doc:' + x.evidence, x.evidence + icon('arrow-up-right', 15), 'link')}</div></div>`,
    )
    .join('')}</div>`;
}
function tasksBlock(r) {
  return `<section class="panel workpanel"><div class="paneltop"><h2>Responsáveis e prazos</h2>${btn('origin', 'Ver fontes ' + icon('files', 17), 'quiet')}</div>${worklist(r)}<div class="between"><span class="fine">Datas internas do exemplo · Abril de 2026</span>${btn('tasks', icon('download', 16) + 'Baixar ações', 'link')}</div></section>`;
}

export {
  gatePanel,
  checkDialog,
  currentDesk,
  diagnosisNote,
  chronology,
  dataPanel,
  originDialog,
  worklist,
  tasksBlock,
};
