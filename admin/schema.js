'use strict';

/* Описание полей для форм админки.
   Ограничения длины взяты из вёрстки: превышение не ломает страницу намертво,
   но текст перестаёт помещаться в плитку или кнопку, поэтому счётчик предупреждает.

   type:  text | textarea | money | list
   max:   мягкое ограничение длины (счётчик краснеет)
   hint:  подсказка под полем
   md:    в поле разрешена разметка **жирный** и [ссылка](/адрес/) */

const SEO_TITLE = { type: 'text', max: 60, hint: 'Заголовок вкладки браузера и строка в поиске. Длиннее 60 знаков — обрежется.' };
const SEO_DESC = { type: 'textarea', max: 160, hint: 'Описание под ссылкой в поиске. Оптимально 150–160 знаков.' };

/* Заготовки для кнопки «Добавить». Структура нового элемента задаётся здесь,
   чтобы через админку нельзя было создать запись с произвольным набором полей. */
const NEW_PRICE_ROW = { name: 'Новая работа', from: 2000, to: 3000, note: '' };
const NEW_FAQ = { q: 'Новый вопрос', a: 'Ответ на него.' };
const NEW_FAQ_SEO = { q: 'Новый вопрос', a: 'Ответ на него.', aShort: '' };


/* ── Общее ─────────────────────────────────────────────── */

