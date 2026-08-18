'use strict';

/* Сборка HTML из content/*.json.
   Вёрстка здесь — точная копия исходных страниц; меняются только тексты,
   которые приходят из JSON. Классы и структуру править нельзя без правки CSS. */

const F = require('./format');
const { esc, escAttr, priceRange, barStyle, inline, fill } = F;

/* Режим редактирования: в собранные страницы добавляются пометки data-edit,
   по которым админка рисует кнопку «Изменить» на каждом блоке. В боевой сборке
   флаг выключен и разметка выходит чистой — ни одного лишнего атрибута. */
let EDIT = false;
function setEdit(v) { EDIT = !!v; }

/** Пометка блока: страница контента и группа полей из admin/schema.js. */
function ed(page, group) {
  return EDIT ? ` data-edit="${page}/${group}"` : '';
}

const SYMPTOM_ORDER = [
  'ne-vklyuchaetsya',
  'net-izobrazheniya',
  'polosy-na-ekrane',
  'net-zvuka',
  'ne-rabotaet-smart-tv',
  'zasvety-i-pyatna'
];

/* ── Мелкие помощники ──────────────────────────────────── */

function legalVars(common) {
  return {
    entity: common.legal.entity,
    inn: common.legal.inn,
    ogrn: common.legal.ogrn,
    workshop: common.legal.workshopAddress,
    phone: common.contacts.phoneDisplay
  };
}

function tel(common) {
  return 'tel:+' + common.contacts.phoneDigits;
}

function waLink(common, extra) {
  const text = common.contacts.whatsappText + (extra || '');
  return 'https://wa.me/' + common.contacts.phoneDigits +
         '?text=' + encodeURIComponent(text);
}

function origin(common) {
  return String(common.legal.domain || '').replace(/\/+$/, '');
}

/** Голый текст из разметки-лайт — для микроразметки и атрибутов. */
function plain(s) {
  return String(s == null ? '' : s)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1');
}

/* ── Повторяющиеся куски ───────────────────────────────── */

function head(common, opts) {
  const ld = (opts.jsonLd || [])
    .map(o => '<script type="application/ld+json">\n' +
              JSON.stringify(o) + '\n</script>')
    .join('\n');
  return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(opts.title)}</title>
<meta name="description" content="${escAttr(opts.description)}">
<meta name="theme-color" content="#E6E5E0">
<link rel="canonical" href="${escAttr(origin(common) + opts.path)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@700;900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css?v=2">
${ld}
</head>
<body${EDIT && opts.editPage ? ` data-page="${opts.editPage}"` : ''}>`;
}

function logo(common) {
  return `<a class="logo" href="/"><b>${esc(common.brand.name)}</b>` +
         `<span>${esc(common.brand.tagline)}</span></a>`;
}

function header(common, page) {
  const n = common.nav;
  const p = page === 'home' ? '' : '/';
  const cur = k => (page === k ? ' aria-current="page"' : '');
  const items = [
    `<a href="/"${cur('home')}>${esc(n.home)}</a>`,
    `<a href="${p}#simptomy">${esc(n.simptomy)}</a>`,
    `<a href="/ceny/"${cur('ceny')}>${esc(n.ceny)}</a>`,
    `<a href="${p}#kak">${esc(n.kak)}</a>`,
    `<a href="${p}#garantiya">${esc(n.garantiya)}</a>`,
    `<a href="${p}#zona">${esc(n.zona)}</a>`
  ];
  if (page === 'home') items.push(`<a href="#voprosy">${esc(n.voprosy)}</a>`);

  return `
<header class="top"${ed('common','brand')}>
  <div class="wrap">
    <div class="top__in">
      ${logo(common)}
      <a class="top__tel" href="${escAttr(tel(common))}">${esc(common.contacts.phoneDisplay)}</a>
    </div>
    <nav class="nav" aria-label="Разделы сайта">
      ${items.join('\n      ')}
    </nav>
  </div>
