import { cpSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// A static host can't send the security policy in _headers, so the page carries it too. One part of it only counts as a header.
const policy = /Content-Security-Policy: (.*)/
  .exec(readFileSync('_headers', 'utf8'))![1]
  .replace(/;?\s*frame-ancestors [^;]*/, '');
const others = new Set(['manifold-3d']); // packages the site carries: the worker's, then whatever the page turns out to use
const site: Plugin = {
  name: 'site',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html.replace('<meta charset="utf-8">', `$&\n<meta http-equiv="Content-Security-Policy" content="${policy}">`),
  },
  generateBundle(_, files) {
    for (const f of Object.values(files)) {
      for (const id of f.type === 'chunk' ? f.moduleIds : []) {
        const name = /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(id)?.[1];
        if (name) others.add(name);
      }
    }
  },
  // Other places link to these, so they keep their addresses.
  closeBundle() {
    for (const f of ['_headers', 'omniship-project.json', 'LICENSE', 'brand', 'catalog'])
      cpSync(f, `dist/${f}`, { recursive: true, filter: (from) => !from.endsWith('.md') });
    const license = (name: string) => {
      const dir = `node_modules/${name}`;
      const file = readdirSync(dir).find((f) => /^licen[cs]e/i.test(f));
      const { version, license } = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
      return `${name} ${version}, ${license}\n\n${file ? readFileSync(`${dir}/${file}`, 'utf8') : ''}`;
    };
    writeFileSync('dist/LICENSES.txt', [...others].sort().map(license).join('\n\n'));
  },
};

export default defineConfig({
  base: './', // works at any address
  plugins: [react(), site],
  worker: { format: 'es' },
});
