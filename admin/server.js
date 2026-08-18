'use strict';

/* Админка сайта «Кадр».
   Только встроенные модули Node — ставить нечего, запускается как есть.

   Что делает:
     · показывает формы по схеме из schema.js;
     · пишет правки в content/*.json, снимая версию перед каждой записью;
     · «Черновик» — собирает сайт в .draft/ и показывает, не трогая живой;
     · «Опубликовать» — собирает в public/, откуда его отдаёт nginx.

   Сайт посетителям отдаёт nginx, а не этот процесс. Если админка не запущена,
   сайт продолжает работать. */

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const schema = require('./schema');
const views = require('./views');
const { build } = require('../lib/build');
const R = require('../lib/render');

const ROOT = path.join(__dirname, '..');
const CONTENT = path.join(ROOT, 'content');
const VERSIONS = path.join(ROOT, 'content', '.versions');
const DRAFT = path.join(ROOT, '.draft');
const EDITDIR = path.join(ROOT, '.edit');
const OUT = path.join(ROOT, 'public');

const PORT = Number(process.env.ADMIN_PORT || 3000);
const PASSWORD = process.env.ADMIN_PASSWORD || '';
const SECRET = process.env.ADMIN_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_HOURS = 12;

if (!PASSWORD) {
  console.error('Не задан ADMIN_PASSWORD — админка не запустится.');
  process.exit(1);
}

/* ── Страницы админки ──────────────────────────────────── */

const PAGES = {
  common: { file: 'common.json', schema: schema.common, label: 'Общее' },
  home: { file: 'home.json', schema: schema.home, label: 'Главная' },
  ceny: { file: 'ceny.json', schema: schema.ceny, label: 'Цены' },
  diagnost: { file: 'diagnost.json', schema: schema.diagnost, label: 'Экран-диагност' }
};
for (const slug of R.SYMPTOM_ORDER) {
  PAGES['s:' + slug] = {
    file: path.join('simptomy', slug + '.json'),
    schema: schema.symptom,
    label: slug
  };
}

/** Разбирает значение data-edit вида "home/hero" или "s:net-zvuka/prices". */
function parseBlock(v) {
  const i = String(v).lastIndexOf('/');
  if (i < 0) return null;
  const page = v.slice(0, i);
  const group = v.slice(i + 1);
  return PAGES[page] ? { pageKey: page, page: PAGES[page], group } : null;
}

/** Страницы сайта для выпадающего списка предпросмотра. */
function previewPages() {
  const common = readJson('common.json');
  const out = [
    { url: '/admin/site/view/', label: 'Главная' },
    { url: '/admin/site/view/ceny/', label: 'Цены' }
  ];
  for (const slug of R.SYMPTOM_ORDER) {
    out.push({
      url: '/admin/site/view/simptomy/' + slug + '/',
      label: (common.symptoms[slug] && common.symptoms[slug].shortLabel) || slug
    });
  }
  return out;
}

function navFor(active) {
  const items = [
    { href: '/admin/edit/common', label: 'Общее', key: 'common' },
    { href: '/admin/edit/home', label: 'Главная', key: 'home' },
    { href: '/admin/edit/ceny', label: 'Цены', key: 'ceny' },
    { href: '/admin/edit/diagnost', label: 'Экран-диагност', key: 'diagnost' }
  ];
  const common = readJson('common.json');
  for (const slug of R.SYMPTOM_ORDER) {
    items.push({
      href: '/admin/edit/s:' + slug,
      label: (common.symptoms[slug] && common.symptoms[slug].shortLabel) || slug,
      key: 's:' + slug
    });
  }
  return items.map(i => Object.assign(i, { active: i.key === active }));
}

/* ── Файлы ─────────────────────────────────────────────── */

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(CONTENT, rel), 'utf8'));
}

function writeJson(rel, data) {
  fs.writeFileSync(path.join(CONTENT, rel), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

/** Снимок всего content/ перед записью — чтобы было куда откатиться. */
function snapshot(label) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dir = path.join(VERSIONS, stamp);
  fs.mkdirSync(dir, { recursive: true });
  copyContent(CONTENT, dir);
  fs.writeFileSync(path.join(dir, '.label'), label || '', 'utf8');
  pruneVersions(40);
  return stamp;
}

function copyContent(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const s = path.join(from, e.name);
    const d = path.join(to, e.name);
    if (e.isDirectory()) copyContent(s, d);
    else if (e.name.endsWith('.json')) fs.copyFileSync(s, d);
  }
}

