export const themes = {
  custos: 'Custos de importação',
  'sobre-estadia': 'Sobre-estadia',
  contratos: 'Contratos',
} as const;
export const formats = { artigo: 'Artigo', guia: 'Guia' } as const;
export type Theme = keyof typeof themes;
export type Format = keyof typeof formats;

export const guides = [
  {
    slug: 'custos-de-importacao',
    title: 'Como separar custo logístico de diferença recuperável',
    description:
      'Uma fatura fictícia de R$ 15.390 mostra por que vale separar o valor cobrado, o que precisa de revisão e o crédito comprovado.',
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
    title: 'O que conferir quando a fatura diverge do contrato?',
    description:
      'Duas movimentações com o mesmo valor podem representar serviços diferentes. O registro do terminal ajuda a decidir.',
    theme: 'contratos',
    format: 'guia',
    image: 'guindaste',
    thumbnail: 'guindaste',
    action: 'Abrir guia',
    keywords:
      'automação documental contrato fatura aditivo vigência movimentação portuária segunda cobrança duplicidade evidência comprovante',
  },
] as const;
export type Guide = (typeof guides)[number];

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