</header>`;
}

function leadForm(common, opts) {
  const o = opts || {};
  const okText = fill(o.okText || common.form.okTextPage, legalVars(common));
  const extraBtn = o.okText === common.form.okTextHome;
  return `
  <div class="hero__form"${ed('common','form')}>
    <form class="form" id="lead" novalidate>
      <label class="form__lab" for="tel">${esc(common.form.label)}</label>
      <input class="field" id="tel" name="tel" type="tel" inputmode="tel" autocomplete="tel"
             placeholder="${escAttr(common.form.placeholder)}" aria-describedby="tel-note">
      <input type="hidden" name="symptom" id="symptom" value="${escAttr(o.symptom || '')}">
      <button class="btn" type="submit">${esc(common.form.button)}</button>
      <p class="form__err" id="tel-err" role="alert" hidden data-err="${escAttr(common.form.errorText)}"></p>
      <p class="form__note" id="tel-note">${esc(common.form.noteBefore)}<a href="${escAttr(tel(common))}">${esc(common.contacts.phoneDisplay)}</a>${esc(common.form.noteAfter)}</p>
    </form>
    <div class="form form__ok" id="lead-ok" hidden>
      <b>${esc(common.form.okTitle)}</b>
      <p>${esc(okText)}</p>
      <a class="btn" href="${escAttr(tel(common))}" style="margin-top:14px">${esc(common.form.okButton)}</a>
    </div>
  </div>`;
}

function footer(common) {
  const v = legalVars(common);
  const navLinks = SYMPTOM_ORDER
    .map(s => `      <a href="/simptomy/${s}/">${esc(common.symptoms[s].shortLabel)}</a>`)
    .join('\n');
  return `
<footer class="foot"${ed('common','footer')}>
  <div class="wrap">
    ${logo(common)}
    <p style="color:#8D9498;margin-top:10px">${esc(common.footer.tagline)}</p>

    <a class="foot__tel" href="${escAttr(tel(common))}">${esc(common.contacts.phoneDisplay)}</a>
    <p style="color:#8D9498">${esc(common.contacts.hoursFull)}</p>

    <div class="foot__msg">
      <a class="msg" href="${escAttr(waLink(common, ''))}" target="_blank" rel="noopener">${esc(common.footer.msgWhatsapp)}</a>
      <a class="msg" href="https://t.me/${escAttr(common.contacts.telegram)}" target="_blank" rel="noopener">${esc(common.footer.msgTelegram)}</a>
      <a class="msg" href="${escAttr(tel(common))}">${esc(common.footer.msgCall)}</a>
    </div>

    <nav class="foot__nav" aria-label="Неисправности">
${navLinks}
      <a href="/ceny/">${esc(common.footerNav.cenyLabel)}</a>
    </nav>

    <div class="foot__meta">
      <p>${esc(fill(common.footer.legalLine, v))}</p>
      <p>${esc(fill(common.footer.areaLine, v))}</p>
      <p>${esc(common.footer.priceDisclaimer)}</p>
    </div>
  </div>
</footer>`;
}

function dock(common, waExtra) {
  return `
<div class="dock"${ed('common','footer')}>
  <a class="btn" href="${escAttr(tel(common))}">${esc(common.dock.call)}</a>
  <a class="btn btn--ghost" href="${escAttr(waLink(common, waExtra || ''))}" target="_blank" rel="noopener">${esc(common.dock.whatsapp)}</a>
</div>`;
}

/** Данные экрана-диагноста едут в страницу как JSON — site.js их читает. */
function dxData(diagnost) {
  const map = {};
  for (const s of diagnost.states) {
    map[s.id] = {
      label: s.label,
      t: s.t,
      p: s.p,
      price: priceRange(s.from, s.to) + (s.suffix ? ' · ' + s.suffix : ''),
      href: '/simptomy/' + s.slug + '/'
    };
  }
  return `<script type="application/json" id="dx-data">${JSON.stringify(map).replace(/</g, '\\u003c')}</script>`;
}

function tail(common, diagnost, waExtra) {
  return `${dock(common, waExtra)}

