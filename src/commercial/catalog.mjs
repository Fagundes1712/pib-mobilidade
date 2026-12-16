/** Values shared by the compiled forms and their server-side validators. */
export const notice = 'site-v1';
export const edition = 'guias-v1';
export const choices = {
  funcao: {
    financeiro: 'Financeiro',
    logistica: 'Logística',
    comex: 'Comércio exterior',
    direcao: 'Direção',
    compras: 'Compras',
    operacoes: 'Operações',
    outro: 'Outra',
  },
  embarques_mes: {
    0: '0',
    '1-49': '1–49',
    '50-199': '50–199',
    '200+': '200 ou mais',
    desconhecida: 'Não sei informar',
  },
  prioridade: {
    contratos: 'Contratos',
    fretes: 'Fretes',
    sobrestadia: 'Sobre-estadia',
    documentos: 'Documentos',
    visibilidade: 'Visibilidade dos custos',
    outro: 'Outro',
  },
  tipo: {
    acesso: 'Acesso aos dados',
    correcao: 'Correção',
    exclusao: 'Exclusão',
    revogacao: 'Revogação de consentimento',
    oposicao: 'Oposição',
    informacao: 'Outras informações',
  },
};
export const feedback = {
  nome: 'Informe seu nome.',
  empresa: 'Informe sua empresa.',
  email: 'Confira o e-mail, incluindo o trecho depois de @.',
  funcao: 'Escolha sua área de atuação.',
  prioridade: 'Escolha uma prioridade da lista.',
  embarques_mes: 'Escolha uma faixa de embarques.',
  tipo: 'Selecione o tipo de solicitação.',
  codigo: 'Confira o código. Ele pode estar incorreto ou vencido.',
  aviso: 'O aviso de privacidade mudou. Confira o texto antes de continuar.',
  marketing: 'Revise a escolha sobre comunicações editoriais.',
  edicao: 'Confira os termos atuais da inscrição.',
};
export const failures = {
  400: 'Não foi possível validar o pedido. Confira os campos e tente novamente.',
  403: 'Reabra o formulário nesta página antes de tentar novamente.',
  409: 'O pedido foi alterado. Confira os campos antes de confirmar o novo envio.',
  413: 'Os dados excederam o limite do formulário. Reduza o tamanho dos campos.',
  415: 'Formato de envio incompatível. Use o formulário da página.',
  422: 'Revise os campos indicados.',
  429: 'Muitas tentativas em sequência. Aguarde antes de tentar novamente.',
  503: 'Não conseguimos confirmar o recebimento. Confira a conexão e tente novamente.',
};
// A version conflict requires a current form, unlike reuse of a key with edited data.
export function versionIssue(status, errors) {
  if (status !== 409 || !Array.isArray(errors)) return null;
  const issue = errors.find((item) => item?.codigo === 'versao' && ['aviso', 'edicao'].includes(item.campo));
  if (!issue) return null;
  return {
    title: issue.campo === 'aviso' ? 'O aviso de privacidade mudou.' : 'As condições de inscrição mudaram.',
    instructions: 'Leia o aviso atualizado e recarregue o formulário antes de confirmar um novo envio.',
  };
}
export const measuredPages = [
  '/',
  '/exemplo',
  '/simulador',
  '/metodo',
  '/empresa',
  '/acessibilidade',
  '/busca',
  '/solucoes/auditoria-de-fretes',
  '/seguranca',
  '/conteudos',
  '/conteudos/custos-de-importacao',
  '/conteudos/demurrage-e-detention',
  '/conteudos/automacao-documental',
  '/conteudos/do-alerta-ao-credito',
  '/conteudos/rateio-de-frete-por-produto',
  '/conteudos/ia-na-auditoria-de-fretes',
  '/contato',
];
export const positions = ['header', 'footer', 'hero', 'body', 'end', 'article'];
export const eventActions = {
  page_view: ['view'],
  scroll_depth: ['25', '50', '75', '90'],
  nav_click: measuredPages,
  cta_click: measuredPages,
  menu_open: ['menu'],
  search: ['submit'],
  role_open: Array.from({ length: 11 }, (_, index) => 'role-' + String(index + 1).padStart(2, '0')),
  faq_open: Array.from({ length: 7 }, (_, index) => 'faq-0' + (index + 1)),
  demo_step: ['fontes', 'regra', 'excecao', 'cenario', 'relatorio'],
  demo_complete: ['complete'],
  roi_start: ['edit'],
  roi_calculated: ['result'],
  roi_print: ['print'],
  form_start: ['edit'],
  form_error: ['validation', 'unavailable', 'network', 'rate'],
  form_submit: ['submit'],
  article_share: ['share'],
  newsletter: ['submit'],
  web_vital: [
    'lcp-good',
    'lcp-fair',
    'lcp-poor',
    'cls-good',
    'cls-fair',
    'cls-poor',
    'inp-good',
    'inp-fair',
    'inp-poor',
  ],
};
