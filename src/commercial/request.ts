import { feedback, failures, versionIssue } from './catalog.mjs';
import { track } from './events';
type ErrorField = keyof typeof feedback;
type Problem = { campo: ErrorField; codigo: string };
const messages: Record<number, string> = failures;

function activate(form: HTMLFormElement) {
  const summary = form.querySelector<HTMLElement>('.form-errors')!;
  const status = form.querySelector<HTMLElement>('[role=status]')!;
  const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const fields = Array.from(
    form.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input:not([type=hidden]),select'),
  );
  const diagnostic = form.id === 'form-diagnosticos';
  let id = '';
  let busy = false;
  let needsRefresh = false;
  let lockedUntil = 0;
  function clear() {
    summary.replaceChildren();
    summary.hidden = true;
    form.querySelectorAll('.field-error').forEach((el) => el.remove());
    for (const field of fields) {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  }
  function problem(code: number, errors: Problem[] = []) {
    clear();
    const title = document.createElement('strong');
    const issue = versionIssue(code, errors);
    needsRefresh = !!issue;
    title.textContent = issue?.title ?? messages[code] ?? messages[503];
    summary.append(title);
    const list = document.createElement('ul');
    if (issue) {
      const help = document.createElement('p');
      help.textContent = issue.instructions;
      summary.append(help);
      const privacy = document.createElement('a');
      privacy.id = 'review-notice';
      privacy.href = '/privacidade';
      privacy.target = '_blank';
      privacy.rel = 'noopener noreferrer';
      privacy.textContent = 'Reler o aviso de privacidade (nova aba)';
      const reload = document.createElement('button');
      reload.type = 'button';
      reload.id = 'refresh-form';
      reload.textContent = 'Recarregar formulário';
      reload.addEventListener('click', async () => {
        reload.disabled = true;
        help.setAttribute('role', 'status');
        help.textContent = 'Verificando a versão do formulário…';
        try {
          // Fetch only the current public template. Keep the visitor's fields in place.
          const fresh = await fetch(diagnostic ? '/contato' : '/conteudos', {
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.timeout(10000),
          });
          if (!fresh.ok || !fresh.headers.get('content-type')?.includes('text/html')) throw new Error();
          const page = new DOMParser().parseFromString(await fresh.text(), 'text/html');
          const current = page.getElementById(form.id);
          const inputs = form.querySelectorAll<HTMLInputElement>(
            'input[type=hidden][name=aviso],input[type=hidden][name=edicao]',
          );
          if (!current || !inputs.length) throw new Error();
          const versions = Array.from(inputs, (field) => {
            const value = current.querySelector<HTMLInputElement>(
              'input[type=hidden][name="' + field.name + '"]',
            )?.value;
            if (!value || !/^[a-z0-9-]{1,32}$/.test(value)) throw new Error();
            return { field, value };
          });
          if (!versions.some(({ field, value }) => field.value !== value)) throw new Error();
          for (const { field, value } of versions) field.value = value;
          const marketing = form.querySelector<HTMLInputElement>('[name=marketing]');
          if (marketing) marketing.checked = false;
          help.textContent = 'Formulário atualizado. Os dados digitados foram preservados.';
          const label = document.createElement('label');
          const consent = document.createElement('input');
          consent.type = 'checkbox';
          consent.id = 'confirm-version';
          consent.addEventListener('change', () => {
            needsRefresh = !consent.checked;
            submit.disabled = needsRefresh;
          });
          label.append(consent, 'Li o aviso atualizado e quero continuar.');
          reload.replaceWith(label);
          consent.focus();
        } catch {
          help.textContent =
            'Não foi possível obter a versão atual. Seus dados continuam aqui. Tente recarregar o formulário novamente.';
          reload.disabled = false;
        }
      });
      for (const link of [privacy, reload]) {
        const row = document.createElement('li');
        row.append(link);
        list.append(row);
      }
    }
    for (const { campo, codigo } of errors) {
      if (issue && codigo === 'versao') continue;
      if (!Object.hasOwn(feedback, campo)) continue;
      const field = fields.find((x) => x.name === campo);
      const row = document.createElement('li');
      const msg = codigo === 'limite' ? 'Reduza o tamanho deste campo.' : feedback[campo];
      if (field) {
        const info = document.createElement('span');
        info.textContent = msg;
        info.id = 'erro-' + campo;
        info.className = 'field-error';
        field.setAttribute('aria-invalid', 'true');
        field.setAttribute('aria-describedby', info.id);
        field.after(info);
        const link = document.createElement('a');
        link.href = '#' + field.id;
        link.textContent = msg;
        link.addEventListener('click', (event) => {
          event.preventDefault();
          field.focus();
        });
        row.append(link);
      } else row.textContent = msg;
      list.append(row);
    }
    if (list.children.length) summary.append(list);
    summary.hidden = false;
    summary.focus();
    if (diagnostic)
      track(
        'form_error',
        code === 429 ? 'rate' : code === 503 ? 'network' : code === 422 ? 'validation' : 'unavailable',
      );
  }
  form.addEventListener('input', () => {
    id = '';
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || needsRefresh || Date.now() < lockedUntil) return;
    clear();
    const bad: Problem[] = [];
    for (const field of fields) {
      if (!field.validity.valid || (field.required && !field.value.trim()))
        bad.push({ campo: field.name as ErrorField, codigo: 'formato' });
    }
    if (bad.length) return problem(422, bad);
    busy = true;
    if (diagnostic) track('form_submit', 'submit');
    const body = Object.fromEntries(new FormData(form));
    id ||= crypto.randomUUID();
    status.textContent = 'Enviando pedido…';
    submit.disabled = true;
    fields.forEach((field) => (field.disabled = true));
    form.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': id },
        body: JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(10000),
        redirect: 'error',
      });
      const result = response.headers.get('content-type')?.includes('application/json')
        ? await response.json()
        : null;
      if (
        (response.status === 202 &&
          result?.status === 'recebido' &&
          (diagnostic || form.id === 'form-privacidade')) ||
        (response.status === 204 && !diagnostic && form.id !== 'form-privacidade')
      ) {
        form.reset();
        id = '';
        const next = form.dataset.destination!;
        if (next.startsWith('/privacidade#')) {
          location.replace('/privacidade#direitos');
          location.reload();
        } else location.assign(next);
        return;
      }
      if (response.status === 409) id = '';
      if (response.status === 429) {
        const seconds = Math.max(1, Math.min(86400, Number(response.headers.get('Retry-After')) || 60));
        lockedUntil = Date.now() + seconds * 1000;
        window.setTimeout(() => {
          submit.disabled = false;
          status.textContent = 'Você pode tentar novamente.';
        }, seconds * 1000);
      }
      problem(response.status, Array.isArray(result?.erros) ? result.erros : []);
    } catch {
      problem(503);
    } finally {
      busy = false;
      fields.forEach((field) => (field.disabled = false));
      submit.disabled = needsRefresh || Date.now() < lockedUntil;
      form.removeAttribute('aria-busy');
      status.textContent = !needsRefresh && submit.disabled ? 'Aguarde para tentar novamente.' : '';
    }
  });
  form.noValidate = true;
}
if (typeof window.crypto?.randomUUID === 'function' && typeof AbortSignal.timeout === 'function')
  document.querySelectorAll<HTMLFormElement>('form.request').forEach(activate);