const common = {
  title: 'Общее',
  note: 'Эти тексты стоят на всех девяти страницах сразу.',
  groups: [
    {
      key: 'contacts',
      title: 'Контакты',
      fields: [
        { path: 'contacts.phoneDisplay', label: 'Телефон как показывается', type: 'text', max: 24 },
        { path: 'contacts.phoneDigits', label: 'Телефон цифрами', type: 'text', max: 11, hint: '11 цифр без плюса и скобок: 79991234567. Используется в ссылках «позвонить» и WhatsApp.' },
        { path: 'contacts.telegram', label: 'Ник в Telegram', type: 'text', max: 40, hint: 'Без @ и без t.me/ — только имя.' },
        { path: 'contacts.hoursFull', label: 'Режим работы (подвал)', type: 'text', max: 60 },
        { path: 'contacts.whatsappText', label: 'Текст, подставляемый в WhatsApp', type: 'text', max: 60 },
        { path: 'contacts.opens', label: 'Открытие (для поиска)', type: 'text', max: 5, hint: 'Формат 08:00' },
        { path: 'contacts.closes', label: 'Закрытие (для поиска)', type: 'text', max: 5, hint: 'Формат 22:00' }
      ]
    },
    {
      key: 'legal',
      title: 'Реквизиты',
      fields: [
        { path: 'legal.orgName', label: 'Название сервиса', type: 'text', max: 60 },
        { path: 'legal.entity', label: 'Юридическое лицо', type: 'text', max: 60 },
        { path: 'legal.inn', label: 'ИНН', type: 'text', max: 12 },
        { path: 'legal.ogrn', label: 'ОГРН', type: 'text', max: 15 },
        { path: 'legal.workshopAddress', label: 'Адрес мастерской', type: 'text', max: 120 },
        { path: 'legal.domain', label: 'Домен сайта', type: 'text', max: 60, hint: 'С https:// и без косой черты на конце. Идёт в canonical, sitemap и микроразметку.' },
        { path: 'legal.city', label: 'Город', type: 'text', max: 40 },
        { path: 'legal.paymentAccepted', label: 'Способы оплаты (для поиска)', type: 'text', max: 120 }
      ]
    },
    {
      key: 'brand',
      title: 'Шапка и логотип',
      fields: [
        { path: 'brand.name', label: 'Логотип, крупная часть', type: 'text', max: 6 },
        { path: 'brand.tagline', label: 'Логотип, подпись', type: 'text', max: 20 },
        { path: 'nav.home', label: 'Меню: главная', type: 'text', max: 16 },
        { path: 'nav.simptomy', label: 'Меню: неисправности', type: 'text', max: 16 },
        { path: 'nav.ceny', label: 'Меню: цены', type: 'text', max: 16 },
        { path: 'nav.kak', label: 'Меню: как работаем', type: 'text', max: 16 },
        { path: 'nav.garantiya', label: 'Меню: гарантия', type: 'text', max: 16 },
        { path: 'nav.zona', label: 'Меню: зона выезда', type: 'text', max: 16 },
        { path: 'nav.voprosy', label: 'Меню: вопросы', type: 'text', max: 16 }
      ]
    },
    {
      key: 'form',
      title: 'Форма заявки',
      fields: [
        { path: 'form.label', label: 'Подпись над полем', type: 'text', max: 60 },
        { path: 'form.placeholder', label: 'Подсказка в пустом поле', type: 'text', max: 30 },
        { path: 'form.button', label: 'Кнопка отправки', type: 'text', max: 20 },
        { path: 'form.noteBefore', label: 'Текст перед телефоном', type: 'text', max: 30 },
        { path: 'form.noteAfter', label: 'Текст после телефона', type: 'text', max: 60 },
        { path: 'form.errorText', label: 'Ошибка: телефон введён не полностью', type: 'text', max: 90 },
        { path: 'form.okTitle', label: 'Заголовок «заявка принята»', type: 'text', max: 24 },
        { path: 'form.okTextHome', label: 'Текст после отправки (главная)', type: 'textarea', max: 160, hint: '{phone} подставится автоматически.' },
        { path: 'form.okTextPage', label: 'Текст после отправки (страницы симптомов)', type: 'textarea', max: 160, hint: '{phone} подставится автоматически.' },
        { path: 'form.okButton', label: 'Кнопка «позвонить»', type: 'text', max: 16 }
      ]
    },
    {
      key: 'footer',
      title: 'Подвал',
      fields: [
        { path: 'footer.tagline', label: 'Строка под логотипом', type: 'text', max: 60 },
        { path: 'footer.msgWhatsapp', label: 'Кнопка WhatsApp', type: 'text', max: 12 },
        { path: 'footer.msgTelegram', label: 'Кнопка Telegram', type: 'text', max: 12 },
        { path: 'footer.msgCall', label: 'Кнопка «позвонить»', type: 'text', max: 12 },
        { path: 'footer.legalLine', label: 'Юридическая строка', type: 'textarea', max: 160, hint: 'Подставляются {entity}, {inn}, {ogrn}.' },
        { path: 'footer.areaLine', label: 'Строка про зону выезда', type: 'textarea', max: 160, hint: 'Подставляется {workshop}.' },
        { path: 'footer.priceDisclaimer', label: 'Оговорка про цены', type: 'textarea', max: 240 },
        { path: 'footerNav.cenyLabel', label: 'Ссылка на прайс в подвале', type: 'text', max: 20 },
        { path: 'dock.call', label: 'Плавающая кнопка: позвонить', type: 'text', max: 14 },
        { path: 'dock.whatsapp', label: 'Плавающая кнопка: WhatsApp', type: 'text', max: 14 }
      ]
    },
    {
      key: 'symptomNames',
      title: 'Названия неисправностей',
      note: 'Короткое — для подвала, длинное — для блоков «другие неисправности». Цена берётся с карточек на главной.',
      fields: [
        { path: 'symptoms.ne-vklyuchaetsya.shortLabel', label: 'Не включается — короткое', type: 'text', max: 30 },
        { path: 'symptoms.ne-vklyuchaetsya.relLabel', label: 'Не включается — длинное', type: 'text', max: 34 },
        { path: 'symptoms.net-izobrazheniya.shortLabel', label: 'Нет изображения — короткое', type: 'text', max: 30 },
        { path: 'symptoms.net-izobrazheniya.relLabel', label: 'Нет изображения — длинное', type: 'text', max: 34 },
        { path: 'symptoms.polosy-na-ekrane.shortLabel', label: 'Полосы — короткое', type: 'text', max: 30 },
        { path: 'symptoms.polosy-na-ekrane.relLabel', label: 'Полосы — длинное', type: 'text', max: 34 },
        { path: 'symptoms.net-zvuka.shortLabel', label: 'Нет звука — короткое', type: 'text', max: 30 },
        { path: 'symptoms.net-zvuka.relLabel', label: 'Нет звука — длинное', type: 'text', max: 34 },
        { path: 'symptoms.ne-rabotaet-smart-tv.shortLabel', label: 'Smart TV — короткое', type: 'text', max: 30 },
        { path: 'symptoms.ne-rabotaet-smart-tv.relLabel', label: 'Smart TV — длинное', type: 'text', max: 34 },
        { path: 'symptoms.zasvety-i-pyatna.shortLabel', label: 'Засветы — короткое', type: 'text', max: 30 },
        { path: 'symptoms.zasvety-i-pyatna.relLabel', label: 'Засветы — длинное', type: 'text', max: 34 }
      ]
    },
    {
      key: 'shared',
      title: 'Повторяющиеся блоки страниц симптомов',
      note: 'Правится один раз — меняется на всех шести страницах.',
      fields: [
        { path: 'shared.symptomGeoRest', label: 'Строка под ценой в шапке страницы', type: 'text', max: 80 },
        { path: 'shared.checkLede', label: 'Вводная к самопроверке', type: 'textarea', max: 200 },
        { path: 'shared.scaleLede', label: 'Пояснение к шкалам цен', type: 'textarea', max: 200 },
        { path: 'shared.priceDisclaimerStrong', label: 'Оговорка под прайсом — жирная часть', type: 'text', max: 60 },
        { path: 'shared.priceDisclaimerRest', label: 'Оговорка под прайсом — остальное', type: 'textarea', max: 200 },
        { path: 'shared.fullPriceLink', label: 'Ссылка на полный прайс', type: 'text', max: 40 },
        { path: 'shared.eyebrowInside', label: 'Надзаголовок «что внутри»', type: 'text', max: 30 },
        { path: 'shared.eyebrowCheck', label: 'Надзаголовок самопроверки', type: 'text', max: 30 },
        { path: 'shared.h2Check', label: 'Заголовок самопроверки', type: 'text', max: 60 },
        { path: 'shared.eyebrowPrices', label: 'Надзаголовок цен', type: 'text', max: 30 },
        { path: 'shared.h2Prices', label: 'Заголовок цен', type: 'text', max: 60 },
        { path: 'shared.eyebrowFaq', label: 'Надзаголовок вопросов', type: 'text', max: 30 },
        { path: 'shared.h2Faq', label: 'Заголовок вопросов', type: 'text', max: 60 },
        { path: 'shared.eyebrowRel', label: 'Надзаголовок «другие неисправности»', type: 'text', max: 30 },
        { path: 'shared.h2Rel', label: 'Заголовок «другие неисправности»', type: 'text', max: 60 },
        { path: 'shared.relCenyLabel', label: 'Ссылка на прайс — название', type: 'text', max: 20 },
        { path: 'shared.relCenyValue', label: 'Ссылка на прайс — подпись', type: 'text', max: 20 },
        { path: 'shared.dxSuspects', label: 'Подпись «подозреваемые узлы»', type: 'text', max: 30 },
        { path: 'shared.crumbHome', label: 'Хлебные крошки: главная', type: 'text', max: 20 },
        { path: 'shared.crumbSimptomy', label: 'Хлебные крошки: неисправности', type: 'text', max: 20 },
        { path: 'shared.crumbCeny', label: 'Хлебные крошки: цены', type: 'text', max: 20 }
      ]
    }
  ]
};

