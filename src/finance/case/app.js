import { proofs } from './provas.mjs';
import { calculate } from './modelo.mjs';
import { linkFragment, readFragment, enableSiteSearch } from '../audit.ts';
import {
  $,
  cash,
  icon,
  btn,
  arrow,
  long,
  phases,
  focuses,
  scopes,
  initialState,
  s,
  documentTable,
} from './state.js';
import { blocked, decision, draft } from './decisions.js';
import { checkDialog, originDialog } from './desk.js';
import { navigation, diagnose, execute } from './screens.js';
import { report, printReport, csv, planText } from './report.js';
import {
  archiveData,
  selectCases,
  routeView,
  historyCSV,
  taskCSV,
  archiveJSON,
} from './route.js';

// O roteiro só é necessário ao personalizar ou baixar a orientação.
let planner, planFor, historyDetail, methodDialog;
let interaction = 0;
let modal = '',
  docid = 'F1',
  restoredFocus,
  timer;
const dialog = /** @type {HTMLDialogElement} */ ($('dialog'));
function docDetails(r) {
  const docs = proofs(r),
    doc = docs.find((d) => d.id === docid) || docs[0];
  return `<div class="docbuttons tabs" aria-label="Escolher documento">${docs.map((d) => btn('doc:' + d.id, d.id, 'ghost small', 'aria-pressed="' + (d.id === doc.id) + '" title="' + d.title + '"')).join('')}</div>
 <div class="dochead"><span>${doc.type} &nbsp;·&nbsp; ${doc.id}</span><time>${doc.date}</time></div>
 <h3>${doc.title}</h3><p>${doc.description}</p>${documentTable(doc)}<div class="resolution">${icon('info', 18)}<p>${doc.note}</p></div>
 <div class="modalactions">${btn('origin', 'Origem e versões', 'link')}${btn('close', 'Voltar ao caso', 'black')}</div>`;
}
function evidence(r) {
  const i = s.line,
    x = r.rows[i],
    d = decision(r, i);
  return `<div class="dochead"><span>${x.ref} &nbsp;·&nbsp; ${d.owner}</span><span>${d.state}</span></div>
 <h3>${long[i]}</h3>
 <div class="mathmini">${d.formula}</div>
 <div class="proofs">${[
   ['C1', d.clause, d.rule],
   ['F1', x.ref, 'Cobrança de ' + cash(x.billed) + '. ' + proofs(r)[0].rows[i][1] + '.'],
   ['E1', d.ref, d.proof],
 ]
   .map(([key, t, v]) =>
     btn('doc:' + key, `<b>${t}</b><span>${v}</span>${icon('chevron-right', 16)}`, 'evidencerow'),
   )
   .join('')}</div>
 <div class="resolution">${icon('clipboard-list', 19)}<p><b>${d.owner}</b> &nbsp;${d.next}</p></div>
 <div class="modalactions">${btn('scenario', 'Alterar evidências', 'ghost')}${btn('view:1', 'Ver execução ' + arrow, 'gold')}</div>`;
}
let temps = {};
function scenario() {
  const alt = calculate(temps);
  return `<p>O que muda quando um documento chega ou falta? Selecione as provas que fazem parte do diagnóstico inicial.</p>
 <div class="checks">${[
   ['extra', 'Ordem da segunda movimentação', 'OS-02 · Serviço M02 em 02/04 às 14h10'],
   ['receipt', 'Recibo de devolução', 'E1.c · Contêiner vazio em 08/04'],
 ]
   .map(
     ([k, t, d]) =>
       `<label><input id="${k}" type="checkbox" ${temps[k] ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`,
   )
   .join('')}</div>
 <div class="whatif" aria-live="polite"><div><span>Em revisão</span><b>${cash(alt.review)}</b></div><div><span>Sem recibo</span><b>${cash(alt.pending)}</b></div><div><span>Comparáveis</span><b>${alt.covered} de 5</b></div></div>
 <p>${alt.extra ? 'A segunda movimentação está comprovada. Saem R$ 920 da revisão.' : 'R$ 920 aguardam uma ordem de serviço.'} ${!alt.receipt ? 'Sem a data de devolução, R$ 250 ficam fora do cálculo.' : 'O recibo confirma uma diária de R$ 250 fora do terminal.'}</p>
 <div class="modalactions"><small>Aplicar reinicia a execução do caso.</small>${btn('apply', 'Aplicar cenário ' + arrow, 'gold')}</div>`;
}
function openSheet(kind, focusId = '') {
  const r = calculate(s);
  const titles = {
    methods: 'Método de análise',
    historycase: 'Conferência do embarque',
    origin: 'Origem dos dados',
    gate: 'Controle de execução',
    doc: 'Documentos de EX-01',
    evidence: 'Memória de cálculo',
    scenario: 'Simular evidências',
    reset: 'Reiniciar a simulação?',
    plan: 'Preparar diagnóstico',
    draft: 'Minuta de contestação',
    export: 'Exportar auditoria',
  };
  if (!dialog.open) restoredFocus = document.activeElement?.closest('[data-act]')?.getAttribute('data-act');
  if (kind === 'gate' && modal === 'gate') restoredFocus = 'gate';
  if (kind === 'scenario' && modal !== 'scenario') temps = { extra: s.extra, receipt: s.receipt };
  modal = kind;
  let content;
  switch (kind) {
    case 'methods':
      content = methodDialog();
      break;
    case 'historycase':
      content = historyDetail(docid);
      break;
    case 'gate':
      content = checkDialog(r);
      break;
    case 'origin':
      content = originDialog(r);
      break;
    case 'doc':
      content = docDetails(r);
      break;
    case 'evidence':
      content = evidence(r);
      break;
    case 'scenario':
      content = scenario();
      break;
    case 'plan':
      content = planner();
      break;
    case 'draft':
      content = `<p>EX-01 · Modelo fictício para revisão. Não há envio.</p><div class="draft" id="letter">${draft()}</div>
 <div class="modalactions">${btn('letter', icon('download', 18) + 'Baixar TXT', 'ghost')}${btn('copy', icon('copy', 18) + 'Copiar minuta', 'gold')}</div><p role="status" id="copyStatus"></p>`;
      break;
    case 'export':
      content = `<p>EX-01 &nbsp;·&nbsp; ${phases[r.stage]} &nbsp;·&nbsp; Simulação com dados fictícios</p><div class="list">${[
        [
          'print',
          'printer',
          'Relatório em PDF',
          'Seis páginas com o caso e o histórico completo do trimestre. Escolha Salvar como PDF na janela de impressão.',
        ],
        [
          'csv',
          'file-spreadsheet',
          'Conferência em CSV',
          'Valores, fórmulas, responsáveis e próximos passos por item.',
        ],
        [
          'tasks',
          'list-checks',
          'Plano de ação em CSV',
          'Responsáveis, datas, condições de encerramento e documentos.',
        ],
        [
          'archive',
          'folder-open',
          'Dossiê em JSON',
          'Fontes, decisões, controle vigente e histórico desta simulação.',
        ],
        [
          'downloads',
          'file-down',
          'Exemplos em PDF e Excel',
          'Acessar três relatórios prontos e a planilha da conferência.',
        ],
        ['fullcsv', 'route', 'Histórico em CSV', 'As 60 rubricas dos 12 embarques do trimestre.'],
        ['letter', 'mail', 'Minuta em TXT', 'Texto preparado para a contestação simulada de D1.'],
        [
          'downloadplan',
          'clipboard-list',
          'Roteiro em TXT',
          focuses[s.focus] + ' · ' + scopes[s.scope] + '.',
        ],
      ]
        .map(([k, i, title, desc]) =>
          btn(
            k,
            icon(i, 23) + `<span><b>${title}</b><small>${desc}</small></span>` + icon('chevron-right', 18),
            'exportrow',
          ),
        )
        .join('')}</div>`;
      break;
    case 'reset':
      content = `<p>O exemplo voltará à conferência de 10 de abril com os documentos originais. Os arquivos que você baixou serão preservados.</p><div class="modalactions">${btn('close', 'Cancelar', 'ghost') + btn('confirmreset', 'Reiniciar exemplo', 'gold')}</div>`;
      break;
  }
  const top = dialog.scrollTop;
  dialog.setAttribute('aria-labelledby', 'dialogtitle');
  dialog.className = 'modal ' + kind;
  dialog.innerHTML = `<div class="dialogbar"><h2 id="dialogtitle" tabindex="-1">${titles[kind]}</h2>${btn('close', icon('x', 23), 'squared', 'aria-label="Fechar janela"')}</div><div class="dialogbody">${content}</div>`;
  if (!dialog.open) dialog.showModal();
  const target = focusId ? $(focusId) : $('dialogtitle');
  target?.focus({ preventScroll: true });
  dialog.scrollTop = focusId ? top : 0;
}
function closeSheet() {
  if (dialog.open) {
    dialog.close();
    modal = '';
    const trigger = document.querySelector('[data-act="' + restoredFocus + '"]');
    if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
  }
}
dialog.addEventListener('cancel', (e) => {
  e.preventDefault();
  closeSheet();
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) {
    const b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) closeSheet();
  }
});
function flash(t) {
  clearTimeout(timer);
  $('notice').textContent = t;
  timer = setTimeout(() => ($('notice').textContent = ''), 2800);
}
function save(file, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type: type + ';charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Bordak-EX-01-' + file;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function render(way = 'page') {
  const r = calculate(s);
  navigation();
  $('main').className = 'width ' + ['overview', 'workflow', 'report', 'routeview'][s.view];
  $('main').innerHTML = [diagnose, execute, report, routeView][s.view](r);
  $('paper').innerHTML = printReport(r);
  if (way === 'page') {
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('main').focus({ preventScroll: true });
  }
  if (way === 'select') $('outcome')?.focus({ preventScroll: true });
  if (way === 'line') {
    if (matchMedia('(max-width: 900px)').matches) {
      $('detail').focus({ preventScroll: true });
      $('detail').scrollIntoView({ block: 'nearest', behavior: 'instant' });
    } else {
      const button = document.querySelector('[data-act="row:' + s.line + '"]');
      if (button instanceof HTMLElement) button.focus({ preventScroll: true });
    }
  }
}
document.addEventListener('change', (e) => {
  if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)) return;
  const { id, value } = e.target;
  if (id === 'focus' || id === 'scope') {
    s[id] = value;
    openSheet('plan', id);
  }
  if (id === 'extra' || id === 'receipt') {
    temps[id] = e.target instanceof HTMLInputElement && e.target.checked;
    openSheet('scenario', id);
  }
  if (id === 'outcome') {
    s.outcome = value;
    s.entry = 'ok';
    render('select');
  }
  if (id === 'policy' || id === 'entry') {
    s[id] = value;
    render('gate');
    openSheet('gate', id);
  }
  if (id === 'month' || id === 'filter') {
    s[id] = Number(value);
    render('route');
    $(id).focus({ preventScroll: true });
    $('population').scrollIntoView({ block: 'start' });
  }
});
document.addEventListener('click', async (e) => {
  if (!(e.target instanceof Element)) return;
  const control = /** @type {HTMLElement|null} */ (e.target.closest('[data-act]'));
  const row = /** @type {HTMLTableRowElement|null} */ (e.target.closest('tr[data-row]'));
  if (!control && !row) return;
  const [action, arg] = (control?.dataset.act || 'row:' + row.dataset.row).split(':');
  const clickId = ++interaction;
  const needPlan = (action === 'plan' || action === 'downloadplan') && !planFor;
  const needDetails = (action === 'historycase' || action === 'methods') && !historyDetail;
  if (needPlan || needDetails) {
    try {
      if (needPlan) ({ planner, planFor } = await import('./planner.js'));
      else ({ historyDetail, methodDialog } = await import('./details.js'));
      if (clickId !== interaction || !control?.isConnected || (action === 'downloadplan' && !dialog.open))
        return;
    } catch {
      const msg = 'Não foi possível carregar os detalhes. Verifique a conexão e tente novamente.';
      if (dialog.open) {
        let status = dialog.querySelector('[role=status]');
        if (!status) {
          status = document.createElement('p');
          status.setAttribute('role', 'status');
          dialog.append(status);
        }
        status.textContent = msg;
      } else flash(msg);
      return;
    }
  }
  const r = calculate(s);
  switch (action) {
    case 'preset':
      Object.assign(s, {
        stage: 0,
        entry: 'ok',
        policy: 'ok',
        outcome: 'accepted',
        extra: arg === 'extra',
        receipt: arg !== 'missing',
        line: arg === 'missing' ? 4 : 2,
      });
      linkFragment(0, s.line, s.receipt);
      render('preset');
      const preset = document.querySelector('[data-scenario="' + arg + '"]');
      if (preset instanceof HTMLElement) preset.focus({ preventScroll: true });
      flash('Conferência reiniciada. ' + cash(calculate(s).review) + ' em revisão.');
      break;
    case 'historyfilter':
      s.month = 0;
      s.filter = Number(arg);
      render('route');
      $('population').focus({ preventScroll: true });
      $('population').scrollIntoView({ block: 'start' });
      break;
    case 'showline':
      s.line = Number(arg);
      linkFragment(0, s.line, s.receipt);
      render('line');
      $('detail').scrollIntoView({ block: 'nearest' });
      break;
    case 'historycase':
      docid = arg;
      openSheet('historycase');
      break;
    case 'origin':
    case 'gate':
    case 'methods':
      openSheet(action);
      break;
    case 'view':
      closeSheet();
      s.view = +arg;
      linkFragment(s.view, s.line, s.receipt);
      render();
      break;
    case 'stage':
      if ((+arg > r.stage && blocked(r)) || +arg > r.stage + 1 || (+arg === 3 && !r.recognized)) return;
      s.stage = +arg;
      render();
      break;
    case 'row':
      s.line = +arg;
      linkFragment(0, s.line, s.receipt);
      render('line');
      break;
    case 'doc':
      docid = arg;
      openSheet('doc');
      break;
    case 'plan':
    case 'evidence':
    case 'draft':
    case 'scenario':
    case 'export':
    case 'reset':
      openSheet(action);
      break;
    case 'gotoLine':
      closeSheet();
      s.line = planFor(s.focus, s.scope).line;
      s.view = 0;
      linkFragment(0, s.line, s.receipt);
      render('line');
      $('detail').scrollIntoView({ block: 'nearest' });
      break;
    case 'confirmreset':
      closeSheet();
      Object.assign(s, initialState());
      history.replaceState(null, '', location.pathname);
      render();
      flash('Documentos originais restaurados.');
      break;
    case 'apply':
      closeSheet();
      Object.assign(s, {
        ...temps,
        entry: 'ok',
        policy: 'ok',
        outcome: 'accepted',
        view: 0,
        stage: 0,
        line: temps.receipt ? 2 : 4,
      });
      linkFragment(0, s.line, s.receipt);
      render();
      flash('Diagnóstico recalculado.');
      break;
    case 'close':
      closeSheet();
      break;
    case 'print':
      closeSheet();
      window.print();
      break;
    case 'tasks':
      save('acoes.csv', taskCSV(r), 'text/csv');
      closeSheet();
      break;
    case 'archive':
      save('dossie.json', archiveJSON(r), 'application/json');
      closeSheet();
      break;
    case 'historycsv':
    case 'fullcsv':
      save(
        action === 'historycsv' ? 'selecao.csv' : 'historico.csv',
        historyCSV(action === 'historycsv' ? selectCases() : archiveData),
        'text/csv',
      );
      closeSheet();
      break;
    case 'downloads':
      closeSheet();
      $('downloads').scrollIntoView({ block: 'center' });
      $('downloads').querySelector('a').focus({ preventScroll: true });
      break;
    case 'csv':
      save('conferencia.csv', csv(r), 'text/csv');
      closeSheet();
      break;
    case 'letter':
      save('minuta.txt', 'EX-01 · Minuta fictícia sem envio\r\n\r\n' + draft(), 'text/plain');
      break;
    case 'downloadplan':
      save('roteiro.txt', planText(planFor(s.focus, s.scope)), 'text/plain');
      break;
    case 'copy': {
      const msg = $('copyStatus');
      try {
        await navigator.clipboard.writeText(draft());
        msg.textContent = 'Minuta copiada.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents($('letter'));
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        msg.textContent = 'Texto selecionado. Use a opção Copiar do seu dispositivo.';
      }
      break;
    }
  }
});

function openRoute() {
  const { line, missing, view, initialModal } = readFragment(location.hash);
  closeSheet();
  if (missing) Object.assign(s, initialState(), { receipt: false });
  s.view = view;
  if (line >= 0) s.line = line;
  render('initial');
  if (initialModal) openSheet(initialModal);
  else if (line >= 0)
    requestAnimationFrame(() => {
      $('detail')?.scrollIntoView({ block: 'nearest' });
    });
  else if (location.hash === '#fatura') $('fatura')?.scrollIntoView();
  else if (location.hash === '#downloads') $('downloads').scrollIntoView();
  else window.scrollTo(0, 0);
}
enableSiteSearch();
openRoute();
window.addEventListener('hashchange', () => {
  if (location.hash === '#main') $('main').focus();
  else openRoute();
});
