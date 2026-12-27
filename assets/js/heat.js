/* Calcul de pierdere de caldura prin conducte (regim stationar, aer linistit).
   Folosit de animatie si de calculator. Estimare, nu inlocuieste un calcul de proiect. */
(function (g) {
  var SIGMA = 5.67e-8;
  // conductivitatea vatei minerale creste cu temperatura (W/mK)
  function kWool(tMean) { return 0.035 + 0.00016 * tMean; }
  function outer(D, ts, ta, eps) { // W/m la suprafata
    var dT = Math.max(ts - ta, 0.01), a = ts + 273.15, b = ta + 273.15;
    var hc = 1.32 * Math.pow(dT / D, 0.25), hr = eps * SIGMA * (a * a + b * b) * (a + b);
    return (hc + hr) * Math.PI * D * dT;
  }
  /* d: diametru exterior (m), th: grosime izolatie (m), t: temp. conductei, ta: aer, eps: emisivitatea suprafetei */
  function loss(d, th, t, ta, eps) {
    if (th <= 0) return { q: outer(d, t, ta, eps || 0.85), ts: t };
    var D = d + 2 * th, lo = ta, hi = t, q = 0, ts = 0;
    for (var i = 0; i < 50; i++) {
      ts = (lo + hi) / 2;
      var qi = 2 * Math.PI * kWool((t + ts) / 2) * (t - ts) / Math.log(D / d);
      q = outer(D, ts, ta, eps || 0.25);
      if (q > qi) hi = ts; else lo = ts;
    }
    return { q: q, ts: ts };
  }
  g.ISO_HEAT = { loss: loss };
})(typeof window === 'undefined' ? globalThis : window);
