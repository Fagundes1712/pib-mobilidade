export const themes = {
  custos: 'Custos de importação',
  'sobre-estadia': 'Sobre-estadia',
  contratos: 'Contratos',
  conciliacao: 'Conciliação',
  tecnologia: 'Inteligência artificial',
} as const;
export const formats = { artigo: 'Artigo', guia: 'Guia' } as const;
export type Theme = keyof typeof themes;
export type Format = keyof typeof formats;

export const guides = [
  {
    slug: 'custos-de-importacao',
    title: 'Como separar na fatura o custo do transporte de um crédito a recuperar',
    description:
      'Uma fatura fictícia de R$ 15.390 mostra como distinguir o custo do transporte, os valores em revisão e os créditos já comprovados.',
    theme: 'custos',
    format: 'artigo',
    image: 'terminal',
    thumbnail: 'navio',
    action: 'Ler artigo',
    keywords:
      'fatura custos de importação inteligência financeira logística frete marítimo dólar câmbio moeda crédito exemplo ex-01',
  },
  {
    slug: 'demurrage-e-detention',
    title: 'Quais datas conferir na cobrança de sobre-estadia?',
    description:
      'O primeiro passo é localizar a regra de contagem. Depois, compare os registros de entrada, saída e devolução com as datas usadas na fatura.',
    theme: 'sobre-estadia',
    format: 'guia',
    image: 'portao',
    thumbnail: 'portao',
    action: 'Ler guia',
    keywords:
      'detention demurrage sobrestadia sobre-estadia prazo livre dias livres diárias free time recibo contêiner terminal porto',
  },
  {
    slug: 'automacao-documental',
    title: 'O que fazer quando a cobrança diverge do acordo?',
    description:
      'Duas movimentações com o mesmo valor podem representar serviços diferentes. O registro do terminal ajuda a decidir.',
    theme: 'contratos',
    format: 'guia',
    image: 'guindaste',
    thumbnail: 'guindaste',
    action: 'Ler guia',
    keywords:
      'automação documental contrato fatura aditivo vigência movimentação portuária segunda cobrança duplicidade evidência comprovante',
  },
  {
    slug: 'do-alerta-ao-credito',
    title: 'Como acompanhar uma cobrança até o crédito final?',
    description:
      'Uma linha de R$ 920 pode terminar em correção, crédito ou confirmação do serviço. Veja como registrar cada desfecho uma única vez.',
    theme: 'conciliacao',
    format: 'artigo',
    image: 'navio',
    thumbnail: 'portao',
    action: 'Ler artigo',
    keywords: 'contestação divergência disputa abatimento reembolso conciliação financeira crédito pagamento duplicidade',
  },
  {
    slug: 'rateio-de-frete-por-produto',
    title: 'Quanto do frete pertence a cada produto?',
    description:
      'Dividir o frete por peso ou por volume muda o custo por unidade. Compare os dois critérios para uma carga com dois produtos.',
    theme: 'custos',
    format: 'artigo',
    image: 'guindaste',
    thumbnail: 'guindaste',
    action: 'Ler artigo',
    keywords: 'rateio SKU unidade peso cubagem volume margem alocação centro custo distribuição produto',
  },
  {
    slug: 'ia-na-auditoria-de-fretes',
    title: 'O que a IA deve conferir antes de sugerir um ajuste?',
    description:
      'Um recibo reaparece com outro nome. Veja como cruzar os dados do contêiner e da movimentação e quando pedir uma decisão humana.',
    theme: 'tecnologia',
    format: 'artigo',
    image: 'portao',
    thumbnail: 'navio',
    action: 'Ler artigo',
    keywords: 'IA inteligência artificial automação agente extração permissão revisão humana documento evidência',
  },
] as const;
export type Guide = (typeof guides)[number];

type Slug = Guide['slug'];
const followUps: Record<Slug, [Slug, Slug]> = {
  'custos-de-importacao': ['do-alerta-ao-credito', 'automacao-documental'],
  'demurrage-e-detention': ['custos-de-importacao', 'do-alerta-ao-credito'],
  'automacao-documental': ['ia-na-auditoria-de-fretes', 'demurrage-e-detention'],
  'do-alerta-ao-credito': ['automacao-documental', 'rateio-de-frete-por-produto'],
  'rateio-de-frete-por-produto': ['custos-de-importacao', 'demurrage-e-detention'],
  'ia-na-auditoria-de-fretes': ['automacao-documental', 'do-alerta-ao-credito'],
};

export function relatedGuides(guide: Guide) {
  return followUps[guide.slug].map(slug => guides.find(item => item.slug === slug)!);
}

export type Selection = { tema: Theme | ''; tipo: Format | '' };

function facet<T extends string>(hash: URLSearchParams, key: string, options: Record<T, string>): T | '' {
  const values = hash.getAll(key);
  return values.length === 1 && Object.hasOwn(options, values[0]) ? (values[0] as T) : '';
}

export function filtersFromHash(hash: string): Selection {
  const pairs = new URLSearchParams(hash.replace(/^#/, ''));
  return { tema: facet(pairs, 'tema', themes), tipo: facet(pairs, 'tipo', formats) };
}

export function hashFromFilters({ tema, tipo }: Selection): string {
  const hash = new URLSearchParams();
  if (Object.hasOwn(themes, tema)) hash.set('tema', tema);
  if (Object.hasOwn(formats, tipo)) hash.set('tipo', tipo);
  return hash.size ? '#' + hash : '';
}

export function matches(guide: Guide, { tema, tipo }: Selection) {
  return (!tema || guide.theme === tema) && (!tipo || guide.format === tipo);
}
