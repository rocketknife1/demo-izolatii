/* Piesa principala: conducta-sigla se imbraca in izolatie pe masura ce dai scroll. */
(function () {
  var root = document.querySelector('[data-stage]'); if (!root) return;
  var canvas = root.querySelector('canvas'), panels = [].slice.call(root.querySelectorAll('[data-panel]')),
    elT = root.querySelector('[data-read=t]'), elQ = root.querySelector('[data-read=q]'), read = root.querySelector('.readout'),
    bar = root.querySelector('.readout-bar i'), word = root.querySelector('.stage-word'), dots = [].slice.call(root.querySelectorAll('[data-go]')),
    playB = root.querySelector('[data-play]'), thB = root.querySelector('[data-thermal]');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STOPS = [0, .2, .42, .64, .84, 1]; // cate un punct de oprire pentru fiecare panou
  var H = window.ISO_HEAT.loss, D = .1143;
  var VAL = [H(D, 0, 150, 20, .85), H(D, .03, 150, 20, .9), H(D, .06, 150, 20, .1), H(D, .06, 150, 20, .25)];
  var p = 0, cur = -1, thermalOn = false;
  function clamp(x, a, b) { return Math.min(Math.max(x, a), b); }
  function ss(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function range() { return root.offsetHeight - innerHeight; }
  function target() { return clamp((scrollY - root.offsetTop) / Math.max(range(), 1), 0, 1); }

  /* ---- partea 3D ---- */
  var gl = null;
  try { if (window.THREE && window.ISO3D && !/nogl/.test(location.search)) gl = init(); } catch (e) { gl = null; }
  if (!gl) root.classList.add('no-gl');

  function init() {
    var T = THREE, I = ISO3D, r = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    var small = innerWidth < 800, scene = new T.Scene(); scene.environment = I.environment(r);
    var path = I.logoPath(small ? 9 : 6), seg = small ? 28 : 44;
    var spec = [[.125, .4, 0, 1], [.185, .46, 1, .42], [.245, .515, 2, .27], [.262, .535, 3, .15]];
    var g = new T.Group(); scene.add(g);
    var mats = spec.map(function (s) { var m = I.material(s[2], { temp: s[3] }); g.add(new T.Mesh(I.tube(path, s[0], s[1], seg), m)); return m; });
    // sectiunile taiate, ca sa se vada grosimea fiecarui strat
    var rings = [1, 2, 3].map(function (k) {
      var geo = new T.RingGeometry(spec[k - 1][0] * .98, spec[k][0], 40, 3), uv = geo.attributes.uv, pos = geo.attributes.position;
      for (var i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) * 2, pos.getY(i) * 6);
      var m = I.material(k === 3 ? 3 : 1, { temp: k === 1 ? .6 : .34 }); var me = new T.Mesh(geo, m); g.add(me); mats.push(m); return me;
    });
    // aura calda din jurul conductei neizolate
    var glow = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uFront: { value: -9 }, uTime: { value: 0 }, uK: { value: 1 } },
      vertexShader: 'varying vec3 n,v;varying float s;void main(){vec4 m=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-m.xyz;s=uv.x;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform float uFront,uTime,uK;varying vec3 n,v;varying float s;void main(){float d=abs(dot(normalize(n),normalize(v)));float a=pow(d,3.2)*.62*smoothstep(uFront-.05,uFront+.5,s);a*=.85+.15*sin(s*2.2-uTime*1.7);gl_FragColor=vec4(vec3(1.,.17,.045)*a*uK,a);}'
    });
    var gm = new T.Mesh(I.tube(path, .42, .8, 24), glow); gm.renderOrder = 5; g.add(gm);
    var key = new T.DirectionalLight(0xffffff, 1.4); key.position.set(3, 6, 7); scene.add(key);
    var cam = new T.PerspectiveCamera(30, 1, .1, 60), mx = 0, my = 0, sx = 0, sy = 0, th = 0, W = 0, Hh = 0;
    addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; } }, { passive: true });
    function size() {
      var w = canvas.clientWidth, h = canvas.clientHeight; if (w === W && h === Hh) return; W = w; Hh = h;
      r.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75)); r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    }
    var L = path.len + .3, look = new T.Vector3(), eye = new T.Vector3();
    function front(a, b) { return -1.05 + (L + 1.05) * ss(a, b, p); }
    return {
      fronts: function () { return [front(.22, .6), front(.44, .78), front(.64, .9)]; },
      render: function (time) {
        size();
        var f = this.fronts(), t = reduce ? 0 : time / 1000;
        th += ((thermalOn ? 1 : 0) - th) * .12; if (th < .004) th = 0;
        mats.forEach(function (m) { m.userData.u.uTime.value = t; m.userData.u.uThermal.value = th; });
        for (var k = 0; k < 3; k++) {
          mats[k + 1].userData.u.uFront.value = f[k];
          var on = f[k] > 0 && f[k] < path.len; rings[k].visible = on;
          if (on) { var q = I.at(path, f[k]); rings[k].position.set(q.x, q.y, 0); rings[k].rotation.set(0, 0, 0); rings[k].lookAt(rings[k].getWorldPosition(new T.Vector3()).add(new T.Vector3(q.tx, q.ty, 0).transformDirection(g.matrixWorld))); }
        }
        glow.uniforms.uFront.value = f[0]; glow.uniforms.uTime.value = t; glow.uniforms.uK.value = 1 - th;
        sx += (mx - sx) * .05; sy += (my - sy) * .05;
        // camera: tot traseul, apoi langa locul unde se lucreaza, apoi din fata, ca sigla
        var wide = cam.aspect > 1.05, close = ss(.08, .26, p) * (1 - ss(.86, .985, p)), end = ss(.86, 1, p);
        var q2 = I.at(path, clamp((f[0] + f[1]) / 2, .6, path.len - .4));
        if (p < .3) { var q0 = I.at(path, .9), b = ss(.2, .3, p); q2 = { x: q0.x + (q2.x - q0.x) * b, y: q0.y + (q2.y - q0.y) * b }; }
        var fit = wide ? Math.max(17.2, 25.5 / cam.aspect) : 17.5 / cam.aspect;
        var dist = fit + ((wide ? Math.min(fit * .56, 10) : 15) - fit) * close;
        var fx = q2.x * .8 * close, fy = q2.y * .8 * close;
        var hv = Math.tan(15 * Math.PI / 180) * dist, offX = wide ? hv * cam.aspect * ((.36 + .06 * close) * (1 - end)) : 0, offY = wide ? 0 : -hv * (.62 - .42 * close - .3 * end);
        if (wide) offY = -hv * .3 * end;
        g.rotation.set(.0 + sy * .12, (-.42 * (1 - close) * (1 - end)) - .3 * close + sx * .22, 0);
        look.set(fx - offX, fy + offY, 0); eye.set(fx - offX, fy + offY + dist * .16 * close, dist);
        cam.position.copy(eye); cam.lookAt(look); r.render(scene, cam);
        return th > 0 && th < .99;
      }
    };
  }

  /* ---- texte si cifre ---- */
  function lerpVal(k) {
    var a = ss(.24, .42, p), b = ss(.46, .64, p), c = ss(.68, .84, p);
    var v = VAL[0][k] + (VAL[1][k] - VAL[0][k]) * a; v += (VAL[2][k] - VAL[1][k]) * b; return v + (VAL[3][k] - VAL[2][k]) * c;
  }
  function ui() {
    var i = p < .1 ? 0 : p < .3 ? 1 : p < .53 ? 2 : p < .74 ? 3 : p < .93 ? 4 : 5;
    if (i !== cur) {
      cur = i; panels.forEach(function (e, k) { e.classList.toggle('on', k === i); e.inert = k !== i; });
      dots.forEach(function (e, k) { if (k === i) e.setAttribute('aria-current', 'step'); else e.removeAttribute('aria-current'); });
      read.classList.toggle('on', i > 0 && i < 5); word.classList.toggle('on', i === 5); root.classList.toggle('mid', i > 0 && i < 5); root.classList.toggle('at-end', i === 5);
    }
    var q = lerpVal('q'); elT.textContent = Math.round(lerpVal('ts')); elQ.textContent = Math.round(q); bar.style.transform = 'scaleX(' + (q / VAL[0].q) + ')';
  }
  var vis = true; new IntersectionObserver(function (e) { vis = e[0].isIntersecting; if (vis) kick(); }).observe(root);
  var raf = 0, playing = null;
  function frame(t) {
    raf = 0; if (!vis || document.hidden) return;
    if (playing) {
      var k = (t - playing.t) / playing.d; if (k >= 1) { k = 1; }
      scrollTo({ top: root.offsetTop + range() * (playing.from + (1 - playing.from) * k), behavior: 'instant' }); if (k === 1) stop();
    }
    var g = target(), d = g - p; p = reduce || Math.abs(d) < .0004 ? g : p + d * .13; ui();
    if (gl) gl.render(t); raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }
  function stop() { playing = null; if (playB) { playB.textContent = playB.dataset.a; } }
  dots.forEach(function (e, k) { e.addEventListener('click', function () { stop(); scrollTo({ top: root.offsetTop + range() * STOPS[k], behavior: reduce ? 'instant' : 'smooth' }); }); });
  if (playB) playB.addEventListener('click', function () {
    if (playing) return stop(); var from = target() > .97 ? 0 : target();
    playing = { t: performance.now(), from: from, d: 24000 * (1 - from) }; playB.textContent = playB.dataset.b; kick();
  });
  ['wheel', 'touchstart', 'keydown'].forEach(function (n) { addEventListener(n, function (e) { if (playing && !(e.target.closest && e.target.closest('[data-play]'))) stop(); }, { passive: true }); });
  if (thB) thB.addEventListener('click', function () { thermalOn = !thermalOn; thB.setAttribute('aria-pressed', thermalOn); });
  document.addEventListener('visibilitychange', kick); p = target(); ui(); kick();
})();
