import { calculate } from './modelo.mjs';

const $ = (id) => document.getElementById(id);
const cash = (n) => (n === null ? '—' : 'R$ ' + n.toLocaleString('pt-BR'));
const pct = (n, d) => ((100 * n) / d).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
const icon = (n, sz = 20) =>
  `<svg class="icon" width="${sz}" height="${sz}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const btn = (action, text, cls = 'quiet', attr = '') =>
  `<button type="button" class="${cls}" data-act="${action}" ${attr}>${text}</button>`;
const arrow = icon('arrow-right', 19);
const printIcon = icon('printer', 17);
const short = ['Frete marítimo', 'Movimentação 01', 'Movimentação 02', 'Demurrage', 'Detention'];
const long = ['Frete marítimo', 'Primeira movimentação', 'Segunda movimentação', 'Demurrage', 'Detention'];
const glyph = ['ship', 'forklift', 'container', 'warehouse', 'calendar-days'];
const phases = ['Conferência', 'Contestação', 'Resposta', 'Conciliação'];
const dates = ['10 abr 2026', '10 abr 2026', '13 abr 2026', '17 abr 2026'];
const outcomes = { accepted: 'Aceite integral', partial: 'Aceite parcial', rejected: 'Recusa total' };
const focuses = {
  tarifa: 'Tarifa de frete',
  servico: 'Serviço repetido',
  diarias: 'Sobre-estadia',
  documentos: 'Documento ausente',
};
const scopes = { embarque: 'Um embarque', rota: 'Uma rota', periodo: 'Um período' };
const optionList = (o, s) =>
  Object.entries(o)
    .map(([id, v]) => `<option value="${id}" ${id === s ? 'selected' : ''}>${v}</option>`)
    .join('');
const drop = (id, label, o, value) =>
  `<label class="drop"><span class="sr">${label}</span><select id="${id}">${optionList(o, value)}</select>${icon('chevron-down', 16)}</label>`;
const initialState = () => ({
  month: 0,
  filter: 0,
  policy: 'ok',
  entry: 'ok',
  stage: 0,
  outcome: 'accepted',
  extra: false,
  receipt: true,
  line: 2,
  view: 0,
  focus: 'servico',
  scope: 'embarque',
});
const s = initialState();
function base() {
  return calculate({ ...s, stage: 0 });
}
function documentTable(doc) {
  return `<table class="docgrid"><thead><tr>${doc.columns.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>
 <tbody>${doc.rows.map((c) => `<tr>${c.map((t) => `<td>${t}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function hero(r, compact = false) {
  return `<div class="sea ${compact ? 'compact' : ''}"><div><h1>Xangai ${icon('arrow-right', 49)} Santos</h1>
 <div class="flight"><span>${icon('ship')} BL-01</span><span>${icon('container')} CX-01</span><span>${icon('calendar-days', 18)} ${dates[r.stage]}</span></div></div></div>`;
}
function kpi(label, n, end = '', mod = '') {
  return `<div class="kpi ${mod}"><div><span>${label}</span><b${mod === 'warn' ? ' id="audit-total"' : ''}>${cash(n)}</b></div>${end}</div>`;
}

export {
  $,
  cash,
  pct,
  icon,
  btn,
  arrow,
  printIcon,
  short,
  long,
  glyph,
  phases,
  dates,
  outcomes,
  focuses,
  scopes,
  drop,
  initialState,
  s,
  base,
  documentTable,
  hero,
  kpi,
};
