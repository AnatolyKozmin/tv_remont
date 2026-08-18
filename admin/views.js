'use strict';

/* Отрисовка форм админки по схеме из schema.js.
   Каждому полю ввода проставляется data-path — по нему браузер собирает
   объект для сохранения, а сервер сверяет, что путь разрешён схемой. */

const { esc, escAttr } = require('../lib/format');

function get(obj, path) {
  return String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/* ── Разворачивание схемы в конкретные пути ────────────── */

/** Возвращает {html, paths, lists} для одного поля схемы при текущих данных.
    lists — списки, которым разрешено добавление и удаление элементов. */
function field(def, data, base) {
  const path = base ? base + '.' + def.path : def.path;
  if (def.type === 'list') return list(def, data, path);

  const value = get(data, path);
  return { html: input(def, path, value), paths: [path], lists: [] };
}

function list(def, data, path) {
  const arr = get(data, path) || [];
  const paths = [];
  const lists = [];
  const parts = [];

  if (def.addable) {
    lists.push({ path, newItem: def.newItem, min: def.min || 0, label: def.label });
  }

  const addBtn = def.addable
    ? `<button class="mini mini--add" type="button" data-add="${escAttr(path)}">+ Добавить</button>`
    : '';

  parts.push(`<div class="list">
    <div class="list__head">${esc(def.label)}<span class="list__n">${arr.length} шт.</span>${addBtn}</div>
    ${def.note ? `<p class="hint hint--block">${esc(def.note)}</p>` : ''}`);

  arr.forEach((item, i) => {
    const itemPath = path + '.' + i;
    let title;
    if (def.simple) title = 'Абзац ' + (i + 1);
    else title = String(item[def.itemTitle] || '').slice(0, 70) || 'Пункт ' + (i + 1);

    const canDel = def.addable && arr.length > (def.min || 0);
    const delBtn = canDel
      ? `<button class="mini mini--del" type="button" data-del="${escAttr(path)}" data-i="${i}" title="Удалить">Удалить</button>`
      : '';

    parts.push(`<details class="item"${i < 2 ? ' open' : ''}>
      <summary><span class="item__n">${i + 1}</span><span class="item__ttl">${esc(title)}</span>${delBtn}</summary>
      <div class="item__body">`);

    if (def.simple) {
      const d = { label: 'Текст', type: 'textarea', max: def.max, md: def.md };
      parts.push(input(d, itemPath, item));
      paths.push(itemPath);
    } else {
      for (const sub of def.fields) {
        const subDef = Object.assign({}, sub, { path: sub.key });
        const r = field(subDef, data, itemPath);
        parts.push(r.html);
        r.paths.forEach(p => paths.push(p));
        (r.lists || []).forEach(l => lists.push(l));
      }
    }
    parts.push(`</div></details>`);
  });

  parts.push('</div>');
  return { html: parts.join('\n'), paths, lists };
}

function input(def, path, value) {
  const v = value == null ? '' : String(value);
  const max = def.max ? ` data-max="${def.max}"` : '';
  const counter = def.max
    ? `<span class="count" data-for="${escAttr(path)}"></span>`
    : '';
  const hint = def.hint ? `<p class="hint">${esc(def.hint)}</p>` : '';
  const mdNote = def.md
    ? `<p class="hint hint--md">Можно: <code>**жирный**</code> и <code>[ссылка](/ceny/)</code></p>`
    : '';

  let control;
  if (def.type === 'money') {
    control = `<input class="fld fld--money" type="number" min="0" step="100" data-path="${escAttr(path)}" value="${escAttr(v)}">`;
  } else if (def.type === 'textarea') {
    control = `<textarea class="fld" rows="3" data-path="${escAttr(path)}"${max}>${esc(v)}</textarea>`;
  } else {
    control = `<input class="fld" type="text" data-path="${escAttr(path)}" value="${escAttr(v)}"${max}>`;
  }

  return `<label class="f">
    <span class="f__lab">${esc(def.label)}${counter}</span>
    ${control}
    ${hint}${mdNote}
  </label>`;
}

/* ── Страница редактора ────────────────────────────────── */

/** Поля одной группы — используется и списком, и панелью правки блока. */
function groupFields(g, data) {
  const paths = [];
  const lists = [];
  const inner = g.fields.map(f => {
    const r = field(f, data, '');
    r.paths.forEach(p => paths.push(p));
    (r.lists || []).forEach(l => lists.push(l));
    return r.html;
  }).join('\n');
  return { inner, paths, lists };
}

function editor(schema, data, opts) {
  const allPaths = [];
  const allLists = [];
  const groups = schema.groups.map(g => {
    const r = groupFields(g, data);
    r.paths.forEach(p => allPaths.push(p));
    r.lists.forEach(l => allLists.push(l));
    return `<section class="grp">
      <h2 class="grp__t">${esc(g.title)}</h2>
      ${g.note ? `<p class="hint hint--block">${esc(g.note)}</p>` : ''}
      ${r.inner}
    </section>`;
  }).join('\n');

  return { html: groups, paths: allPaths, lists: allLists };
}

/** Панель правки одного блока: только его поля, без остальной страницы. */
function blockPanel(schema, data, groupKey) {
  const g = schema.groups.find(x => x.key === groupKey);
  if (!g) return null;
  const r = groupFields(g, data);
  return {
    title: g.title,
    note: g.note || '',
    html: r.inner,
    paths: r.paths,
    lists: r.lists
  };
}

/* ── Каркас ────────────────────────────────────────────── */

function layout(opts) {
  const nav = opts.nav.map(n =>
    `<a href="${escAttr(n.href)}"${n.active ? ' class="on"' : ''}>${esc(n.label)}</a>`
  ).join('\n      ');

  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${esc(opts.title)} — админка «Кадр»</title>
<link rel="stylesheet" href="/admin/assets/admin.css">
</head>
<body>
<header class="bar">
  <div class="bar__in">
    <a class="bar__logo" href="/admin/">КАДР<span>админка</span></a>
    <div class="bar__acts">
      <span class="status" id="status"></span>
      <button class="b b--ghost" id="draft" type="button">Черновик</button>
      <button class="b" id="save" type="button">Сохранить</button>
      <button class="b b--go" id="publish" type="button">Опубликовать</button>
      <a class="b b--ghost" href="/admin/logout">Выйти</a>
    </div>
  </div>
</header>

<div class="wrap">
  <nav class="side">
    <a href="/admin/site">← Правка на сайте</a>
    <div class="side__sep"></div>
      ${nav}
    <div class="side__sep"></div>
    <a href="/admin/versions">История версий</a>
  </nav>

  <main class="main">
    <h1 class="h1">${esc(opts.title)}</h1>
    ${opts.note ? `<p class="lead">${esc(opts.note)}</p>` : ''}
    ${opts.body}
  </main>
</div>

<script>window.__PAGE__ = ${JSON.stringify(opts.page || '')};</script>
<script src="/admin/assets/admin.js"></script>
</body>
</html>`;
}

function loginPage(error) {
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Вход — админка «Кадр»</title>
<link rel="stylesheet" href="/admin/assets/admin.css">
</head>
<body class="login">
  <form class="card" method="post" action="/admin/login">
    <h1>Админка «Кадр»</h1>
    <p class="lead">Введите пароль, чтобы править тексты сайта.</p>
    ${error ? `<p class="err">${esc(error)}</p>` : ''}
    <input class="fld" type="password" name="password" placeholder="Пароль" autofocus autocomplete="current-password">
    <button class="b b--go" type="submit">Войти</button>
  </form>
</body>
</html>`;
}

/* ── Режим правки на сайте ─────────────────────────────── */

/** Скрипт, который вживляется в страницы предпросмотра: рисует кнопку
    «Изменить» на каждом размеченном блоке и сообщает о нажатии наверх. */
const OVERLAY = `<style>
[data-edit]{transition:outline-color .12s}
[data-edit]:hover{outline:2px dashed #1F5EFF; outline-offset:-2px}
.__kadr-btn{
  position:absolute; z-index:9999; top:8px; right:8px;
  font:600 12px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;
  background:#1F5EFF; color:#fff; border:0; border-radius:7px;
  padding:7px 11px; cursor:pointer; opacity:0; pointer-events:none;
  box-shadow:0 2px 10px rgba(0,0,0,.25);
}
[data-edit]:hover > .__kadr-btn{opacity:1; pointer-events:auto}
.__kadr-btn:hover{background:#0F42C8}
</style>
<script>
(function(){
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a');
    if (a && a.getAttribute('href') && a.getAttribute('href').charAt(0) === '#') return;
  }, true);
  document.querySelectorAll('[data-edit]').forEach(function(el){
    var cs = getComputedStyle(el);
    if (cs.position === 'static') el.style.position = 'relative';
    var b = document.createElement('button');
    b.className = '__kadr-btn';
    b.type = 'button';
    b.textContent = 'Изменить';
    b.addEventListener('click', function(e){
      e.preventDefault(); e.stopPropagation();
      parent.postMessage({ kadr: 'edit', block: el.getAttribute('data-edit') }, '*');
    });
    el.appendChild(b);
  });
  parent.postMessage({ kadr: 'loaded', path: location.pathname }, '*');
})();
</script>`;

function injectOverlay(html) {
  return html.includes('</body>')
    ? html.replace('</body>', OVERLAY + '\n</body>')
    : html + OVERLAY;
}

/** Двухпанельный экран: слева сайт, справа поля выбранного блока. */
function sitePage(opts) {
  const options = opts.pages.map(p =>
    `<option value="${escAttr(p.url)}"${p.url === opts.start ? ' selected' : ''}>${esc(p.label)}</option>`
  ).join('');

  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Правка сайта — админка «Кадр»</title>
<link rel="stylesheet" href="/admin/assets/admin.css">
</head>
<body class="siteview">
<header class="bar">
  <div class="bar__in">
    <a class="bar__logo" href="/admin/">КАДР<span>админка</span></a>
    <select class="pick" id="pick">${options}</select>
    <div class="bar__acts">
      <span class="status" id="status"></span>
      <a class="b b--ghost" href="/admin/edit/home">Списком</a>
      <a class="b b--ghost" href="/admin/versions">История</a>
      <button class="b b--go" id="publish" type="button">Опубликовать</button>
      <a class="b b--ghost" href="/admin/logout">Выйти</a>
    </div>
  </div>
</header>

<div class="split">
  <iframe class="split__frame" id="frame" src="${escAttr(opts.start)}"></iframe>
  <aside class="split__side" id="side">
    <div class="empty" id="empty">
      <b>Наведите на блок сайта</b>
      <p>На каждом блоке появится кнопка «Изменить» — нажмите её, и здесь откроются
         тексты именно этого блока.</p>
      <p class="hint">Страницу можно листать и переходить по ссылкам — предпросмотр
         остаётся внутри админки.</p>
    </div>
    <form class="panel" id="panel" hidden>
      <div class="panel__head">
        <h2 class="panel__t" id="panel-t"></h2>
        <button class="x" id="panel-x" type="button" title="Закрыть">×</button>
      </div>
      <p class="hint hint--block" id="panel-note"></p>
      <div id="panel-body"></div>
      <div class="panel__foot">
        <button class="b b--go" id="panel-save" type="submit">Сохранить блок</button>
        <span class="status" id="panel-status"></span>
      </div>
    </form>
  </aside>
</div>

<script src="/admin/assets/site-edit.js"></script>
</body>
</html>`;
}

module.exports = {
  editor, layout, loginPage, get,
  blockPanel, injectOverlay, sitePage
};
