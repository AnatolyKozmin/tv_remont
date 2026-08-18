/* Правка на сайте: слева страница в рамке, справа поля выбранного блока.
   Кнопки «Изменить» рисует скрипт, вживлённый в саму страницу предпросмотра;
   сюда прилетает только сообщение о том, какой блок нажали. */
(function () {
  'use strict';

  var frame = document.getElementById('frame');
  var pick = document.getElementById('pick');
  var side = document.getElementById('side');
  var empty = document.getElementById('empty');
  var panel = document.getElementById('panel');
  var panelT = document.getElementById('panel-t');
  var panelNote = document.getElementById('panel-note');
  var panelBody = document.getElementById('panel-body');
  var panelStatus = document.getElementById('panel-status');
  var panelX = document.getElementById('panel-x');
  var publish = document.getElementById('publish');
  var status = document.getElementById('status');

  var current = null;   // { block, page }
  var dirty = false;

  function say(el, text, kind) {
    el.textContent = text || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }

  function post(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().then(function (j) { if (!r.ok) throw j; return j; });
    });
  }

  /* ── Счётчики длины ──────────────────────────────────── */
  function wireCounters(root) {
    root.querySelectorAll('.fld[data-max]').forEach(function (el) {
      var badge = root.querySelector('.count[data-for="' + el.getAttribute('data-path').replace(/["\\]/g, '\\$&') + '"]');
      function upd() {
        var max = Number(el.getAttribute('data-max'));
        var len = el.value.length;
        if (badge) {
          badge.textContent = len + ' / ' + max;
          badge.classList.toggle('over', len > max);
        }
        el.classList.toggle('over', len > max);
      }
      upd();
      el.addEventListener('input', upd);
    });
    root.querySelectorAll('.fld').forEach(function (el) {
      el.addEventListener('input', function () {
        dirty = true;
        say(panelStatus, 'Не сохранено');
      });
    });
  }

  /* ── Открытие блока ──────────────────────────────────── */
  function openBlock(block) {
    if (dirty && !window.confirm('В этом блоке есть несохранённые правки. Открыть другой и потерять их?')) return;
    fetch('/admin/api/fields?block=' + encodeURIComponent(block))
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw j; return j; }); })
      .then(function (j) {
        current = { block: block, page: j.page };
        dirty = false;
        panelT.textContent = j.title;
        panelNote.textContent = j.note || '';
        panelNote.hidden = !j.note;
        panelBody.innerHTML = j.html;
        wireCounters(panelBody);
        empty.hidden = true;
        panel.hidden = false;
        say(panelStatus, '');
        side.scrollTop = 0;
        var first = panelBody.querySelector('.fld');
        if (first) first.focus();
      })
      .catch(function (e) { say(status, (e && e.error) || 'Блок не открылся', 'err'); });
  }

  function closePanel() {
    if (dirty && !window.confirm('Есть несохранённые правки. Закрыть?')) return;
    dirty = false;
    current = null;
    panel.hidden = true;
    empty.hidden = false;
  }

  panelX.addEventListener('click', closePanel);

  /* ── Добавить и удалить пункт ────────────────────────── */
  /* Состав списка меняет сервер, поэтому сначала сохраняем то, что человек
     уже успел напечатать, иначе правки затрутся при перерисовке панели. */
  function structural(url, body, confirmText) {
    if (!current) return;
    if (confirmText && !window.confirm(confirmText)) return;
    var keep = current.block;
    say(panelStatus, 'Сохраняю…');
    saveValues()
      .then(function () { return post(url, Object.assign({ block: keep }, body)); })
      .then(function () { return post('/admin/api/build', { target: 'edit' }); })
      .then(function () {
        dirty = false;
        openBlock(keep);
        reloadFrame();
      })
      .catch(function (e) {
        say(panelStatus, (e && e.error) || 'Не получилось', 'err');
        if (e && e.details && e.details.length) window.alert(e.details.join('\n'));
      });
  }

  panelBody.addEventListener('click', function (e) {
    var add = e.target.closest('[data-add]');
    if (add) {
      e.preventDefault();
      structural('/admin/api/list-add', { path: add.getAttribute('data-add') });
      return;
    }
    var del = e.target.closest('[data-del]');
    if (del) {
      e.preventDefault();
      e.stopPropagation();
      structural('/admin/api/list-remove', {
        path: del.getAttribute('data-del'),
        index: Number(del.getAttribute('data-i'))
      }, 'Удалить этот пункт? Вернуть можно будет через «Историю версий».');
    }
  });

  /* ── Сохранение блока ────────────────────────────────── */
  function saveValues() {
    var values = {};
    panelBody.querySelectorAll('.fld[data-path]').forEach(function (el) {
      values[el.getAttribute('data-path')] = el.value;
    });
    return post('/admin/api/save', { page: current.page, values: values });
  }

  panel.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!current) return;
    say(panelStatus, 'Сохраняю…');
    saveValues()
      .then(function () {
        dirty = false;
        say(panelStatus, 'Сохранено, обновляю вид…', 'ok');
        return post('/admin/api/build', { target: 'edit' });
      })
      .then(function () {
        say(panelStatus, 'Сохранено ✓', 'ok');
        reloadFrame();
      })
      .catch(function (e) {
        say(panelStatus, (e && e.error) || 'Не сохранилось', 'err');
        if (e && e.details && e.details.length) window.alert(e.details.join('\n'));
      });
  });

  /* ── Рамка ───────────────────────────────────────────── */
  function reloadFrame() {
    var keep = current && current.block;
    var src = frame.contentWindow.location.pathname;
    frame.addEventListener('load', function once() {
      frame.removeEventListener('load', once);
      if (keep) openBlock(keep);
    });
    frame.contentWindow.location.reload();
  }

  pick.addEventListener('change', function () {
    if (dirty && !window.confirm('Есть несохранённые правки. Уйти со страницы?')) {
      return;
    }
    dirty = false;
    closePanelSilently();
    frame.src = pick.value;
  });

  function closePanelSilently() {
    dirty = false; current = null;
    panel.hidden = true; empty.hidden = false;
  }

  window.addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.kadr !== 'edit' && d.kadr !== 'loaded') return;
    if (d.kadr === 'edit') openBlock(d.block);
    if (d.kadr === 'loaded') {
      // Подсветить в списке ту страницу, которую открыли ссылкой внутри сайта.
      var want = '/admin/site/view' + d.path;
      for (var i = 0; i < pick.options.length; i++) {
        if (pick.options[i].value === want) { pick.selectedIndex = i; break; }
      }
    }
  });

  /* ── Публикация ──────────────────────────────────────── */
  publish.addEventListener('click', function () {
    if (dirty) { window.alert('Сначала сохраните открытый блок.'); return; }
    if (!window.confirm('Опубликовать? Изменения сразу увидят посетители сайта.')) return;
    publish.disabled = true;
    say(status, 'Публикую…');
    post('/admin/api/build', { target: 'live' })
      .then(function (r) { say(status, 'Опубликовано, страниц: ' + r.pages, 'ok'); })
      .catch(function (e) {
        say(status, (e && e.error) || 'Не опубликовано', 'err');
        if (e && e.details && e.details.length) window.alert(e.details.join('\n'));
      })
      .finally(function () { publish.disabled = false; });
  });

  window.addEventListener('beforeunload', function (e) {
    if (!dirty) return;
    e.preventDefault();
    e.returnValue = '';
  });
})();