${dxData(diagnost)}
<script src="/assets/site.js?v=3" defer></script>
</body>
</html>
`;
}

/* ── Блоки прайса ──────────────────────────────────────── */

function priceRows(rows, scaleMax) {
  return rows.map(r => {
    let note = inline(r.note || '');
    if (r.link) {
      note += ' <a href="/simptomy/' + escAttr(r.link.slug) + '/">' + esc(r.link.text) + '</a>';
    }
    return `      <li class="price">
        <div class="price__head"><h3 class="price__name">${esc(r.name)}</h3><span class="price__val">${esc(priceRange(r.from, r.to))}</span></div>
        <div class="price__bar" style="${barStyle(r.from, r.to, scaleMax)}"></div>
        <p class="price__note">${note}</p>
      </li>`;
  }).join('\n');
}

function scale(common) {
  return `    <div class="scale" aria-hidden="true">` +
    common.scaleLabels.map(l => `<span>${esc(l)}</span>`).join('') +
    `</div>`;
}

function faqList(items, style) {
  const attr = style ? ` style="${style}"` : '';
  const body = items.map(it =>
    `      <details class="q"><summary>${esc(it.q)}</summary>
        <p class="q__a">${inline(it.a)}</p></details>`
  ).join('\n');
  return `    <div class="faq"${attr}>
${body}
    </div>`;
}

function faqJsonLd(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(it => ({
      '@type': 'Question',
      name: plain(it.q),
      acceptedAnswer: { '@type': 'Answer', text: plain(it.aShort || it.a) }
    }))
  };
}

function relList(common, exclude) {
  const rows = SYMPTOM_ORDER
    .filter(s => s !== exclude)
    .map(s => {
      const c = common.symptoms[s];
      return `      <a href="/simptomy/${s}/">${esc(c.relLabel)} <em>${esc(c.priceLabel)}</em></a>`;
    });
  return rows;
}

/* ── Главная ───────────────────────────────────────────── */

function renderHome(common, home, diagnost) {
  const v = legalVars(common);
  const org = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': origin(common) + '/#kadr',
    name: common.legal.orgName,
    description: home.seo.orgDescription,
    url: origin(common) + '/',
    telephone: '+' + common.contacts.phoneDigits,
    priceRange: common.legal.priceRange,
    currenciesAccepted: 'RUB',
    paymentAccepted: common.legal.paymentAccepted,
    address: {
      '@type': 'PostalAddress',
      addressLocality: common.legal.city,
      addressCountry: 'RU',
      streetAddress: common.legal.workshopAddress
    },
    areaServed: String(home.zona.areaServed).split(',').map(x => ({
      '@type': 'City', name: x.trim()
    })).filter(x => x.name),
    openingHoursSpecification: [{
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: common.contacts.opens,
      closes: common.contacts.closes
    }]
  };

  const chips = diagnost.states.map(s => {
    const sel = s.id === 'sound' ? ' aria-selected="true"' : '';
    return `        <button class="chip" role="tab" type="button" aria-controls="dx" data-s="${escAttr(s.id)}"${sel}>${esc(diagnost.chipLabels[s.id])}</button>`;
  }).join('\n');

  const cards = home.simptomy.cards.map(c => `      <a class="card" href="/simptomy/${escAttr(c.slug)}/">
        <span class="card__t">${esc(c.title)}</span>
        <span class="card__v">${esc(priceRange(c.from, c.to))}</span>
        <span class="card__p">${esc(c.text)}</span>
        <span class="card__go">${esc(home.simptomy.cardGo)}</span>
      </a>`).join('\n');

  const steps = home.kak.steps.map((s, i) => `      <li class="step"><span class="step__n">0${i + 1}</span><div>
        <h3 class="h3">${esc(s.title)}</h3>
        <p class="step__p">${inline(s.text)}</p>
      </div></li>`).join('\n');

  const trust = home.garantiya.items.map(t => `      <div>
        <h3 class="h3">${esc(t.title)}</h3>
        <p class="trust__p">${inline(fill(t.text, v))}</p>
      </div>`).join('\n');

  const kinds = home.brands.kinds.map(k =>
    `      <div><b>${esc(k.title)}</b><p>${esc(k.text)}</p></div>`
  ).join('\n');

  const brandsHtml = esc(home.brands.list).replace(/,\s*/g, ' · ') +
    ` <span>${esc(home.brands.listTail)}</span>`;

  const reviews = home.reviews.items.map(r => `      <div class="todo"><b>${esc(r.title)}</b>
        <p>${esc(r.text)}</p></div>`).join('\n');

  const area = home.zona.rows.map(r => `      <div class="area__row"><span class="area__k">${esc(r.key)}</span>
        <p class="area__v">${inline(r.value)}</p></div>`).join('\n');

  return head(common, {
    title: home.seo.title,
    description: home.seo.description,
    path: '/',
    editPage: 'home',
    jsonLd: [org]
  }) + header(common, 'home') + `