/* ── Главная ───────────────────────────────────────────── */

const home = {
  title: 'Главная',
  groups: [
    {
      key: 'seo',
      title: 'Поисковая выдача',
      fields: [
        { path: 'seo.title', label: 'Заголовок вкладки', ...SEO_TITLE },
        { path: 'seo.description', label: 'Описание для поиска', ...SEO_DESC },
        { path: 'seo.orgDescription', label: 'Описание организации', type: 'textarea', max: 200, hint: 'Идёт в карточку организации в поиске, на странице не видно.' }
      ]
    },
    {
      key: 'hero',
      title: 'Первый экран',
      fields: [
        { path: 'hero.h1Line1', label: 'Заголовок, первая строка', type: 'text', max: 16 },
        { path: 'hero.h1Line2', label: 'Заголовок, вторая строка', type: 'text', max: 20 },
        { path: 'hero.sub', label: 'Подзаголовок', type: 'textarea', max: 130 },
        { path: 'hero.geoStrong', label: 'Плашка, жирная строка', type: 'text', max: 60 },
        { path: 'hero.geoRest', label: 'Плашка, вторая строка', type: 'text', max: 70 }
      ]
    },
    {
      key: 'simptomy',
      title: 'Блок «Неисправности»',
      fields: [
        { path: 'simptomy.eyebrow', label: 'Надзаголовок', type: 'text', max: 20 },
        { path: 'simptomy.h2', label: 'Заголовок', type: 'text', max: 60 },
        { path: 'simptomy.lede', label: 'Вводный абзац', type: 'textarea', max: 220 },
        { path: 'simptomy.cardGo', label: 'Подпись на карточках', type: 'text', max: 12 },
        {
          path: 'simptomy.cards', label: 'Карточки', type: 'list',
          itemTitle: 'title',
          note: 'Цена отсюда попадает во все списки «другие неисправности» и на страницу цен.',
          fields: [
            { key: 'title', label: 'Название', type: 'text', max: 34 },
            { key: 'from', label: 'Цена от', type: 'money' },
            { key: 'to', label: 'Цена до', type: 'money' },
            { key: 'text', label: 'Описание', type: 'textarea', max: 110 }
          ]
        },
        { path: 'simptomy.afterBefore', label: 'Строка под карточками, до телефона', type: 'text', max: 80 },
        { path: 'simptomy.afterAfter', label: 'Строка под карточками, после телефона', type: 'text', max: 80 }
      ]
    },
    {
      key: 'kak',
      title: 'Блок «Как работаем»',
      fields: [
        { path: 'kak.eyebrow', label: 'Надзаголовок', type: 'text', max: 20 },
        { path: 'kak.h2', label: 'Заголовок', type: 'text', max: 60 },
        { path: 'kak.lede', label: 'Вводный абзац', type: 'textarea', max: 200 },
        {
          path: 'kak.steps', label: 'Шаги', type: 'list', itemTitle: 'title',
          fields: [
            { key: 'title', label: 'Название шага', type: 'text', max: 24 },
            { key: 'text', label: 'Описание', type: 'textarea', max: 260, md: true }
          ]
        }
      ]
    },
    {
      key: 'garantiya',
      title: 'Блок «Гарантия»',
      fields: [
        { path: 'garantiya.eyebrow', label: 'Надзаголовок', type: 'text', max: 24 },
        { path: 'garantiya.h2', label: 'Заголовок', type: 'text', max: 60 },
        { path: 'garantiya.lede', label: 'Вводный абзац', type: 'textarea', max: 200 },
        {
          path: 'garantiya.items', label: 'Плитки', type: 'list', itemTitle: 'title',
          fields: [
            { key: 'title', label: 'Заголовок плитки', type: 'text', max: 34 },
            { key: 'text', label: 'Текст', type: 'textarea', max: 260, md: true, hint: 'Можно подставить {inn} и {ogrn}.' }
          ]
        }
      ]
    },
    {
      key: 'brands',
      title: 'Блок «Что берём в ремонт»',
      fields: [
        { path: 'brands.eyebrow', label: 'Надзаголовок', type: 'text', max: 24 },
        { path: 'brands.h2', label: 'Заголовок', type: 'text', max: 60 },
        { path: 'brands.lede', label: 'Вводный абзац', type: 'textarea', max: 200 },
        { path: 'brands.list', label: 'Бренды', type: 'textarea', max: 500, hint: 'Через запятую. Точки-разделители на сайте расставятся сами.' },
        { path: 'brands.listTail', label: 'Приписка в конце списка', type: 'text', max: 40 },
        {
          path: 'brands.kinds', label: 'Типы экранов', type: 'list', itemTitle: 'title',
          fields: [
            { key: 'title', label: 'Название', type: 'text', max: 22 },
            { key: 'text', label: 'Пояснение', type: 'textarea', max: 130 }
          ]
        }
      ]
    },
    {
      key: 'reviews',
      title: 'Блок «Отзывы»',
      note: 'Сейчас здесь заглушки. Нужны настоящие отзывы: имя, район, модель, дата и ссылка на источник.',
      fields: [
        { path: 'reviews.eyebrow', label: 'Надзаголовок', type: 'text', max: 20 },
        { path: 'reviews.h2', label: 'Заголовок', type: 'text', max: 60 },
        { path: 'reviews.lede', label: 'Вводный абзац', type: 'textarea', max: 200 },
        {
          path: 'reviews.items', label: 'Отзывы', type: 'list', itemTitle: 'title',
          fields: [
            { key: 'title', label: 'Кто и когда', type: 'text', max: 60 },
            { key: 'text', label: 'Текст отзыва', type: 'textarea', max: 300 }
          ]
        }
      ]
    },
    {
      key: 'zona',
      title: 'Блок «Зона выезда»',
      fields: [
        { path: 'zona.eyebrow', label: 'Надзаголовок', type: 'text', max: 20 },
        { path: 'zona.h2', label: 'Заголовок', type: 'text', max: 60 },
        {
          path: 'zona.rows', label: 'Строки', type: 'list', itemTitle: 'key',
          fields: [
            { key: 'key', label: 'Название слева', type: 'text', max: 22 },
            { key: 'value', label: 'Пояснение', type: 'textarea', max: 240, md: true }
          ]
        },
        { path: 'zona.areaServed', label: 'Города для карточки в поиске', type: 'textarea', max: 300, hint: 'Через запятую. На странице не видно, идёт в микроразметку.' }
      ]
    },
    {
      key: 'voprosy',
      title: 'Блок «Вопросы»',
      fields: [
        { path: 'voprosy.eyebrow', label: 'Надзаголовок', type: 'text', max: 20 },
        { path: 'voprosy.h2', label: 'Заголовок', type: 'text', max: 60 },
        {
          path: 'voprosy.items', label: 'Вопросы и ответы', type: 'list', itemTitle: 'q',
          addable: true, newItem: NEW_FAQ, min: 1,
          fields: [
            { key: 'q', label: 'Вопрос', type: 'text', max: 70 },
            { key: 'a', label: 'Ответ', type: 'textarea', max: 400, md: true }
          ]
        }
      ]
    }
  ]
};

