'use strict';

/* Общие преобразования текста из content/*.json в HTML.
   Здесь единственное место, где решается, как выглядят деньги и разметка,
   поэтому админка и сайт всегда показывают одно и то же. */

/** Экранирование под текстовый узел HTML. */
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Экранирование под значение атрибута. */
function escAttr(s) {
  return esc(s).replace(/"/g, '&quot;');
}

/** 4500 → «4 500». Разряды разделяются обычным пробелом — так в исходной вёрстке. */
function money(n) {
  var v = Math.round(Number(n) || 0);
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Вилка цены: «4 500 – 12 000 ₽». Разделитель — en dash с пробелами. */
function priceRange(from, to) {
  if (from == null || to == null || from === '' || to === '') return '';
  if (Number(from) === Number(to)) return money(from) + ' ₽';
  return money(from) + ' – ' + money(to) + ' ₽';
}

/** Ширина шкалы в процентах от общей линейки. Считается, а не вводится руками. */
function barStyle(from, to, scaleMax) {
  var max = Number(scaleMax) || 45000;
  var a = Math.max(0, Math.min(100, (Number(from) || 0) / max * 100));
  var b = Math.max(0, Math.min(100, (Number(to) || 0) / max * 100));
  return '--a:' + trimNum(a) + '%;--b:' + trimNum(b) + '%';
}

/** 26.666… → «26.7», 10.0 → «10». Как в исходной вёрстке. */
function trimNum(x) {
  var r = Math.round(x * 10) / 10;
  return String(r);
}

/* Разметка-лайт внутри текстов. Сознательно поддерживаются только две вещи:
   **жирный** и [ссылка](/адрес/). Всё остальное экранируется, поэтому
   редактор из админки не может случайно (или намеренно) вставить теги. */
function inline(s) {
  var out = esc(s);
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, text, href) {
    if (!/^(\/|https?:\/\/|tel:|mailto:)/.test(href)) return text;
    return '<a href="' + escAttr(href) + '">' + text + '</a>';
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  return out;
}

/** Подстановка {ключ} из словаря — для строк с реквизитами. */
function fill(tpl, vars) {
  return String(tpl == null ? '' : tpl).replace(/\{(\w+)\}/g, function (m, k) {
    return Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m;
  });
}

module.exports = { esc, escAttr, money, priceRange, barStyle, inline, fill };
