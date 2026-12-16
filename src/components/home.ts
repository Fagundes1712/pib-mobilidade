const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const belt = document.querySelector<HTMLElement>('.belt')!;
const pause = document.querySelector<HTMLButtonElement>('.pause')!;
const banner = document.querySelector<HTMLElement>('.banner');
const noticeButton = banner?.querySelector<HTMLButtonElement>('.pause-notice');
const compact = matchMedia('(max-width: 479.98px)');
if (banner && noticeButton)
  noticeButton.onclick = () => {
    const stop = banner.dataset.paused !== 'true';
    banner.dataset.paused = String(stop);
    noticeButton.setAttribute('aria-label', stop ? 'Retomar destaque' : 'Pausar destaque');
  };
compact.addEventListener('change', motion);
function motion() {
  if (banner && noticeButton) {
    noticeButton.hidden = reduce.matches || !compact.matches;
    banner.dataset.motion = noticeButton.hidden ? 'static' : 'running';
  }
  pause.hidden = reduce.matches;
  belt.dataset.motion = reduce.matches ? 'static' : 'ready';
}
pause.onclick = () => {
  const stop = belt.dataset.paused !== 'true';
  belt.dataset.paused = String(stop);
  pause.setAttribute('aria-label', stop ? 'Retomar faixa' : 'Pausar faixa');
};
motion();
reduce.addEventListener('change', motion);
const track = document.querySelector<HTMLElement>('.slides')!;
const slides = Array.from(track.querySelectorAll<HTMLElement>('.slide'));
const controls = document.querySelector<HTMLElement>('.arrows')!;
const [previous, next] = controls.querySelectorAll('button');
let selected = 0;
function show(i: number, announce = true) {
  selected = Math.max(0, Math.min(slides.length - 1, i));
  const active = document.activeElement;
  previous.disabled = selected === 0;
  next.disabled = selected === slides.length - 1;
  if (active === previous && previous.disabled) next.focus({ preventScroll: true });
  if (active === next && next.disabled) previous.focus({ preventScroll: true });
  slides.forEach((s, j) => {
    s.inert = j !== selected;
  });
  track.style.transform = 'translateX(-' + (slides[selected].offsetLeft - slides[0].offsetLeft) + 'px)';
  if (announce)
    document.getElementById('slide-status')!.textContent =
      'Decisão ' + (selected + 1) + ' de ' + slides.length;
}
previous.onclick = () => show(selected - 1);
next.onclick = () => show(selected + 1);
let start: { x: number; y: number; time: number } | undefined;
track.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || (event.target instanceof Element && event.target.closest('a,button'))) {
    start = undefined;
    return;
  }
  start = { x: event.clientX, y: event.clientY, time: event.timeStamp };
  track.setPointerCapture(event.pointerId);
});
track.addEventListener('pointercancel', () => (start = undefined));
track.addEventListener('pointerup', (event) => {
  if (!start) return;
  const dx = event.clientX - start.x,
    dy = event.clientY - start.y,
    dt = event.timeStamp - start.time;
  start = undefined;
  if (
    Math.abs(dx) > Math.abs(dy) &&
    (Math.abs(dx) > track.clientWidth * 0.15 || (Math.abs(dx) > 24 && Math.abs(dx) > 0.5 * dt))
  )
    show(selected - Math.sign(dx));
});
const resize = new ResizeObserver(() => show(selected, false));
controls.hidden = false;
track.parentElement!.dataset.ready = '';
slides.forEach((s) => resize.observe(s));
show(0, false);
if (!reduce.matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (!reduce.matches && target instanceof HTMLElement) {
          target.dataset.enter = 'active';
          target.addEventListener('animationend', () => delete target.dataset.enter, { once: true });
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -' + Math.round(innerHeight * 0.06) + 'px 0px' },
  );
  for (const el of document.querySelectorAll('.side-art,.side-copy,.center,.rolebox,.end-copy,.lead-row')) {
    if (el.getBoundingClientRect().top > innerHeight) observer.observe(el);
  }
}
