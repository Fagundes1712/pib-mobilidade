import pages from './pages.json' with { type: 'json' };
import { createIndex } from './matcher.ts';

// No build, a mesma lista gera o diretório acessível sem JavaScript.
export const { topics, search } = createIndex(pages, import.meta.env?.PUBLIC_BORDAK_WEB === '1');
