'use strict';

/* Отрисовка форм админки по схеме из schema.js.
   Каждому полю ввода проставляется data-path — по нему браузер собирает
   объект для сохранения, а сервер сверяет, что путь разрешён схемой. */

const { esc, escAttr } = require('../lib/format');

function get(obj, path) {
  return String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
}

/* ── Разворачивание схемы в конкретные пути ────────────── */

/** Возвращает {html, paths} для одного поля схемы при текущих данных. */
function field(def, data, base) {
  const path = base ? base + '.' + def.path : def.path;
  if (def.type === 'list') return list(def, data, path);

  const value = get(data, path);
  return { html: input(def, path, value), paths: [path] };
}

function list(def, data, path) {
  const arr = get(data, path) || [];
  const paths = [];
  const parts = [];

  parts.push(`<div class="list">
    <div class="list__head">${esc(def.label)}<span class="list__n">${arr.length} шт.</span></div>
    ${def.note ? `<p class="hint hint--block">${esc(def.note)}</p>` : ''}`);

  arr.forEach((item, i) => {
    const itemPath = path + '.' + i;
    let title;
    if (def.simple) title = 'Абзац ' + (i + 1);
    else title = String(item[def.itemTitle] || '').slice(0, 70) || 'Пункт ' + (i + 1);

    parts.push(`<details class="item"${i < 2 ? ' open' : ''}>
      <summary><span class="item__n">${i + 1}</span>${esc(title)}</summary>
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
      }
    }
    parts.push(`</div></details>`);
  });

  parts.push('</div>');
  return { html: parts.join('\n'), paths };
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

function editor(schema, data, opts) {
  const allPaths = [];
  const groups = schema.groups.map(g => {
    const inner = g.fields.map(f => {
      const r = field(f, data, '');
      r.paths.forEach(p => allPaths.push(p));
      return r.html;
    }).join('\n');
    return `<section class="grp">
      <h2 class="grp__t">${esc(g.title)}</h2>
      ${g.note ? `<p class="hint hint--block">${esc(g.note)}</p>` : ''}
      ${inner}
    </section>`;
  }).join('\n');

  return { html: groups, paths: allPaths };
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

module.exports = { editor, layout, loginPage, get };
