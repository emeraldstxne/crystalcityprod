/* Opening polish: gold dust, scroll progress line, and an idle "camera nudge" that
   shows a first-time visitor that the page moves. Pure enhancement; safe to remove. */
(function () {
  'use strict';
  var sec = document.querySelector('.cine');
  if (!sec) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var cv = sec.querySelector('.cl-dust'), cx = cv && cv.getContext('2d'), P = [], W = 0, H = 0, on = true;
  function size() { if (!cv) return; var d = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0); }
  function seed() { P = []; var phone = innerWidth < 760, n = phone ? 26 : 52, ax = phone ? .5 : .7, sp = phone ? .22 : .16;
    for (var i = 0; i < n; i++) P.push({ x: ax + (Math.random() - .5) * sp * 2.2, y: Math.random(), r: Math.random() * 1.5 + .5, v: Math.random() * .00035 + .00012, a: Math.random() * 6, ax: ax, sp: sp }); }
  function tick() {
    if (cx && on && !document.hidden) {
      cx.clearRect(0, 0, W, H);
      for (var i = 0; i < P.length; i++) { var p = P[i]; p.y -= p.v * 16; if (p.y < -.02) { p.y = 1.02; p.x = p.ax + (Math.random() - .5) * p.sp * 2.2; }
        var tw = .3 + .6 * Math.abs(Math.sin(p.y * 7 + p.a));
        cx.beginPath(); cx.fillStyle = 'rgba(243,206,120,' + tw.toFixed(2) + ')'; cx.arc((p.x + Math.sin(p.y * 9 + p.a) * .006) * W, p.y * H, p.r, 0, 6.283); cx.fill(); }
    }
    requestAnimationFrame(tick);
  }
  if (cx && !reduce) { size(); seed(); tick(); addEventListener('resize', function () { size(); seed(); }); }

  var progEl = sec.querySelector('.cine-prog i'), lifeEl = sec.querySelector('.cine-life');
  function upd() {
    var c = window.__cine; if (!c) return;
    var vh = c.vh(), top = c.top(), tot = c.total();
    var y = scrollY - top;
    if (progEl) progEl.style.transform = 'scaleX(' + Math.max(0, Math.min(1, y / (vh * (tot + .2)))).toFixed(4) + ')';
    var life = Math.max(0, 1 - y / (vh * .35));
    if (lifeEl) { lifeEl.style.opacity = life.toFixed(3); lifeEl.style.visibility = life > 0.005 ? '' : 'hidden'; }
    on = life > 0.01;
  }
  var qb=document.querySelector('.cc-qbar'), qf=document.getElementById('quote');
  function qbar(){ if(!qb) return; var c=window.__cine; if(!c) return;
    var past=scrollY-c.top() > c.vh()*1.2, inQ=false;
    if(qf){ var r=qf.getBoundingClientRect(); inQ = r.top < innerHeight*.6 && r.bottom > innerHeight*.2; }
    qb.classList.toggle('on', past && !inQ); }
  addEventListener('scroll', qbar, { passive: true }); addEventListener('resize', qbar);
  addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); addEventListener('load', upd); upd();

  /* idle nudge: if nobody has scrolled after a few seconds, ease forward a little and back (max 3 times) */
  if (reduce) return;
  var stopped = false, tries = 0, timer = null, anim = null;
  function stop() { stopped = true; clearTimeout(timer); cancelAnimationFrame(anim); }
  ['wheel', 'touchstart', 'keydown', 'mousedown', 'pointerdown', 'click'].forEach(function (e) { addEventListener(e, stop, { passive: true, once: true }); });
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function go(from, to, ms, done) {
    var t0 = performance.now();
    (function f(now) { if (stopped) return; var k = Math.min(1, (now - t0) / ms); scrollTo({ top: from + (to - from) * ease(k), behavior: 'instant' });
      if (k < 1) anim = requestAnimationFrame(f); else done && done(); })(t0);
  }
  function arm(ms) {
    timer = setTimeout(function () {
      if (stopped || scrollY > 4 || tries >= 3 || document.hidden) return;
      tries++;
      var d = Math.round(innerHeight * .3);
      go(0, d, 1500, function () { timer = setTimeout(function () { if (!stopped) go(d, 0, 1300, function () { arm(6000); }); }, 500); });
    }, ms);
  }
  addEventListener('load', function () { arm(4000); });
})();
