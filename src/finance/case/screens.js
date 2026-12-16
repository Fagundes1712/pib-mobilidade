import {
  $,
  cash,
  pct,
  icon,
  btn,
  arrow,
  short,
  long,
  glyph,
  phases,
  dates,
  outcomes,
  drop,
  s,
  hero,
  kpi,
} from './state.js';
import { blocked, decision } from './decisions.js';
import { gatePanel, diagnosisNote, dataPanel, tasksBlock } from './desk.js';

function navigation() {
  $('nav').innerHTML =
    `<div class="width navrow"><a class="brand" href="/" aria-label="Bordak · Voltar ao início">Bordak<span>Simulação</span></a>
 <nav aria-label="Áreas do exemplo">${['Diagnóstico', 'Execução', 'Relatório', 'Histórico'].map((label, i) => btn('view:' + i, icon(['search', 'layers', 'chart-no-axes-column', 'route'][i], 21) + label, 'navtab', i === s.view ? 'aria-current="page"' : '')).join('')}</nav>
 <div class="tools">${btn('reset', icon('rotate-ccw', 20), 'squared', 'title="Reiniciar exemplo" aria-label="Reiniciar exemplo"')}<span class="vline"></span>${btn('export', icon('download', 18) + 'Exportar', 'black')}</div></div>`;
}
function ring(n, d) {
  return `<div class="ring" title="Parcela da fatura original"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="18"/><circle cx="22" cy="22" r="18" pathLength="100" stroke-dasharray="${(100 * n) / d} 100"/></svg><span>${pct(n, d)}</span></div>`;
}
function billingTable(r, active = true) {
  return `<table class="charges"><thead><tr><th scope="col">Item</th><th scope="col">Faturado</th><th scope="col">Com prova</th><th scope="col">Diferença</th></tr></thead><tbody>${r.rows
    .map((x, i) => {
      const title = icon(glyph[i], 21) + '<span>' + short[i] + '</span>';
      return `<tr class="${active && s.line === i ? 'selected' : ''}" ${active ? 'data-row="' + i + '"' : ''}><th scope="row">${active ? btn('row:' + i, title, 'rowbtn', 'id="' + x.id + '" data-item="' + x.id + '" aria-current="' + (s.line === i) + '" aria-pressed="' + (s.line === i) + '" aria-label="' + short[i] + ' · ' + x.ref + '"') : title}</th><td>${cash(x.billed)}</td><td>${cash(x.expected)}</td><td class="${!x.delta && x.delta !== null ? 'muted' : 'diff'}">${x.delta === null ? 'Sem recibo' : cash(x.delta)}${active ? icon('chevron-right', 16) : ''}</td></tr>`;
    })
    .join('')}</tbody></table>`;
}
function inspector(r) {
  const x = r.rows[s.line],
    d = decision(r, s.line);
  return `<section class="panel detail" id="detail" aria-label="Análise do item" tabindex="-1">
 <div class="paneltop"><h2>${long[s.line]}</h2><span class="ref">${x.ref}</span></div>
 <div class="detailbody"><div class="emphasis"><strong>${cash(x.delta ?? x.billed)}</strong><span class="state ${x.delta === 0 || (d.cred && !blocked(r)) ? 'ok' : ''}">${d.state}</span></div>
 <p>${d.proof}</p>
 <div class="couple"><div>Faturado<b>${cash(x.billed)}</b></div><div>Com prova<b>${cash(x.expected)}</b></div></div>
 ${btn('evidence', icon('file-search', 18) + 'Ver cálculo e evidências' + icon('chevron-right', 16), 'link')}
 ${btn('origin', 'Rastrear documentos ' + icon('arrow-up-right', 18), 'ghost wide')}</div></section>`;
}
function diagnose(r) {
  return `<section class="hero">${hero(r)}<div class="metrics">${kpi('Fatura original', r.invoice)}${kpi(r.pending ? 'Base com prova' : 'Base documental', r.expected)}${kpi(r.stage >= 2 ? 'Em aberto' : 'Em revisão', r.open, ring(r.open, r.invoice), 'warn')}${kpi('Crédito conciliado', r.applied, '', r.applied ? 'good' : '')}</div></section>
 ${diagnosisNote(r)}
 ${r.pending || r.stage >= 2 ? `<div class="note">${icon('info', 17)}<span>${r.pending ? 'Sem o recibo E1.c, comparamos 4 de 5 itens. R$ 250 ficam à parte. A base comparável é de R$ 15.140.' : 'F1 mantém as diferenças de tarifa e diária. ' + cash(r.recognized) + ' em crédito reconhecido. ' + cash(r.open) + ' ainda em aberto.'}</span></div>` : ''}
 <div class="duo"><section class="panel bill" id="fatura">
 <div class="paneltop"><h2>Cobranças da fatura</h2>${btn('doc:F1', 'Ver documentos ' + icon('files', 17), 'quiet', 'id="fontes"')}</div>
 ${billingTable(r)}
 <div class="between under"><span id="audit-coverage">${icon('file-check', 17)} ${r.covered} de 5 itens na comparação</span>${btn('scenario', icon('sliders-horizontal', 16) + 'Simular evidências', 'ghost small')}</div>
 </section>${inspector(r)}</div>
 ${dataPanel(r)}
 <div class="presets" id="simulacao" role="group" aria-label="Cenários iniciais de conferência">
 <span>Reiniciar com</span>
 ${[
   ['base', 'Documentos iniciais', s.receipt && !s.extra],
   ['missing', 'Sem recibo', !s.receipt && !s.extra],
   ['extra', 'Segundo serviço comprovado', s.receipt && s.extra],
 ]
   .map(([id, title, selected]) =>
     btn(
       'preset:' + id,
       title,
       'ghost small',
       'data-scenario="' +
         id +
         '" aria-pressed="' +
         (selected && !s.stage) +
         '"' +
         (id === 'missing' ? ' id="sem-recibo"' : ''),
     ),
   )
   .join('')}</div>
 <div class="tail" id="evidencias"><span>EX-01 &nbsp;·&nbsp; Simulação com dados fictícios</span>${btn('plan', icon('clipboard-list', 17) + 'Preparar diagnóstico personalizado ' + icon('arrow-up-right', 16), 'link')}</div>`;
}
function head(title, tool = '') {
  return `<div class="sectionhead"><h2>${title}</h2>${tool}</div>`;
}
function timeline(r) {
  return `<aside class="panel track"><ol>${phases
    .map((phase, i) => {
      let disabled = (i === r.stage + 1 && blocked(r)) || i > r.stage + 1 || (i === 3 && !r.recognized);
      const isDone = i < r.stage;
      return `<li class="${isDone ? 'done' : r.stage === i ? 'now' : ''}">${btn('stage:' + i, `<i>${icon(isDone ? 'check' : ['file-search', 'send', 'mail-check', 'scale'][i], 21)}</i><span><b>${i + 1}. ${phase}</b><small>${i === 3 && r.outcome === 'rejected' && r.stage === 2 ? 'Sem crédito' : dates[i]}</small></span>`, 'step', (disabled ? 'disabled' : '') + (i === r.stage ? ' aria-current="step"' : ''))}</li>`;
    })
    .join(
      '',
    )}</ol><div class="trackfoot">${icon('shield-check', 18)}<span>Nenhuma mensagem ou transação real.</span></div></aside>`;
}
function eventrow(a, n, text, doc) {
  return `<div class="ruleline">${btn('doc:' + doc, icon('file-text', 19), 'docmini', 'title="Consultar ' + doc + '" aria-label="Consultar documento ' + doc + ' de ' + a + '"')}<div><b>${a}</b><span>${n}</span></div><p>${text}</p></div>`;
}
function actionContent(r) {
  const nxt = (n, t) =>
    blocked(r)
      ? btn('gate', 'Resolver bloqueio ' + arrow, 'gold')
      : btn('stage:' + n, t + ' ' + arrow, 'gold');
  const opt = drop('outcome', 'Simular parecer do fornecedor', outcomes, r.outcome);
  const docs = btn(
    'doc:' + (r.stage === 0 ? 'C1' : r.stage === 1 ? 'D1' : r.stage === 2 ? 'R1' : 'F2'),
    icon('files', 17) + 'Documentos',
    'ghost small',
  );
  let title, total, explain, body, action, secondary;
  switch (r.stage) {
    case 0:
      title = 'Conferência das cobranças';
      total = 'R$ 950';
      explain = 'com base para contestação';
      body =
        eventrow(
          'Frete marítimo',
          'R$ 600',
          'O contrato prevê US$ 2.400. A tarifa faturada supera esse valor em US$ 120.',
          'C1',
        ) +
        eventrow(
          'Diária no terminal',
          'R$ 350',
          'A fatura traz duas diárias. A entrada e a retirada comprovam apenas uma após os dois dias livres.',
          'E1',
        ) +
        eventrow(
          'Segunda movimentação',
          'R$ 920',
          r.extra
            ? 'Autorizada pela OS-02. Manter fora da contestação.'
            : 'Pedir a ordem de serviço separadamente. Duas cobranças iguais não provam duplicidade.',
          'E1',
        ) +
        (r.pending
          ? eventrow('Devolução', 'R$ 250', 'Solicitar o recibo do vazio antes de comparar esta linha.', 'E1')
          : '');
      secondary = btn('draft', icon('mail', 17) + 'Revisar minuta', 'link');
      action = nxt(1, 'Simular contestação');
      break;
    case 1:
      title = 'Contestação ao fornecedor';
      total = 'R$ 950';
      explain = 'em análise no protocolo D1';
      body = `<div class="letter"><div><span>Assunto</span><b>Revisão da fatura F1 · BL-01 / CX-01</b></div><p>Solicitamos a revisão de <b>R$ 600</b> no frete marítimo e <b>R$ 350</b> por uma diária no terminal. Se a tarifa mudou, pedimos o aditivo aplicável ao embarque.</p>
 ${!r.extra || !r.receipt ? '<p>Pedido de documentos, sem valor contestado' + (!r.extra ? ' · OS-02' : '') + (!r.receipt ? ' · Recibo E1.c' : '') + '.</p>' : ''}
 <div class="docbuttons">${['F1', 'C1', 'E1'].map((k) => btn('doc:' + k, icon('file-text', 15) + k, 'ghost small')).join('')}${btn('draft', 'Ver minuta completa', 'link')}</div></div>`;
      secondary = opt;
      action = nxt(2, 'Simular resposta');
      break;
    case 2:
      title = 'Resposta do fornecedor';
      total = cash(r.recognized);
      explain = 'em crédito reconhecido';
      body =
        eventrow(
          'Frete marítimo',
          'R$ 600',
          r.recognized
            ? 'Aceito. A diferença de tarifa consta da nota de crédito NC-17.'
            : 'O fornecedor citou um aditivo sem anexá-lo. Compras deve pedir a versão vigente no embarque.',
          'R1',
        ) +
        eventrow(
          'Diária no terminal',
          'R$ 350',
          r.outcome === 'accepted'
            ? 'Aceita. O terminal confirmou uma diária a menos do que consta em F1.'
            : 'O fornecedor incluiu o dia da retirada. Importação deve confrontar a contagem com C1 §3 e o evento E1.b.',
          'R1',
        ) +
        eventrow(
          'Segunda movimentação',
          'R$ 920',
          'Justificada. A ordem OS-02 comprova um segundo serviço em 02/04 às 14h10.',
          'E1',
        ) +
        (!s.receipt
          ? eventrow('Devolução', 'R$ 250', 'O recibo de 08/04 comprova uma diária fora do terminal.', 'E1')
          : '');
      secondary = opt;
      action = r.recognized
        ? nxt(3, 'Conferir abatimento')
        : btn('view:2', 'Ver pendências ' + arrow, 'gold');
      break;
    case 3:
      title = 'Conciliação da fatura F2';
      total = cash(r.applied);
      explain = 'em crédito utilizado';
      body = `<div class="math">${[
        ['Fatura seguinte · F2', cash(r.f2)],
        ['Nota de crédito · NC-17', '− ' + cash(r.applied)],
        ['Saldo a pagar', cash(r.balance)],
      ]
        .map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`)
        .join('')}</div>
 <div class="resolution">${icon('circle-check', 20)}<p>NC-17 foi aplicada uma única vez. O crédito compensou uma dívida, sem depósito em conta. ${r.escalated ? 'A diária de R$ 350 continua em revisão.' : 'Não há diferenças em aberto.'}</p></div>`;
      secondary = btn('doc:NC-17', icon('file-text', 17) + 'Ver nota de crédito', 'link');
      action = btn('view:2', 'Ver relatório ' + arrow, 'gold');
      break;
  }
  return `<section class="panel act"><div class="between"><h3>${title}</h3>${docs}</div>
 <div class="actionval"><strong>${total}</strong><span>${explain}</span></div>
 <div class="actionbody">${body}</div>${gatePanel(r)}<div class="actbtn">${secondary}${action}</div></section>`;
}
function execute(r) {
  return (
    hero(r, true) +
    head('Execução da auditoria', '<span>Simulação &nbsp;·&nbsp; EX-01</span>') +
    `<div class="execution">${timeline(r)}${actionContent(r)}</div>${tasksBlock(r)}
 <div class="tail">${btn('view:0', icon('arrow-left', 17) + 'Voltar ao diagnóstico', 'quiet')}<span>Etapas e datas fictícias de abril de 2026</span></div>`
  );
}

export { navigation, billingTable, diagnose, head, execute };