/* ── Цены ──────────────────────────────────────────────── */

const PRICE_ROW_FIELDS = [
  { key: 'name', label: 'Название работы', type: 'text', max: 48 },
  { key: 'from', label: 'Цена от', type: 'money' },
  { key: 'to', label: 'Цена до', type: 'money' },
  { key: 'note', label: 'Пояснение', type: 'textarea', max: 200, md: true }
];

const ceny = {
  title: 'Цены',
  note: 'Длина шкал под ценами считается автоматически от максимума линейки.',
  groups: [
    {
      key: 'seo',
      title: 'Поисковая выдача',
      fields: [
        { path: 'seo.title', label: 'Заголовок вкладки', ...SEO_TITLE },
        { path: 'seo.description', label: 'Описание для поиска', ...SEO_DESC }
      ]
    },
    {
      key: 'hero',
      title: 'Первый экран',
      fields: [
        { path: 'hero.h1', label: 'Заголовок', type: 'text', max: 40 },
        { path: 'hero.sub', label: 'Подзаголовок', type: 'textarea', max: 260 },
        { path: 'hero.geoStrong', label: 'Плашка, жирная строка', type: 'text', max: 40 },
        { path: 'hero.geoRest', label: 'Плашка, вторая строка', type: 'text', max: 80 },
        { path: 'hero.button', label: 'Кнопка', type: 'text', max: 40 },
        { path: 'hero.note', label: 'Строка под кнопкой', type: 'textarea', max: 160 }
      ]
    },
    {
      key: 'groups',
      title: 'Разделы прайса',
      fields: [
        {
          path: 'groups', label: 'Разделы', type: 'list', itemTitle: 'h2',
          fields: [
            { key: 'eyebrow', label: 'Надзаголовок', type: 'text', max: 22 },
            { key: 'h2', label: 'Заголовок раздела', type: 'text', max: 60 },
            { key: 'lede', label: 'Вводный абзац', type: 'textarea', max: 220, hint: 'Можно оставить пустым.' },
            { key: 'rows', label: 'Строки прайса', type: 'list', itemTitle: 'name', fields: PRICE_ROW_FIELDS, addable: true, newItem: NEW_PRICE_ROW, min: 1 }
          ]
        }
      ]
    },
    {
      key: 'why',
      title: 'Блок «От чего зависит цена»',
      fields: [
        { path: 'why.eyebrow', label: 'Надзаголовок', type: 'text', max: 24 },
        { path: 'why.h2', label: 'Заголовок', type: 'text', max: 60 },
        {
          path: 'why.paragraphs', label: 'Абзацы', type: 'list', itemTitle: 'strong',
          fields: [
            { key: 'strong', label: 'Первые слова (жирные)', type: 'text', max: 40 },
            { key: 'text', label: 'Остальной текст', type: 'textarea', max: 300, md: true }
          ]
        }
      ]
    },
    {
      key: 'faq',
      title: 'Блок «Вопросы про оплату»',
      fields: [
        { path: 'faq.eyebrow', label: 'Надзаголовок', type: 'text', max: 24 },
        { path: 'faq.h2', label: 'Заголовок', type: 'text', max: 60 },
        {
          path: 'faq.items', label: 'Вопросы и ответы', type: 'list', itemTitle: 'q',
          addable: true, newItem: NEW_FAQ, min: 1,
          fields: [
            { key: 'q', label: 'Вопрос', type: 'text', max: 70 },
            { key: 'a', label: 'Ответ', type: 'textarea', max: 400, md: true }
          ]
        }
      ]
    },
    {
      key: 'rel',
      title: 'Блок ссылок в конце',
      fields: [
        { path: 'rel.eyebrow', label: 'Надзаголовок', type: 'text', max: 20 },
        { path: 'rel.h2', label: 'Заголовок', type: 'text', max: 60 }
      ]
    }
  ]
};

