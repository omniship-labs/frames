// Gathers the files the public site serves into site/. No build step: the
// files are copied as they are, plus the security policy that a static host
// can't send as a header.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const out = 'site'; rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ['index.html', 'style.css', 'omniship-project.json', 'LICENSE', 'src', 'brand', 'vendor']) cpSync(f, `${out}/${f}`, { recursive: true });
const policy = /Content-Security-Policy: (.*)/.exec(readFileSync('_headers', 'utf8'))[1].replace(/;?\s*frame-ancestors [^;]*/, ''); // that part only counts as a header
const page = readFileSync('index.html', 'utf8'); const at = /<meta charset="?utf-8"?>/i.exec(page); if (!at) throw new Error('No charset line to put the policy after.');
writeFileSync(`${out}/index.html`, page.replace(at[0], `${at[0]}\n<meta http-equiv="Content-Security-Policy" content="${policy}">`));
console.log(`${out}/ is ready`);
