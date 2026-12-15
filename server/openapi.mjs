/** Generate the contract for offline QA with node server/openapi.mjs. */
import { pathToFileURL } from 'node:url';
import {
  choices,
  notice,
  edition,
  eventActions,
  measuredPages,
  positions,
  failures,
} from '../src/commercial/catalog.mjs';
import { endpoints } from './contract.mjs';

const closed = (properties, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required,
});
const member = (values) => ({ type: 'string', enum: values });
const ref = (name) => ({ $ref: '#/components/schemas/' + name });
const json = (schema) => ({ 'application/json': { schema } });
const text = (maxLength) => ({ type: 'string', minLength: 1, maxLength });
const email = { ...text(254), format: 'email' };
const aviso = { type: 'string', const: notice };
const codigo = { type: 'string', pattern: '^[A-Za-z0-9_-]{32}$' };
const campaign = { type: 'string', pattern: '^[a-z0-9_-]{1,48}$' };
const schemas = {
  Diagnostico: {
    ...closed(
      {
        nome: text(120),
        email,
        empresa: text(160),
        funcao: member(Object.keys(choices.funcao)),
        aviso,
        embarques_mes: member(Object.keys(choices.embarques_mes)),
        prioridade: member(Object.keys(choices.prioridade)),
        marketing: { type: 'boolean', default: false },
        atribuicao: closed(
          { utm_source: campaign, utm_medium: campaign, utm_campaign: campaign, utm_content: campaign },
          [],
        ),
      },
      ['nome', 'email', 'empresa', 'funcao', 'aviso'],
    ),
    examples: [
      {
        nome: 'Nome fictício',
        email: 'exemplo@example.com',
        empresa: 'Empresa fictícia',
        funcao: 'comex',
        aviso: notice,
      },
    ],
  },
  Privacidade: closed({ email, tipo: member(Object.keys(choices.tipo)) }),
  Preferencia: closed({ aviso, medicao: { type: 'boolean' } }),
  Inscricao: closed({ email, aviso, edicao: { type: 'string', const: edition } }),
  Codigo: closed({ codigo }),
  Recibo: closed({ status: { type: 'string', const: 'recebido' } }),
  Erros: closed({ erros: { type: 'array', items: closed({ campo: text(32), codigo: text(32) }) } }),
  Evento: {
    ...closed({
      id: { type: 'string', format: 'uuid' },
      versao: { type: 'integer', const: 1 },
      rota: member(measuredPages),
      posicao: member(positions),
      evento: member(Object.keys(eventActions)),
      acao: text(80),
    }),
    oneOf: Object.entries(eventActions).map(([name, actions]) => ({
      properties: { evento: { const: name }, acao: member(actions) },
    })),
  },
  Eventos: closed({ eventos: { type: 'array', minItems: 1, maxItems: 20, items: ref('Evento') } }),
};
const input = {
  diagnosticos: 'Diagnostico',
  privacidade: 'Privacidade',
  preferencias: 'Preferencia',
  eventos: 'Eventos',
  'newsletter/inscricoes': 'Inscricao',
  'newsletter/confirmacoes': 'Codigo',
  'newsletter/cancelamentos': 'Codigo',
};
const paths = {};
for (const [route, { dest }] of Object.entries(endpoints)) {
  const type = input[route];
  const queued = ['Diagnostico', 'Privacidade', 'Inscricao'].includes(type);
  const key = !['Preferencia', 'Eventos'].includes(type);
  const content = json(ref(type));
  if (dest) content['application/x-www-form-urlencoded'] = { schema: ref(type) };
  const responses = Object.fromEntries(
    Object.entries(failures).map(([status, description]) => [
      status,
      { description, content: json(ref('Erros')) },
    ]),
  );
  responses[429].headers = { 'Retry-After': { schema: { type: 'integer', minimum: 1 } } };
  if (dest)
    responses[303] = {
      description: 'Envio HTML registrado.',
      headers: { Location: { schema: { type: 'string', const: dest } } },
    };
  if (queued)
    responses[202] = {
      description: 'Registro local persistido. Nenhuma entrega externa é confirmada.',
      content: json(ref('Recibo')),
    };
  else responses[204] = { description: 'Transação concluída.' };
  paths['/api/v1/' + route] = {
    post: {
      operationId: 'post_' + route.replaceAll('/', '_'),
      description:
        'Mesma origem. UTF-8 até 8192 bytes sem compressão. Propriedades desconhecidas ou repetidas são rejeitadas.',
      parameters: key
        ? [
            {
              name: 'Idempotency-Key',
              in: 'header',
              required: false,
              description: 'UUID v4 obrigatório em JSON. O formulário nativo usa deduplicação no servidor.',
              schema: { type: 'string', format: 'uuid' },
            },
          ]
        : [],
      requestBody: { required: true, content },
      responses,
    },
  };
}
paths['/api/v1/preferencias'].get = {
  operationId: 'get_preferencias',
  responses: {
    200: {
      description: 'Escolha atual. Nulo significa ausência de preferência válida.',
      content: json(closed({ aviso, medicao: { type: ['boolean', 'null'] } })),
    },
  },
};
for (const provider of ['crm', 'agenda', 'mail']) {
  paths['/api/v1/hooks/' + provider] = {
    post: {
      operationId: 'hook_' + provider,
      description:
        'Até 131072 bytes. O adaptador autenticado deve validar a mensagem original, a conta e o estado atual. Desativado sem configuração.',
      requestBody: { required: true, content: json({ type: 'object' }) },
      responses: {
        200: { description: 'Recebido ou repetição reconhecida.' },
        401: { description: 'Autenticação recusada.' },
        413: { description: 'Mensagem excede o limite.' },
        422: { description: 'Evento ou vínculo inválido.' },
        503: { description: 'Integração indisponível.' },
      },
    },
  };
}
for (const name of ['live', 'ready'])
  paths['/health/' + name] = {
    get: {
      operationId: 'health_' + name,
      description: 'Somente na rede local.',
      responses: { 200: { description: 'Disponível.' }, 503: { description: 'Indisponível.' } },
    },
  };
export const api = {
  openapi: '3.1.0',
  info: { title: 'Bordak · Conversão e privacidade', version: '1.0.0' },
  paths,
  components: { schemas },
};
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(JSON.stringify(api, null, 2));