/* ── Экран-диагност ────────────────────────────────────── */

const diagnost = {
  title: 'Экран-диагност',
  note: 'Интерактивный телевизор на главной. Кнопка — это переключатель под экраном, диагноз и цена показываются в панели под ним.',
  groups: [
    {
      key: 'ui',
      title: 'Подписи на экране',
      fields: [
        { path: 'ui.tvMark', label: 'Надпись на корпусе', type: 'text', max: 8 },
        { path: 'ui.hint', label: 'Подсказка «проведите пальцем»', type: 'text', max: 34 },
        { path: 'ui.wifiCaption', label: 'Надпись при загрузке Wi-Fi', type: 'text', max: 24 },
        { path: 'ui.soundCaption', label: 'Надпись «звук есть»', type: 'text', max: 20 },
        { path: 'ui.dxKicker', label: 'Подпись над диагнозом', type: 'text', max: 20 },
        { path: 'ui.goPrefix', label: 'Начало ссылки «подробно»', type: 'text', max: 20 },
        { path: 'ui.chipsLabel', label: 'Подпись группы кнопок (для скринридеров)', type: 'text', max: 60 },
        { path: 'ui.screenLabel', label: 'Описание экрана (для скринридеров)', type: 'text', max: 80 }
      ]
    },
    {
      key: 'chips',
      title: 'Подписи на кнопках',
      fields: [
        { path: 'chipLabels.off', label: 'Кнопка: не включается', type: 'text', max: 30 },
        { path: 'chipLabels.sound', label: 'Кнопка: нет изображения', type: 'text', max: 30 },
        { path: 'chipLabels.stripes', label: 'Кнопка: полосы', type: 'text', max: 30 },
        { path: 'chipLabels.dark', label: 'Кнопка: под фонариком', type: 'text', max: 30 },
        { path: 'chipLabels.mute', label: 'Кнопка: нет звука', type: 'text', max: 30 },
        { path: 'chipLabels.wifi', label: 'Кнопка: Smart TV', type: 'text', max: 30 },
        { path: 'chipLabels.clouds', label: 'Кнопка: засветы', type: 'text', max: 30 }
      ]
    },
    {
      key: 'states',
      title: 'Диагнозы',
      fields: [
        {
          path: 'states', label: 'Состояния', type: 'list', itemTitle: 'label', lockKeys: ['id', 'slug'],
          fields: [
            { key: 'label', label: 'Название неисправности', type: 'text', max: 30 },
            { key: 't', label: 'Диагноз', type: 'text', max: 40 },
            { key: 'p', label: 'Объяснение', type: 'textarea', max: 260 },
            { key: 'from', label: 'Цена от', type: 'money' },
            { key: 'to', label: 'Цена до', type: 'money' },
            { key: 'suffix', label: 'Приписка после цены', type: 'text', max: 60, hint: 'Можно оставить пустым.' }
          ]
        }
      ]
    }
  ]
};