<main>

<!-- ── Первый экран ─────────────────────────────────────── -->
<section class="wrap hero hero--home"${ed('home','hero')}>
 <div class="hero__grid">
  <div class="hero__head">
    <h1>${esc(home.hero.h1Line1)} <br>${esc(home.hero.h1Line2)}</h1>
    <p class="hero__sub">${esc(home.hero.sub)}</p>
    <p class="hero__geo">
      <b>${esc(home.hero.geoStrong)}</b><br>
      ${esc(home.hero.geoRest)}
    </p>
  </div>

  <div class="hero__tv">
    <div class="tv" id="tv" data-state="sound">
      <div class="tv__body">
        <div class="screen" id="screen" role="img" aria-label="${escAttr(diagnost.ui.screenLabel)}">
          <div class="screen__l pic"     data-for="stripes dark mute clouds"></div>
          <div class="screen__l black"   data-for="off sound wifi"></div>
          <div class="screen__l stripes" data-for="stripes"></div>
          <div class="screen__l clouds"  data-for="clouds"></div>
          <div class="screen__l veil" id="veil" data-for="dark"></div>
          <div class="screen__l mute" data-for="mute">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
                 stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4z"/><path d="m17 9 4 6"/><path d="m21 9-4 6"/>
            </svg>
          </div>
          <div class="screen__l wifi" data-for="wifi">
            <div class="spin"></div><span>${esc(diagnost.ui.wifiCaption)}</span>
          </div>
          <div class="screen__l" data-for="sound">
            <div class="bars"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
            <div class="bars__note">${esc(diagnost.ui.soundCaption)}</div>
          </div>
          <div class="hint" id="hint" hidden>${esc(diagnost.ui.hint)}</div>
        </div>
        <div class="tv__chin">
          <span class="tv__mark">${esc(diagnost.ui.tvMark)}</span>
          <span class="led" aria-hidden="true"></span>
        </div>
      </div>

      <div class="chips" role="tablist" aria-label="${escAttr(diagnost.ui.chipsLabel)}">
${chips}
      </div>

      <div class="dx" id="dx" role="tabpanel" aria-live="polite">
        <p class="dx__k">${esc(diagnost.ui.dxKicker)}</p>
        <h2 class="dx__t" id="dx-t"></h2>
        <p class="dx__p" id="dx-p"></p>
        <p class="dx__price" id="dx-price"></p>
        <a class="dx__go" id="dx-go" href="/simptomy/net-izobrazheniya/">Подробно →</a>
      </div>
    </div>
  </div>
${leadForm(common, { okText: common.form.okTextHome })}
 </div>
</section>

<!-- ── Хаб неисправностей ───────────────────────────────── -->
<section class="sec sec--alt" id="simptomy"${ed('home','simptomy')}>
  <div class="wrap">
    <p class="eyebrow">${esc(home.simptomy.eyebrow)}</p>
    <h2 class="h2">${esc(home.simptomy.h2)}</h2>
    <p class="lede">${esc(home.simptomy.lede)}</p>

    <div class="cards">
${cards}
    </div>

    <p class="form__note" style="margin-top:22px">
      ${esc(home.simptomy.afterBefore)}<a href="${escAttr(tel(common))}">${esc(common.contacts.phoneDisplay)}</a>${esc(home.simptomy.afterAfter)}
    </p>
  </div>
</section>

<!-- ── Как работаем ─────────────────────────────────────── -->
<section class="sec" id="kak"${ed('home','kak')}>
  <div class="wrap">
    <p class="eyebrow">${esc(home.kak.eyebrow)}</p>
    <h2 class="h2">${esc(home.kak.h2)}</h2>
    <p class="lede">${esc(home.kak.lede)}</p>

    <ol class="steps">
${steps}
    </ol>
  </div>
</section>

<!-- ── Гарантия ─────────────────────────────────────────── -->
<section class="sec sec--alt" id="garantiya"${ed('home','garantiya')}>
  <div class="wrap">
    <p class="eyebrow">${esc(home.garantiya.eyebrow)}</p>
    <h2 class="h2">${esc(home.garantiya.h2)}</h2>
    <p class="lede">${esc(home.garantiya.lede)}</p>

    <div class="trust">
