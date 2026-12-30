/* Premium 3D motion for everything below the cinematic city. See fx.css. */
(function () {
  'use strict';
  var root = document.documentElement;
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;
  root.classList.add('fx-on');
  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* stagger: children of grids get an index-based delay (overrides the generic one) */
  function stagger() {
    document.querySelectorAll('.w-item, .r-card, .stop, .kind-grid > div').forEach(function (el) {
      var sib = Array.prototype.indexOf.call(el.parentNode.children, el);
      if (!el.dataset.fxs) { el.dataset.fxs = 1; el.style.setProperty('--i', sib); }
    });
  }

  /* cursor tilt + glare on cards and video frames */
  var TILT = '.w-frame, .r-card, .s-card';
  function bindTilt(el) {
    if (el.dataset.fxt) return; el.dataset.fxt = 1;
    el.classList.add('fx-tilt');
    var glare = document.createElement('i'); glare.className = 'fx-glare'; el.appendChild(glare);
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    var raf = 0, ev = null;
    function frame() {
      raf = 0; if (!ev) return;
      var r = el.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
      el.style.setProperty('--ry', ((x - 0.5) * 14).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - y) * 10).toFixed(2) + 'deg');
      el.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
    }
    el.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; ev = e; el.classList.add('fx-hot'); if (!raf) raf = requestAnimationFrame(frame); });
    el.addEventListener('pointerleave', function () { ev = null; el.classList.remove('fx-hot'); el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); });
  }
  function bindAll() {
    stagger();
    if (fine && !rm) document.querySelectorAll(TILT).forEach(bindTilt);
  }

  /* magnetic buttons */
  function bindMag() {
    if (!fine || rm) return;
    document.querySelectorAll('.btn, .cine-skip').forEach(function (b) {
      if (b.dataset.fxm) return; b.dataset.fxm = 1; b.classList.add('fx-mag');
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = 'translate3d(' + ((e.clientX - r.left - r.width / 2) * 0.22).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.3).toFixed(1) + 'px,0)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* scroll-linked depth: heading drift, section seam, progress thread */
  var bar, secs = [], heads = [], tops = [], hts = [], cineTop = 0, cineH = 0, docH = 0;
  function collect() {
    secs = Array.prototype.slice.call(document.querySelectorAll('.sec'));
    heads = secs.map(function (s) { return s.querySelector('.sec-head'); });
    measure();
  }
  /* positions are measured once (and again when the page changes size), never during scrolling:
     reading layout on every scroll frame forced the phone to re-lay-out the whole page each frame */
  function measure() {
    var y = scrollY;
    tops = secs.map(function (s) { return s.getBoundingClientRect().top + y; });
    hts = secs.map(function (s) { return s.offsetHeight; });
    var cine = document.getElementById('top');
    if (cine) { cineTop = cine.getBoundingClientRect().top + y; cineH = cine.offsetHeight; }
    docH = document.documentElement.scrollHeight;
  }
  var mq = 0; function remeasure() { if (!mq) mq = requestAnimationFrame(function () { mq = 0; measure(); onScroll(); }); }
  var ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  function update() {
    ticking = false;
    var vh = innerHeight, max = docH - vh, y = scrollY;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? clamp(scrollY / max, 0, 1) : 0).toFixed(4) + ')';
    if (rm) return;
    for (var i = 0; i < secs.length; i++) {
      var r = { top: tops[i] - y, height: hts[i] }; r.bottom = r.top + r.height;
      if (r.bottom < -200 || r.top > vh + 200) continue;
      secs[i].style.setProperty('--fx-seam', clamp((vh * 0.85 - r.top) / (vh * 0.4), 0, 1).toFixed(3));
      if (heads[i]) heads[i].style.setProperty('--fx-p', clamp((r.top + r.height * 0.15 - vh * 0.5) / vh, -1, 1).toFixed(3));
    }
    dustScroll = scrollY;
  }

  /* gold dust: ~70 motes at different depths, parallax with scroll and pointer */
  var cv, cx, W, H, DPR, motes = [], dustScroll = 0, px = 0, py = 0, tpx = 0, tpy = 0, dustRun = false;
  function dustInit() {
    if (rm) return;
    cv = document.createElement('canvas'); cv.id = 'fx-dust'; cv.setAttribute('aria-hidden', 'true'); document.body.appendChild(cv);
    cx = cv.getContext('2d');
    function size() { DPR = fine ? Math.min(window.devicePixelRatio || 1, 2) : 1; W = innerWidth; H = innerHeight; cv.width = W * DPR; cv.height = H * DPR; cx.setTransform(DPR, 0, 0, DPR, 0, 0); }
    size(); addEventListener('resize', size);
    var n = fine ? 26 : 12;
    for (var i = 0; i < n; i++) motes.push({ x: Math.random(), y: Math.random(), z: 0.2 + Math.random() * 0.8, r: 0.6 + Math.random() * 1.7, s: 0.15 + Math.random() * 0.4, p: Math.random() * 6.28 });
    if (fine) addEventListener('pointermove', function (e) { tpx = e.clientX / W - 0.5; tpy = e.clientY / H - 0.5; }, { passive: true });
    document.addEventListener('visibilitychange', function () { if (!document.hidden && !dustRun) loop(); });
    loop();
  }
  var tPrev = 0, lastHide = null;
  function loop(t) {
    dustRun = true;
    if (document.hidden) { dustRun = false; return; }
    t = t || performance.now(); var dt = Math.min(0.05, (t - tPrev) / 1000 || 0.016); tPrev = t;
    // hide over the cinematic stage (it has its own light); show everywhere else
    var ct = cineTop - scrollY, hide = cineH > 0 && ct <= 0 && ct + cineH > innerHeight * 0.6;
    if (hide !== lastHide) { lastHide = hide; root.classList.toggle('fx-hide-dust', hide); }
    if (!hide) {
      px = lerp(px, tpx, 0.04); py = lerp(py, tpy, 0.04);
      cx.clearRect(0, 0, W, H);
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i]; m.p += dt * m.s; m.y -= dt * 0.012 * m.z; if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
        var x = ((m.x + Math.sin(m.p) * 0.012) * W - px * 90 * m.z) , y = ((m.y * H - dustScroll * 0.12 * m.z) % (H + 40) + H + 40) % (H + 40) - 20 - py * 60 * m.z;
        var a = (0.25 + 0.55 * m.z) * (0.6 + 0.4 * Math.sin(m.p * 3));
        cx.beginPath(); cx.arc(x, y, m.r * m.z * 1.4, 0, 6.283); cx.fillStyle = 'rgba(240,205,120,' + a.toFixed(3) + ')'; cx.fill();
      }
    }
    requestAnimationFrame(loop);
  }

  function boot() {
    bar = document.createElement('div'); bar.id = 'fx-bar'; document.body.appendChild(bar);
    collect(); bindAll(); bindMag(); dustInit(); update();
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', remeasure); addEventListener('load', remeasure);
    if (window.ResizeObserver) new ResizeObserver(remeasure).observe(document.body);
    // the work grid and cards are built by the page script; pick up late arrivals
    new MutationObserver(function () { bindAll(); bindMag(); collect(); remeasure(); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
