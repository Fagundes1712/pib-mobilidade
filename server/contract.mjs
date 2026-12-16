import { domainToASCII } from 'node:url';
import {
  notice,
  edition,
  choices,
  eventActions,
  measuredPages,
  positions,
} from '../src/commercial/catalog.mjs';

// The erasure task and the worker must agree even between hourly maintenance runs.
export const retention = Object.freeze({ request: 90 * 86400, subscriber: 365 * 86400 });

export class Rejection extends Error {
  constructor(status, errors = [], retry) {
    super('Requisição não aceita');
    Object.assign(this, { status, errors, retry });
  }
}
export const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const reject = (status = 400) => {
  throw new Rejection(status);
};
function keys(value, allowed) {
  if (!object(value) || Object.keys(value).some((k) => !allowed.includes(k))) reject();
}

// JSON.parse by itself silently accepts repeated names, including escaped variants.
// After syntax validation, scan only structural tokens and decoded property names.
function parseJson(raw) {
  const value = JSON.parse(raw);
  const stack = [];
  for (const match of raw.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\]]/gsu)) {
    const token = match[0];
    if (token === '{' || token === '[') {
      if (stack.length >= 5) reject();
      stack.push(new Set());
    } else if (token === '}' || token === ']') stack.pop();
    else if (/^\s*:/.test(raw.slice(match.index + token.length))) {
      const name = JSON.parse(token);
      if (stack.at(-1).has(name)) reject();
      stack.at(-1).add(name);
    }
  }
  return value;
}

export function parseBody(bytes, native) {
  try {
    const raw = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    if (!native) return parseJson(raw);
    const values = Object.create(null);
    const decode = (text) => decodeURIComponent(text.replaceAll('+', ' '));
    for (const part of raw.split('&')) {
      const split = part.indexOf('=');
      if (split < 1) reject();
      const key = decode(part.slice(0, split));
      if (Object.hasOwn(values, key)) reject();
      values[key] = decode(part.slice(split + 1));
    }
    return values;
  } catch {
    reject();
  }
}

function address(value) {
  const pieces = value.split('@');
  if (pieces.length !== 2 || !pieces[0] || Buffer.byteLength(pieces[0]) > 64) return;
  const [local, host] = pieces;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return;
  if (!/^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+$/i.test(local)) return;
  if (!/^[\p{L}\p{M}\p{N}.-]+$/u.test(host)) return;
  const domain = domainToASCII(host).toLowerCase();
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(domain)) return;
  const email = local + '@' + domain;
  if (Buffer.byteLength(email) <= 254) return email;
}

export const endpoints = {
  diagnosticos: {
    fields: [
      'nome',
      'email',
      'empresa',
      'funcao',
      'embarques_mes',
      'prioridade',
      'marketing',
      'aviso',
      'atribuicao',
    ],
    dest: '/contato/recebido',
  },
  'newsletter/inscricoes': { fields: ['email', 'aviso', 'edicao'], dest: '/newsletter/confirmar' },
  'newsletter/confirmacoes': { fields: ['codigo'], dest: '/newsletter/concluida' },
  'newsletter/cancelamentos': { fields: ['codigo'], dest: '/newsletter/concluida' },
  privacidade: { fields: ['email', 'tipo'], dest: '/privacidade#direitos' },
  preferencias: { fields: ['aviso', 'medicao'], dest: '/privacidade#preferencias' },
  eventos: { fields: ['eventos'] },
};

export function normalize(route, payload, native) {
  keys(payload, endpoints[route].fields);
  if (route === 'eventos') {
    if (native) reject(415);
    const list = payload.eventos;
    if (!Array.isArray(list) || list.length < 1 || list.length > 20) reject();
    for (const item of list) {
      keys(item, ['id', 'versao', 'rota', 'evento', 'acao', 'posicao']);
      if (
        item.versao !== 1 ||
        typeof item.id !== 'string' ||
        !uuid.test(item.id) ||
        !measuredPages.includes(item.rota) ||
        !positions.includes(item.posicao) ||
        typeof item.evento !== 'string' ||
        !Object.hasOwn(eventActions, item.evento) ||
        !eventActions[item.evento].includes(item.acao)
      )
        reject();
    }
    return { eventos: list };
  }
  const values = {};
  const errors = [];
  for (const name of endpoints[route].fields) {
    const raw = payload[name];
    // No campaign catalogue has been approved. All optional attribution is discarded.
    if (name === 'atribuicao') continue;
    if (name === 'marketing' || name === 'medicao') {
      if (name === 'marketing' && raw === undefined) values[name] = false;
      else if (native && (raw === 'true' || (name === 'medicao' && raw === 'false')))
        values[name] = raw === 'true';
      else if (!native && typeof raw === 'boolean') values[name] = raw;
      else reject();
      continue;
    }
    if (raw !== undefined && typeof raw !== 'string') reject();
    if (/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u.test(raw ?? '')) reject();
    const value = (raw ?? '').normalize('NFC').trim();
    if (name === 'aviso' && value !== notice) throw new Rejection(409, [{ campo: name, codigo: 'versao' }]);
    if (name === 'edicao' && value !== edition) throw new Rejection(409, [{ campo: name, codigo: 'versao' }]);
    if (!value && (name === 'embarques_mes' || name === 'prioridade')) continue;
    if (!value) errors.push({ campo: name, codigo: 'obrigatorio' });
    else if (
      (name === 'email' && !address(value)) ||
      (Object.hasOwn(choices, name) && !Object.hasOwn(choices[name], value)) ||
      (name === 'codigo' && !/^[A-Za-z0-9_-]{32}$/.test(value))
    )
      errors.push({ campo: name, codigo: 'formato' });
    else if ([...value].length > (name === 'nome' ? 120 : name === 'empresa' ? 160 : 254))
      errors.push({ campo: name, codigo: 'limite' });
    else values[name] = name === 'email' ? address(value) : value;
  }
  if (errors.length) throw new Rejection(422, errors);
  return values;
}