${trust}
    </div>
  </div>
</section>

<!-- ── Бренды ───────────────────────────────────────────── -->
<section class="sec"${ed('home','brands')}>
  <div class="wrap">
    <p class="eyebrow">${esc(home.brands.eyebrow)}</p>
    <h2 class="h2">${esc(home.brands.h2)}</h2>
    <p class="lede">${esc(home.brands.lede)}</p>

    <p class="brands">
      ${brandsHtml}
    </p>

    <div class="kinds">
${kinds}
    </div>
  </div>
</section>

<!-- ── Отзывы ───────────────────────────────────────────── -->
<section class="sec sec--alt"${ed('home','reviews')}>
  <div class="wrap">
    <p class="eyebrow">${esc(home.reviews.eyebrow)}</p>
    <h2 class="h2">${esc(home.reviews.h2)}</h2>
    <p class="lede">${esc(home.reviews.lede)}</p>
    <div class="reviews">
${reviews}
    </div>
  </div>
</section>

<!-- ── Зона выезда и вопросы ────────────────────────────── -->
<section class="sec" id="zona"${ed('home','zona')}>
  <div class="wrap">
    <p class="eyebrow">${esc(home.zona.eyebrow)}</p>
    <h2 class="h2">${esc(home.zona.h2)}</h2>
    <div class="area">
${area}
    </div>
  </div>
</section>

<section class="sec sec--alt" id="voprosy"${ed('home','voprosy')}>
  <div class="wrap">
    <p class="eyebrow">${esc(home.voprosy.eyebrow)}</p>
    <h2 class="h2">${esc(home.voprosy.h2)}</h2>
${faqList(home.voprosy.items, '')}
  </div>
</section>

</main>
` + footer(common) + '\n' + tail(common, diagnost, '');
}

/* ── Цены ──────────────────────────────────────────────── */

function renderCeny(common, ceny, diagnost) {
  const o = origin(common);
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: common.shared.crumbHome, item: o + '/' },
      { '@type': 'ListItem', position: 2, name: common.shared.crumbCeny }
    ]
  };

  // Разделы прайса чередуют фон, начиная с «альтернативного», — как в исходной вёрстке.
  const groups = ceny.groups.map((g, i) => `
<section class="sec${i % 2 === 0 ? ' sec--alt' : ''}"${ed('ceny','groups')}>
  <div class="wrap">
    <p class="eyebrow">${esc(g.eyebrow)}</p>
    <h2 class="h2">${esc(g.h2)}</h2>
${g.lede ? `    <p class="lede">${esc(g.lede)}</p>\n` : ''}
    <ul class="prices prices__list">
${priceRows(g.rows, common.scaleMax)}
    </ul>
${scale(common)}
  </div>
</section>`).join('\n');

  const why = ceny.why.paragraphs.map(p =>
    `      <p><b>${esc(p.strong)}</b> ${inline(p.text)}</p>`
  ).join('\n');

  const rel = SYMPTOM_ORDER.map(s => {
    const c = common.symptoms[s];
    return `      <a href="/simptomy/${s}/">${esc(c.relLabel)} <em>${esc(c.priceLabel)}</em></a>`;
  }).join('\n');

  return head(common, {
    title: ceny.seo.title,
    description: ceny.seo.description,
    path: '/ceny/',
    editPage: 'ceny',
    jsonLd: [crumbs]
  }) + header(common, 'ceny') + `

<main>
<div class="wrap">
  <nav class="crumbs" aria-label="Хлебные крошки">
    <a href="/">${esc(common.shared.crumbHome)}</a><span>/</span>${esc(common.shared.crumbCeny)}
  </nav>
</div>

<section class="wrap hero"${ed('ceny','hero')}>
  <h1>${esc(ceny.hero.h1)}</h1>
  <p class="hero__sub">${esc(ceny.hero.sub)}</p>
  <p class="hero__geo"><b>${esc(ceny.hero.geoStrong)}</b><br>${esc(ceny.hero.geoRest)}</p>

  <div class="form" style="margin-top:26px">
    <a class="btn" href="${escAttr(tel(common))}">${esc(ceny.hero.button)}</a>
    <p class="form__note">${esc(ceny.hero.note)}</p>
  </div>
