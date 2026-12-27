/* Harta lumii: sediile si traseul proiectelor */
(function () {
  var box = document.querySelector('[data-journey]'); if (!box || !window.ISO_MAP) return;
  var NS = 'http://www.w3.org/2000/svg', D = JSON.parse(document.querySelector('[data-jd]').textContent), S = D.stops, X = D.tx, base = document.body.dataset.base;
  var svg = box.querySelector('svg'), body = box.querySelector('.jr-b'), pic = box.querySelector('.jr-side img'), cnt = box.querySelector('.jr-n span'), list = document.querySelector('[data-jl]');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, HQ = S[1];
  function proj(lo, la) { la *= Math.PI / 180; return [(lo + 180) * 1000 / 360, 370 - (1000 / (2 * Math.PI)) * 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * la))]; }
  function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; }
  var land = {}, hit = {}; S.forEach(function (s) { s.xy = proj(s.lon, s.lat); hit[s.cc] = 1; });
  for (var c in ISO_MAP) land[c] = el('path', { d: ISO_MAP[c].d, 'class': 'c' + (hit[c] ? ' hit' : '') });
  var arcs = S.map(function (s) { // linii curbate, mereu in sus
    if (s === HQ) return null; var a = HQ.xy, b = s.xy, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return el('path', { 'class': 'arc', pathLength: 1, d: 'M' + a + 'Q' + (a[0] + b[0]) / 2 + ' ' + ((a[1] + b[1]) / 2 - L * .22) + ' ' + b });
  });
  var pins = S.map(function (s, i) { var g = el('g', { 'class': 'pin' + (s.hq ? ' hq' : '') }); el('circle', { r: 1 }, g); var t = el('text', {}, g); t.textContent = s.name; g.addEventListener('click', function () { go(i); }); return g; });
  var view = null, raf = 0, cur = 0, wide = false;
  function asp() { var r = svg.getBoundingClientRect(); return r.width / Math.max(r.height, 1); }
  function setV(v) {
    view = v; var r = svg.getBoundingClientRect(), k = v[2] / Math.max(r.width, 1); svg.setAttribute('viewBox', (v[0] - v[2] / 2) + ' ' + (v[1] - v[2] / asp() / 2) + ' ' + v[2] + ' ' + v[2] / asp());
    pins.forEach(function (g, i) {
      var s = S[i], now = i === cur, c = g.firstChild, t = g.lastChild; g.setAttribute('transform', 'translate(' + s.xy + ') scale(' + k + ')'); c.setAttribute('r', now ? 11 : s.hq ? 9 : 7);
      var left = s.id === 'be' || s.id === 'pa' || s.id === 'tw' && asp() < 1.2; t.setAttribute('font-size', now ? 19 : 16); t.setAttribute('text-anchor', left ? 'end' : 'start'); t.setAttribute('x', left ? -15 : 15); t.setAttribute('y', s.id === 'wo' ? -8 : s.id === 'pa' ? 20 : s === HQ ? 22 : 6);
      var show = now || v[2] < 330 && (s.id !== 'pa' && s.id !== 'wo' || v[2] < 60) || s === HQ || s.id === 'tw'; t.style.display = show ? '' : 'none';
    });
  }
  function fly(to) {
    cancelAnimationFrame(raf); if (reduce || !view) return setV(to); var a = view, t0 = performance.now(), far = Math.hypot(a[0] - to[0], a[1] - to[1]), d = 900 + Math.min(far * 4, 1100), up = Math.max(0, far * 1.1 - Math.max(a[2], to[2])) * .8;
    (function st(n) { var x = Math.min((n - t0) / d, 1), e = x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; var w = Math.exp(Math.log(a[2]) + (Math.log(to[2]) - Math.log(a[2])) * e) + up * Math.sin(Math.PI * e); setV([a[0] + (to[0] - a[0]) * e, a[1] + (to[1] - a[1]) * e, w]); if (x < 1) raf = requestAnimationFrame(st); })(t0);
  }
  function km(a, b) { var r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lon - a.lon) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y)); }
  function whole() { return asp() > 1 ? [560, 235, Math.max(840, 470 * asp())] : [625, 235, 470]; }
  function go(i, first) {
    cur = (i + S.length) % S.length; var s = S[cur]; wide = false;
    for (var c in land) land[c].classList.toggle('now', c === s.cc);
    arcs.forEach(function (a, k) { if (!a) return; var n = k === cur; a.classList.toggle('now', n); if (n) { svg.insertBefore(a, pins[0]); if (!reduce && a.animate) a.animate([{ strokeDasharray: '1 1', strokeDashoffset: 1 }, { strokeDasharray: '1 1', strokeDashoffset: 0 }], { duration: 1300, easing: 'ease-in-out' }); } });
    pins.forEach(function (p, k) { p.classList.toggle('now', k === cur); }); svg.appendChild(pins[cur]);
    pic.src = base + 'assets/img/' + s.img + '-s.webp'; pic.alt = ''; var h = '<h3></h3><p class="km"></p><p class="t"></p>'; body.innerHTML = h;
    body.querySelector('h3').textContent = s.title; body.querySelector('.km').textContent = s.name; body.querySelector('.t').textContent = s.p;
    if (s !== HQ) { var q = Math.round(km(HQ, s) / 10) * 10; body.querySelector('.km').textContent = s.name + ', ' + q.toLocaleString(X.nf) + ' ' + X.km; }
    s.spec.forEach(function (r) { var p = document.createElement('p'), b = document.createElement('b'); b.textContent = r[0] + ': '; p.appendChild(b); p.appendChild(document.createTextNode(r[1])); body.appendChild(p); });
    if (s.href) { var a = document.createElement('a'); a.className = 'lnk'; a.href = s.href; a.textContent = X.more; body.appendChild(a); }
    cnt.textContent = (cur + 1) + ' ' + X.of + ' ' + S.length;
    [].forEach.call(list.children, function (b, k) { if (k === cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    if (first) return setV(whole());
    var w = s.id === 'tw' ? null : s === HQ ? 130 : s.id === 'pa' || s.id === 'wo' ? 46 : 95; if (!w) return fly(whole());
    var mid = s.id === 'pa' || s.id === 'wo' ? s.xy : [(s.xy[0] * 2 + HQ.xy[0]) / 3, (s.xy[1] * 2 + HQ.xy[1]) / 3]; fly([mid[0], mid[1], w]);
  }
  S.forEach(function (s, i) { var b = document.createElement('button'); b.type = 'button'; b.textContent = s.name; b.addEventListener('click', function () { go(i); }); list.appendChild(b); });
  [].forEach.call(box.querySelectorAll('[data-d]'), function (b) { b.addEventListener('click', function () { go(cur + +b.dataset.d); }); });
  box.querySelector('.jr-zoom').addEventListener('click', function () { fly(whole()); });
  addEventListener('resize', function () { setV(view); });
  go(1, true); var seen = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { seen.disconnect(); setTimeout(function () { if (cur === 1) go(1); }, 700); } }, { threshold: .45 }); seen.observe(box);
})();