/* ── Страница симптома ─────────────────────────────────── */

const symptom = {
  title: 'Страница неисправности',
  groups: [
    {
      key: 'seo',
      title: 'Поисковая выдача',
      fields: [
        { path: 'seo.title', label: 'Заголовок вкладки', ...SEO_TITLE },
        { path: 'seo.description', label: 'Описание для поиска', ...SEO_DESC }
      ]
    },
    {
      key: 'hero',
      title: 'Первый экран',
      fields: [
        { path: 'crumb', label: 'Название в хлебных крошках', type: 'text', max: 30 },
        { path: 'hero.h1', label: 'Заголовок', type: 'text', max: 30 },
        { path: 'hero.sub', label: 'Подзаголовок', type: 'textarea', max: 200 },
        { path: 'hero.from', label: 'Цена от', type: 'money' },
        { path: 'hero.to', label: 'Цена до', type: 'money' },
        { path: 'suspects', label: 'Подозреваемые узлы', type: 'textarea', max: 120, hint: 'Через · — точку с пробелами.' }
      ]
    },
    {
      key: 'inside',
      title: 'Блок «Что происходит внутри»',
      fields: [
        { path: 'inside.h2', label: 'Заголовок', type: 'text', max: 60 },
        { path: 'inside.paragraphs', label: 'Абзацы', type: 'list', simple: true, md: true, max: 600 }
      ]
    },
    {
      key: 'check',
      title: 'Блок «Проверьте сами»',
      fields: [
        { path: 'check.lede', label: 'Вводный абзац', type: 'textarea', max: 220, hint: 'Пусто — возьмётся общий текст из раздела «Общее».' },
        {
          path: 'check.steps', label: 'Шаги проверки', type: 'list', itemTitle: 'title',
          fields: [
            { key: 'title', label: 'Название шага', type: 'text', max: 34 },
            { key: 'do', label: 'Что делать', type: 'textarea', max: 260, md: true },
            { key: 'result', label: 'Что это значит', type: 'textarea', max: 300, md: true }
          ]
        }
      ]
    },
    {
      key: 'prices',
      title: 'Прайс на этой странице',
      fields: [
        { path: 'prices.lede', label: 'Пояснение над прайсом', type: 'textarea', max: 220, hint: 'Пусто — возьмётся общий текст про шкалы.' },
        { path: 'prices.rows', label: 'Строки прайса', type: 'list', itemTitle: 'name', fields: PRICE_ROW_FIELDS, addable: true, newItem: NEW_PRICE_ROW, min: 1 }
      ]
    },
    {
      key: 'faq',
      title: 'Вопросы',
      fields: [
        {
          path: 'faq.items', label: 'Вопросы и ответы', type: 'list', itemTitle: 'q',
          addable: true, newItem: NEW_FAQ_SEO, min: 1,
          fields: [
            { key: 'q', label: 'Вопрос', type: 'text', max: 70 },
            { key: 'a', label: 'Ответ на странице', type: 'textarea', max: 400, md: true },
            { key: 'aShort', label: 'Короткий ответ для поиска', type: 'textarea', max: 220, hint: 'Показывается в выдаче Яндекса и Google. Пусто — возьмётся полный ответ.' }
          ]
        }
      ]
    }
  ]
};

module.exports = { common, home, ceny, diagnost, symptom };