</section>
${groups}

<section class="sec"${ed('ceny','why')}>
  <div class="wrap">
    <p class="eyebrow">${esc(ceny.why.eyebrow)}</p>
    <h2 class="h2">${esc(ceny.why.h2)}</h2>
    <div class="prose">
${why}
    </div>
  </div>
</section>

<section class="sec sec--alt"${ed('ceny','faq')}>
  <div class="wrap">
    <p class="eyebrow">${esc(ceny.faq.eyebrow)}</p>
    <h2 class="h2">${esc(ceny.faq.h2)}</h2>
${faqList(ceny.faq.items, 'margin-top:26px')}
  </div>
</section>

<section class="sec"${ed('ceny','rel')}>
  <div class="wrap">
    <p class="eyebrow">${esc(ceny.rel.eyebrow)}</p>
    <h2 class="h2" style="margin-bottom:26px">${esc(ceny.rel.h2)}</h2>
    <div class="rel">
${rel}
    </div>
  </div>
</section>
</main>
` + footer(common) + '\n' + tail(common, diagnost, '');
}

/* ── Страница симптома ─────────────────────────────────── */

function renderSymptom(common, page, diagnost) {
  const o = origin(common);
  const st = diagnost.states.find(s => s.id === page.state) || {};
  const crumbs = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: common.shared.crumbHome, item: o + '/' },
      { '@type': 'ListItem', position: 2, name: common.shared.crumbSimptomy, item: o + '/#simptomy' },
      { '@type': 'ListItem', position: 3, name: page.crumb }
    ]
  };

  const steps = page.check.steps.map((s, i) => `      <li><span class="check__n">0${i + 1}</span><div>
        <h3 class="h3">${esc(s.title)}</h3>
        <p class="check__p">${inline(s.do)}</p>
        <p class="check__r">${inline(s.result)}</p>
      </div></li>`).join('\n');

  const rel = relList(common, page.slug).join('\n') +
    `\n      <a href="/ceny/">${esc(common.shared.relCenyLabel)} <em>${esc(common.shared.relCenyValue)}</em></a>`;

  const pk = 's:' + page.slug;
  const checkLede = page.check.lede || common.shared.checkLede;
  const pricesLede = page.prices.lede || common.shared.scaleLede;

  return head(common, {
    title: page.seo.title,
    description: page.seo.description,
    path: '/simptomy/' + page.slug + '/',
    editPage: pk,
    jsonLd: [crumbs, faqJsonLd(page.faq.items)]
  }) + header(common, 'symptom') + `

<main>
<div class="wrap">
  <nav class="crumbs" aria-label="Хлебные крошки">
    <a href="/">${esc(common.shared.crumbHome)}</a><span>/</span><a href="/#simptomy">${esc(common.shared.crumbSimptomy)}</a><span>/</span>${esc(page.crumb)}
  </nav>
</div>

<section class="wrap hero"${ed(pk,'hero')}>
 <div class="hero__grid">
  <div class="hero__head">
    <h1>${esc(page.hero.h1)}</h1>
    <p class="hero__sub">${esc(page.hero.sub)}</p>
    <p class="hero__geo"><b>${esc(priceRange(page.hero.from, page.hero.to))}</b><br>${esc(common.shared.symptomGeoRest)}</p>
  </div>

  <div class="hero__tv">
    <div class="tv" id="tv" data-state="${escAttr(page.state)}">
      <div class="tv__body">
        <div class="screen" id="screen" role="img" aria-label="Экран телевизора: ${escAttr(page.crumb)}">
${screenLayers(page.state, diagnost)}
        </div>
        <div class="tv__chin"><span class="tv__mark">${esc(diagnost.ui.tvMark)}</span><span class="led" aria-hidden="true"></span></div>
      </div>
      <div class="dx">
        <p class="dx__k">${esc(common.shared.dxSuspects)}</p>
        <p class="dx__p" style="margin-top:9px">${esc(page.suspects)}</p>
      </div>
    </div>
  </div>
${leadForm(common, { symptom: page.crumb, okText: common.form.okTextPage })}
 </div>
</section>