function listVersions() {
  if (!fs.existsSync(VERSIONS)) return [];
  return fs.readdirSync(VERSIONS)
    .filter(n => !n.startsWith('.'))
    .sort().reverse()
    .map(n => {
      let label = '';
      try { label = fs.readFileSync(path.join(VERSIONS, n, '.label'), 'utf8'); } catch (e) {}
      return { id: n, label, when: n.slice(0, 19).replace('T', ' ').replace(/-/g, ':').replace(/^(\d+):(\d+):(\d+)/, '$1-$2-$3') };
    });
}

function pruneVersions(keep) {
  const all = fs.readdirSync(VERSIONS).filter(n => !n.startsWith('.')).sort();
  while (all.length > keep) {
    fs.rmSync(path.join(VERSIONS, all.shift()), { recursive: true, force: true });
  }
}

/* ── Разрешённые пути ──────────────────────────────────── */

/* Схема задаёт, какие поля вообще существуют. Всё, чего в ней нет,
   при сохранении отбрасывается — так через форму нельзя дописать
   в JSON произвольный ключ и структура остаётся неизменной. */
function allowedPaths(pageSchema, data) {
  const r = views.editor(pageSchema, data, {});
  return new Set(r.paths);
}

/* Списки, которым схема разрешает менять состав. Ключ — путь к массиву,
   значение — заготовка нового элемента и минимально допустимая длина.
   Всё, чего здесь нет, добавить или удалить через админку нельзя. */
function editableLists(pageSchema, data) {
  const map = new Map();
  for (const l of views.editor(pageSchema, data, {}).lists) map.set(l.path, l);
  return map;
}

function getArray(obj, path) {
  const v = String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  return Array.isArray(v) ? v : null;
}

function setPath(obj, path, value) {
  const keys = String(path).split('.');
  let o = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (o == null) return;
    o = o[keys[i]];
  }
  if (o == null) return;
  const last = keys[keys.length - 1];
  if (typeof o[last] === 'number') {
    const n = Number(value);
    o[last] = Number.isFinite(n) ? n : o[last];
  } else {
    o[last] = String(value == null ? '' : value);
  }
}

/* ── Сессии ────────────────────────────────────────────── */

function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return body + '.' + mac;
}

function verify(token) {
  if (!token || token.indexOf('.') < 0) return null;
  const [body, mac] = token.split('.');
  const want = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(want);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!p.exp || p.exp < Date.now()) return null;
    return p;
  } catch (e) { return null; }
}

