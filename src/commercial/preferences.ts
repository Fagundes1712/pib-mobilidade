import { notice, measuredPages } from './catalog.mjs';
import { enableEvents, stopEvents } from './events';

const endpoint = '/api/v1/preferencias';
const panel = document.querySelector<HTMLDialogElement>('#privacy-panel')!;
const measure = panel.querySelector<HTMLInputElement>('#privacy-measure')!;
const note = document.getElementById('cookie-note');
const message = document.getElementById('choice-feedback')!;
const openButton = document.getElementById('privacy-open');
if (openButton) openButton.hidden = false;
const storageKey = 'bordak:negativa';
const updates = 'bordak:preferencias';
const canMeasure = measuredPages.includes(location.pathname.replace(/\/$/, '') || '/');
let epoch = 0;
let opener: HTMLElement | null = null;
let active = false;
let pending = false;
let saving = false;
let dismissed = false;

// A refusal always wins over an old receipt, including when the browser is offline.
function refusal(): string | null {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return 'unavailable';
  }
}
function setLocal(value: string | null, sync = false) {
  try {
    if (value === null) localStorage.removeItem(storageKey);
    else localStorage.setItem(storageKey, value);
    if (sync) localStorage.setItem(updates, crypto.randomUUID());
  } catch {
    /* Privacy modes can disable storage. Tracking remains off. */
  }
}
function render(choice: boolean | null) {
  active = choice === true && !refusal();
  measure.checked = active;
  if (!active) stopEvents();
  else if (canMeasure) enableEvents();
  if (note) note.hidden = dismissed || choice !== null || pending;
  const info = document.getElementById('privacy-state');
  if (info) info.textContent = 'Medição de uso ' + (active ? 'ativada.' : 'desativada.');
}
function status(text: string) {
  document.querySelectorAll('.pref-status').forEach((el) => {
    el.textContent = text;
  });
}
async function read() {
  const response = await fetch(endpoint, { cache: 'no-store', signal: AbortSignal.timeout(5500) });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error();
  const data = await response.json();
  if (data.aviso !== notice || ![null, true, false].includes(data.medicao)) throw new Error();
  return data.medicao as boolean | null;
}
async function refresh() {
  if (saving) return;
  const id = ++epoch;
  stopEvents();
  if (refusal() === 'pending') {
    pending = true;
    render(false);
    if (navigator.onLine) await save(false, true);
    return;
  }
  pending = false;
  try {
    const result = await read();
    if (id === epoch) render(result);
  } catch {
    if (id === epoch) render(null);
  }
}
async function save(value: boolean, retry = false) {
  if (saving && value) return;
  if (value && refusal() === 'unavailable') {
    render(false);
    status(
      'O navegador bloqueou o armazenamento necessário para lembrar esta escolha. A medição continua desativada.',
    );
    return;
  }
  const id = ++epoch;
  pending = !value;
  if (!value) setLocal('pending');
  saving = true;
  stopEvents();
  if (!value) {
    active = false;
    measure.checked = false;
  }
  status('Registrando escolha…');
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({ medicao: value, aviso: notice }),
      signal: AbortSignal.timeout(5500),
    });
    if (id !== epoch) return;
    if (response.status === 409) {
      status('O aviso mudou. Recarregue a página e confira a versão atual.');
      return;
    }
    if (response.status !== 204 || (await read()) !== value) throw new Error();
    if (id !== epoch) return;
    pending = false;
    setLocal(value ? null : 'off', !retry);
    if (value && refusal()) throw new Error();
    render(value);
    message.textContent = 'Preferências salvas. Medição ' + (active ? 'ativada.' : 'desativada.');
    status('');
    if (!retry && panel.open) panel.close();
    else if (!retry && note)
      document
        .querySelector<HTMLAnchorElement>('footer a[href="/privacidade#preferencias"]')
        ?.focus({ preventScroll: true });
  } catch {
    if (id !== epoch) return;
    active = false;
    measure.checked = false;
    setLocal(value ? 'off' : 'pending');
    status('Medição desativada. Não foi possível confirmar a escolha no servidor. Tente novamente.');
  } finally {
    if (id === epoch) saving = false;
  }
}
function manage(button: HTMLElement | null) {
  if (panel.open) return;
  opener = button;
  measure.checked = active;
  status(pending ? 'A recusa está ativa neste navegador. Falta a confirmação do servidor.' : '');
  panel.showModal();
}
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLElement>('[data-manage],a[href="/privacidade#preferencias"]');
  if (!button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  manage(button);
});
panel.addEventListener('close', () => {
  if (opener && opener.getClientRects().length) opener.focus({ preventScroll: true });
  else
    (openButton || document.querySelector<HTMLElement>('a[href="/privacidade#preferencias"]'))?.focus({
      preventScroll: true,
    });
  opener = null;
});
document.getElementById('close-privacy')!.addEventListener('click', () => panel.close());
document.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((button) => {
  button.addEventListener('click', () => void save(button.dataset.choice === 'yes'));
});
document.getElementById('save-privacy')!.addEventListener('click', () => void save(measure.checked));
window.addEventListener('storage', (e) => {
  if (e.key === storageKey || e.key === null) {
    ++epoch;
    saving = false;
    pending = refusal() === 'pending';
    render(false);
  }
  if (e.key === updates) void refresh();
});
window.addEventListener('online', () => {
  if (pending) void save(false, true);
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) void refresh();
});
window.addEventListener('pagehide', () => {
  stopEvents();
});
document.addEventListener('keydown', (event) => {
  if (
    event.key === 'Escape' &&
    !panel.open &&
    note &&
    !note.hidden &&
    note.contains(document.activeElement)
  ) {
    dismissed = true;
    note.hidden = true;
    document.querySelector<HTMLAnchorElement>('a[href="/privacidade#preferencias"]')?.focus();
  }
});
void refresh();
if (location.pathname.replace(/\/$/, '') === '/privacidade' && location.hash === '#preferencias')
  manage(null);