<section class="sec sec--alt"${ed(pk,'inside')}>
  <div class="wrap">
    <p class="eyebrow">${esc(common.shared.eyebrowInside)}</p>
    <h2 class="h2">${esc(page.inside.h2)}</h2>
    <div class="prose">
${page.inside.paragraphs.map(p => '      <p>' + inline(p) + '</p>').join('\n')}
    </div>
  </div>
</section>

<section class="sec"${ed(pk,'check')}>
  <div class="wrap">
    <p class="eyebrow">${esc(common.shared.eyebrowCheck)}</p>
    <h2 class="h2">${esc(common.shared.h2Check)}</h2>
    <p class="lede">${esc(checkLede)}</p>

    <ol class="check">
${steps}
    </ol>
  </div>
</section>

<section class="sec sec--alt"${ed(pk,'prices')}>
  <div class="wrap">
    <p class="eyebrow">${esc(common.shared.eyebrowPrices)}</p>
    <h2 class="h2">${esc(common.shared.h2Prices)}</h2>
    <p class="lede">${esc(pricesLede)}</p>

    <ul class="prices prices__list">
${priceRows(page.prices.rows, common.scaleMax)}
    </ul>
${scale(common)}

    <div class="prices__after">
      <p><b>${esc(common.shared.priceDisclaimerStrong)}</b> ${esc(common.shared.priceDisclaimerRest)}</p>
      <p><a href="/ceny/">${esc(common.shared.fullPriceLink)}</a></p>
    </div>
  </div>
</section>

<section class="sec"${ed(pk,'faq')}>
  <div class="wrap">
    <p class="eyebrow">${esc(common.shared.eyebrowFaq)}</p>
    <h2 class="h2">${esc(common.shared.h2Faq)}</h2>
${faqList(page.faq.items, 'margin-top:26px')}
  </div>
</section>

<section class="sec sec--alt"${ed('common','shared')}>
  <div class="wrap">
    <p class="eyebrow">${esc(common.shared.eyebrowRel)}</p>
    <h2 class="h2" style="margin-bottom:26px">${esc(common.shared.h2Rel)}</h2>
    <div class="rel">
${rel}
    </div>
  </div>
</section>
</main>
` + footer(common) + '\n' + tail(common, diagnost, page.crumb);
}

/** Слои экрана телевизора зависят от состояния — как в исходной вёрстке. */
function screenLayers(state, diagnost) {
  const L = [];
  const pic = ['stripes', 'dark', 'mute', 'clouds'].includes(state);
  const black = ['off', 'sound', 'wifi'].includes(state);
  if (pic) L.push(`          <div class="screen__l pic" data-for="${state}"></div>`);
  if (black) L.push(`          <div class="screen__l black" data-for="${state}"></div>`);
  if (state === 'stripes') L.push(`          <div class="screen__l stripes" data-for="stripes"></div>`);
  if (state === 'clouds') L.push(`          <div class="screen__l clouds" data-for="clouds"></div>`);
  if (state === 'dark') {
    L.push(`          <div class="screen__l veil" id="veil" data-for="dark"></div>`);
    L.push(`          <div class="hint" id="hint">${esc(diagnost.ui.hint)}</div>`);
  }
  if (state === 'mute') {
    L.push(`          <div class="screen__l mute" data-for="mute">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"
                 stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4z"/><path d="m17 9 4 6"/><path d="m21 9-4 6"/>
            </svg>
          </div>`);
  }
  if (state === 'wifi') {
    L.push(`          <div class="screen__l wifi" data-for="wifi">
            <div class="spin"></div><span>${esc(diagnost.ui.wifiCaption)}</span>
          </div>`);
  }
  return L.join('\n');
}

/* ── sitemap.xml ───────────────────────────────────────── */

function renderSitemap(common) {
  const o = origin(common);
  const urls = ['/', '/ceny/'].concat(SYMPTOM_ORDER.map(s => '/simptomy/' + s + '/'));
  const today = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(u => `  <url><loc>${o}${u}</loc><lastmod>${today}</lastmod></url>`).join('\n')}
</urlset>
`;
}

module.exports = {
  SYMPTOM_ORDER,
  setEdit,
  renderHome,
  renderCeny,
  renderSymptom,
  renderSitemap
};
