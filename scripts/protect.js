// Run on the build machine just before the installers are made (never on your working copy):
// shrinks and scrambles the app's code (comments removed, names shortened) so the installed app
// is hard to read or change. The packaged app also checks that its files were not altered (see
// "electronFuses" in package.json), so a changed copy will not start.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

if (!process.env.CI && !process.argv.includes('--force')) {
  console.error('protect.js rewrites src/ in place. Run it only on the build machine (CI), or pass --force on a throwaway copy.');
  process.exit(1);
}
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
let n = 0, before = 0, after = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (!/\.(m?js|cjs)$/.test(e.name)) continue;
    const src = fs.readFileSync(p, 'utf8');
    const out = transformSync(src, { loader: 'js', minify: true, target: 'esnext', legalComments: 'none', charset: 'utf8', sourcefile: e.name }).code;
    fs.writeFileSync(p, out);
    n++; before += src.length; after += out.length;
  }
})(root);
console.log(`protected ${n} files: ${(before / 1024).toFixed(0)} KB → ${(after / 1024).toFixed(0)} KB`);
