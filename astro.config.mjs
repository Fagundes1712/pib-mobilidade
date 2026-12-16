import { defineConfig } from 'astro/config';

export default defineConfig({
  output: 'static',
  site: process.env.PUBLIC_SITE_URL || undefined,
  build: { format: 'directory', inlineStylesheets: 'never' },
  vite: {
    build: {
      assetsInlineLimit: 0,
      sourcemap: false,
      // Mantém min-width e max-width nas folhas entregues ao Safari anterior ao 16.4.
      cssTarget: ['safari15.4', 'ios15.4', 'chrome105', 'firefox102'],
    },
  },
  devToolbar: { enabled: false },
});
