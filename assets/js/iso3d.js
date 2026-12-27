/* Bucati 3D comune: conducta in forma siglei, materialele si camera termica. */
(function () {
  if (!window.THREE) return;
  var T = THREE;

  /* Drumul conductei, masurat pe sigla ISOTHERM (coordonate din sigla, 1000 x 1000). */
  function logoPath(step) {
    var pts = [], S = 100, cx = 515, cy = 414, len = 0, last = null;
    function add(x, y, tx, ty) {
      var p = { x: (x - cx) / S, y: -(y - cy) / S, tx: tx, ty: -ty };
      if (last) len += Math.hypot(p.x - last.x, p.y - last.y);
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < 1e-6) return;
      p.s = len; pts.push(p); last = p;
    }
    function line(x1, y1, x2, y2) {
      var L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.round(L / step));
      for (var i = 0; i <= n; i++) add(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n, (x2 - x1) / L, (y2 - y1) / L);
    }
    function arc(ox, oy, r, a0, a1) { // grade, y in jos
      var n = 18, sg = a1 > a0 ? 1 : -1;
      for (var i = 0; i <= n; i++) { var a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; add(ox + r * Math.cos(a), oy + r * Math.sin(a), -Math.sin(a) * sg, Math.cos(a) * sg); }
    }
    line(129.5, 248, 129.5, 505.5); arc(204.5, 505.5, 75, 180, 90);
    line(204.5, 580.5, 585, 580.5); arc(585, 505.5, 75, 90, 0);
    line(660, 505.5, 660, 495.5); arc(585, 495.5, 75, 0, -90);
    line(585, 420.5, 286, 420.5); arc(286, 345.5, 75, 90, 180);
    line(211, 345.5, 211, 335.5); arc(286, 335.5, 75, 180, 270);
    line(286, 260.5, 825.5, 260.5); arc(825.5, 335.5, 75, -90, 0);
    line(900.5, 335.5, 900.5, 505.5); arc(825.5, 505.5, 75, 0, 90);
    line(825.5, 580.5, 815.5, 580.5); arc(815.5, 505.5, 75, 90, 180);
    line(740.5, 505.5, 740.5, 342);
    return { pts: pts, len: len };
  }

  function at(path, s) {
    var p = path.pts, lo = 0, hi = p.length - 1;
    s = Math.min(Math.max(s, 0), path.len);
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (p[m].s <= s) lo = m; else hi = m; }
    var a = p[lo], b = p[hi], f = (s - a.s) / Math.max(b.s - a.s, 1e-6);
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx: a.tx + (b.tx - a.tx) * f, ty: a.ty + (b.ty - a.ty) * f };
  }

  /* Teava plus rezervorul (punctul de pe „i”) plus capatul rotunjit, intr-o singura geometrie.
     aS = distanta pe conducta; rezervorul are valori negative (-1..0). */
  function tube(path, r, R, seg) {
    var pos = [], nor = [], uv = [], idx = [], P = path.pts, i, j, a;
    P.forEach(function (p) {
      for (j = 0; j <= seg; j++) {
        a = j / seg * Math.PI * 2; var c = Math.cos(a), q = Math.sin(a), nx = -p.ty * c, ny = p.tx * c;
        pos.push(p.x + nx * r, p.y + ny * r, q * r); nor.push(nx, ny, q); uv.push(p.s, a);
      }
    });
    function grid(rows, base) { for (i = 0; i < rows - 1; i++) for (j = 0; j < seg; j++) { var k = base + i * (seg + 1) + j; idx.push(k, k + 1, k + seg + 1, k + 1, k + seg + 2, k + seg + 1); } }
    grid(P.length, 0);
    function ball(cx, cy, rad, rows, f0, f1, dir, sFn) {
      var base = pos.length / 3;
      for (i = 0; i < rows; i++) {
        var f = f0 + (f1 - f0) * i / (rows - 1), y = Math.cos(f), w = Math.sin(f);
        for (j = 0; j <= seg; j++) {
          a = j / seg * Math.PI * 2; var x = Math.cos(a) * w, z = Math.sin(a) * w;
          pos.push(cx + x * rad, cy + dir * y * rad, z * rad); nor.push(x, dir * y, z); uv.push(sFn(y), a);
        }
      }
      grid(rows, base);
    }
    ball(P[0].x, P[0].y, R, 40, 0, Math.PI, 1, function (y) { return -0.5 - y * 0.5; });
    var e = P[P.length - 1]; ball(e.x, e.y, r, 12, 0, Math.PI / 2, 1, function () { return path.len; });
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); return g;
  }

  var GLSL = [
    'uniform float uTime,uThermal,uTemp,uFront,uKind; varying vec2 vPS; varying vec3 vWP;',
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){return .55*vn(p)+.28*vn(p*2.1+7.)+.17*vn(p*4.3+3.);}',
    'float relief(float k,vec2 p){vec2 q=vec2(p.x,p.y*.35);float r=0.;if(k==1.)r=.035*fbm(vec2(q.x*22.,q.y*9.))+.012*vn(vec2(q.x*70.,q.y*24.));if(k==2.)r=.05*abs(vn(q*7.)-.5)+.03*abs(vn(q*16.+4.)-.5);if(k==3.){float t=abs(fract(p.x+.5)-.5);r=.02*smoothstep(.035,.0,abs(t-.04));}return r;}',
    'vec3 iron(float t){t=clamp(t,0.,1.);vec3 a=vec3(.012,.012,.07),b=vec3(.16,.02,.36),c=vec3(.62,.05,.28),d=vec3(.95,.27,.05),e=vec3(1.,.66,.08),f=vec3(1.,.97,.78);',
    ' vec3 z=t<.2?mix(a,b,t/.2):t<.42?mix(b,c,(t-.2)/.22):t<.65?mix(c,d,(t-.42)/.23):t<.85?mix(d,e,(t-.65)/.2):mix(e,f,(t-.85)/.15);return pow(z,vec3(1.55));}'
  ].join('\n');

  /* kind: 0 otel fierbinte, 1 vata minerala, 2 folie de aluminiu, 3 tabla, 4 otel vopsit rece */
  function material(kind, opt) {
    opt = opt || {};
    var base = [
      { color: 0x5a4a45, metalness: .55, roughness: .55 },
      { color: 0xb59a4e, metalness: 0, roughness: 1 },
      { color: 0xd9dee1, metalness: 1, roughness: .34 },
      { color: 0xc3cacf, metalness: 1, roughness: .3 },
      { color: 0x7d8a92, metalness: .3, roughness: .6 }][kind];
    var m = new T.MeshStandardMaterial(base); m.side = T.DoubleSide; m.envMapIntensity = opt.env || 1;
    m.extensions = { derivatives: true };
    var u = m.userData.u = { uTime: { value: 0 }, uThermal: { value: 0 }, uTemp: { value: opt.temp == null ? 1 : opt.temp }, uFront: { value: 1e6 }, uKind: { value: kind } };
    m.onBeforeCompile = function (s) {
      for (var k in u) s.uniforms[k] = u[k];
      s.vertexShader = 'varying vec2 vPS; varying vec3 vWP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPS=uv; vWP=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = GLSL + '\n' + s.fragmentShader
        .replace('#include <color_fragment>', [
          '#include <color_fragment>', 'if(vPS.x>uFront) discard;',
          'vec2 q=vec2(vPS.x, vPS.y*.35);',
          'if(uKind==1.){ float f=fbm(vec2(q.x*46.,q.y*16.)); float g=fbm(q*9.); diffuseColor.rgb*=.55+.75*f; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.78,.62),g*.6); }',
          'if(uKind==2.){ float t=abs(fract(vPS.x/1.1)-.5)*1.1; diffuseColor.rgb*=t<.045?1.12:.94; }',
          'if(uKind==3.){ float t=abs(fract(vPS.x/1.0+.5)-.5)*1.0; diffuseColor.rgb*=t<.008?.35:1.; diffuseColor.rgb*=.95+.08*vn(vec2(q.x*3.,q.y*60.)); }',
          'if(uKind==0.){ diffuseColor.rgb*=.75+.4*fbm(q*7.); }'].join('\n'))
        .replace('#include <normal_fragment_maps>', [
          '#include <normal_fragment_maps>',
          'if(uKind>=1.&&uKind<=3.){ vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition); vec2 ux=dFdx(vPS),uy=dFdy(vPS); float det=ux.x*uy.y-ux.y*uy.x;',
          ' if(abs(det)>1e-12&&abs(ux.y)<1.&&abs(uy.y)<1.){ vec3 ts=(px*uy.y-py*ux.y)/det,ta=(py*ux.x-px*uy.x)/det; float e=.006,b0=relief(uKind,vPS); float hs=(relief(uKind,vPS+vec2(e,0.))-b0)/e, ha=(relief(uKind,vPS+vec2(0.,e*3.))-b0)/(e*3.);',
          '  normal=normalize(normal-hs*ts/max(dot(ts,ts),1e-4)-ha*ta/max(dot(ta,ta),1e-4)); } }'].join('\n'))
        .replace('#include <emissivemap_fragment>', [
          '#include <emissivemap_fragment>',
          'if(uKind==0.){ float fl=.5+.5*sin(vPS.x*2.2-uTime*1.7+fbm(q*3.)*3.); float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);',
          ' vec3 hot=mix(vec3(.62,.03,.012),vec3(1.,.15,.02),.25+.6*fl); totalEmissiveRadiance+=hot*(.85+.6*fl)*(1.-.6*rim)*uTemp; }'].join('\n'))
        .replace('#include <opaque_fragment>', [
          '#include <opaque_fragment>',
          'if(uThermal>0.){ float sh=.5+.5*dot(normal,normalize(vec3(.2,.7,.6))); float n=fbm(vWP.xy*2.6+vWP.z); float v=uTemp*(.86+.12*sh)+(n-.5)*.07;',
          ' vec3 th=iron(v); gl_FragColor.rgb=mix(gl_FragColor.rgb,th,uThermal); }'].join('\n'));
    };
    return m;
  }

  function environment(renderer) {
    var s = new T.Scene(); s.background = new T.Color(0x0b151b);
    function box(x, y, z, w, h, c, i) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
    box(0, 9, 4, 14, 2.4, 0xffffff, 7); box(-9, 3, 5, 3, 9, 0xdbeaf2, 3.2); box(9, 1, 5, 2, 10, 0xbfd6e2, 2.4);
    box(0, -8, 3, 16, 3, 0x2b5468, 1.4); box(0, 1, 11, 9, 1.1, 0xffffff, 2.6); box(5, 5, -9, 8, 4, 0x4d7f97, 1.5);
    var p = new T.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
  }

  window.ISO3D = { logoPath: logoPath, at: at, tube: tube, material: material, environment: environment, GLSL: GLSL };
})();
