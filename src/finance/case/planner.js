import { planFor } from './roteiro.mjs';
import { s, btn, icon, drop, focuses, scopes } from './state.js';
export { planFor };
export function planner() {
  const p = planFor(s.focus, s.scope);
  return `<div class="pair"><div>O que conferir?${drop('focus', 'Escolher cobrança', focuses, s.focus)}</div><div>Qual o recorte?${drop('scope', 'Definir escopo', scopes, s.scope)}</div></div>
 <div class="planbody" aria-live="polite"><div class="dochead"><span>${p.owner}</span><span>${p.scope}</span></div>
 <h3>${p.goal}</h3><div class="planlist"><div><b>Documentos</b>${p.documents.map((x) => '<p>' + icon('file-text', 16) + x + '</p>').join('')}</div><div><b>O que verificar</b>${p.checks.map((x) => '<p>' + icon('check', 16) + x + '</p>').join('')}</div></div>
 <div class="resolution">${icon('clipboard-check', 20)}<div><b>${p.deliverable}</b><p>${p.decision}</p></div></div>
 <p class="fine">${p.caseRef}</p></div>
 <div class="modalactions">${
   btn('gotoLine', 'Ver item no caso ' + icon('arrow-up-right', 17), 'quiet') +
   btn('downloadplan', icon('download', 17) + 'Baixar roteiro', 'gold')
 }</div>`;
}
