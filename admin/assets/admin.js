/* Клиент админки: счётчики длины, сборка объекта правок и три кнопки —
   сохранить, посмотреть черновик, опубликовать. */
(function () {
  'use strict';

  var statusEl = document.getElementById('status');
  var saveBtn = document.getElementById('save');
  var draftBtn = document.getElementById('draft');
  var pubBtn = document.getElementById('publish');
  var dirty = false;

  function say(text, kind) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'status' + (kind ? ' ' + kind : '');
  }

  /* ── Счётчики длины ──────────────────────────────────── */
  var counted = [].slice.call(document.querySelectorAll('.fld[data-max]'));

  function updateCount(el) {
    var max = Number(el.getAttribute('data-max'));
    var len = el.value.length;
    var badge = document.querySelector('.count[data-for="' + cssEscape(el.getAttribute('data-path')) + '"]');
    if (badge) {
      badge.textContent = len + ' / ' + max;
      badge.classList.toggle('over', len > max);
    }
    el.classList.toggle('over', len > max);
  }

  function cssEscape(s) {
    return String(s).replace(/["\\]/g, '\\$&');
  }

  counted.forEach(function (el) {
    updateCount(el);
    el.addEventListener('input', function () { updateCount(el); });
  });

  /* ── Отметка о несохранённых правках ─────────────────── */
  document.querySelectorAll('.fld').forEach(function (el) {
    el.addEventListener('input', function () {
      if (!dirty) { dirty = true; say('Есть несохранённые правки'); }
    });
  });

  window.addEventListener('beforeunload', function (e) {
    if (!dirty) return;
    e.preventDefault();
    e.returnValue = '';
  });

  /* ── Сбор значений ───────────────────────────────────── */
  function collect() {
    var out = {};
    document.querySelectorAll('.fld[data-path]').forEach(function (el) {
      out[el.getAttribute('data-path')] = el.value;
    });
    return out;
  }

  function post(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok) throw j;
        return j;
      });
    });
  }

  function showErrors(payload) {
    var old = document.querySelector('.errors');
    if (old) old.remove();
    var box = document.createElement('div');
    box.className = 'errors';
    var list = (payload.details || []).map(function (d) {
      return '<li>' + d.replace(/[<&]/g, '') + '</li>';
    }).join('');
    box.innerHTML = '<b>' + (payload.error || 'Ошибка') + '</b>' +
      (list ? '<ul>' + list + '</ul>' : '') +
      '<button type="button">Понятно</button>';
    box.querySelector('button').addEventListener('click', function () { box.remove(); });
    document.body.appendChild(box);
  }

  /* ── Кнопки ──────────────────────────────────────────── */
  function busy(on, label) {
    [saveBtn, draftBtn, pubBtn].forEach(function (b) { if (b) b.disabled = on; });
    if (on) say(label);
  }

  function save() {
    busy(true, 'Сохраняю…');
    return post('/admin/api/save', { page: window.__PAGE__, values: collect() })
      .then(function () {
        dirty = false;
        say('Сохранено', 'ok');
      })
      .catch(function (e) {
        say(e.error || 'Не удалось сохранить', 'err');
        throw e;
      })
      .finally(function () { busy(false); });
  }

  if (saveBtn) saveBtn.addEventListener('click', function () { save().catch(function () {}); });

  /* ── Добавить и удалить пункт списка ─────────────────── */
  /* Состав меняет сервер, поэтому сохраняем набранное и перезагружаем
     страницу: иначе номера полей разъедутся с тем, что лежит в файле. */
  document.addEventListener('click', function (e) {
    var add = e.target.closest && e.target.closest('[data-add]');
    var del = e.target.closest && e.target.closest('[data-del]');
    if (!add && !del) return;
    e.preventDefault();
    if (del) {
      e.stopPropagation();
      if (!window.confirm('Удалить этот пункт? Вернуть можно будет через «Историю версий».')) return;
    }
    var url = add ? '/admin/api/list-add' : '/admin/api/list-remove';
    var body = add
      ? { page: window.__PAGE__, path: add.getAttribute('data-add') }
      : { page: window.__PAGE__, path: del.getAttribute('data-del'), index: Number(del.getAttribute('data-i')) };

    busy(true, add ? 'Добавляю…' : 'Удаляю…');
    save()
      .then(function () { return post(url, body); })
      .then(function () { dirty = false; window.location.reload(); })
      .catch(function (err) {
        busy(false);
        say((err && err.error) || 'Не получилось', 'err');
      });
  });

  if (draftBtn) draftBtn.addEventListener('click', function () {
    save()
      .then(function () {
        busy(true, 'Собираю черновик…');
        return post('/admin/api/build', { draft: true });
      })
      .then(function () {
        say('Черновик готов', 'ok');
        window.open('/admin/draft/', '_blank', 'noopener');
      })
      .catch(function (e) {
        if (e && e.error) { showErrors(e); say('Черновик не собрался', 'err'); }
      })
      .finally(function () { busy(false); });
  });

  if (pubBtn) pubBtn.addEventListener('click', function () {
    if (!window.confirm('Опубликовать? Изменения сразу увидят посетители сайта.')) return;
    save()
      .then(function () {
        busy(true, 'Публикую…');
        return post('/admin/api/build', { draft: false });
      })
      .then(function (r) {
        say('Опубликовано, страниц: ' + r.pages, 'ok');
      })
      .catch(function (e) {
        if (e && e.error) { showErrors(e); say('Не опубликовано', 'err'); }
      })
      .finally(function () { busy(false); });
  });

  /* Ctrl/Cmd+S — сохранить, привычка у всех одинаковая. */
  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (saveBtn && !saveBtn.disabled) save().catch(function () {});
    }
  });
})();
