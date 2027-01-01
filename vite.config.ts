import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// A static host can't send the security policy in _headers, so the page carries it too. One part of it only counts as a header.
const policy = /Content-Security-Policy: (.*)/.exec(readFileSync('_headers', 'utf8'))![1].replace(/;?\s*frame-ancestors [^;]*/, '');
const others = ['react', 'react-dom', 'scheduler', 'three', 'manifold-3d']; // what the site carries of other people's work
const site: Plugin = {
  name: 'site', apply: 'build',
  transformIndexHtml: { order: 'post', handler: (html) => html.replace('<meta charset="utf-8">', `$&\n<meta http-equiv="Content-Security-Policy" content="${policy}">`) },
  // Other places link to these, so they keep their addresses.
  closeBundle() {
    for (const f of ['_headers', 'omniship-project.json', 'LICENSE', 'brand']) cpSync(f, `dist/${f}`, { recursive: true, filter: (from) => !from.endsWith('.md') });
    writeFileSync('dist/LICENSES.txt', others.map((name) => { const dir = `node_modules/${name}`; return `${name}\n\n${readFileSync(`${dir}/${readdirSync(dir).find((f) => /^licen[cs]e/i.test(f))}`, 'utf8')}`; }).join('\n\n'));
  },
};

export default defineConfig({
  base: './', // works at any address
  plugins: [react(), site],
  worker: { format: 'es' },
});
