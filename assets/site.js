/* ═══ Кадр — экран-диагност и форма заявки ═══════════════════
   Работает на двух режимах:
   1. Главная — есть .chips, состояния переключаются.
   2. Страница симптома — .chips нет, состояние задано в data-state.
   ═══════════════════════════════════════════════════════════ */
(function(){
  'use strict';

  /* Тексты экрана-диагноста приходят из content/diagnost.json:
     сборщик кладёт их в страницу как <script type="application/json" id="dx-data">.
     Здесь их только читают — править надо в админке, а не тут. */
  var dxEl = document.getElementById('dx-data');
  var DX = dxEl ? JSON.parse(dxEl.textContent) : {};

  /* ── Экран ─────────────────────────────────────────────── */
  var tv = document.getElementById('tv');
  if(tv){
    var screen = document.getElementById('screen');
    var veil   = document.getElementById('veil');
    var hint   = document.getElementById('hint');
    var layers = [].slice.call(tv.querySelectorAll('.screen__l'));
    var chips  = [].slice.call(tv.querySelectorAll('.chip'));
    var dxT = document.getElementById('dx-t'),
        dxP = document.getElementById('dx-p'),
        dxV = document.getElementById('dx-price'),
        dxG = document.getElementById('dx-go');
    var state = tv.getAttribute('data-state') || 'sound';

    var render = function(s){
      state = s;
      tv.setAttribute('data-state', s);
      layers.forEach(function(l){
        l.classList.toggle('is-on', l.getAttribute('data-for').split(' ').indexOf(s) > -1);
      });
      chips.forEach(function(c){
        var on = c.getAttribute('data-s') === s;
        c.setAttribute('aria-selected', on ? 'true' : 'false');
        c.tabIndex = on ? 0 : -1;
      });
      if(hint) hint.hidden = (s !== 'dark');
      var d = DX[s];
      if(dxT) dxT.textContent = d.t;
      if(dxP) dxP.textContent = d.p;
      if(dxV) dxV.textContent = d.price;
      if(dxG){ dxG.href = d.href; dxG.textContent = 'Подробно: ' + d.label.toLowerCase() + ' →'; }
      screen.setAttribute('aria-label', 'Экран телевизора: ' + d.label + '. ' + d.t);
    };

    chips.forEach(function(c, i){
      c.addEventListener('click', function(){ render(c.getAttribute('data-s')); });
      c.addEventListener('keydown', function(e){
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if(!d) return;
        e.preventDefault();
        var n = chips[(i + d + chips.length) % chips.length];
        n.focus(); render(n.getAttribute('data-s'));
      });
    });

    /* Фонарик: следует за пальцем и курсором */
    if(veil){
      var moveLight = function(e){
        if(state !== 'dark') return;
        var r = screen.getBoundingClientRect();
        var p = e.touches ? e.touches[0] : e;
        veil.style.setProperty('--fx', ((p.clientX - r.left) / r.width * 100) + '%');
        veil.style.setProperty('--fy', ((p.clientY - r.top) / r.height * 100) + '%');
      };
      screen.addEventListener('mousemove', moveLight);
      screen.addEventListener('touchmove', moveLight, {passive:true});
      screen.addEventListener('touchstart', moveLight, {passive:true});
    }

    render(state);

    var pick = document.getElementById('pick');
    if(pick) pick.addEventListener('click', function(){
      var f = document.getElementById('symptom');
      if(f) f.value = DX[state].label + ' — ' + DX[state].t;
      var t = document.getElementById('tel');
      if(t){ t.focus({preventScroll:true}); t.scrollIntoView({block:'center', behavior:'smooth'}); }
    });
  }

  /* ── Форма заявки ──────────────────────────────────────── */
  var form = document.getElementById('lead');
  if(!form) return;
  var telInput = document.getElementById('tel'),
      ok  = document.getElementById('lead-ok'),
      err = document.getElementById('tel-err');

  telInput.addEventListener('input', function(){
    var d = telInput.value.replace(/\D/g,'');
    if(d[0] === '8') d = '7' + d.slice(1);
    if(d[0] !== '7') d = '7' + d;
    d = d.slice(0, 11);
    var o = '+7';
    if(d.length > 1) o += ' (' + d.slice(1,4);
    if(d.length >= 5) o += ') ' + d.slice(4,7);
    if(d.length >= 8) o += '-' + d.slice(7,9);
    if(d.length >= 10) o += '-' + d.slice(9,11);
    telInput.value = o;
  });

  form.addEventListener('submit', function(e){
    e.preventDefault();
    var digits = telInput.value.replace(/\D/g,'');
    if(digits.length !== 11){
      /* Текст ошибки приходит из админки через data-err на самом элементе. */
      err.textContent = err.getAttribute('data-err') ||
        'Проверьте номер телефона.';
      err.hidden = false;
      telInput.setAttribute('aria-invalid','true');
      telInput.focus();
      return;
    }
    err.hidden = true;
    telInput.removeAttribute('aria-invalid');

    /* TODO: подключить отправку заявки.
       Поля: tel = +7XXXXXXXXXX, symptom = симптом, page = адрес страницы.
       Например: fetch('/lead', {method:'POST', body:new FormData(form)}) */

    form.hidden = true;
    ok.hidden = false;
    ok.setAttribute('tabindex','-1');
    ok.focus();
  });
})();
