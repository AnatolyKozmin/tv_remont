'use strict';

/* Сборка сайта: content/*.json + assets → public/.
   Запускается вручную (npm run build) и из админки по кнопке «Опубликовать».
   Пишет во временную папку и подменяет её целиком, чтобы посетитель никогда
   не попал на полусобранный сайт. */

const fs = require('fs');
const path = require('path');
const R = require('./render');
const { priceRange } = require('./format');

const ROOT = path.join(__dirname, '..');
const CONTENT = path.join(ROOT, 'content');
const OUT = path.join(ROOT, 'public');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function loadContent() {
  const common = readJson(path.join(CONTENT, 'common.json'));
  const home = readJson(path.join(CONTENT, 'home.json'));
  const ceny = readJson(path.join(CONTENT, 'ceny.json'));
  const diagnost = readJson(path.join(CONTENT, 'diagnost.json'));
  const symptoms = R.SYMPTOM_ORDER.map(slug =>
    readJson(path.join(CONTENT, 'simptomy', slug + '.json'))
  );

  /* Цена в списках «другие неисправности» — не отдельное поле, а та же вилка,
     что стоит на карточке главной. Так она не может разъехаться между страницами. */
  for (const card of home.simptomy.cards) {
    if (common.symptoms[card.slug]) {
      common.symptoms[card.slug].priceLabel = priceRange(card.from, card.to);
    }
  }

  return { common, home, ceny, diagnost, symptoms };
}

/** Простейшая проверка целостности — чтобы кривой JSON не уехал на сайт. */
function validate(c) {
  const errors = [];
  const req = (cond, msg) => { if (!cond) errors.push(msg); };

  req(c.common.contacts.phoneDigits && /^\d{11}$/.test(c.common.contacts.phoneDigits),
      'Телефон цифрами должен состоять из 11 цифр (например 79991234567)');
  req(/^https?:\/\//.test(c.common.legal.domain || ''),
      'Домен должен начинаться с http:// или https://');

  const checkPrice = (r, where) => {
    req(Number(r.from) > 0, where + ': нижняя граница цены должна быть больше нуля');
    req(Number(r.to) >= Number(r.from), where + ': верхняя граница меньше нижней');
    req(Number(r.to) <= c.common.scaleMax,
        where + ': цена выше максимума шкалы (' + c.common.scaleMax + ' ₽)');
  };

  c.ceny.groups.forEach(g => g.rows.forEach(r => checkPrice(r, 'Цены / ' + r.name)));
  c.symptoms.forEach(s => {
    s.prices.rows.forEach(r => checkPrice(r, s.slug + ' / ' + r.name));
    req(s.faq.items.length > 0, s.slug + ': нужен хотя бы один вопрос');
  });
  c.home.simptomy.cards.forEach(r => checkPrice(r, 'Главная / карточка «' + r.title + '»'));

  for (const slug of R.SYMPTOM_ORDER) {
    req(c.home.simptomy.cards.some(x => x.slug === slug),
        'На главной нет карточки для страницы ' + slug);
  }
  return errors;
}

function rmrf(p) {
  fs.rmSync(p, { recursive: true, force: true });
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name);
    const d = path.join(to, e.name);
    if (e.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function write(dir, file, text) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, file), text, 'utf8');
}

function build(opts) {
  const out = (opts && opts.out) || OUT;
  /* edit=true добавляет в страницы пометки data-edit для правки на месте.
     Боевая сборка идёт без них, чтобы разметка оставалась чистой. */
  R.setEdit(!!(opts && opts.edit));
  const c = loadContent();
  const errors = validate(c);
  if (errors.length) {
    R.setEdit(false);
    const e = new Error('Сборка отменена, в контенте есть ошибки');
    e.details = errors;
    throw e;
  }

  /* Временная папка лежит ВНУТРИ выходной, а не рядом. Две причины:
     переименовать саму public нельзя, когда это точка монтирования тома
     (EBUSY), а переносить файлы между разными файловыми системами нельзя
     вовсе (EXDEV). Внутри одного тома переименование дешёвое и надёжное. */
  const tmp = path.join(out, '.build-tmp');
  fs.mkdirSync(out, { recursive: true });
  rmrf(tmp);
  fs.mkdirSync(tmp, { recursive: true });

  write(tmp, 'index.html', R.renderHome(c.common, c.home, c.diagnost));
  write(path.join(tmp, 'ceny'), 'index.html', R.renderCeny(c.common, c.ceny, c.diagnost));
  for (const s of c.symptoms) {
    write(path.join(tmp, 'simptomy', s.slug), 'index.html',
          R.renderSymptom(c.common, s, c.diagnost));
  }

  write(tmp, 'sitemap.xml', R.renderSitemap(c.common));
  fs.copyFileSync(path.join(ROOT, 'robots.txt'), path.join(tmp, 'robots.txt'));
  copyDir(path.join(ROOT, 'assets'), path.join(tmp, 'assets'));

  /* Подмена содержимого: сначала убираем старое, потом вносим новое.
     Окно, когда папка неполная, — доли секунды. */
  for (const e of fs.readdirSync(out)) {
    if (e === '.build-tmp') continue;
    rmrf(path.join(out, e));
  }
  for (const e of fs.readdirSync(tmp)) {
    fs.renameSync(path.join(tmp, e), path.join(out, e));
  }
  rmrf(tmp);
  R.setEdit(false);

  const pages = 2 + c.symptoms.length;
  return { pages, out, at: new Date().toISOString() };
}

module.exports = { build, loadContent, validate };

if (require.main === module) {
  try {
    const r = build();
    console.log('Собрано страниц: ' + r.pages + ' → public/');
  } catch (e) {
    console.error(e.message);
    (e.details || []).forEach(d => console.error('  · ' + d));
    process.exit(1);
  }
}
