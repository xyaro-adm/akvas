// Сборка сайта в dist/: node build.mjs (OUT=/путь собирает в другую папку)
// BASE=/akvas — если сайт открыт не из корня домена (GitHub Pages).
// PREVIEW=0 — боевая сборка: без плашки черновика, заглушки без подсветки, robots открыт.
// REL=1 — относительные ссылки на файлы (…/index.html): сайт открывается с диска и в просмотрщиках без сервера.
import { mkdirSync, rmSync, writeFileSync, cpSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import cfg from './src/config.mjs';
import { render } from './src/layout.mjs';
import index from './src/pages/index.mjs';
import bloki from './src/pages/bloki.mjs';
import vladelcam from './src/pages/vladelcam.mjs';
import obekty from './src/pages/obekty.mjs';
import dokumenty from './src/pages/dokumenty.mjs';
import kontakty from './src/pages/kontakty.mjs';
import { politika, soglasie, notFound } from './src/pages/legal.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const dist = process.env.OUT || join(root, 'dist'); // OUT=папка: собрать в другое место
const pages = [index, bloki, vladelcam, obekty, dokumenty, kontakty, politika, soglasie, notFound];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(join(src, 'assets'), join(dist, 'assets'), { recursive: true });
for (const f of ['favicon.ico', 'apple-touch-icon.png']) cpSync(join(src, 'assets/img', f), join(dist, f));

// версия для сброса кэша css/js
const hash = createHash('md5');
for (const f of ['assets/css/site.css', 'assets/js/site.js', 'assets/js/scene.js', 'assets/js/block3d.js']) hash.update(readFileSync(join(src, f)));
const v = hash.digest('hex').slice(0, 8);

// REL=1: /bloki#max → ../bloki/index.html#max, /assets/x.css → ../assets/x.css
const relative = (html, path) => {
  const up = path === '/' || path === '/404' ? '' : '../'.repeat(path.split('/').length - 1);
  return html.replace(/(href|src|poster)="\/([^"]*)"/g, (_, attr, t) => {
    const [route, hash = ''] = t.split('#');
    const file = route.startsWith('assets/') || /\.\w+$/.test(route) ? route : `${route ? route + '/' : ''}index.html`;
    return `${attr}="${up}${file}${hash ? '#' + hash : ''}"`;
  });
};

let todoTotal = 0;
for (const page of pages) {
  let html = render(page).replaceAll('__V__', v);
  if (process.env.REL === '1') html = relative(html, page.path);
  const out = page.path === '/' ? 'index.html' : page.path === '/404' ? '404.html' : `${page.path.slice(1)}/index.html`;
  mkdirSync(dirname(join(dist, out)), { recursive: true });
  writeFileSync(join(dist, out), html);
  const todo = (html.match(/class="todo"/g) || []).length;
  todoTotal += todo;
  console.log(`${page.path.padEnd(12)} ${String(Math.round(html.length / 1024)).padStart(3)} KB${todo ? `  заглушек: ${todo}` : ''}`);
}

const today = new Date().toISOString().slice(0, 10);
const urls = pages.filter((p) => p.path !== '/404').map((p) => `  <url><loc>${cfg.siteUrl}${p.path === '/' ? '/' : p.path}</loc><lastmod>${today}</lastmod></url>`);
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
writeFileSync(join(dist, 'robots.txt'), cfg.preview ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${cfg.siteUrl}/sitemap.xml\n`);
writeFileSync(join(dist, '.nojekyll'), '');

const size = (d) => readdirSync(d).reduce((s, f) => { const p = join(d, f); const st = statSync(p); return s + (st.isDirectory() ? size(p) : st.size); }, 0);
console.log(`\nГотово: dist/ ${(size(dist) / 1048576).toFixed(1)} MB · base "${cfg.base || '/'}" · ${cfg.preview ? 'черновик' : 'боевая'} · заглушек всего: ${todoTotal}`);
