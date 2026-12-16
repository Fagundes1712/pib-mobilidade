import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { HtmlValidate } from 'html-validate';
import stylelint from 'stylelint';

const output = process.argv.includes('--web') ? 'dist-web' : 'dist';
const checker = new HtmlValidate();
const pages = readdirSync(output, { recursive: true }).filter((file) => file.endsWith('.html'));
if (!pages.includes('index.html')) throw Error('Execute npm run build antes de validar o HTML.');
for (const file of pages) {
  const path = join(output, file);
  const report = await checker.validateFile(path);
  for (const result of report.results)
    for (const m of result.messages) {
      console.error(path, m.line, m.column, m.ruleId, m.message);
      process.exitCode = 1;
    }
}
const files = readdirSync('src', { recursive: true }).filter((file) => /\.(astro|css)$/.test(file));
let styles = 0;
for (const file of files) {
  const path = join('src', file);
  const source = readFileSync(path, 'utf8');
  const blocks = file.endsWith('.css')
    ? [source]
    : [...source.matchAll(/<style(?:\s[^>]*)?>([\s\S]*?)<\/style>/g)].map((match) => match[1]);
  for (const code of blocks) {
    styles++;
    const result = await stylelint.lint({ code, codeFilename: path + '.css' });
    for (const r of result.results)
      for (const m of r.warnings) {
        console.error(path, m.line, m.column, m.text);
        process.exitCode = 1;
      }
  }
}
console.log(pages.length, 'páginas HTML e', styles, 'folhas e blocos CSS analisados.');
