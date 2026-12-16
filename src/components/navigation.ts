const mast = document.querySelector<HTMLElement>('.mast')!;
const groups = Array.from(mast.querySelectorAll<HTMLDetailsElement>('details'));
const search = document.getElementById('pesquisa')!;
const searchTrigger = mast.querySelector<HTMLAnchorElement>('.search-open')!;
const burger = mast.querySelector<HTMLButtonElement>('.burger')!;
const menu = document.querySelector<HTMLDialogElement>('#menu')!;
const root = menu.querySelector<HTMLElement>('.drawer-root')!;
const narrow = () => !!burger.offsetWidth;
const hover = matchMedia('(hover:hover) and (pointer:fine)');
let current: HTMLButtonElement | null = null;

function closeGroups(except?: HTMLDetailsElement) {
  for (const group of groups) if (group !== except) group.open = false;
}

function positionGroup(group: HTMLDetailsElement) {
  const panel = group.querySelector<HTMLElement>('.group-panel')!;
  const frame = mast.querySelector('.mast-row')!.getBoundingClientRect();
  const offset = group.getBoundingClientRect().left - frame.left;
  panel.style.setProperty('--dock', Math.max(0, Math.min(offset, frame.width - panel.offsetWidth)) + 'px');
  panel.style.setProperty('--announcement', Math.max(0, frame.y) + 'px');
}

for (const group of groups) {
  const summary = group.querySelector('summary')!;
  let leave = 0;
  let expandedByHover = false;
  group.addEventListener('pointerenter', (event) => {
    clearTimeout(leave);
    if (!hover.matches || event.pointerType !== 'mouse' || group.open || !search.hidden) return;
    if (groups.some((other) => other !== group && other.matches(':focus-within'))) return;
    closeGroups(group);
    group.open = true;
    expandedByHover = true;
  });
  group.addEventListener('pointerleave', () => {
    clearTimeout(leave);
    leave = window.setTimeout(() => {
      if (expandedByHover && !group.matches(':focus-within')) group.open = false;
    }, 150);
  });
  // O primeiro clique mantém aberto o grupo apresentado ao passar o ponteiro.
  summary.addEventListener('click', (event) => {
    if (group.open && expandedByHover && event.detail > 0) event.preventDefault();
    expandedByHover = false;
  });
  group.addEventListener('toggle', () => {
    if (!group.open) expandedByHover = false;
    if (group.open) {
      closeGroups(group);
      positionGroup(group);
    }
  });
  summary.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      group.open = true;
      group.querySelector('a')?.focus();
    }
  });
  group.addEventListener('focusout', (e) => {
    if (e.relatedTarget instanceof Node && !group.contains(e.relatedTarget)) group.open = false;
  });
}
function closeSearch(restore = true) {
  if (search.hidden) return;
  search.hidden = true;
  search.querySelector('form')?.reset();
  searchTrigger.setAttribute('aria-expanded', 'false');
  if (restore) searchTrigger.focus();
}
searchTrigger.addEventListener('click', (event) => {
  if (document.getElementById('busca-desktop')?.closest('form')?.hidden !== false) return;
  event.preventDefault();
  closeGroups();
  search.hidden = false;
  searchTrigger.setAttribute('aria-expanded', 'true');
  document.getElementById('busca-desktop')?.focus();
});
search.querySelector(':scope > button')!.addEventListener('click', () => closeSearch());
mast.addEventListener('focusout', (e) => {
  if (e.relatedTarget instanceof Node && !mast.contains(e.relatedTarget)) closeSearch(false);
});
document.addEventListener('pointerdown', (e) => {
  if (!(e.target instanceof Element)) return;
  if (!e.target.closest('.nav-group')) closeGroups();
  if (!mast.contains(e.target)) closeSearch(false);
});
document.addEventListener('keydown', (e) => {
  if (e.isComposing || e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  const active = groups.find((group) => group.open);
  if (active) {
    active.open = false;
    active.querySelector('summary')?.focus();
  } else closeSearch();
});
function back(restore = true) {
  if (!current) return;
  document.getElementById(current.getAttribute('aria-controls')!)!.hidden = true;
  root.hidden = false;
  if (restore) current.focus();
  current = null;
}
burger.addEventListener('click', () => {
  closeGroups();
  menu.showModal();
  burger.setAttribute('aria-expanded', 'true');
});
menu.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return;
  const entry = e.target.closest<HTMLButtonElement>('button.drawer-entry');
  if (entry) {
    current = entry;
    root.hidden = true;
    const level = document.getElementById(entry.getAttribute('aria-controls')!)!;
    level.hidden = false;
    level.querySelector('button')?.focus();
  } else if (e.target.closest('.drawer-back')) back();
  else if (e.target.closest('a,.burger')) menu.close();
});
menu.addEventListener('cancel', (e) => {
  if (current) {
    e.preventDefault();
    back();
  }
});
menu.addEventListener('close', () => {
  // The browser may already have restored focus before this queued event fires.
  if (menu.open) return;
  back(false);
  menu.querySelector('form')?.reset();
  burger.setAttribute('aria-expanded', 'false');
  const focused = document.activeElement;
  if (focused && focused !== document.body && focused !== burger && !menu.contains(focused)) return;
  if (narrow()) burger.focus({ preventScroll: true });
  else mast.querySelector<HTMLElement>('.wide-menu a')?.focus({ preventScroll: true });
});
function resizeNav() {
  if (!narrow() && menu.open) menu.close();
  if (narrow()) {
    const restore = mast.querySelector('.wide-menu:focus-within, .search-bar:focus-within');
    if (restore) burger.focus({ preventScroll: true });
    closeGroups();
    closeSearch(false);
  } else groups.filter((g) => g.open).forEach(positionGroup);
}
window.addEventListener('resize', resizeNav);
new ResizeObserver(resizeNav).observe(mast);
window.addEventListener('pageshow', () => {
  closeGroups();
  closeSearch(false);
  if (menu.open) menu.close();
});
mast.dataset.nav = 'ready';
