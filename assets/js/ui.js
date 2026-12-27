(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var store = window.ISO_STORE = {
    get: function (k, d) { try { return JSON.parse(localStorage.getItem('iso_demo_' + k)) || d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('iso_demo_' + k, JSON.stringify(v)); } catch (e) {} }
  };
  /* meniu */
  var b = $('.burger'), nav = $('#nav');
  if (b) { b.addEventListener('click', function () { var o = nav.classList.toggle('open'); b.setAttribute('aria-expanded', o); }); document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); b.setAttribute('aria-expanded', false); b.focus(); } }); }

  /* vizita curenta, tinuta doar in browserul omului */
  var page = document.body.dataset.page;
  if (page && page !== 'panou') {
    var v = store.get('visit', []), me = { t: document.body.dataset.title || page, id: page, at: Date.now(), s: 0 }; v.push(me); if (v.length > 40) v = v.slice(-40); store.set('visit', v);
    setInterval(function () { if (!document.hidden) { me.s++; var a = store.get('visit', []); for (var i = a.length - 1; i >= 0; i--) if (a[i].at === me.at) { a[i].s = me.s; break; } store.set('visit', a); } }, 1000);
  }

  /* pozele de sus se schimba singure */
  $$('[data-slides]').forEach(function (s) {
    var im = $$('img', s), i = 0; if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setInterval(function () { if (document.hidden) return; var n = (i + 1) % im.length; if (!im[n].complete) return; im[i].classList.remove('on'); im[n].classList.add('on'); i = n; }, 5000);
    im.forEach(function (x) { x.loading = 'eager'; });
  });

  /* filmul */
  $$('[data-film]').forEach(function (box) {
    var v = $('video', box), go = $('.go', box), root = box.parentNode, ch = $$('.chap [data-at]', root), cap = $('.cap', root), last = -1;
    function play() { box.classList.add('run'); v.controls = true; var p = v.play(); if (p) p.catch(function () { box.classList.remove('run'); }); }
    function mark() { var k = 0; ch.forEach(function (b, i) { if (v.currentTime >= +b.dataset.at - .05) k = i; }); if (k === last) return; last = k; ch.forEach(function (b, i) { if (i === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }); cap.textContent = ch[k].dataset.text; }
    go.addEventListener('click', play); v.addEventListener('click', function () { if (v.paused) play(); });
    v.addEventListener('timeupdate', mark); v.addEventListener('seeked', mark);
    ch.forEach(function (b) { b.addEventListener('click', function () { v.currentTime = +b.dataset.at + .02; play(); }); });
    $('.fs', root).addEventListener('click', function () { var f = v.requestFullscreen || v.webkitEnterFullscreen; if (f) { play(); f.call(v); } });
    mark();
  });

  /* comparator */
  $$('[data-cmp]').forEach(function (c) { var i = $('input', c), f = function () { c.style.setProperty('--x', i.value + '%'); }; i.addEventListener('input', f); f(); });

  /* pasii: conducta se umple pe masura ce cobori */
  $$('[data-proc]').forEach(function (p) {
    var li = $$('li', p), f = function () { var r = p.getBoundingClientRect(), y = innerHeight * .6; p.style.setProperty('--p', Math.min(Math.max((y - r.top) / r.height, 0), 1)); li.forEach(function (l) { var q = l.getBoundingClientRect(); l.classList.toggle('on', q.top + (innerWidth > 760 ? q.height / 2 : 0) < y + 4); }); };
    addEventListener('scroll', f, { passive: true }); addEventListener('resize', f); f();
  });

  /* calculator */
  $$('[data-calc]').forEach(function (k) {
    addEventListener('load', function () {
      var f = $('form', k), nf = k.dataset.nf, n = function (x, d) { return x.toLocaleString(nf, { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 }); };
      function rnd(x) { var m = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.max(x, 1))) - 2)); return Math.round(x / m) * m; }
      function go() {
        var t = +f.t.value, d = +f.d.value / 1000, l = +f.l.value, h = +f.h.value, e = +f.e.value;
        var a = ISO_HEAT.loss(d, 0, t, 20, .85).q * l * h / 1000, c = ISO_HEAT.loss(d, .06, t, 20, .25).q * l * h / 1000;
        var o = { t: t + ' °C', d: n(d * 1000) + ' mm', l: n(l) + ' m', h: n(h), e: n(e, 2) + ' €/kWh' }; for (var x in o) $('[data-o=' + x + ']', k).textContent = o[x];
        $('[data-r=eur]', k).textContent = n(rnd((a - c) * e)); $('[data-r=q0]', k).textContent = n(rnd(a)); $('[data-r=q1]', k).textContent = n(rnd(c)); $('[data-b="0"]', k).style.width = '100%'; $('[data-b="1"]', k).style.width = (c / a * 100) + '%';
      }
      f.addEventListener('input', go); f.addEventListener('submit', function (e) { e.preventDefault(); }); go();
    });
  });

  /* galerie */
  $$('[data-gal]').forEach(function (g) {
    var bs = $$('button', g), d = document.createElement('dialog'), i = 0, x0 = null; d.className = 'lb dark';
    d.innerHTML = '<img alt=""><span class="ct"></span><button class="pv" type="button"></button><button class="nx" type="button"></button><button class="x" type="button"></button>';
    var im = $('img', d); $('.x', d).textContent = g.dataset.x; $('.pv', d).textContent = g.dataset.p; $('.nx', d).textContent = g.dataset.n; document.body.appendChild(d);
    function show(k) { i = (k + bs.length) % bs.length; im.src = bs[i].dataset.full; im.alt = $('img', bs[i]).alt; $('.ct', d).textContent = (i + 1) + ' / ' + bs.length; }
    bs.forEach(function (q, k) { q.addEventListener('click', function () { show(k); d.showModal(); }); });
    $('.x', d).onclick = function () { d.close(); }; $('.pv', d).onclick = function () { show(i - 1); }; $('.nx', d).onclick = function () { show(i + 1); };
    d.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(i - 1); if (e.key === 'ArrowRight') show(i + 1); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('pointerdown', function (e) { x0 = e.clientX; }); d.addEventListener('pointerup', function (e) { if (x0 !== null && e.target.tagName !== 'BUTTON') { var q = e.clientX - x0; if (Math.abs(q) > 50) show(i + (q < 0 ? 1 : -1)); } x0 = null; });
    im.draggable = false;
  });

  /* formulare */
  $$('[data-job]').forEach(function (a) { a.addEventListener('click', function () { var r = $$('[data-form=job] input[name=ce]')[+a.dataset.job]; if (r) r.checked = true; }); });
  $$('[data-form]').forEach(function (f) {
    function bad(i) { var e = $('.err', i.closest('.f')), no = i.required && !i.value.trim() || (i.type === 'email' && i.value && !i.validity.valid); i.setAttribute('aria-invalid', no); if (e) e.textContent = no ? e.dataset.m : ''; return no; }
    f.addEventListener('focusout', function (e) { if (e.target.matches('.f input') && e.target.value) bad(e.target); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var er = $$('.f input', f).filter(bad); if (er.length) return er[0].focus();
      var o = { tip: f.dataset.form, at: Date.now(), stare: 'Nou' }; new FormData(f).forEach(function (v, k) { o[k] = String(v).trim(); });
      var a = store.get('req', []); a.unshift(o); store.set('req', a.slice(0, 50)); var t = $('template', f).content.cloneNode(true); f.innerHTML = ''; f.appendChild(t); $('.ok', f).focus();
    });
  });
})();
