import type { APIRoute } from 'astro';
import { guides } from '../editorial/catalog';
const paths = [
  '/',
  '/empresa',
  '/acessibilidade',
  '/metodo',
  '/solucoes/auditoria-de-fretes',
  '/exemplo',
  '/simulador',
  '/contato',
  '/seguranca',
  '/conteudos',
  ...guides.map(({ slug }) => '/conteudos/' + slug),
];
export const GET: APIRoute = ({ site }) =>
  new Response(
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      (site ? paths.map((path) => '<url><loc>' + new URL(path, site).href + '</loc></url>').join('') : '') +
      '</urlset>',
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