function passwordOk(given) {
  const a = crypto.createHash('sha256').update(String(given)).digest();
  const b = crypto.createHash('sha256').update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(part => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

/* ── Ответы ────────────────────────────────────────────── */

function send(res, code, body, type, extra) {
  const headers = Object.assign({
    'Content-Type': type || 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff'
  }, extra || {});
  res.writeHead(code, headers);
  res.end(body);
}

function json(res, code, obj) {
  send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8');
}

function redirect(res, to, extra) {
  send(res, 302, '', 'text/plain', Object.assign({ Location: to }, extra || {}));
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const chunks = [];
    req.on('data', c => {
      n += c.length;
      if (n > (limit || 2 * 1024 * 1024)) { reject(new Error('Слишком большой запрос')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8'
};

/** Отдача файла из папки с защитой от выхода за её пределы. */
function serveFile(res, baseDir, relPath, rebase, overlay) {
  let rel = decodeURIComponent(relPath.split('?')[0]);
  if (rel.endsWith('/')) rel += 'index.html';
  const full = path.resolve(baseDir, '.' + (rel.startsWith('/') ? rel : '/' + rel));
  if (!full.startsWith(path.resolve(baseDir))) return send(res, 403, 'Нельзя');
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) return send(res, 404, 'Не найдено');

  const ext = path.extname(full);
  if (rebase && ext === '.html') {
    /* Предпросмотр лежит под /admin/..., а страницы написаны с корневыми путями.
       Без этой замены клик по ссылке уводил бы на живой сайт. */
    let html = fs.readFileSync(full, 'utf8')
      .replace(/(href|src)="\/(?!\/)/g, '$1="' + rebase + '/');
    if (overlay) html = views.injectOverlay(html);
    return send(res, 200, html, MIME['.html']);
  }
  send(res, 200, fs.readFileSync(full), MIME[ext] || 'application/octet-stream');
}

/* ── Маршруты ──────────────────────────────────────────── */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let p = url.pathname;
  if (p.startsWith('/admin')) p = p.slice(6) || '/';

  const isAdmin = url.pathname === '/admin' || url.pathname.startsWith('/admin/');

  try {
    /* Запасной режим для показа и разработки: когда nginx нет, этот же процесс
       отдаёт и готовый сайт. В боевой схеме сюда ничего не доходит — nginx
       проксирует на Node только /admin, а статику отдаёт сам. */
    if (!isAdmin) {
      if (!fs.existsSync(OUT)) {
        return send(res, 503, 'Сайт ещё не собран. Выполните: npm run build');
      }
      return serveFile(res, OUT, url.pathname);
    }

    if (p.startsWith('/assets/')) {
      return serveFile(res, path.join(__dirname, 'assets'), p.slice(7));
    }

    if (p === '/login') {
      if (req.method === 'GET') return send(res, 200, views.loginPage(url.searchParams.get('e')));
      const body = await readBody(req, 4096);
      const given = new URLSearchParams(body).get('password') || '';
      if (!passwordOk(given)) return redirect(res, '/admin/login?e=' + encodeURIComponent('Неверный пароль'));
      const token = sign({ u: 'admin', exp: Date.now() + SESSION_HOURS * 3600e3 });
      return redirect(res, '/admin/', {
        'Set-Cookie': `kadr_admin=${token}; HttpOnly; SameSite=Lax; Path=/admin; Max-Age=${SESSION_HOURS * 3600}`
      });
    }

    if (p === '/logout') {
      return redirect(res, '/admin/login', {
        'Set-Cookie': 'kadr_admin=; HttpOnly; SameSite=Lax; Path=/admin; Max-Age=0'
      });
    }

    const session = verify(cookies(req).kadr_admin);
    if (!session) {
      if (p.startsWith('/api/')) return json(res, 401, { error: 'Сессия истекла, войдите заново' });
      return redirect(res, '/admin/login');
    }

    if (p === '/' || p === '') return redirect(res, '/admin/site');

    if (p.startsWith('/draft/')) return serveFile(res, DRAFT, p.slice(6), '/admin/draft');
    if (p === '/draft') return redirect(res, '/admin/draft/');

    /* ── Правка прямо на сайте ── */
    if (p === '/site' || p === '/site/') {
      if (!fs.existsSync(EDITDIR)) build({ out: EDITDIR, edit: true });
      return send(res, 200, views.sitePage({
        pages: previewPages(),
        start: '/admin/site/view/'
      }));
    }

    if (p.startsWith('/site/view/')) {
      if (!fs.existsSync(EDITDIR)) build({ out: EDITDIR, edit: true });
      return serveFile(res, EDITDIR, p.slice(11) || '/', '/admin/site/view', true);
    }

    if (p === '/api/fields') {
      const b = parseBlock(url.searchParams.get('block') || '');
      if (!b) return json(res, 400, { error: 'Неизвестный блок' });
      const data = readJson(b.page.file);
      const panel = views.blockPanel(b.page.schema, data, b.group);
      if (!panel) return json(res, 404, { error: 'Блок не описан в схеме' });
      return json(res, 200, {
        page: b.pageKey, title: panel.title, note: panel.note, html: panel.html
      });
    }

    if (p.startsWith('/edit/')) {
      const key = decodeURIComponent(p.slice(6));
      const page = PAGES[key];
      if (!page) return send(res, 404, 'Такой страницы нет');
      const data = readJson(page.file);
      const ed = views.editor(page.schema, data, {});
      const title = key.startsWith('s:')
        ? 'Неисправность: ' + (data.crumb || key.slice(2))
        : page.schema.title;
      return send(res, 200, views.layout({
        title, note: page.schema.note, body: ed.html, page: key, nav: navFor(key)
      }));
    }

    if (p === '/versions') {
      const { esc, escAttr } = require('../lib/format');
      const rows = listVersions().map(v => `<tr>
        <td>${esc(v.when)}</td><td>${esc(v.label) || '—'}</td>
        <td><form method="post" action="/admin/api/rollback"><input type="hidden" name="id" value="${escAttr(v.id)}">
        <button class="b b--ghost" type="submit">Откатить сюда</button></form></td></tr>`).join('\n');
      const body = `<p class="lead">Снимок снимается автоматически перед каждым сохранением. Откат возвращает тексты, но не публикует их — после отката нажмите «Опубликовать».</p>
        <table class="tbl"><thead><tr><th>Когда</th><th>Что менялось</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="3">Пока пусто</td></tr>'}</tbody></table>`;
      return send(res, 200, views.layout({
        title: 'История версий', body, page: '', nav: navFor('')
      }));
    }

    if (p === '/api/save' && req.method === 'POST') {
      const payload = JSON.parse(await readBody(req));
      const page = PAGES[payload.page];
      if (!page) return json(res, 400, { error: 'Неизвестная страница' });

      const data = readJson(page.file);
      const allowed = allowedPaths(page.schema, data);
      let applied = 0;
      for (const [k, v] of Object.entries(payload.values || {})) {
        if (!allowed.has(k)) continue;
        setPath(data, k, v);
        applied++;
      }
      snapshot(page.label);
      writeJson(page.file, data);
      return json(res, 200, { ok: true, applied });
    }

    /* Добавление и удаление элементов списка. Делается на сервере, а не в
       браузере: индексы полей задаются при отрисовке, и любая правка состава
       на клиенте их бы рассинхронизировала. */
    if ((p === '/api/list-add' || p === '/api/list-remove') && req.method === 'POST') {
      const payload = JSON.parse(await readBody(req));
      /* Из режима правки на сайте приходит блок «страница/группа»,
         из спискового — просто страница. Дальше разницы нет. */
      const b = payload.block
        ? parseBlock(payload.block)
        : (PAGES[payload.page] ? { pageKey: payload.page, page: PAGES[payload.page] } : null);
      if (!b) return json(res, 400, { error: 'Неизвестная страница' });

      const data = readJson(b.page.file);
      const allowed = editableLists(b.page.schema, data);
      const def = allowed.get(payload.path);
      if (!def) return json(res, 400, { error: 'В этом списке состав менять нельзя' });

      const arr = getArray(data, payload.path);
      if (!arr) return json(res, 400, { error: 'Список не найден' });

      if (p === '/api/list-add') {
        arr.push(JSON.parse(JSON.stringify(def.newItem)));
        snapshot(b.page.label + ': добавлен пункт');
      } else {
        const i = Number(payload.index);
        if (!Number.isInteger(i) || i < 0 || i >= arr.length) {
          return json(res, 400, { error: 'Такого пункта нет' });
        }
        if (arr.length <= def.min) {
          return json(res, 400, {
            error: 'Нельзя удалить последний пункт — в списке «' + def.label + '» должен остаться хотя бы один'
          });
        }
        arr.splice(i, 1);
        snapshot(b.page.label + ': удалён пункт');
      }

      writeJson(b.page.file, data);
      return json(res, 200, { ok: true, count: arr.length });
    }

    if (p === '/api/build' && req.method === 'POST') {
      const payload = JSON.parse(await readBody(req) || '{}');
      const target = payload.target || (payload.draft === true ? 'draft' : 'live');
      const where = {
        live: {},
        draft: { out: DRAFT },
        edit: { out: EDITDIR, edit: true }
      }[target];
      if (!where) return json(res, 400, { error: 'Неизвестная цель сборки' });
      try {
        /* Публикация заодно обновляет предпросмотр — иначе после «Опубликовать»
           в панели остаётся старая версия страницы. */
        const r = build(where);
        if (target === 'live') { try { build({ out: EDITDIR, edit: true }); } catch (e) {} }
        return json(res, 200, { ok: true, pages: r.pages, target });
      } catch (e) {
        return json(res, 400, { error: e.message, details: e.details || [] });
      }
    }

    if (p === '/api/rollback' && req.method === 'POST') {
      const id = new URLSearchParams(await readBody(req, 4096)).get('id') || '';
      if (!/^[\w:-]+$/.test(id)) return send(res, 400, 'Плохой номер версии');
      const dir = path.join(VERSIONS, id);
      if (!fs.existsSync(dir)) return send(res, 404, 'Версия не найдена');
      snapshot('откат на ' + id);
      copyContent(dir, CONTENT);
      return redirect(res, '/admin/versions');
    }

    return send(res, 404, 'Не найдено');
  } catch (e) {
    console.error(e);
    if (p.startsWith('/api/')) return json(res, 500, { error: e.message });
    return send(res, 500, 'Ошибка: ' + e.message);
  }
});

server.listen(PORT, () => {
  console.log('Админка слушает порт ' + PORT + ' → /admin/');
});
