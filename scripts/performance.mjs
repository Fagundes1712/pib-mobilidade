import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';
import { chromium } from '@playwright/test';
import fs from 'node:fs';
fs.mkdirSync('.lighthouseci', { recursive: true });
const out = '.lighthouseci/metrics.jsonl';
fs.writeFileSync(out, '');
const urls = ['/', '/conteudos/custos-de-importacao'];
const iters = Number(process.argv[2] || 5);
if (!Number.isSafeInteger(iters) || iters < 1) throw Error('Indique o número de medições.');
const port = process.env.PORT || 4321;
const chrome = await launch({
  chromePath: chromium.executablePath(),
  chromeFlags: [
    '--headless=new',
    '--no-first-run',
    '--disable-extensions',
    '--disable-background-networking',
    '--no-default-browser-check',
  ],
});
try {
  for (let j = 0; j < iters; j++)
    for (const mobile of j % 2 ? [false, true] : [true, false])
      for (const path of urls) {
        const url = 'http://127.0.0.1:' + port + path;
        const formFactor = mobile ? 'mobile' : 'desktop';
        const screenEmulation = {
          mobile,
          width: mobile ? 390 : 1440,
          height: mobile ? 844 : 900,
          deviceScaleFactor: mobile ? 2 : 1,
          disabled: false,
        };
        const throttling = {
          requestLatencyMs: mobile ? 150 : 40,
          downloadThroughputKbps: mobile ? 1600 : 10000,
          uploadThroughputKbps: mobile ? 750 : 5000,
          cpuSlowdownMultiplier: mobile ? 4 : 1,
        };
        try {
          const res = await lighthouse(url, {
            port: chrome.port,
            logLevel: 'error',
            output: 'json',
            onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
            formFactor,
            screenEmulation,
            throttlingMethod: 'devtools',
            throttling,
            maxWaitForLoad: 32000,
            disableStorageReset: false,
          });
          const { audits, categories, runtimeError, lighthouseVersion } = res.lhr;
          if (runtimeError) throw Error(runtimeError.message);
          const row = {
            path,
            j,
            formFactor,
            lighthouseVersion,
            runtimeError,
            scores: Object.values(categories).map((c) => Math.round(c.score * 100)),
            details: Object.fromEntries(
              [
                'first-contentful-paint',
                'largest-contentful-paint',
                'cumulative-layout-shift',
                'total-blocking-time',
                'total-byte-weight',
                'network-requests',
                'speed-index',
              ].map((k) => [k, audits[k].numericValue]),
            ),
            miss: Object.values(categories).flatMap((c) =>
              c.auditRefs
                .filter((a) => a.weight > 0 && audits[a.id].score !== null && audits[a.id].score < 0.9)
                .map((a) => a.id),
            ),
            requests: audits['network-requests'].details?.items?.length,
          };
          console.log(JSON.stringify(row));
          fs.appendFileSync(out, JSON.stringify(row) + '\n');
          if (j === 0)
            fs.writeFileSync(
              '.lighthouseci/analysis-' + formFactor + (path === '/' ? 'H' : 'E') + '.json',
              JSON.stringify(Object.fromEntries(row.miss.map((k) => [k, audits[k].details]))),
            );
        } catch (e) {
          console.error(e.message);
          process.exitCode = 1;
        }
      }
} finally {
  await chrome.kill();
}
