import { eventActions, measuredPages, positions } from './catalog.mjs';
type Kind = keyof typeof eventActions;
type Item = { id: string; versao: 1; evento: Kind; rota: string; acao: string; posicao: string };
const route = location.pathname.replace(/\/$/, '') || '/';
let measuring = false;
let queue: Item[] = [];
let timer = 0;
let pageSeen = false;
const depths = new Set<number>();
const steps = new Set<string>();
let roiStarted = false;
let formStarted = false;
let complete = false;

function flush() {
  clearTimeout(timer);
  if (!measuring || !queue.length) return;
  const events = queue.splice(0, 20);
  // No durable queue, retries, cookies set by script or third party collectors.
  void fetch('/api/v1/eventos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    cache: 'no-store',
    body: JSON.stringify({ eventos: events }),
  }).catch(() => {});
}
export function track(kind: Kind, action: string, position = 'body') {
  if (!measuring || !eventActions[kind].includes(action) || !positions.includes(position)) return;
  queue.push({
    id: crypto.randomUUID(),
    versao: 1,
    evento: kind,
    rota: route,
    acao: action,
    posicao: position,
  });
  if (queue.length >= 20) flush();
  else if (queue.length === 1) timer = window.setTimeout(flush, 650);
}
function impression() {
  if (!measuring || pageSeen || document.visibilityState !== 'visible') return;
  pageSeen = true;
  track('page_view', 'view');
}
export function enableEvents() {
  measuring = measuredPages.includes(route);
  impression();
}
export function stopEvents() {
  clearTimeout(timer);
  queue = [];
  measuring = false;
  steps.clear();
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
  else impression();
});
window.addEventListener('pagehide', flush);
window.addEventListener(
  'scroll',
  () => {
    if (!measuring) return;
    const amount = (scrollY + innerHeight) / document.documentElement.scrollHeight;
    for (const percent of [25, 50, 75, 90]) {
      if (amount * 100 >= percent && !depths.has(percent)) {
        depths.add(percent);
        track('scroll_depth', String(percent));
      }
    }
  },
  { passive: true },
);
document.addEventListener('input', (event) => {
  if (!measuring || !(event.target instanceof Element)) return;
  if (!roiStarted && route === '/simulador' && event.target.closest('main')) {
    track('roi_start', 'edit');
    roiStarted = true;
  }
  if (!formStarted && event.target.closest('#form-diagnosticos')) {
    track('form_start', 'edit');
    formStarted = true;
  }
});
document.addEventListener('bordak:roi', () => track('roi_calculated', 'result'));
document.addEventListener(
  'submit',
  (event) => {
    if (event.target instanceof Element && event.target.matches('[data-track="search"]'))
      track('search', 'submit');
  },
  true,
);
document.addEventListener(
  'click',
  (event) => {
    if (!measuring || !event.isTrusted || !(event.target instanceof Element)) return;
    const source = event.target.closest<HTMLElement>('a,button,summary,[data-step],[data-track]');
    if (!source) return;
    const position =
      source.dataset.position ||
      (source.closest('header,#menu') ? 'header' : source.closest('footer') ? 'footer' : 'body');
    const { step, track: action } = source.dataset;
    if (action === 'share') track('article_share', 'share', 'article');
    else if (action === 'menu' && !source.closest('details[open]')) track('menu_open', 'menu', 'header');
    else if (action === 'print' && route === '/simulador') track('roi_print', 'print');
    else if (step && route === '/exemplo') {
      track('demo_step', step);
      steps.add(step);
      if (!complete && ['fontes', 'regra', 'relatorio'].every((item) => steps.has(item))) {
        track('demo_complete', 'complete');
        complete = true;
      }
    } else if (source.tagName === 'SUMMARY') {
      const detail = source.closest('details');
      if (detail && !detail.open) {
        if (route === '/metodo' && detail.dataset.faq) track('faq_open', detail.dataset.faq);
        if (route === '/solucoes/auditoria-de-fretes' && detail.dataset.role)
          track('role_open', detail.dataset.role);
      }
    } else if (source instanceof HTMLAnchorElement && source.origin === location.origin) {
      const path = source.pathname.replace(/\/$/, '') || '/';
      if (measuredPages.includes(path)) track(action === 'cta' ? 'cta_click' : 'nav_click', path, position);
    }
  },
  true,
);
