import assert from 'node:assert/strict';
import { test } from 'node:test';
import { articles, readingTime } from '../src/editorial/articles.ts';
import {
  filtersFromHash,
  formats,
  guides,
  hashFromFilters,
  matches,
  themes,
} from '../src/editorial/catalog.ts';
import { search, topics } from '../src/editorial/search.ts';

test('O índice só expõe endereços locais públicos e cada título leva à própria página', () => {
  assert.equal(new Set(topics.map((topic) => topic.href)).size, topics.length);
  for (const topic of topics) {
    assert.match(topic.href, /^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/);
    assert.doesNotMatch(topic.href, /^\/(?:contato|busca|newsletter|api|404)(?:$|\/)/);
    assert.deepEqual(search(topic.title)[0], topic);
  }
  assert.ok(search('e').length > 12, 'Deve haver uma consulta para validar a paginação local');
});

test('Minúsculas, espaços, acentos em NFC ou NFD e repetições preservam a ordem', () => {
  const expected = search('importação');
  assert.ok(expected.length);
  for (const term of [
    'IMPORTACAO',
    '  Importação  ',
    'importação'.normalize('NFD'),
    'Importação,importação',
  ]) {
    assert.deepEqual(search(term), expected);
  }
});

test('Sinônimos e prefixos encontram o assunto certo e termos incompatíveis eliminam o item', () => {
  for (const term of ['sobrestadia', 'sobre-estadia', 'DEmurrage', 'detention', 'prazo liv']) {
    assert.equal(search(term)[0]?.href, '/conteudos/demurrage-e-detention');
  }
  assert.equal(search('roi')[0]?.href, '/simulador');
  assert.equal(search('ERP')[0]?.href, '/metodo');
  assert.equal(search('documental movimentação')[0]?.href, '/conteudos/automacao-documental');
  assert.deepEqual(search('demurrage privacidade'), []);
});

test('A busca limita entradas, ignora termos vazios e não interpreta padrões informados', () => {
  for (const query of ['', ' .... ', 'xxxxxxxxxxx', '/.*+?/', '<img src="secretMarker00777">']) {
    assert.deepEqual(search(query), []);
  }
  assert.deepEqual(search(' '.repeat(100) + 'frete'), []);
  const eight = 'como auditar uma fatura de frete internacional cfo';
  assert.equal(search(eight)[0]?.href, '/solucoes/auditoria-de-fretes');
  assert.deepEqual(search(eight + ' novotermosemresultados'), search(eight));
});

test('Os filtros usam interseção, fragmento ordenado e recuperação de combinações vazias', () => {
  for (const tema of ['', ...Object.keys(themes)]) {
    for (const tipo of ['', ...Object.keys(formats)]) {
      const selected = { tema, tipo };
      assert.deepEqual(filtersFromHash(hashFromFilters(selected)), selected);
    }
  }
  const valid = filtersFromHash('#tipo=guia&tema=contratos');
  assert.equal(hashFromFilters(valid), '#tema=contratos&tipo=guia');
  assert.deepEqual(
    guides.filter((item) => matches(item, valid)).map((item) => item.slug),
    ['automacao-documental'],
  );
  assert.equal(guides.filter((item) => matches(item, { tema: 'contratos', tipo: 'artigo' })).length, 0);
  assert.equal(guides.filter((item) => matches(item, filtersFromHash(''))).length, guides.length);
});

test('Valores desconhecidos, nomes herdados e filtros duplicados são descartados', () => {
  assert.deepEqual(filtersFromHash('#tema=__proto__&tipo=constructor'), { tema: '', tipo: '' });
  assert.deepEqual(filtersFromHash('#tema=contratos&tema=contratos&tipo=guia'), { tema: '', tipo: 'guia' });
  assert.deepEqual(filtersFromHash('#tema=custos&tipo=artigo&tipo=guia'), { tema: 'custos', tipo: '' });
  assert.deepEqual(filtersFromHash('#tema=incerto&tipo=guia&redirecionar=https://example.invalid'), {
    tema: '',
    tipo: 'guia',
  });
});

test('Cada leitura tem dois relacionados distintos, está indexada e tem tempo proporcional ao texto', () => {
  assert.equal(new Set(guides.map((guide) => guide.slug)).size, 3);
  for (const guide of guides) {
    assert.equal(guides.filter((other) => other.slug !== guide.slug).length, 2);
    const blocks = articles[guide.slug];
    assert.ok(readingTime(blocks) > 0);
    assert.equal(search(guide.title)[0]?.href, '/conteudos/' + guide.slug);
    for (const block of blocks.filter((item) => item.kind === 'table')) {
      assert.ok(block.rows.every((row) => row.length === block.headers.length));
    }
  }
  const main = articles['custos-de-importacao'];
  assert.equal(main.filter((block) => block.kind === 'paragraph').length, 15);
  assert.equal(main.filter((block) => block.kind === 'heading').length, 1);
  assert.equal(readingTime(main), 3);
  assert.equal(readingTime([{ kind: 'paragraph', parts: ['palavra '.repeat(201)] }]), 2);
});

test('Catálogo corrompido ou com destinos externos é rejeitado antes de criar links', async () => {
  const { createIndex } = await import('../src/editorial/matcher.ts');
  const entry = { ...topics[0], keywords: 'auditoria' };
  for (const unsafe of [
    null,
    [],
    [{}],
    [{ ...entry, title: null }],
    [{ ...entry, href: 'https://example.invalid' }],
    [{ ...entry, href: '//example.invalid' }],
  ]) {
    assert.throws(() => createIndex(unsafe), /Índice inválido/);
  }
});
