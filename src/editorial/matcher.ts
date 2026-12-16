import { guides, themes } from './catalog.ts';

type Topic = {
  href: string;
  title: string;
  description: string;
  group: string;
};

function words(text: string): string[] {
  return (
    text
      .toLocaleLowerCase('pt-BR')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

export function filterReadings(query: string) {
  if (!query.trim()) return [...guides];
  const tokens = words(query.slice(0, 100));
  const terms = [...new Set(tokens)].slice(0, 8);
  if (!terms.length) return [];
  return guides.filter(guide => {
    const termsInGuide = words([guide.title, guide.description, guide.keywords, themes[guide.theme], guide.format].join(' '));
    return terms.every(prefix => termsInGuide.some(word => word.startsWith(prefix)));
  });
}

type Entry = Topic & { keywords: string };

function isEntry(value: unknown): value is Entry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<Entry>;
  return (
    typeof entry.href === 'string' &&
    /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(entry.href) &&
    [entry.group, entry.title, entry.description, entry.keywords].every(
      (text) => typeof text === 'string' && text.length,
    )
  );
}

export function createIndex(pages: unknown, publicWeb = false) {
  if (!Array.isArray(pages) || !pages.length || !pages.every(isEntry)) throw new Error('Índice inválido.');
  const catalog: Entry[] = [
    ...(publicWeb ? [{
      group: 'Soluções',
      href: '/contato',
      title: 'Preparar roteiro de diagnóstico',
      description: 'Escolha o escopo e a cobrança para baixar uma lista de conferência.',
      keywords: 'contato frete checklist tarifa serviço repetido sobre-estadia documento ausente',
    }] : []),
    ...pages,
    ...guides.map((guide) => ({
      group: 'Leitura',
      href: '/conteudos/' + guide.slug,
      title: guide.title,
      description: guide.description,
      keywords: [themes[guide.theme], guide.format, guide.keywords].join(' '),
    })),
  ];
  const index = catalog.map(({ href, group, title, keywords, description }) => ({
    topic: { href, title, description, group },
    title: words(title),
    keywords: words(group + ' ' + keywords),
    description: words(description),
  }));

  function search(query: string): Topic[] {
    const tokens = words(query.slice(0, 100));
    const terms = [...new Set(tokens)].slice(0, 8);
    if (!terms.length) return [];

    const exact = tokens.join(' ');
    const results: { topic: Topic; score: number }[] = [];
    for (const { topic, title, keywords, description } of index) {
      let score = title.join(' ') === exact ? 16 : 0;
      const found = terms.every((term) => {
        const prefix = (word: string) => word.startsWith(term);
        if (title.some(prefix)) score += 8;
        else if (keywords.some(prefix)) score += 4;
        else if (description.some(prefix)) score += 2;
        else return false;
        return true;
      });
      if (found) results.push({ topic, score });
    }
    return results
      .sort((a, b) => b.score - a.score || a.topic.href.localeCompare(b.topic.href, 'pt-BR'))
      .map(({ topic }) => topic);
  }
  return { topics: index.map((entry) => entry.topic), search };
}
