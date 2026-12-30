/* =====================================================================
   CRYSTAL CITY — CINEMATIC SCROLL ENGINE
   Reads window.CINE_CONFIG (assets/cine/config.js). One timeline drives
   everything: scroll position → (film, frame) → canvas picture, billboard
   placement and caption. Scrolling stops = camera stops; scrolling back
   retraces the same path.
   You shouldn't need to edit this file — change config.js instead.
   ===================================================================== */
(function () {
  'use strict';
  var C = window.CINE_CONFIG;
  var sec = document.getElementById('top');
  if (!C || !sec) return;
  var stage = sec.querySelector('.cine-stage');
  var canvas = sec.querySelector('.cine-canvas');
  var copy = sec.querySelector('.cine-copy');
  var signsEl = sec.querySelector('.cine-signs');
  var capEl = sec.querySelector('.cine-caption');
  var poster = sec.querySelector('.cine-poster');
  var skip = sec.querySelector('.cine-skip');
  var listEl = sec.querySelector('.cine-list');
  var SW = 1920, SH = 1080;           // source film size
  var S = C.services.concat(C.stops || []);   // every sign on the timeline, in order

  /* ---------- shared: readable service list (static mode + screen readers) */
  if (listEl) listEl.innerHTML = C.services.map(function (s) {
    return '<li><span class="cl-n">' + s.n + '</span><b>' + esc(s.title) + '</b><span class="cl-d">' + esc(s.desc) + '</span></li>';
  }).join('');
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- static fallback: reduced motion, no canvas, or media failure */
  var rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  var ctx = canvas && canvas.getContext && canvas.getContext('2d');
  function goStatic(reason) {
    if (sec.classList.contains('is-static')) return;
    sec.classList.add('is-static'); sec.classList.remove('is-live');
    sec.style.height = ''; stage.style.cssText = '';
    if (copy) { copy.style.cssText = ''; copy.removeAttribute('inert'); }
    window.removeEventListener('scroll', onScroll);
    if (window.console && reason) console.info('[cine] static mode:', reason);
  }
  if (!ctx || (rm && rm.matches)) { goStatic(!ctx ? 'no canvas' : 'reduced motion'); return; }
  if (rm && rm.addEventListener) rm.addEventListener('change', function (e) { if (e.matches) goStatic('reduced motion'); });

  /* ---------- layout / device class ------------------------------------ */
  var W = 0, H = 0, DPR = 1, phone = false, tier = 'd';
  function isPhone() { return innerWidth < 760 || innerWidth / innerHeight < 0.9; }
  var device = isPhone() ? 'm' : 'd';
  tier = (C.media && C.media.forceTier) || device;   // which frame set to load (forceTier is only for lightweight previews)

  /* ---------- frame sequences ----------------------------------------- */
  function pad(i) { return (i < 10 ? '00' : i < 100 ? '0' : '') + i; }
  function Seq(dir, last, step, prefix) {
    this.imgs = []; this.ok = []; this.idx = [];
    for (var i = 0; i <= last; i += step) this.idx.push(i);
    if (this.idx[this.idx.length - 1] !== last) this.idx.push(last);
    this.dir = dir; this.prefix = prefix || '';
  }
  Seq.prototype.url = function (i) { return C.media.base + this.dir + '/' + this.prefix + pad(i) + '.webp'; };
  Seq.prototype.load = function (i, prio, warm) {
    var self = this;
    if (this.imgs[i]) return this.imgs[i].p;
    var cancel, im = new Image(); im.decoding = 'async';
    if (prio && 'fetchPriority' in im) im.fetchPriority = prio;
    var p = new Promise(function (res) {
      im.onload = function () {
        failures = 0;
        // a frame only becomes drawable once it is decoded, so a scroll never waits on a decode
        function ready() { if (self.imgs[i] && self.imgs[i].im === im) { self.ok[i] = true; lastKey = ''; queueRender(); } res(true); }
        if (im.decode) im.decode().then(ready, ready); else ready();
      };
      im.onerror = function () { failures++; res(false); };
      cancel = function () { res(false); };
    });
    im.src = this.url(i); this.imgs[i] = { im: im, p: p, cancel: cancel };
    return p;
  };
  Seq.prototype.pos = function (f) {
    var idx = this.idx, lo = 0, hi = idx.length - 1;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (idx[mid] < f) lo = mid + 1; else hi = mid; }
    return lo > 0 && f - idx[lo - 1] < idx[lo] - f ? lo - 1 : lo;
  };
  Seq.prototype.drop = function (i) {
    var o = this.imgs[i]; if (!o) return;
    o.im.onload = o.im.onerror = null; o.im.removeAttribute('src');
    delete this.imgs[i]; this.ok[i] = false; o.cancel();
  };
  /* coarse-to-fine order so scrubbing works while the rest streams in */
  Seq.prototype.order = function () {
    var n = this.idx.length, seen = {}, out = [];
    [16, 8, 4, 2, 1].forEach(function (st) { for (var k = 0; k < n; k += st) if (!seen[k]) { seen[k] = 1; out.push(k); } });
    if (!seen[n - 1]) out.push(n - 1);
    var idx = this.idx; return out.map(function (k) { return idx[k]; });
  };
  /* nearest decoded frames around a fractional frame, for blending */
  Seq.prototype.pair = function (f) {
    var idx = this.idx, lo = null, hi = null, i;
    for (i = idx.length - 1; i >= 0; i--) if (idx[i] <= f && this.ok[idx[i]]) { lo = idx[i]; break; }
    for (i = 0; i < idx.length; i++) if (idx[i] >= f && this.ok[idx[i]]) { hi = idx[i]; break; }
    if (lo === null && hi === null) return null;
    if (lo === null) return { a: hi, b: hi, t: 0 };
    if (hi === null || hi === lo) return { a: lo, b: lo, t: 0 };
    // hold each real frame and cross-fade only briefly: a long blend of two moving frames looks like a soft double image
    var t = (f - lo) / (hi - lo), gap = hi - lo;
    if (gap > 1) t = t < 0.32 ? 0 : t > 0.68 ? 1 : (t - 0.32) / 0.36;
    return { a: lo, b: hi, t: t };
  };

  var M = C.media, failures = 0;
  var HD = C.handoff[device === 'm' ? 'phone' : 'desktop'];
  var LS = M.logoStep || 1;                       // emblem frame spacing on disk (1 = every frame)
  var logo = new Seq('logo/' + tier, HD.holdFrame, LS);
  var keyed = new Seq('logo/' + tier, HD.holdFrame, LS, 'k');
  keyed.idx = keyed.idx.filter(function (i) { return i >= M.keyedFrom; });
  /* the city film is the original shot plus the two extra scenes; M.parts
     says which frame numbers exist on disk for this device */
  var city = new Seq('city/' + (tier === 'm' ? 'p' : 'd'), 0, 1)   /* phones: 1920px set, far lighter than the 2560px desktop frames */;
  city.idx = [];
  M.parts.forEach(function (p) {
    var st = tier === 'm' ? p.m : p.d;
    for (var s = p.base === 0 ? 0 : st; s <= p.n; s += st) city.idx.push(p.base + s);
    if (city.idx[city.idx.length - 1] !== p.base + p.n) city.idx.push(p.base + p.n);
  });
  /* a light copy of the whole city film (800px, about 4 MB in all) loads first, so the
     city is on screen straight away everywhere; the full-quality frames replace it in place */
  var lite = new Seq('city/l', 0, 1); lite.idx = [];
  for (var li = 0; li < M.cityLast; li += 2) lite.idx.push(li);
  lite.idx.push(M.cityLast);

  /* a 1600px copy of the whole film (about 11 MB) follows the light one, so even a fast scroll looks sharp */
  var mid = new Seq('city/m', 0, 1); mid.idx = [];
  M.parts.forEach(function (p) {
    for (var s = p.base === 0 ? 0 : p.m; s <= p.n; s += p.m) mid.idx.push(p.base + s);
    if (mid.idx[mid.idx.length - 1] !== p.base + p.n) mid.idx.push(p.base + p.n);
  });
  /* computers: sharp frames download as compressed files and are unpacked off the main thread, just ahead of the
     camera, so drawing never waits on a decode */
  var NEAR = device === 'd' && !!(window.createImageBitmap && window.fetch && window.Promise);
  function near(seq, ahead, behind) {
    seq.near = true; seq.req = {}; seq.blob = {}; seq.busy = {}; seq.dec = 0;
    seq.wants = function (i) {
      if (i === 0) return true;
      if (!inCity) return false;
      var d = (this.pos(i) - this.pos(city.idx[camPos])) * camDir; return d >= -behind && d <= ahead;
    };
    seq.load = function (i, prio) {
      if (seq.req[i]) return seq.req[i].p;
      var ctl = window.AbortController ? new AbortController() : null, me = { ctl: ctl }; seq.req[i] = me;
      me.p = fetch(seq.url(i), { priority: prio || 'auto', signal: ctl ? ctl.signal : undefined }).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
        .then(function (b) { failures = 0; if (seq.req[i] === me) { seq.blob[i] = b; openNear(seq); } return true; })
        .catch(function () { if (seq.req[i] === me) { failures++; delete seq.req[i]; } return false; });
      return me.p;
    };
    seq.shut = function (i) { var o = seq.imgs[i]; if (o) { if (o.im.close) o.im.close(); delete seq.imgs[i]; } seq.ok[i] = false; };
    seq.drop = function (i) { var q = seq.req[i]; delete seq.req[i]; delete seq.blob[i]; seq.shut(i); if (q && q.ctl) q.ctl.abort(); };
  }
  function openNear(seq) {
    while (seq.dec < 3) {
      var best = null, bc = 1e9, here = city.idx[camPos];
      for (var k in seq.blob) { k = +k; if (seq.imgs[k] || seq.busy[k] || !seq.wants(k)) continue; var c = Math.abs(k - here); if (c < bc) { bc = c; best = k; } }
      if (best === null) return;
      unpackOne(seq, best);
    }
  }
  function unpackOne(seq, i) {
    seq.busy[i] = 1; seq.dec++;
    createImageBitmap(seq.blob[i]).then(function (bm) {
      if (seq.blob[i] && seq.wants(i)) { seq.imgs[i] = { im: bm }; seq.ok[i] = true; lastKey = ''; queueRender(); } else bm.close();
    }, function () { delete seq.blob[i]; }).then(function () { delete seq.busy[i]; seq.dec--; openNear(seq); });
  }
  function tidy(seq) { for (var k in seq.imgs) { k = +k; if (seq.imgs[k] && !seq.wants(k)) seq.shut(k); } openNear(seq); }
  function asked(seq, i) { return seq.near ? seq.req[i] : seq.imgs[i]; }
  if (NEAR) { near(city, 9, 4); near(mid, 9, 5); }

  /* full-quality frames: only a window around the camera is kept (positions in city.idx) */
  var AHEAD = device === 'm' ? 14 : 36, BEHIND = device === 'm' ? 6 : 14;
  var camPos = 0, camDir = 1, inCity = false;
  function manage(cityF) {
    var p = city.pos(cityF); inCity = true;
    if (p === camPos) return;
    camDir = p > camPos ? 1 : -1; camPos = p;
    for (var q = 0; q < city.idx.length; q++) if (asked(city, city.idx[q]) && !inWindow(q)) city.drop(city.idx[q]);
    if (NEAR) { tidy(city); tidy(mid); }
    pump();
  }
  function inWindow(q) { var d = (q - camPos) * camDir; return q === 0 || (d >= -BEHIND && d <= AHEAD); }
  /* next full-quality frame to fetch: nearest first, ahead of the camera before behind it,
     every other frame before the ones in between */
  function nextSharp(max) {
    var best = null, bestC = 1e9;
    for (var q = Math.max(0, camPos - AHEAD); q <= Math.min(city.idx.length - 1, camPos + AHEAD); q++) {
      if (!inWindow(q) || asked(city, city.idx[q])) continue;
      var d = (q - camPos) * camDir, c = d < 0 ? -d * 2 + 2 : d;
      if (c > max) continue;
      if (device === 'd' && q % 2 && Math.abs(d) > 1) c += 14;
      if (c < bestC) { bestC = c; best = q; }
    }
    return best === null ? null : [city, city.idx[best]];
  }

  /* one loader, few requests at a time, always picking the most useful frame next */
  var first = [], rest = [], inflight = 0, started = false;
  function take(list) {
    while (list.length) { var j = list[0]; if (asked(j[0], j[1])) list.shift(); else return list.shift(); }
    return null;
  }
  function pump() {
    if (!started || sec.classList.contains('is-static')) return;
    while (inflight < 16) {
      var j = take(first) || (inCity && nextSharp(6)) || take(rest) || nextSharp(1e6);
      if (!j) return;
      if (!rest.length) posters();
      if (j[0] === city && inflight >= 8) {          // big frames: 8 at a time; small ones: 16
        if (j[1] === 0) first.unshift(j);
        return;
      }
      inflight++;
      j[0].load(j[1], j[0] === city && !inCity ? 'low' : 'high').then(function () {
        inflight--;
        if (failures > 8) goStatic('frames failed to load'); else pump();
      });
    }
  }
  /* ---------- PHONES: light on data and on memory -----------------------
     Every picture is downloaded once as a small compressed file and stays compressed.
     Only the few frames around the camera (plus a sparse set, so a fast flick or a jump
     always has something to show) are unpacked at any time. The sharp 1600px frame is
     fetched for one spot only: where the visitor has stopped scrolling. */
  var PH = device === 'm' && tier === 'm' && !!window.fetch && !!window.Promise, phoneDone = false, settled = false, settleT = 0, sharp = null, sharpFor = -1, sharpAbort = null;
  var phCam = { seq: null, p: 0, dir: 1 }, dl = 0, dec = 0, wait = 0, downAt = 0, tries = {};
  function unpack(blob) {
    function viaImg() { return new Promise(function (res, rej) {
      var im = new Image(), u = URL.createObjectURL(blob);
      im.onload = function () { im._u = u; if (im.decode) im.decode().then(function () { res(im); }, function () { res(im); }); else res(im); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(); }; im.src = u; }); }
    if (!window.createImageBitmap) return viaImg();
    try { return createImageBitmap(blob).catch(viaImg); } catch (e) { return viaImg(); }
  }
  function release(im) { if (!im) return; if (im.close) im.close(); else if (im._u) { URL.revokeObjectURL(im._u); im.removeAttribute('src'); } }
  function phInit(seq, near, every) { seq.blob = {}; seq.busy = {}; seq.near = near; seq.every = every; }
  function phGet(seq, i) {
    seq.busy[i] = 'net'; dl++;
    fetch(seq.url(i)).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      failures = 0; seq.blob[i] = b; delete seq.busy[i]; dl--; phPump();
    }).catch(function () {
      var k = seq.dir + seq.prefix + i; tries[k] = (tries[k] || 0) + 1; failures++; dl--;
      if (failures === 1) downAt = Date.now();
      if (failures > 20 && Date.now() - downAt > 20000) { goStatic('frames failed to load'); return; }   // really gone, not just a dead spot
      wait++; setTimeout(function () { wait--; if (tries[k] < 15) { delete seq.busy[i]; rest.push([seq, i]); } phPump(); }, Math.min(2000, 400 * tries[k]));   // dropped signal: try again
    });
  }
  function phWant(seq, q) {                          // should this frame be unpacked right now?
    if (q % seq.every === 0 || q === seq.idx.length - 1) return seq !== logo || phCam.seq !== lite || q === 0;
    var d = (q - phCam.p) * phCam.dir;
    return seq === phCam.seq && d <= seq.near && d >= -4;
  }
  function phDecode() {
    while (dec < 3) {
      var best = null, bc = 1e9;
      [logo, keyed, lite].forEach(function (seq) {
        for (var q = 0; q < seq.idx.length; q++) {
          var i = seq.idx[q]; if (seq.ok[i] || seq.busy[i] || !seq.blob[i] || !phWant(seq, q)) continue;
          var d = (q - phCam.p) * phCam.dir, c = seq !== phCam.seq ? 60 + q : d < 0 ? 12 - d : d + (q % 2 ? 5 : 0);   // what is coming up first
          if (c < bc) { bc = c; best = [seq, i, q]; }
        }
      });
      if (!best) return;
      (function (seq, i, q) {
        seq.busy[i] = 'dec'; dec++;
        unpack(seq.blob[i]).then(function (im) {
          dec--; delete seq.busy[i];
          if (!phWant(seq, q)) { release(im); } else { seq.imgs[i] = { im: im, c: seq.crop && seq.crop[i] }; seq.ok[i] = true; lastKey = ''; queueRender(); }
          phDecode();
        }, function () { dec--; phDecode(); });       // an unreadable frame stays marked busy and is skipped
      })(best[0], best[1], best[2]);
    }
  }
  function phPump() {
    if (!started || sec.classList.contains('is-static')) return;
    phDecode();
    if (packing) return;                             // the film is arriving as one file
    while (dl + wait < 10) {
      var j = null, seq = phCam.seq, q, best = 1e9;
      while (first.length && !j) { var a = first.shift(); if (!a[0].blob[a[1]] && !a[0].busy[a[1]]) j = a; }
      if (!j && seq) for (q = Math.max(0, phCam.p - 6); q <= Math.min(seq.idx.length - 1, phCam.p + (seq === logo ? 6 : 20)); q++) {   // then what is around the camera
        var i = seq.idx[q], d = (q - phCam.p) * phCam.dir, c = (d < 0 ? 8 - d * 2 : d) + (q % 2 ? 11 : 0);   // on a weak signal every other frame comes first
        if (!seq.blob[i] && !seq.busy[i] && c < best) { best = c; j = [seq, i]; }
      }
      while (rest.length && !j) { var b = rest.shift(); if (!b[0].blob[b[1]] && !b[0].busy[b[1]]) j = b; }
      if (!j) { if (!dl && !wait && !phoneDone) { phoneDone = true; posters(); lastKey = ''; queueRender(); } return; }
      phGet(j[0], j[1]);
    }
  }
  /* called on every drawn frame with where the camera is */
  function phMove(seq, f) {
    var q = seq.pos(f), moved = seq !== phCam.seq || q !== phCam.p;
    if (moved) {
      if (seq === phCam.seq) phCam.dir = q > phCam.p ? 1 : -1;
      phCam.seq = seq; phCam.p = q;
      [logo, keyed, lite].forEach(function (sq) {     // put away frames the camera has left
        for (var k = 0; k < sq.idx.length; k++) { var i = sq.idx[k]; if (sq.ok[i] && !phWant(sq, k)) { release(sq.imgs[i].im); sq.ok[i] = false; delete sq.imgs[i]; } }
      });
      phPump();
    }
    if (sharp && (seq !== lite || Math.abs(sharp.f - f) > 1)) { release(sharp.im); sharp = null; sharpFor = -1; }
    if (sharpAbort && seq.idx[q] !== sharpFor) { sharpAbort.abort(); sharpAbort = null; sharpFor = -1; }
    settled = false; clearTimeout(settleT); settleT = setTimeout(phSettle, 260);
  }
  function phSettle() {
    settled = true; lastKey = ''; queueRender();
    if (phCam.seq !== lite) return;
    var i = lite.idx[phCam.p], n = city.idx[city.pos(i)];
    if (sharpFor === i || Math.abs(n - i) > 1) return;
    if (!phoneDone) { settleT = setTimeout(phSettle, 400); return; }   // the light film goes first
    sharpFor = i; var ac = window.AbortController ? new AbortController() : null; sharpAbort = ac;
    fetch(M.base + 'city/m/' + pad(n) + '.webp', ac ? { signal: ac.signal } : {}).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(unpack).then(function (im) {
      if (sharpFor !== i) { release(im); return; }
      if (sharp) release(sharp.im); sharpAbort = null; sharp = { f: n, im: im, t: performance.now() }; lastKey = ''; queueRender();
    }).catch(function () { if (sharpFor === i) sharpFor = -1; });
  }
  /* The whole phone film is ONE streamed file (assets/cine/phone/film-*.bin): a coarse pass of the
     full journey first, then the frames in between, every picture cropped to what a phone shows.
     The request is started by the small script in the page's <head>. A dropped or stalled
     connection picks up where it left off; if the file can't be had, single frames are used. */
  var packing = false;
  function packFit() { var r = innerWidth / innerHeight; return !!window.__film && innerWidth <= 480 && r > 0.42 && r < 0.72; }
  function filmOver() { window.__filmDone = true; try { window.dispatchEvent(new Event('ccfilm')); } catch (e) {} }
  function loadPack(done, fail) {
    var F = window.__film, map = { l: logo, k: keyed, c: lite }, buf = null, got = 0, items = null, at = 0, next = 0, tryN = 0, head = [], headLen = 0;
    [logo, keyed, lite].forEach(function (q) { q.crop = {}; });
    function feed(u8) {
      tryN = 0;
      if (!buf) { buf = new Uint8Array(1 << 21); }
      if (got + u8.length > buf.length) { var nb = new Uint8Array(Math.max(buf.length * 2, got + u8.length)); nb.set(buf.subarray(0, got)); buf = nb; }
      buf.set(u8, got); got += u8.length;
      if (!items && got >= 8) {
        if (buf[0] !== 67 || buf[1] !== 67 || buf[2] !== 80) throw new Error('not a film file');
        var n = buf[4] | buf[5] << 8 | buf[6] << 16; if (got < 8 + n) return;
        var t = '', i; for (i = 8; i < 8 + n; i++) t += String.fromCharCode(buf[i]);
        items = JSON.parse(t); at = 8 + n;
      }
      var any = false;
      while (items && next < items.items.length && got >= at + items.items[next][2]) {
        var it = items.items[next++], q = map[it[0]];
        q.crop[it[1]] = it[3] === 0 && it[4] === SW ? null : [it[3], it[4]];
        q.blob[it[1]] = new Blob([buf.slice(at, at + it[2])], { type: items.type });
        at += it[2]; any = true;
      }
      if (any) phDecode();
    }
    function whole() { return items && next === items.items.length; }
    function read(resp, ac) {
      if (!resp.ok) throw new Error('film ' + resp.status);
      if (got && resp.status !== 206) { got = 0; at = 0; next = 0; items = null; }   // server sent it from the start again
      if (!resp.body || !resp.body.getReader) return resp.arrayBuffer().then(function (b) { feed(new Uint8Array(b)); });
      var rd = resp.body.getReader(), dog;
      return new Promise(function (ok, no) {
        function step() {
          clearTimeout(dog); dog = setTimeout(function () { no(new Error('stalled')); try { rd.cancel(); } catch (e) {} }, 7000);
          rd.read().then(function (r) { clearTimeout(dog); if (r.done) return ok(); try { feed(r.value); } catch (e) { return no(e); } step(); }, function (e) { clearTimeout(dog); no(e); });
        }
        step();
      });
    }
    function go(p) {
      p.then(read).then(function () { if (!whole()) throw new Error('cut short'); buf = null; done(); }).catch(function () {
        if (whole()) { buf = null; done(); return; }
        if (++tryN > 8) { fail(); return; }
        setTimeout(function () { go(F.type.then(function (t) { return fetch(F.url(t), got ? { headers: { Range: 'bytes=' + got + '-' } } : {}); })); }, Math.min(2500, 300 * tryN));
      });
    }
    go(F.first);
  }
  function loadPhone() {
    logo.idx = logo.idx.filter(function (i) { return i % 2 === 0; }); keyed.idx = keyed.idx.filter(function (i) { return i % 2 === 0; });
    phInit(logo, 6, 8); phInit(keyed, 9, 1); phInit(lite, 12, 8); phCam.seq = logo;
    var lo = logo.order(), li = lite.order(), nl = Math.ceil(lo.length / 4), nc = Math.ceil(li.length / 8);
    function add(list, seq, ids) { ids.forEach(function (i) { list.push([seq, i]); }); }
    add(first, logo, [0]); add(first, lite, [0]); add(first, logo, lo.slice(0, nl)); add(first, lite, li.slice(0, nc));
    var hf = Math.ceil(li.length / 4), lh = Math.ceil(lo.length / 2);
    add(rest, keyed, keyed.order()); add(rest, logo, lo.slice(nl, lh)); add(rest, lite, li.slice(nc, hf)); add(rest, logo, lo.slice(lh)); add(rest, lite, li.slice(hf));
    started = true;
    if (packFit()) {
      packing = true;
      var gate = setTimeout(filmOver, 25000);        // sound never waits longer than this
      loadPack(function () { packing = false; phoneDone = true; clearTimeout(gate); filmOver(); posters(); lastKey = ''; queueRender(); },
               function () { packing = false; [logo, keyed, lite].forEach(function (q) { q.crop = q.crop || {}; }); clearTimeout(gate); filmOver(); phPump(); });
    } else filmOver();
    phPump();
  }
  function loadAll() {
    if (PH) { loadPhone(); return; }
    logo.load(0, 'high').then(function (ok) {
      if (!ok) { goStatic('poster frame failed'); return; }
      sec.classList.add('is-ready'); queueRender();
      var lo = logo.order(), li = lite.order(), nl = Math.ceil(lo.length / 4), nc = Math.ceil(li.length / 8);
      function add(list, seq, ids) { ids.forEach(function (i) { list.push([seq, i]); }); }
      add(first, lite, [0]); add(first, city, [0]);              // the skyline itself, light then sharp
      add(first, logo, lo.slice(0, nl)); add(first, lite, li.slice(0, nc));   // a coarse pass of the whole journey
      // then every other emblem frame, the rest of the light city, and the in-between emblem frames last
      var half = Math.ceil(lo.length / 2), ko = keyed.order(), kh = Math.ceil(ko.length / 2);
      add(rest, keyed, ko.slice(0, kh)); add(rest, logo, lo.slice(nl, half)); add(rest, lite, li.slice(nc));
      add(rest, keyed, ko.slice(kh)); add(rest, logo, lo.slice(half));
      if (NEAR && !(navigator.connection && navigator.connection.saveData)) add(rest, mid, mid.order());
      started = true; pump();
    });
  }

  /* ---------- TIMELINE: the single source of truth --------------------- */
  var PACE = C.pace || 1;
  var segs = [], total = 0;
  function seg(kind, len, f0, f1) { segs.push({ kind: kind, len: len, f0: f0, f1: f1, at: total }); total += len; }
  seg('logo', C.opening.scroll, 0, HD.holdFrame);
  seg('push', C.handoff.scroll, 0, 0);
  var prev = 0;
  S.forEach(function (s) {
    seg('city', s.scroll.approach * PACE, prev, s.frames.read[0]);
    seg('city', s.scroll.read * PACE, s.frames.read[0], s.frames.read[1]);
    prev = s.frames.read[1];
  });
  seg('city', C.release.scroll, prev, M.cityLast);

  /* scroll (in screen heights) → state */
  function stateAt(u) {
    u = Math.max(0, Math.min(total, u));
    for (var i = 0; i < segs.length; i++) {
      var g = segs[i];
      if (u <= g.at + g.len || i === segs.length - 1) {
        var t = g.len ? Math.max(0, Math.min(1, (u - g.at) / g.len)) : 1;
        return { kind: g.kind, t: t, f: g.f0 + (g.f1 - g.f0) * t, u: u };
      }
    }
  }

  /* ---------- helpers --------------------------------------------------- */
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function sstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function ease(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* how "on" a billboard is at city frame f (0–1) */
  function vis(s, f) {
    var F = s.frames;
    if (f <= F.in || f >= F.out) return 0;
    if (f < F.read[0]) return sstep(F.in, F.read[0], f);
    if (f > F.read[1]) return 1 - sstep(F.read[1], F.out, f);
    return 1;
  }
  /* tracked corners at fractional frame f (linear between keyframes) */
  function quadAt(s, f) {
    var keys = s._keys || (s._keys = Object.keys(s.quads).map(Number).sort(function (a, b) { return a - b; }));
    if (f <= keys[0]) return s.quads[keys[0]];
    if (f >= keys[keys.length - 1]) return s.quads[keys[keys.length - 1]];
    for (var i = 0; i < keys.length - 1; i++) if (f <= keys[i + 1]) {
      var a = s.quads[keys[i]], b = s.quads[keys[i + 1]], t = (f - keys[i]) / (keys[i + 1] - keys[i]);
      return a.map(function (p, j) { return [lerp(p[0], b[j][0], t), lerp(p[1], b[j][1], t)]; });
    }
  }

  /* ---------- camera layouts: source px → screen px (scale s, offset x,y)
     A layout maps a source anchor point (ax,ay) to a screen point (sx,sy). */
  function L(s, ax, ay, sx, sy) { return { s: s, x: sx - ax * s, y: sy - ay * s }; }
  function mix(a, b, t) { return { s: lerp(a.s, b.s, t), x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }; }
  function cover(ax, ay) { var s = Math.max(W / SW, H / SH); var l = L(s, ax, ay, W / 2, H / 2); return fitIn(l); }
  function fitIn(l) { // keep a cover layout from showing past the film's edges
    l.x = clamp(l.x, W - SW * l.s, 0); l.y = clamp(l.y, H - SH * l.s, 0); return l;
  }
  var copyBottom = 0, phoneStageH = 0;
  function logoLayout(f) {
    var t = sstep(6, HD.holdFrame - 8, f);
    if (!phone) {
      var s0 = H * 0.86 / SH;
      var A = L(s0, 1402, 495, W * 0.70, H * 0.54);
      var B = cover(HD.origin[0], HD.origin[1]);
      return mix(A, B, ease(t));
    }
    var emb = Math.min(H * 0.46, H - 24 - copyBottom - 14);
    var sp = Math.max(emb, H * 0.3) / 931;
    var A2 = L(sp, 1402, 960, W / 2, H - 24);
    var sEnd = Math.max(W / 720, H * 0.62 / SH);
    var B2 = L(sEnd, HD.origin[0], HD.origin[1], W / 2, H / 2);
    return mix(A2, B2, ease(t));
  }
  /* city camera. Desktop: full-bleed cover. Phone: full-bleed for the reveal,
     then the picture rises into the upper stage and pans gently toward the
     active billboard; the caption sits in the black band below it. */
  function cityLayout(f, push) {
    if (!phone) return cover(SW / 2, SH / 2);
    var full = cover(SW / 2, SH / 2);
    var k = sstep(2, 9, f) * (push == null ? 1 : 0);
    if (k <= 0) return full;
    var sh = phoneStageH, s = sh / SH;
    var fx = SW / 2, wsum = 0, acc = 0;
    S.forEach(function (sv) {
      var v = vis(sv, f); if (v <= 0) return;
      var q = quadAt(sv, f), cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4;
      acc += cx * v; wsum += v;
    });
    if (wsum > 0) fx = lerp(SW / 2, acc / wsum, Math.min(1, wsum));
    var half = W / 2 / s; fx = clamp(fx, half, SW - half);
    var up = { s: s, x: W / 2 - fx * s, y: 0 };
    return mix(full, up, ease(k));
  }

  /* ---------- drawing ---------------------------------------------------- */
  function drawSeq(seq, f, lay, alpha) {
    var pr = seq.pair(f); if (!pr) return false;
    function put(o) { var c = o.c || [0, SW]; ctx.drawImage(o.im, lay.x + c[0] * lay.s, lay.y, (c[1] - c[0]) * lay.s, SH * lay.s); }   // phone frames are cropped to c = [left, right]
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    put(seq.imgs[pr.a]);
    if (pr.t > 0.02 && pr.b !== pr.a) { ctx.globalAlpha = (alpha == null ? 1 : alpha) * pr.t; put(seq.imgs[pr.b]); }
    ctx.globalAlpha = 1; return true;
  }
  /* city picture: the full-quality frame when one is within reach, otherwise the light copy */
  function drawCity(f, lay) {
    if (PH) {
      var got = drawSeq(lite, f, lay);
      if (sharp && Math.abs(sharp.f - f) <= 1) {      // stopped here: ease the sharp frame in over the light one
        var a = Math.min(1, (performance.now() - sharp.t) / 220);
        ctx.globalAlpha = a; ctx.drawImage(sharp.im, lay.x, lay.y, SW * lay.s, SH * lay.s); ctx.globalAlpha = 1; got = true;
        if (a < 1) { requestAnimationFrame(function () { lastKey = ''; queueRender(); }); }
      }
      return got;
    }
    var lo = lite.pair(f), base = off(lo);
    function off(pr) { return pr ? Math.max(Math.abs(f - pr.a), Math.abs(pr.b - f)) : 1e9; }
    for (var L = 0; L < 2; L++) {                                 // sharpest first: 2560px, then 1600px, then the light copy
      var sq = L ? mid : city, hi = sq.pair(f); if (!hi) continue;
      if (off(hi) <= 2 || off(hi) <= base) return drawSeq(sq, f, lay);
      var n = Math.abs(f - hi.a) <= Math.abs(hi.b - f) ? hi.a : hi.b;
      if (Math.abs(f - n) <= 1) return drawSeq(sq, n, lay);       // its neighbour is still loading: show the sharp one
    }
    return drawSeq(lite, f, lay);
  }
  function feather(lay, clipH) { // soften film edges that end inside the viewport
    var w = SW * lay.s, h = SH * lay.s, fw = Math.min(w * 0.12, 160), g;
    var bottom = clipH || H;
    if (lay.x > 0.5) { g = ctx.createLinearGradient(lay.x, 0, lay.x + fw, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(lay.x - 1, 0, fw + 1, bottom); }
    if (lay.x + w < W - 0.5) { g = ctx.createLinearGradient(lay.x + w, 0, lay.x + w - fw, 0); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(lay.x + w - fw, 0, fw + 1, bottom); }
    var fh = Math.min(h * 0.12, 120);
    if (lay.y > 0.5) { g = ctx.createLinearGradient(0, lay.y, 0, lay.y + fh); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, lay.y - 1, W, fh + 1); }
    if (lay.y + h < bottom - 0.5) { g = ctx.createLinearGradient(0, lay.y + h, 0, lay.y + h - fh); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, lay.y + h - fh, W, fh + 1); }
  }

  /* ---------- billboards (DOM, editable text, CSS perspective) ---------- */
  var BASE = 640; // sign element width before projection
  var X = C.signs || {};
  var signs = S.map(function (s) {
    var x = X[s.id] || {};
    var q = s.quads[Object.keys(s.quads)[0]];
    var aspect = (dist(q[0], q[3]) + dist(q[1], q[2])) / (dist(q[0], q[1]) + dist(q[3], q[2]));
    var w = BASE, h = Math.round(BASE * aspect);
    var media = !!(x.video || x.images);
    var el = document.createElement('div');
    el.className = 'sign sign-' + (media ? 'panel' : s.surface) + (media ? ' has-media' : '');
    el.setAttribute('role', 'button'); el.setAttribute('tabindex', '-1');
    el.setAttribute('aria-label', 'Open ' + s.title);
    el.style.width = w + 'px'; el.style.height = h + 'px';
    var title = s.title.toUpperCase();
    var ts = media ? Math.min(h * 0.13, w * 0.5 / (title.length * 0.66))
                   : Math.min(h * (s.descOnSign ? 0.36 : 0.5), w * 0.86 / (title.length * 0.66));
    var inner = (!media && s.surface === 'existing') ? '<i class="sign-bg"></i>' : '';
    if (x.video) inner += '<video class="sign-v" muted loop playsinline preload="none"' + (x.video.poster ? ' data-poster="' + x.video.poster + '"' : '') + ' autoplay disablepictureinpicture' + '></video>';
    if (x.images) inner += '<div class="sign-ss">' + x.images.map(function (u, i) { return '<img data-src="' + u + '" alt=""' + (i ? '' : ' class="on"') + '>'; }).join('') + '</div>';
    if (media) inner += '<i class="sign-shade"></i><i class="sign-edge"></i>';
    inner += '<div class="sign-in" style="padding:0 ' + Math.round(w * 0.07) + 'px">' +
      '<span class="sign-n" style="font-size:' + Math.round(Math.max(ts * 0.3, 16)) + 'px">' + s.n + '</span>' +
      '<b class="sign-t" style="font-size:' + Math.round(ts) + 'px">' + esc(title) + '</b>' +
      (s.descOnSign && !media ? '<span class="sign-d" style="font-size:' + Math.round(ts * 0.36) + 'px">' + esc(s.desc) + '</span>' : '') +
      '</div><span class="sign-go" style="font-size:' + Math.round(Math.max(h * 0.04, 14)) + 'px">OPEN &#8599;</span>';
    el.innerHTML = inner;
    signsEl.appendChild(el);
    var g = { s: s, x: x, el: el, w: w, h: h, hw0: h / w, bg: el.querySelector('.sign-bg'), z: 0, on: false, hot: false, vid: el.querySelector('video'), ss: el.querySelectorAll('.sign-ss img'), si: 0, st: 0 };
    el.addEventListener('click', function () { openSign(g); });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSign(g); } });
    return g;
  });

  /* sign posters wait until the film is in (or the sign is coming up) */
  function poster1(v) { if (v && v.dataset.poster) { v.poster = v.dataset.poster; v.removeAttribute('data-poster'); } }
  function pics(g) { poster1(g.vid); g.ss.forEach(function (im) { if (im.dataset.src) { im.src = im.dataset.src; im.removeAttribute('data-src'); } }); }
  function posters() { signs.forEach(pics); }

  /* ---------- pop-up ----------------------------------------------------- */
  var modal = document.createElement('div');
  modal.className = 'cine-modal'; modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-hidden', 'true');
  modal.innerHTML = '<div class="cm-bg"></div><div class="cm-card"><button class="cm-x" type="button" aria-label="Close">&times;</button>' +
    '<div class="cm-media"></div><div class="cm-body"><span class="cm-n"></span><h3 class="cm-t"></h3><p class="cm-d"></p><ul class="cm-l"></ul><div class="cm-cta"></div></div></div>';
  document.body.appendChild(modal);
  var mCard = modal.querySelector('.cm-card'), mMedia = modal.querySelector('.cm-media'), lastFocus = null;
  function openSign(g) {
    var s = g.s, x = g.x;
    lastFocus = document.activeElement;
    modal.querySelector('.cm-n').textContent = s.n + ' / 0' + S.length + (x.kicker ? '  ·  ' + x.kicker.toUpperCase() : '');
    modal.querySelector('.cm-t').textContent = s.title;
    modal.querySelector('.cm-d').textContent = x.body || s.desc;
    var ul = modal.querySelector('.cm-l'); ul.innerHTML = (x.bullets || []).map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('');
    ul.style.display = x.bullets && x.bullets.length ? '' : 'none';
    modal.querySelector('.cm-cta').innerHTML = (x.cta || []).map(function (c, i) {
      var ext = c.href.charAt(0) !== '#';
      return '<a class="btn ' + (i ? 'ghost' : 'solid') + '" href="' + esc(c.href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '><span>' + esc(c.label) + '</span></a>';
    }).join('');
    mMedia.innerHTML = '';
    if (x.video) {
      var v = document.createElement('video');
      v.src = x.video.src; v.controls = true; v.preload = 'auto'; v.playsInline = true; v.loop = true; if (x.video.poster) v.poster = x.video.poster;
      mMedia.appendChild(v); var pp = v.play(); if (pp && pp.catch) pp.catch(function () {});
    } else if (x.images) {
      var im = document.createElement('img'); im.src = x.images[0]; im.alt = s.title; mMedia.appendChild(im);
    }
    mCard.classList.toggle('no-media', !mMedia.firstChild);
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('cm-open');
    modal.querySelector('.cm-x').focus();
  }
  function closeSign() {
    if (!modal.classList.contains('open')) return;
    modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('cm-open');
    var v = mMedia.querySelector('video'); if (v) v.pause();
    setTimeout(function () { mMedia.innerHTML = ''; }, 400);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus({ preventScroll: true }); } catch (e) {}
  }
  /* the page stays still behind the pop-up (never via overflow:hidden on <html>: that un-pins the city on iPhone) */
  ['touchmove', 'wheel'].forEach(function (t) { modal.addEventListener(t, function (e) {
    var card = e.target.closest && e.target.closest('.cm-card');
    if (!card || card.scrollHeight <= card.clientHeight + 1) e.preventDefault();
  }, { passive: false }); });
  modal.addEventListener('click', function (e) {
    if (e.target.classList.contains('cm-bg') || e.target.closest('.cm-x')) closeSign();
    else if (e.target.closest('.cm-cta a')) closeSign();
  });
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSign();
    else if (e.key === 'Tab' && modal.classList.contains('open')) {
      var f = modal.querySelectorAll('button, a[href], video[controls]'); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });


  /* "fly into the sign": while a sign is being read it grows from its spot on
     the building to a big, flat, screen-facing panel the shape of its video. */
  function zoomOf(sv, f) {
    var F = sv.frames, r0 = F.read[0], r1 = F.read[1], d = r1 - r0;
    return sstep(F.in + 0.4 * (r0 - F.in), r0 + 0.1 * d, f) * (1 - sstep(r1 - 0.1 * d, r1 + 0.5 * (F.out - r1), f));
  }
  function targetRect(g) {
    var x = g.x, top, bot, asp, tw;
    if (!phone) { top = 84; bot = H - 120; asp = x.aspect || 16 / 9; tw = Math.min(W * 0.8, (bot - top) * asp); }
    else { top = 78; bot = phoneStageH - 6; asp = x.phoneAspect || 1; tw = Math.min(W * 0.94, (bot - top) * asp); }
    var th = tw / asp, cx = W / 2, cy = (top + bot) / 2;
    return { q: [[cx - tw / 2, cy - th / 2], [cx + tw / 2, cy - th / 2], [cx + tw / 2, cy + th / 2], [cx - tw / 2, cy + th / 2]], hw: th / tw };
  }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

  /* homography: rect (0,0,w,h) → quad, as a CSS matrix3d */
  function solve(A, b) {
    var n = b.length, i, j, k;
    for (i = 0; i < n; i++) {
      var mx = i; for (k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[mx][i])) mx = k;
      var t = A[i]; A[i] = A[mx]; A[mx] = t; t = b[i]; b[i] = b[mx]; b[mx] = t;
      for (k = i + 1; k < n; k++) { var c = A[k][i] / A[i][i]; for (j = i; j < n; j++) A[k][j] -= c * A[i][j]; b[k] -= c * b[i]; }
    }
    var x = new Array(n);
    for (i = n - 1; i >= 0; i--) { var sum = b[i]; for (j = i + 1; j < n; j++) sum -= A[i][j] * x[j]; x[i] = sum / A[i][i]; }
    return x;
  }
  function matrix3d(w, h, q) {
    var src = [[0, 0], [w, 0], [w, h], [0, h]], A = [], b = [];
    for (var i = 0; i < 4; i++) {
      var x = src[i][0], y = src[i][1], X = q[i][0], Y = q[i][1];
      A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); b.push(X);
      A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); b.push(Y);
    }
    var hm = solve(A, b);
    return 'matrix3d(' + [hm[0], hm[3], 0, hm[6], hm[1], hm[4], 0, hm[7], 0, 0, 1, 0, hm[2], hm[5], 0, 1].map(function (v) { return +v.toFixed(8); }).join(',') + ')';
  }


  /* ---------- chapter dock: jump straight to any sign ------------------- */
  var dock = document.createElement('nav');
  dock.className = 'cine-dock'; dock.setAttribute('aria-label', 'Jump to a billboard');
  dock.innerHTML = S.map(function (sv, i) { return '<button type="button" data-i="' + i + '" aria-label="Go to ' + esc(sv.title) + '"><b>' + sv.n + '</b><span>' + esc(sv.title) + '</span></button>'; }).join('');
  stage.appendChild(dock);
  var dockBtns = dock.querySelectorAll('button');
  dock.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var rs = segs[3 + 2 * (+b.dataset.i)], uu = rs.at + rs.len * 0.3;
    window.scrollTo({ top: secTop + uu * vh, behavior: 'auto' });
  });

  /* ---------- caption ---------------------------------------------------- */
  var capN = capEl.querySelector('.cc-n'), capT = capEl.querySelector('.cc-t'), capD = capEl.querySelector('.cc-d'), capCur = null;

  /* ---------- render ----------------------------------------------------- */
  var vh = 1, secTop = 0, rendering = false, lastKey = '';
  function measure() {
    phone = isPhone();
    W = stage.clientWidth; H = stage.clientHeight;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    if (!phone) DPR = Math.max(1, Math.min(DPR, 2560 / W));   // the film is 2560px wide: more canvas pixels cost speed and add nothing
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    vh = H;
    sec.style.height = Math.round((total + 1) * vh) + 'px';
    secTop = sec.getBoundingClientRect().top + scrollY;
    copy.style.transform = ''; // measure the headline block untransformed
    var r = copy.getBoundingClientRect(), st = stage.getBoundingClientRect();
    copyBottom = phone ? r.bottom - st.top : 0;
    phoneStageH = Math.round(Math.min(H * 0.64, W * 1.3));
    sec.style.setProperty('--stage-h', phoneStageH + 'px');
    lastKey = ''; uS = null; render();
  }
  var TOUCH = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches), SMOOTH = true, GLIDE = TOUCH ? 70 : 120, uS = null, tS = 0;
  function curU() {
    var t = (scrollY - secTop) / vh;
    if (!SMOOTH || uS === null) { uS = t; tS = performance.now(); return t; }
    var now = performance.now(), dt = Math.min(34, Math.max(1, now - tS)), d = t - uS; tS = now;
    if (Math.abs(d) > 2.5 || Math.abs(d) < 0.0006) uS = t;      // big jumps (menu links, dock) snap; tiny gaps settle
    else { uS += d * (1 - Math.exp(-dt / GLIDE)); queueRender(); }  // short glide (longer for mouse wheels, which move in steps), runs until it catches up
    return uS;
  }
  var phLast = '';
  function phFollow(st) {                            // tell the phone loader where the camera is, only when it moves
    var k = st.kind + st.f.toFixed(2) + st.t.toFixed(3); if (k === phLast) return; phLast = k;
    if (st.kind === 'logo') phMove(logo, st.f); else phMove(lite, st.kind === 'city' ? st.f : 0);
  }
  function queueRender() { if (!rendering) { rendering = true; requestAnimationFrame(function () { rendering = false; render(); }); } }
  function onScroll() { pin(); queueRender(); }
  /* safety net: the stage must stay pinned while the city plays. If the browser's own pinning
     (position: sticky) isn't holding, pin it by hand. */
  var byHand = false, pinMode = '';
  function pin() {
    if (sec.classList.contains('is-static')) return;
    var r = sec.getBoundingClientRect(), inside = r.top <= 0 && r.bottom >= H;
    if (!byHand) {
      if (inside && Math.abs(stage.getBoundingClientRect().top) > 3) byHand = true; else return;
    }
    var m = r.top > 0 ? 'top' : inside ? 'hold' : 'end';
    if (m === pinMode) return; pinMode = m;
    stage.style.position = m === 'hold' ? 'fixed' : 'absolute';
    stage.style.left = '0'; stage.style.width = '100%';
    stage.style.top = m === 'end' ? 'auto' : '0'; stage.style.bottom = m === 'end' ? '0' : 'auto';
  }

  function render() {
    if (sec.classList.contains('is-static')) return;
    if (PH && !sec.classList.contains('is-ready') && logo.ok[0]) sec.classList.add('is-ready');
    pin();
    var u = curU();
    if (u > total + 1.2 || u < -1.2) return; // off screen
    var st = stateAt(u);
    var key = st.kind + ':' + st.f.toFixed(3) + ':' + st.t.toFixed(4) + ':' + W + 'x' + H;
    if (key === lastKey) return; lastKey = key;
    if (PH) phFollow(st); else if (st.kind !== 'logo' || st.f > 60) manage(st.kind === 'city' ? st.f : 0);   // follow the camera

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);

    var cityF = 0, logoAlpha = 1, cityVis = 0, push = null;
    /* copy recedes during the first part of the opening */
    var copyT = st.kind === 'logo' ? sstep(0.04, C.opening.copyOutBy, st.t) : 1;
    copy.style.opacity = (1 - copyT).toFixed(3);
    copy.style.transform = 'translate3d(0,' + (-copyT * 46).toFixed(1) + 'px,0)';
    if (copyT > 0.9) copy.setAttribute('inert', ''); else copy.removeAttribute('inert');
    copy.style.visibility = copyT >= 1 ? 'hidden' : '';

    if (st.kind === 'logo') {
      var f = st.f, lay = logoLayout(f);
      cityVis = sstep(HD.revealFrom, HD.holdFrame, f);
      if (cityVis > 0 && f >= M.keyedFrom) {
        // the skyline's first frame, seen through the dark opening (same camera as the emblem)
        drawSeq(city.ok[0] ? city : lite, 0, phone ? lay : cityLayout(0, 1), cityVis);
        if (!drawSeq(keyed, f, lay)) drawSeq(logo, f, lay);
      } else drawSeq(logo, f, lay);
      feather(lay);
    } else if (st.kind === 'push') {
      push = ease(st.t);
      var lay0 = logoLayout(HD.holdFrame), cl = phone ? mix(lay0, cityLayout(0, 1), push) : cityLayout(0, 1);
      // camera eases forward into the city while the gold edges sweep past the lens
      var cz = lerp(1.05, 1, push), cx = W / 2, cy = H / 2;
      var cz2 = { s: cl.s * cz, x: cx - (cx - cl.x) * cz, y: cy - (cy - cl.y) * cz };
      drawSeq(city.ok[0] ? city : lite, 0, cz2); if (phone) feather(cz2);
      var k = lerp(1, C.handoff.pushScale, Math.pow(push, 1.6));
      var ox = lay0.x + HD.origin[0] * lay0.s, oy = lay0.y + HD.origin[1] * lay0.s;
      var kl = { s: lay0.s * k, x: ox - (ox - lay0.x) * k, y: oy - (oy - lay0.y) * k };
      logoAlpha = 1 - sstep(0.45, 1, push);
      if (logoAlpha > 0) drawSeq(keyed, HD.holdFrame, kl, logoAlpha) || drawSeq(logo, HD.holdFrame, kl, logoAlpha);
    } else {
      cityF = st.f;
      var lc = cityLayout(cityF);
      drawCity(cityF, lc);
      if (phone) feather(lc, H);
      var fade = sstep(C.release.fadeFrom, M.cityLast, cityF) * 0.55;
      if (fade > 0) { ctx.globalAlpha = fade; ctx.fillStyle = '#08080A'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    }

    /* billboards + caption, all derived from the same city frame */
    var best = null, bestV = 0, bestZ = 0, layC = st.kind === 'city' ? cityLayout(cityF) : null;
    signs.forEach(function (g) {
      var v = layC ? vis(g.s, cityF) : 0;
      if (v <= 0.001) { if (g.on) { g.el.style.opacity = 0; g.el.style.visibility = 'hidden'; g.on = false; g.hot = false; g.el.classList.remove('on-hot'); g.el.tabIndex = -1; if (g.vid) g.vid.pause(); } return; }
      var q = quadAt(g.s, cityF).map(function (p) { return [layC.x + p[0] * layC.s, layC.y + p[1] * layC.s]; });
      var z = zoomOf(g.s, cityF), hh = g.hw0 * g.w;
      if (z > 0.001) {
        var T = targetRect(g);
        q = q.map(function (p, i) { return [lerp(p[0], T.q[i][0], z), lerp(p[1], T.q[i][1], z)]; });
        hh = lerp(g.hw0, T.hw, z) * g.w;
      }
      g.z = z;
      if (Math.abs(hh - g.h) > 0.5) { g.h = hh; g.el.style.height = hh.toFixed(1) + 'px'; }
      if (g.bg) g.bg.style.opacity = Math.min(1, z * 1.6).toFixed(3);
      g.el.style.transform = matrix3d(g.w, g.h, q);
      g.el.style.opacity = v.toFixed(3);
      g.el.style.visibility = 'visible'; g.on = true;
      var hot = v > 0.6;
      if (hot !== g.hot) { g.hot = hot; g.el.classList.toggle('on-hot', hot); g.el.tabIndex = hot ? 0 : -1; }
      pics(g);
      if (g.vid) {
        if (v > 0.15 && (!PH || phoneDone || settled || g.vid.getAttribute('src'))) {
          if (!g.vid.getAttribute('src')) { g.vid.src = (phone && g.x.video.loopM) || g.x.video.loop || g.x.video.src; g.vid.addEventListener('loadedmetadata', function () { try { g.vid.currentTime = g.x.video.start || 0; } catch (e) {} }, { once: true }); }
          if (g.vid.paused) { var pr = g.vid.play(); if (pr && pr.catch) pr.catch(function () {}); }
        } else if (v <= 0.15 && !g.vid.paused) g.vid.pause();
      }
      if (g.ss.length && v > 0.15) { var now = performance.now(); if (now - g.st > 2400) { g.st = now; g.ss[g.si].classList.remove('on'); g.si = (g.si + 1) % g.ss.length; g.ss[g.si].classList.add('on'); } }
      if (v > bestV) { bestV = v; best = g.s; bestZ = g.z; }
    });
    var bx = best && X[best.id], showCap = best && (phone || !best.descOnSign || (bx && (bx.video || bx.images)));
    if (best && best !== capCur) { capN.textContent = best.n + ' / 0' + S.length; capT.textContent = best.title; capD.textContent = best.desc; capCur = best; }
    capEl.style.opacity = showCap ? (bestV * (phone ? 1 : 1 - bestZ)).toFixed(3) : 0;
    capEl.style.visibility = showCap && bestV > 0.01 ? 'visible' : 'hidden';

    dock.classList.toggle('on', u > 0.4 && u < total - 0.4);
    for (var di = 0; di < dockBtns.length; di++) dockBtns[di].classList.toggle('cur', !!best && S[di] === best);
    /* skip link only while inside the sequence */
    if (skip) skip.classList.toggle('on', u > 0.15 && u < total - 0.2);
    sec.style.setProperty('--cine-u', (u / total).toFixed(4));
  }

  /* ---------- go --------------------------------------------------------- */
  sec.classList.add('is-live');
  measure();
  loadAll();
  window.addEventListener('scroll', onScroll, { passive: true });
  var rt; window.addEventListener('resize', function () {
    var p = isPhone();
    clearTimeout(rt); rt = setTimeout(function () {
      // phones resize when the URL bar shows/hides: only re-measure when width changes or the layout class flips
      if (p !== phone || Math.abs(stage.clientWidth - W) > 1 || (!p && Math.abs(stage.clientHeight - H) > 1)) measure();
      else queueRender();
    }, 120);
  });
  window.addEventListener('load', function () { secTop = sec.getBoundingClientRect().top + scrollY; queueRender(); });
  /* expose for testing/tuning in the console */
  window.__cine = { phone: PH, stats: function () { var n = 0, mb = 0; [logo, keyed, lite, city].forEach(function (sq) { sq.imgs.forEach(function (o) { if (o) { n++; mb += (o.im.width || 0) * (o.im.height || 0) * 4 / 1048576; } }); }); return { unpacked: n, mb: Math.round(mb), done: phoneDone, light: lite.idx.filter(function (i) { return PH ? lite.blob[i] : lite.ok[i]; }).length, sharp: !!sharp, downloading: dl }; }, city: city, lite: lite, stateAt: stateAt, total: function () { return total; }, segs: segs, vh: function () { return vh; }, top: function () { return secTop; }, render: function () { lastKey = ''; render(); } };
})();
