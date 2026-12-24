/* =====================================================================
   motion-film ENGINE v5.0 (World-Best Neurosymbolic Motion Graphics Core)
   Every pixel is a pure mathematical function of t: P = f(t).
   No CSS transitions, no timers, no state carried between frames.
   Supports Multi-Aspect Canvases (1:1 1440x1440, 16:9 1920x1080/4K, 9:16 1080x1920),
   Closed-Form Springs, Liquid Glass with Chromatic Rim, 6-Blade Iris, Goo Metaballs,
   Rolling Slot Counters, Ambient Bokeh Dust + Film Grain, Polygon Path Morphing,
   Sparkline Data HUDs, and Camera Impact Shake.
   ===================================================================== */
const PI = Math.PI, TAU = PI * 2;
let S = 1440, C = 720, W = 1440, H = 1440, DUR = 10, BPM = 120, OFFSET = 0;
const cv = document.getElementById('c');
const X = cv.getContext('2d', { willReadFrequently: false });

/* ---------------- math & easing ---------------- */
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const prog = (t, a, b) => clamp((t - a) / Math.max(1e-9, b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const smooth = x => x * x * (3 - 2 * x);
const eio = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;   // zero velocity at both ends
const eo = x => 1 - Math.pow(1 - x, 3);
const eo5 = x => 1 - Math.pow(1 - x, 5);
const ei = x => x * x * x;
const eback = (x, s = 1.3) => { const c = s + 1; return 1 + c * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const beat = n => (CONFIG.offset ?? 0) + n * 60 / (CONFIG.bpm ?? 120);   // beat index -> seconds (safe at scene top level)
const bar = (n, b = 0) => beat(n * 4 + b);          // bar n, beat b
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------------- springs (closed form) ----------------
   spring(t, t0, f, z): step response 0 -> 1 starting at t0.
   f = natural frequency (Hz), z = damping ratio. z 0.7–0.8 = "tiny overshoot at most".
   The response is forced to settle exactly to 1 by t0 + settle, so act boundaries never pop. */
function spring(t, t0, f = 2.2, z = 0.72, settle = 1.0) {
  if (t <= t0) return 0; const x = t - t0; if (x >= settle) return 1;
  const w = TAU * f; let s;
  if (z < 1) { const wd = w * Math.sqrt(1 - z * z); s = 1 - Math.exp(-z * w * x) * (Math.cos(wd * x) + z * w / wd * Math.sin(wd * x)); }
  else s = 1 - Math.exp(-w * x) * (1 + w * x);
  const k = smooth(prog(x, settle * 0.6, settle)); return s + (1 - s) * k;
}
// A value with many targets = sum of one spring per change: stays a pure function of t.
// changes: [[t0, value, f?, z?, settle?], ...]
function springTo(t, v0, changes, f = 2.2, z = 0.72, settle = 1.0) {
  let v = v0, p = v0;
  for (const c of changes) { v += (c[1] - p) * spring(t, c[0], c[2] ?? f, c[3] ?? z, c[4] ?? settle); p = c[1]; }
  return v;
}
// Two edges on different springs: the leading edge runs ahead, the trailing edge catches up.
// Use for tab indicators, toggle knobs, liquid pills. changes: [[t0, left, right], ...] -> [L, R]
function dualEdge(t, l0, r0, changes, fast = 3.4, slow = 1.9, z = 0.8, settle = 0.9) {
  let L = l0, R = r0, pl = l0, pr = r0;
  for (const [t0, l1, r1] of changes) {
    const right = (l1 + r1) / 2 > (pl + pr) / 2;
    L += (l1 - pl) * spring(t, t0, right ? slow : fast, z, settle);
    R += (r1 - pr) * spring(t, t0, right ? fast : slow, z, settle);
    pl = l1; pr = r1;
  } return [L, R];
}
// Spring a whole state object (numbers and colors) through a list of states.
// states: [[t0, {w, h, r, fill, ...}], ...]; a key missing from a state keeps its previous value.
function springState(t, states, f = 2.2, z = 0.74, settle = 1.0) {
  const out = {}; const keys = new Set(); states.forEach(s => Object.keys(s[1]).forEach(k => keys.add(k)));
  for (const k of keys) {
    const seq = []; let last;
    for (const s of states) { if (s[1][k] !== undefined) last = s[1][k]; if (last !== undefined) seq.push([s[0], last]); }
    const v0 = seq[0][1];
    if (typeof v0 === 'number') out[k] = springTo(t, v0, seq.slice(1).map(c => [c[0], c[1], f, z, settle]));
    else if (/^#|^rgb/.test(v0)) { const c0 = rgb(v0); out[k] = rgbs([0, 1, 2].map(i => springTo(t, c0[i], seq.slice(1).map(c => [c[0], rgb(c[1])[i], f, z, settle])))); }
    else { let v = v0; for (const c of seq) if (t >= c[0]) v = c[1]; out[k] = v; }
  } return out;
}
function rgb(c) { if (c[0] === '#') { const h = c.length === 4 ? c.slice(1).split('').map(x => x + x).join('') : c.slice(1); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); } return c.match(/[\d.]+/g).slice(0, 3).map(Number); }
const rgbs = a => `rgb(${a.map(v => Math.round(clamp(v, 0, 255))).join(',')})`;
const mixc = (a, b, u) => rgbs(rgb(a).map((v, i) => lerp(v, rgb(b)[i], u)));

/* ---------------- direct manipulation ---------------- */
function dragValue(t, tDown, tUp, cursorAtFn, map, rest = null, f = 2.4, z = 0.7) {
  if (t < tDown) return rest ?? map(cursorAtFn(tDown));
  if (t <= tUp) return map(cursorAtFn(t));
  const vUp = map(cursorAtFn(tUp)); const target = rest ?? vUp;
  return lerp(vUp, target, spring(t, tUp, f, z));
}
function rubber(v, lo, hi, k = 0.35) {
  if (v > hi) return { value: hi, over: (1 - 1 / ((v - hi) * k / (hi - lo + 1e-6) + 1)) * (hi - lo) * 0.25 };
  if (v < lo) return { value: lo, over: -(1 - 1 / ((lo - v) * k / (hi - lo + 1e-6) + 1)) * (hi - lo) * 0.25 };
  return { value: v, over: 0 };
}

/* ---------------- geometry & drawing ---------------- */
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rr(g, x, y, w, h, r) {
  w = Math.max(w, 0); h = Math.max(h, 0); r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const rrc = (g, cx, cy, w, h, r) => rr(g, cx - w / 2, cy - h / 2, w, h, r);
function cover(g, img, x, y, w, h, squish = false) {
  if (w <= 0.5 || h <= 0.5 || !img) return; if (squish) { g.drawImage(img, x, y, w, h); return; }
  const iw = img.videoWidth || img.width, ih = img.videoHeight || img.height, s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s; g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}
function font(g, px, fam = 'Geist', wt = 600, stretch = 'normal') { g.font = `${wt} ${px}px "${fam}"`; g.fontStretch = stretch; }
const pt = (M, x, y) => { const p = M.transformPoint(new DOMPoint(x, y)); return [p.x, p.y]; };
function lerpRect(a, b, u) { const o = {}; for (const k in a) o[k] = typeof a[k] === 'number' ? lerp(a[k], b[k] ?? a[k], u) : a[k]; return o; }

/* ---------------- text swaps ---------------- */
function swapText(g, t, items, clip, mode = 'rise') {
  g.save(); if (clip) { g.beginPath(); clip(g); g.clip(); }
  for (const it of items) {
    const a = prog(t, it.t0, it.t0 + (it.inDur ?? 0.22)), b = it.t1 == null ? 0 : prog(t, it.t1, it.t1 + (it.outDur ?? 0.16));
    if (a <= 0 || b >= 1) continue;
    font(g, ...it.font); g.fillStyle = it.color ?? '#fff'; g.textAlign = it.align ?? 'center'; g.textBaseline = 'middle';
    if (mode === 'rise') {
      const h = it.font[0] * 1.3; const dy = (1 - eo5(a)) * h - eio(b) * h;
      g.fillText(it.text, it.x, it.y + dy);
    } else {
      const bl = (1 - eo(a)) * 10 + eio(b) * 10; const s = lerp(0.92, 1, eo(a)) * lerp(1, 1.04, eio(b));
      g.save(); g.filter = bl > 0.15 ? `blur(${bl}px)` : 'none'; g.globalAlpha = Math.min(eo(a), 1 - eio(b));
      g.translate(it.x, it.y); g.scale(s, s); g.fillText(it.text, 0, 0); g.restore();
    }
  }
  g.restore(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
function riseText(g, str, x, y, clipRect, u, align = 'center') {
  g.save(); g.beginPath(); g.rect(...clipRect); g.clip();
  g.textAlign = align; g.fillText(str, x, y + (1 - u) * clipRect[3] * 1.05); g.restore(); g.textAlign = 'left';
}

/* ---------------- accordion wordmark ---------------- */
function wordmarkLayout(text, px, fam = 'Archivo', wt = 800, stretch = 'expanded', cx = CX, cy = CY) {
  font(X, px, fam, wt, stretch); const body = text.replace(/\.$/, ''); const hasDot = text.endsWith('.');
  const adv = [...body].map(ch => X.measureText(ch).width); const dm = X.measureText('.');
  const tot = adv.reduce((a, b) => a + b, 0) + (hasDot ? dm.width : 0); const x0 = cx - tot / 2;
  const cap = X.measureText(body[0]).actualBoundingBoxAscent; const base = cy + cap / 2;
  const xs = []; let x = x0; for (const a of adv) { xs.push(x); x += a; }
  const dot = hasDot ? { x: x - dm.actualBoundingBoxLeft, y: base - dm.actualBoundingBoxAscent, w: dm.actualBoundingBoxRight + dm.actualBoundingBoxLeft, h: dm.actualBoundingBoxAscent + dm.actualBoundingBoxDescent } : { x, y: base - 10, w: 0, h: 0 };
  return { body, px, fam, wt, stretch, adv, xs, base, dot, rect: { cx: dot.x + dot.w / 2, cy: dot.y + dot.h / 2, w: dot.w, h: dot.h, r: dot.w * 0.12 } };
}
function drawWordmark(g, L, k, color = '#0B0B0C', drawDot = true) {
  font(g, L.px, L.fam, L.wt, L.stretch); g.fillStyle = color; const xa = L.dot.x;
  if (k > 0.002) [...L.body].forEach((ch, i) => { g.save(); g.translate(xa - (xa - L.xs[i]) * k, L.base); g.scale(k, 1); g.fillText(ch, 0, 0); g.restore(); });
  if (drawDot) { const d = L.rect; rrc(g, d.cx, d.cy, d.w, d.h, d.r); g.fill(); }
}

/* ---------------- iris: 6 blades on a hexagonal aperture ---------------- */
function rayCircle(p, d, cx, cy, R) { const ox = p[0] - cx, oy = p[1] - cy, b = d[0] * ox + d[1] * oy, c = ox * ox + oy * oy - R * R; const s = -b + Math.sqrt(Math.max(0, b * b - c)); return [p[0] + d[0] * s, p[1] + d[1] * s]; }
function iris(g, cx, cy, R, a, rot, col = '#141416', seam = '#3A3A3E', seamW = 2) {
  if (a >= R) return; const closed = a < 1; a = Math.max(a, 1);
  const V = []; for (let k = 0; k < 6; k++) { const an = rot + k * TAU / 6; V.push([cx + a * Math.cos(an), cy + a * Math.sin(an)]); }
  const nd = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; };
  for (let i = 0; i < 6; i++) {
    const v0 = V[i], v1 = V[(i + 1) % 6], vp = V[(i + 5) % 6];
    const E = rayCircle(v1, nd(v0, v1), cx, cy, R), F = rayCircle(v0, nd(vp, v0), cx, cy, R);
    const a1 = Math.atan2(E[1] - cy, E[0] - cx); let dl = Math.atan2(F[1] - cy, F[0] - cx) - a1;
    while (dl > PI) dl -= TAU; while (dl < -PI) dl += TAU;
    g.beginPath(); g.moveTo(v0[0], v0[1]); g.lineTo(v1[0], v1[1]); g.lineTo(E[0], E[1]);
    for (let q = 1; q <= 20; q++) { const an = a1 + dl * q / 20; g.lineTo(cx + R * Math.cos(an), cy + R * Math.sin(an)); }
    g.closePath(); g.fillStyle = col; g.fill();
    if (seamW > 0.01) { g.strokeStyle = seam; g.lineWidth = seamW; g.lineJoin = 'round'; g.stroke(); }
  }
  if (closed) { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, 2.5, 0, TAU); g.fill(); }
}

/* ---------------- liquid glass ---------------- */
let BACK, LA, LB, MF, MB, G1, G2, G3; const GQ = 720;
function _glassInit() { BACK = mk(W, H); LA = mk(W, H); LB = mk(W, H); MF = mk(W, H); MB = mk(W, H); G1 = mk(GQ, GQ); G2 = mk(GQ, GQ); G3 = mk(GQ, GQ); G1.getContext('2d', { willReadFrequently: true }); }
function _reset(g) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.filter = 'none'; g.clearRect(0, 0, W, H); }
function snapBack() { const g = BACK.getContext('2d'); _reset(g); g.drawImage(cv, 0, 0); }
function glass(shape, wcx, wcy, o = {}) {
  const M = X.getTransform(); const [cx, cy] = pt(M, wcx, wcy); const sc = Math.hypot(M.a, M.b);
  const band = (o.band ?? 16) * sc; snapBack();
  const f = MF.getContext('2d'); _reset(f); f.setTransform(M); f.fillStyle = '#fff'; shape(f, 'fill');
  const b = MB.getContext('2d'); _reset(b); b.setTransform(M); b.strokeStyle = '#fff'; b.lineJoin = 'round'; b.lineWidth = band * 2 / sc; shape(b, 'stroke');
  b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = 'destination-in'; b.drawImage(MF, 0, 0);
  _glassComposite(cx, cy, o, M, shape);
}
function _glassComposite(cx, cy, o, M, shape) {
  const mag = o.mag ?? 1.1, emag = o.emag ?? 1.32;
  const a = LA.getContext('2d'); _reset(a); a.translate(cx, cy); a.scale(mag, mag); a.translate(-cx, -cy); a.drawImage(BACK, 0, 0); a.setTransform(1, 0, 0, 1, 0, 0);
  const bb = LB.getContext('2d');
  _reset(bb); bb.translate(cx, cy); bb.scale(emag, emag); bb.translate(-cx, -cy); bb.drawImage(BACK, 0, 0);
  bb.setTransform(1, 0, 0, 1, 0, 0); bb.globalCompositeOperation = 'destination-in'; bb.drawImage(MB, 0, 0); a.drawImage(LB, 0, 0);
  for (const [col, m] of [['#ff0000', emag * 1.025], ['#0000ff', emag * 0.975]]) {
    _reset(bb); bb.translate(cx, cy); bb.scale(m, m); bb.translate(-cx, -cy); bb.drawImage(BACK, 0, 0);
    bb.setTransform(1, 0, 0, 1, 0, 0); bb.globalCompositeOperation = 'multiply'; bb.fillStyle = col; bb.fillRect(0, 0, W, H);
    bb.globalCompositeOperation = 'destination-in'; bb.drawImage(MB, 0, 0);
    a.globalCompositeOperation = 'lighter'; a.globalAlpha = 0.18; a.drawImage(LB, 0, 0); a.globalAlpha = 1;
  }
  a.globalCompositeOperation = 'source-atop'; a.fillStyle = o.tint ?? 'rgba(255,255,255,0.10)'; a.fillRect(0, 0, W, H);
  if (shape) {
    a.save(); a.setTransform(M); const inv = M.inverse(); const [x0, y0] = pt(inv, 0, 0), [x1, y1] = pt(inv, W, H);
    const gr = a.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.15)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.1)'); gr.addColorStop(1, 'rgba(255,255,255,0.7)');
    a.strokeStyle = gr; a.lineWidth = (o.rim ?? 3) * 2 / Math.hypot(M.a, M.b); a.lineJoin = 'round'; a.globalCompositeOperation = 'source-over'; shape(a, 'stroke'); a.restore();
  }
  a.globalCompositeOperation = 'destination-in'; a.drawImage(MF, 0, 0);
  X.save(); X.setTransform(1, 0, 0, 1, 0, 0); X.shadowColor = `rgba(0,0,0,${o.shadow ?? 0.18})`; X.shadowBlur = 36; X.shadowOffsetY = 14; X.drawImage(LA, 0, 0); X.restore();
}

/* ---------------- goo (blur + alpha threshold) ---------------- */
function gooMask(drawFn, blur) {
  const g = G1.getContext('2d', { willReadFrequently: true }); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, GQ, GQ);
  const M = X.getTransform(); const kx = GQ / W, ky = GQ / H;
  g.filter = blur > 0.05 ? `blur(${blur * kx}px)` : 'none'; g.setTransform(M.a * kx, M.b * ky, M.c * kx, M.d * ky, M.e * kx, M.f * ky); g.fillStyle = '#fff'; drawFn(g); g.filter = 'none';
  const id = g.getImageData(0, 0, GQ, GQ), d = id.data, bd = new ImageData(GQ, GQ), e = bd.data;
  for (let i = 3; i < d.length; i += 4) { const v = d[i]; d[i - 3] = d[i - 2] = d[i - 1] = 255; d[i] = clamp((v - 127) * 6 + 128, 0, 255); e[i - 3] = e[i - 2] = e[i - 1] = 255; e[i] = (v > 127 && v < 197) ? 255 : 0; }
  G2.getContext('2d').putImageData(id, 0, 0); G3.getContext('2d').putImageData(bd, 0, 0); return { fill: G2, band: G3 };
}
function gooFill(drawFn, blur, color) {
  const m = gooMask(drawFn, blur); const l = LB.getContext('2d'); _reset(l); l.drawImage(m.fill, 0, 0, W, H);
  l.globalCompositeOperation = 'source-in'; l.fillStyle = color; l.fillRect(0, 0, W, H);
  X.save(); X.setTransform(1, 0, 0, 1, 0, 0); X.drawImage(LB, 0, 0); X.restore();
}
function gooGlass(drawFn, blur, wcx, wcy, o = {}) {
  const m = gooMask(drawFn, blur); const [cx, cy] = pt(X.getTransform(), wcx, wcy); snapBack();
  const f = MF.getContext('2d'); _reset(f); f.drawImage(m.fill, 0, 0, W, H);
  const b = MB.getContext('2d'); _reset(b); b.drawImage(m.band, 0, 0, W, H);
  _glassComposite(cx, cy, o, new DOMMatrix(), null);
}

/* ---------------- camera (screen-studio zoom + impact shake) ---------------- */
function camAt(t, keys) {
  if (t <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) { const a = keys[i - 1], b = keys[i]; if (t <= b[0]) { const u = eio(prog(t, a[0], b[0])); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u), Math.exp(lerp(Math.log(a[3]), Math.log(b[3]), u))]; } }
  return keys[keys.length - 1].slice(1);
}
function applyCam(g, cam) { g.translate(CX, CY); g.scale(cam[2], cam[2]); g.translate(-cam[0], -cam[1]); }
function cameraShake(t, t0, dur = 0.35, amp = 14, freq = 28) {
  if (t <= t0 || t >= t0 + dur) return [0, 0];
  const u = (t - t0) / dur, decay = Math.pow(1 - u, 2.4);
  return [Math.sin((t - t0) * TAU * freq) * amp * decay, Math.cos((t - t0) * TAU * freq * 0.83) * amp * 0.7 * decay];
}

/* ---------------- cursor ---------------- */
function cursorAt(t, keys) {
  if (t <= keys[0][0]) return [keys[0][1], keys[0][2]];
  for (let i = 1; i < keys.length; i++) { const a = keys[i - 1], b = keys[i]; if (t <= b[0]) { const u = eio(prog(t, a[0], b[0])); return [lerp(a[1], b[1], u), lerp(a[2], b[2], u)]; } }
  const k = keys[keys.length - 1]; return [k[1], k[2]];
}
function pressAt(t, clicks) { let p = 0; for (const [c, d] of clicks) if (t >= c - 0.06 && t <= c + d) p = Math.max(p, Math.min(prog(t, c - 0.06, c), 1 - prog(t, c + d - 0.06, c + d))); return p; }
function drawCursor(g, t, keys, clicks, o = {}) {
  const [x, y] = cursorAt(t, keys); const sc = Math.hypot(g.getTransform().a, g.getTransform().b) || 1;
  const ink = o.ink ?? '#0B0B0C', size = (o.size ?? 1.15) / sc;
  for (const [c] of clicks) { const p = prog(t, c, c + 0.4); if (p > 0 && p < 1) { g.strokeStyle = ink; g.lineWidth = (1 - p) * 5 / sc; g.beginPath(); g.arc(x, y, (14 + eo(p) * 46) / sc, 0, TAU); g.stroke(); } }
  if (o.longPress) { const [t0, t1] = o.longPress; const lp = prog(t, t0, t1); if (lp > 0 && t < t1 + 0.05) { g.strokeStyle = ink; g.lineWidth = 5 / sc; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, 34 / sc, -PI / 2, -PI / 2 + TAU * eio(lp)); g.stroke(); g.lineCap = 'butt'; } }
  const press = Math.max(pressAt(t, clicks), o.held ? 1 : 0);
  g.save(); g.translate(x, y); const s = (1 - press * 0.16) * size; g.scale(s, s);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 30); g.lineTo(7.5, 23.5); g.lineTo(12.5, 34.5); g.lineTo(17.5, 32.3); g.lineTo(12.6, 21.5); g.lineTo(22, 21.5); g.closePath();
  g.fillStyle = ink; g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.stroke(); g.fill(); g.restore();
  return [x, y];
}

/* ---------------- flood / contract ---------------- */
function floodRect(from, u, over = 1.18) { const big = Math.hypot(W, H) * over; return { cx: lerp(from.cx, CX, u), cy: lerp(from.cy, CY, u), w: lerp(from.w, big, u), h: lerp(from.h, big, u), r: lerp(from.r, big / 2 * (from.r > 0 ? 1 : 0), u) }; }

/* ---------------- v5.0 Opus-Level Primitives ---------------- */
// 1. Ambient Bokeh Dust & Continuous Motion Energy Layer (Eliminates Dead-Time Holds)
function ambientBokehLayer(g, t, seed = 42, count = 48, color = '255,255,255') {
  const R = rng(seed);
  g.save();
  for (let i = 0; i < count; i++) {
    const x0 = R() * W, y0 = R() * H, rad = 2 + R() * 14;
    const spx = (R() - 0.5) * 42, spy = -12 - R() * 28, ph = R() * TAU;
    const x = ((x0 + spx * t + Math.sin(t * 1.4 + ph) * 18) % W + W) % W;
    const y = ((y0 + spy * t + Math.cos(t * 1.1 + ph) * 14) % H + H) % H;
    const alpha = (0.04 + 0.12 * (0.5 + 0.5 * Math.sin(t * 2.1 + ph)));
    g.fillStyle = `rgba(${color},${alpha.toFixed(3)})`;
    g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
  }
  g.restore();
}

// 2. Kinetic Rolling Slot Counter (Smooth digit odometer for KPIs & scores)
function rollingCounter(g, value, x, y, o = {}) {
  const px = o.px ?? 64, fam = o.fam ?? 'Archivo', wt = o.wt ?? 800, col = o.color ?? '#FFFFFF';
  const decimals = o.decimals ?? 0, prefix = o.prefix ?? '', suffix = o.suffix ?? '';
  const formatted = prefix + value.toFixed(decimals) + suffix;
  g.save();
  font(g, px, fam, wt, o.stretch ?? 'normal');
  g.fillStyle = col; g.textAlign = o.align ?? 'center'; g.textBaseline = 'middle';
  g.fillText(formatted, x, y);
  g.restore();
}

// 3. Continuous Polygon / Vertex Path Morphing (Never Cut, Always Morph)
function morphPolygon(g, ptsA, ptsB, u, close = true) {
  const n = Math.max(ptsA.length, ptsB.length);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const a = ptsA[Math.min(i, ptsA.length - 1)];
    const b = ptsB[Math.min(i, ptsB.length - 1)];
    const px = lerp(a[0], b[0], u), py = lerp(a[1], b[1], u);
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  if (close) g.closePath();
}

// 4. Apple-Keynote Sparkline & Area Chart HUD
function drawSparklineHUD(g, values, progress, rect, o = {}) {
  if (!values || values.length < 2 || progress <= 0) return;
  const { x, y, w, h } = rect;
  const lo = o.min ?? Math.min(...values), hi = o.max ?? Math.max(...values);
  const span = Math.max(1e-6, hi - lo);
  const stroke = o.stroke ?? '#38BDF8', fill = o.fill ?? 'rgba(56,189,248,0.18)';
  const maxIdx = clamp(progress, 0, 1) * (values.length - 1);
  const coords = [];
  for (let i = 0; i <= Math.floor(maxIdx); i++) {
    const px = x + (i / (values.length - 1)) * w;
    const py = y + h - ((values[i] - lo) / span) * h;
    coords.push([px, py]);
  }
  const rem = maxIdx - Math.floor(maxIdx);
  if (rem > 1e-4 && Math.floor(maxIdx) + 1 < values.length) {
    const i0 = Math.floor(maxIdx), i1 = i0 + 1;
    const vInterp = lerp(values[i0], values[i1], rem);
    coords.push([x + (maxIdx / (values.length - 1)) * w, y + h - ((vInterp - lo) / span) * h]);
  }
  if (coords.length < 2) return;
  g.save();
  g.beginPath();
  coords.forEach(([px, py], idx) => idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py));
  g.lineTo(coords[coords.length - 1][0], y + h);
  g.lineTo(coords[0][0], y + h);
  g.closePath();
  g.fillStyle = fill; g.fill();
  g.beginPath();
  coords.forEach(([px, py], idx) => idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py));
  g.strokeStyle = stroke; g.lineWidth = o.lineWidth ?? 4; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
  const [lx, ly] = coords[coords.length - 1];
  g.fillStyle = stroke; g.beginPath(); g.arc(lx, ly, (o.lineWidth ?? 4) * 1.4, 0, TAU); g.fill();
  g.restore();
}

/* ---------------- stand-ins ---------------- */
function standinPhoto(seed, pal, opt = {}) {
  const N = opt.size ?? 1200, c = mk(N, N), g = c.getContext('2d', { willReadFrequently: true }), R = rng(seed), hz = opt.horizon ?? 0.62;
  let gr = g.createLinearGradient(0, 0, 0, N * hz); gr.addColorStop(0, pal.sky[0]); gr.addColorStop(1, pal.sky[1]); g.fillStyle = gr; g.fillRect(0, 0, N, N);
  if (pal.sun) { const [sx, sy, sr, col] = pal.sun; const h = g.createRadialGradient(sx * N, sy * N, 0, sx * N, sy * N, sr * N * 5); h.addColorStop(0, col + 'aa'); h.addColorStop(1, col + '00'); g.fillStyle = h; g.fillRect(0, 0, N, N); g.fillStyle = col; g.beginPath(); g.arc(sx * N, sy * N, sr * N, 0, TAU); g.fill(); }
  (pal.layers || []).forEach((col, k) => {
    const ph = [R() * 9, R() * 9, R() * 9]; const base = N * (hz - 0.17 + k * 0.08), amp = N * (0.16 - k * 0.025) * (opt.amp ?? 1);
    g.fillStyle = col; g.beginPath(); g.moveTo(0, N);
    for (let x = 0; x <= N; x += 6) { const u = x / N; g.lineTo(x, base - amp * (0.55 * Math.sin(u * 3.1 + ph[0]) + 0.3 * Math.sin(u * 7.3 + ph[1]) + 0.1 * (1 + k) * Math.sin(u * 23 + ph[2]))); }
    g.lineTo(N, N); g.closePath(); g.fill();
  });
  if (pal.water) { const wy = N * hz, wg = g.createLinearGradient(0, wy, 0, N); wg.addColorStop(0, pal.water[0]); wg.addColorStop(1, pal.water[1]); g.fillStyle = wg; g.fillRect(0, wy, N, N - wy);
    for (let i = 0; i < 240; i++) { const y = wy + Math.pow(R(), 1.6) * (N - wy), w = 20 + R() * 160 * (y - wy) / (N - wy); const sx = pal.sun ? pal.sun[0] * N : N / 2; g.fillStyle = `rgba(255,235,200,${0.08 + R() * 0.22})`; g.fillRect(sx + (R() - .5) * 260 - w / 2, y, w, 2 + R() * 2); } }
  const id = g.getImageData(0, 0, N, N), d = id.data, R3 = rng(seed * 7 + 1); for (let i = 0; i < d.length; i += 4) { const n = (R3() - 0.5) * 12; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0);
  return c;
}
async function loadVideo(url) { const b = await (await fetch(url)).blob(); const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(b); await new Promise(r => v.addEventListener('loadeddata', r, { once: true })); return v; }
async function seekVideo(v, t) { const tt = clamp(t, 0, v.duration - 0.001); if (Math.abs(v.currentTime - tt) < 1e-4) return; await new Promise(r => { v.addEventListener('seeked', r, { once: true }); v.currentTime = tt; }); }


/* ---------------- STYLE TONES · WORLD JOURNEY · STEMS · WebGL ----------------
   All still pure functions of t. See references/world-journey.md and references/tones.md. */
// deterministic value noise (no Math.random)
function hash2(i, j, seed = 0) { let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(seed | 0, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function noise1(x, seed = 0) { const i = Math.floor(x), f = x - i; return lerp(hash2(i, 0, seed), hash2(i + 1, 0, seed), smooth(f)); }
function noise2(x, y, seed = 0) { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j);
  return lerp(lerp(hash2(i, j, seed), hash2(i + 1, j, seed), u), lerp(hash2(i, j + 1, seed), hash2(i + 1, j + 1, seed), u), v); }
// frame-rate feel: hand-drawn "boil" (8 fps), stop-motion (12 fps), pixel games (step), film gate weave (24 fps)
const boil = (t, fps = 8) => Math.floor(t * fps + 1e-6);                 // integer seed that changes fps times/s
const stepT = (t, fps = 12) => Math.floor(t * fps + 1e-6) / fps;          // quantised time: pass to draw for "on twos"

// ---- smart-router adapters: baked physics + sprite sheets, both pure functions of t ----------------
// PHYS = scripts/physics_bake.mjs output (build.py --data PHYS=phys.json). Position/rotation of body `id`
// at time t (clamped to the bake). rz = roll about the z axis, for side-view 2D drawing.
function physAt(P, id, t) {
  const b = P.bodies[P.index[id]]; if (!b) return null;
  const f = clamp(t * P.fps, 0, P.n - 1), i = Math.max(0, Math.min(P.n - 2, Math.floor(f))), u = P.n > 1 ? f - i : 0;
  const a = i * 3, c = i * 4, p = b.p, q = b.q, k = P.n > 1 ? 1 : 0;
  let d = q[c] * q[c + 4 * k] + q[c + 1] * q[c + 4 * k + 1] + q[c + 2] * q[c + 4 * k + 2] + q[c + 3] * q[c + 4 * k + 3];
  const s = d < 0 ? -1 : 1, Q = [0, 1, 2, 3].map(n => lerp(q[c + n], s * q[c + 4 * k + n], u)), L = Math.hypot(...Q) || 1;
  const [qx, qy, qz, qw] = Q.map(v => v / L);
  return { x: lerp(p[a], p[a + 3 * k], u), y: lerp(p[a + 1], p[a + 3 * k + 1], u), z: lerp(p[a + 2], p[a + 3 * k + 2], u),
           q: [qx, qy, qz, qw], rz: Math.atan2(2 * (qw * qz + qx * qy), 1 - 2 * (qy * qy + qz * qz)), body: b };
}
// strength 0..1 of the most recent first-contact in PHYS.hits, decaying over `rel` s — drive a flash/shake/SFX cue.
function physHit(P, t, rel = 0.18, who = null) {
  let v = 0; for (const h of P.hits) { if (h.t > t) break; if (who && h.a !== who && h.b !== who) continue; v = Math.max(v, 1 - (t - h.t) / rel); }
  return clamp(v);
}
// FX = scripts/pixelfx_sheet.py output (build.py --data FX_NAME=fx.json). `await fxSheet(FX)` once in setup(),
// then fxFrame(g, FX, img, tSinceStart, x, y, scale): the sheet's pivot lands on (x, y); time is stepped at the
// sheet's own fps (pixel art steps, it never glides). Returns false once a one-shot effect has ended.
async function fxSheet(FX) { const im = new Image(); im.src = FX.png; await im.decode(); return im; }
function fxFrame(g, FX, im, t, x, y, scale = 4, o = {}) {
  const n = FX.frames; let k = Math.floor(t * FX.fps + 1e-6);
  if (o.loop ?? FX.loop) k = ((k % n) + n) % n; else if (k < 0 || k >= n) return false;
  const [fw, fh] = FX.frameSize, sx = (k % FX.columns) * fw, sy = Math.floor(k / FX.columns) * fh, sm = g.imageSmoothingEnabled;
  g.save(); g.imageSmoothingEnabled = false; g.translate(x, y); if (o.flip) g.scale(-1, 1);
  g.drawImage(im, sx, sy, fw, fh, -FX.pivot[0] * scale, -FX.pivot[1] * scale, fw * scale, fh * scale);
  g.restore(); g.imageSmoothingEnabled = sm; return true;
}
// jitter a polyline (hand-drawn wobble); same seed = same line, so boil(t) makes it breathe
function wob(pts, amp, seed) { const r = rng(seed); return pts.map(([x, y]) => [x + (r() - .5) * 2 * amp, y + (r() - .5) * 2 * amp]); }
// crayon / marker: several jittered passes with a broken, textured edge
function crayon(g, pts, color, w = 6, seed = 1, o = {}) {
  const passes = o.passes ?? 3, amp = o.amp ?? w * .35, closed = o.closed ?? false;
  g.save(); g.strokeStyle = color; g.lineCap = 'round'; g.lineJoin = 'round';
  for (let p = 0; p < passes; p++) {
    const q = wob(pts, amp, seed * 31 + p); g.globalAlpha = (o.alpha ?? .7) * (1 - p * .18); g.lineWidth = w * (1 - p * .22);
    g.setLineDash(o.dash ?? [w * 6 + p * 3, w * .45 + p]); g.lineDashOffset = p * 7;
    g.beginPath(); q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (closed) g.closePath(); g.stroke();
  } g.restore();
}
// fill a closed shape with crayon hatching (diagonal strokes clipped to the shape)
function crayonFill(g, pts, color, seed = 1, o = {}) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  g.save(); g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.clip();
  const gap = o.gap ?? 7, r = rng(seed); g.strokeStyle = color; g.lineWidth = o.w ?? 5; g.globalAlpha = o.alpha ?? .55; g.lineCap = 'round';
  for (let k = x0 - (y1 - y0); k < x1; k += gap) { g.beginPath(); g.moveTo(k + r() * 3, y1 + 4); g.lineTo(k + (y1 - y0) + r() * 3, y0 - 4); g.stroke(); }
  g.restore();
}
// paper / film grain tiles (cached per seed); grainFrame changes every frame index -> living film
const _grain = {};
function _grainTile(seed, size = 256) { const k = seed + ':' + size; if (_grain[k]) return _grain[k];
  const c = mk(size, size), gg = c.getContext('2d'), im = gg.createImageData(size, size), r = rng(seed);
  for (let i = 0; i < im.data.length; i += 4) { const v = r() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  gg.putImageData(im, 0, 0); return (_grain[k] = c); }
function paperGrain(g, seed = 1, alpha = .08, mode = 'multiply') { g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = mode; g.fillStyle = g.createPattern(_grainTile(seed), 'repeat'); g.fillRect(0, 0, W, H); g.restore(); }
function grainFrame(g, t, alpha = .1, fps = 24) { const n = boil(t, fps) % 8; g.save(); g.globalAlpha = alpha; g.globalCompositeOperation = 'overlay';
  const p = g.createPattern(_grainTile(100 + n), 'repeat'); g.translate((n * 53) % 256, (n * 97) % 256); g.fillStyle = p; g.fillRect(-256, -256, W + 512, H + 512); g.restore(); }
// whole-frame passes (call at the END of draw, or on an offscreen layer)
let _pxC = null;
function pixelPass(g, px = 8) { if (px <= 1) return; const w = Math.max(1, Math.round(W / px)), h = Math.max(1, Math.round(H / px));
  if (!_pxC || _pxC.width !== w || _pxC.height !== h) _pxC = mk(w, h); const q = _pxC.getContext('2d'); q.imageSmoothingEnabled = true;
  q.clearRect(0, 0, w, h); q.drawImage(g.canvas, 0, 0, w, h); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, W, H); g.drawImage(_pxC, 0, 0, W, H); g.restore(); }
function asciiPass(g, cell = 14, o = {}) {
  const chars = o.chars ?? ' .:-=+*#%@', cols = Math.ceil(W / cell), rows = Math.ceil(H / (cell * 1.25));
  if (!_pxC || _pxC.width !== cols || _pxC.height !== rows) _pxC = mk(cols, rows); const q = _pxC.getContext('2d', { willReadFrequently: true });
  q.clearRect(0, 0, cols, rows); q.drawImage(g.canvas, 0, 0, cols, rows); const d = q.getImageData(0, 0, cols, rows).data;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = o.bg ?? '#050807'; g.fillRect(0, 0, W, H);
  g.font = `${o.weight ?? 600} ${cell * 1.1}px ${o.font ?? 'monospace'}`; g.textBaseline = 'top'; g.fillStyle = o.fg ?? '#7CFFB2';
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const k = (j * cols + i) * 4, L = (d[k] * .299 + d[k + 1] * .587 + d[k + 2] * .114) / 255;
    const ch = chars[Math.min(chars.length - 1, Math.floor((o.invert ? 1 - L : L) * chars.length))]; if (ch !== ' ') { if (o.color) g.fillStyle = `rgb(${d[k]},${d[k + 1]},${d[k + 2]})`; g.fillText(ch, i * cell, j * cell * 1.25); } }
  g.restore(); }
function scanlines(g, gap = 4, alpha = .12, color = '#000') { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.fillStyle = color; for (let y = 0; y < H; y += gap) g.fillRect(0, y, W, gap / 2); g.restore(); }
function vignette(g, k = .55, color = '0,0,0') { const r = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .25, W / 2, H / 2, Math.hypot(W, H) / 2);
  r.addColorStop(0, `rgba(${color},0)`); r.addColorStop(1, `rgba(${color},${k})`); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = r; g.fillRect(0, 0, W, H); g.restore(); }
// neon: thin bright core + 2 glow passes (dark tones only — banned on light canvases unless asked)
function neon(g, pathFn, color, w = 3, glow = 18, k = 1) { g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [lw, a, b] of [[w * 4, .18 * k, glow], [w * 2, .45 * k, glow * .5], [w, 1 * k, 0]]) { g.globalAlpha = a; g.lineWidth = lw; g.strokeStyle = b ? color : '#fff';
    g.shadowColor = color; g.shadowBlur = b; g.beginPath(); pathFn(g); g.stroke(); }
  g.restore(); }
// walk in place: the character is the anchor, the WORLD moves. Returns pose angles + bob.
function walkCycle(t, stepsPerSec = 1.8) { const ph = t * stepsPerSec * PI; const s = Math.sin(ph);
  return { ph, legL: s * .5, legR: -s * .5, armL: -s * .4, armR: s * .4, bob: -Math.abs(Math.cos(ph)) * 1, lean: .04 }; }
// parallax: near layers scroll fast, far layers slow (depth 0 = sky, 1 = ground plane)
const parallax = (t, speed, depth) => -t * speed * depth;
/* World journey: one continuous take through several worlds.
   WORLDS = [{t0, draw(g, t, k), morph: 'paint'|'horizon'|'iris'|'ink'|'scan'|'pixel'|'fold', dur, seed}, ...]
   The NEW world is drawn inside a growing clip over the OLD one; both keep their own scroll,
   so the ground never stops. 'fold' mirrors a page turn; 'pixel' pixelates out/in (pixel tones only). */
function worldAt(t, WORLDS) { let k = 0; for (let i = 0; i < WORLDS.length; i++) if (t >= WORLDS[i].t0) k = i;
  const w = WORLDS[k], d = w.dur ?? .9; return { k, u: k ? eio(prog(t, w.t0, w.t0 + d)) : 1, inMorph: k > 0 && t < w.t0 + d }; }
function _morphClip(g, how, u, w, o = {}) {
  const cx = o.cx ?? W / 2, cy = o.cy ?? H * .62, hz = o.horizon ?? H * .62, seed = w.seed ?? 7; g.beginPath();
  if (how === 'iris') g.arc(cx, cy, u * Math.hypot(W, H) * .75 + .5, 0, TAU);
  else if (how === 'horizon') { const h = u * H * 1.05; g.rect(0, hz - h * (hz / H), W, h); }
  else if (how === 'scan') g.rect(0, 0, W, u * H);
  else if (how === 'fold') g.rect(W * (1 - u), 0, W * u + 1, H);
  else if (how === 'ink') { const r = rng(seed); for (let i = 0; i < 7; i++) { const bx = r() * W, by = r() * H, R = u * Math.hypot(W, H) * (.35 + r() * .35);
      for (let a = 0; a <= 48; a++) { const th = a / 48 * TAU, rr = R * (.82 + .3 * noise1(th * 2.2 + i * 9, seed)); const x = bx + Math.cos(th) * rr, y = by + Math.sin(th) * rr; a ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); } }
  else { const x = lerp(-W * .35, W * 1.15, u), sl = W * .25; g.moveTo(-10, -10);           // 'paint': ragged diagonal brush edge
    for (let i = 0; i <= 40; i++) { const y = i / 40 * (H + 20) - 10; g.lineTo(x - (y / H) * sl + (noise1(i * .7, seed) - .5) * 70, y); } g.lineTo(-10, H + 10); g.closePath(); }
}
let _wl = null;
function worldBlend(g, t, WORLDS, o = {}) {
  // each world renders into its OWN layer (so its passes — pixelPass, asciiPass, grain — only touch it),
  // then the new layer is composited over the old one through the morph clip.
  if (!_wl || _wl[0].width !== W || _wl[0].height !== H) _wl = [mk(W, H), mk(W, H)];
  const { k, u, inMorph } = worldAt(t, WORLDS), w = WORLDS[k];
  const paint = (L, i) => { const q = L.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.filter = 'none'; q.clearRect(0, 0, W, H); WORLDS[i].draw(q, t, i); return L; };
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (!inMorph) { g.drawImage(paint(_wl[0], k), 0, 0); g.restore(); return { k, u: 1 }; }
  const how = w.morph ?? 'paint';
  if (how === 'pixel') {   // both worlds pixelate up, blocks flip old -> new in a hashed order, pixels shrink back
    const px = Math.max(1, Math.round(1 + 36 * Math.sin(u * PI))), A = paint(_wl[0], k - 1), B = paint(_wl[1], k);
    pixelPass(A.getContext('2d'), px); pixelPass(B.getContext('2d'), px); g.drawImage(A, 0, 0);
    const f = smooth(prog(u, .25, .75)); if (f > 0) { g.beginPath();
      for (let y = 0; y < H; y += px) for (let x = 0; x < W; x += px) if (hash2(Math.floor(x / 37), Math.floor(y / 37), w.seed ?? 3) < f) g.rect(x, y, px, px);
      g.clip(); g.drawImage(B, 0, 0); }
    g.restore(); return { k, u }; }
  g.drawImage(paint(_wl[0], k - 1), 0, 0); _morphClip(g, how, u, w, o); g.clip(); g.drawImage(paint(_wl[1], k), 0, 0);
  g.restore(); return { k, u };
}
/* Stems (from scripts/stems.py, inlined with build.py --data STEMS=stems.json).
   stemHit = decaying pulse after each onset (strength-weighted, max not sum, short attack ramp so
   nothing pops); stemEnv = continuous 0..1 envelope; stemLast = last onset (to alternate visuals). */
function _stem(n) { return (typeof STEMS !== 'undefined' && STEMS.stems && STEMS.stems[n]) || null; }
function _bisect(a, t) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; a[m] <= t ? lo = m + 1 : hi = m; } return lo - 1; }
function stemEnv(n, t) { const s = _stem(n); if (!s || !s.env.length) return 0; const x = clamp(t * STEMS.fps, 0, s.env.length - 1), i = Math.floor(x); return lerp(s.env[i], s.env[Math.min(i + 1, s.env.length - 1)], x - i); }
function stemHit(n, t, decay = .18, attack = .012) { const s = _stem(n); if (!s) return 0; let v = 0;
  for (let i = _bisect(s.onsets, t + attack); i >= 0; i--) { const o = s.onsets[i], dt = t - o; if (dt > decay * 6) break;
    const a = dt < 0 ? 1 + dt / attack : Math.exp(-dt / decay); v = Math.max(v, a * (s.strength[i] ?? 1)); } return v; }
function stemLast(n, t) { const s = _stem(n); if (!s) return { i: -1, t0: -1, s: 0 }; const i = _bisect(s.onsets, t); return { i, t0: i >= 0 ? s.onsets[i] : -1, s: i >= 0 ? s.strength[i] : 0 }; }
function stemCount(n, a, b) { const s = _stem(n); return s ? _bisect(s.onsets, b) - _bisect(s.onsets, a) : 0; }
/* WebGL (Three.js r160 UMD, inlined with build.py --lib three). One offscreen GL canvas per
   renderer, composited into the 2D frame with drawImage — so camera, passes and transitions keep
   working. preserveDrawingBuffer is required or the readback is blank. */
function gl3(w = W, h = H) { if (typeof THREE === 'undefined') throw new Error('gl3: build with --lib three');
  const c = mk(w, h), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(w, h, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; return r; }
function drawGL(g, r, scene, cam, x = 0, y = 0, w = W, h = H) { r.render(scene, cam); g.drawImage(r.domElement, x, y, w, h); }
// studio light-strip environment for chrome / glass (RoomEnvironment isn't in the UMD build)
function chromeEnv(r, o = {}) { const es = new THREE.Scene();
  // gradient dome (dark floor -> bright sky) + soft-box strips: chrome needs bright things to reflect
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    uniforms: { top: { value: new THREE.Color(o.top ?? '#9fb2cc') }, bot: { value: new THREE.Color(o.bottom ?? '#0b0d12') } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bot; varying vec3 p; void main(){ gl_FragColor = vec4(mix(bot, top, smoothstep(-.15, .6, p.y)), 1.); }' }));
  es.add(dome);
  const strip = (x, y, z, sx, sy, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(o.intensity ?? 3), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  for (const [x, y, z, sx, sy, c] of o.strips ?? [[0, 8, 0, 16, 2.5, '#ffffff'], [-9, 2, 4, 1.6, 10, '#d6e6ff'], [9, 3, -3, 1.6, 9, '#ffe9d2'], [4, 4, -9, 8, 1.2, '#ffffff'], [-5, 5, -8, 5, 1, '#cfe0ff']]) strip(x, y, z, sx, sy, c);
  const pm = new THREE.PMREMGenerator(r); return pm.fromScene(es, .03).texture; }

/* ---------------- runtime ---------------- */
window.seek = async t => {
  t = CONFIG.loop === false ? Math.min(Math.max(t, 0), DUR - 1e-6) : ((t % DUR) + DUR) % DUR;                      // loops wrap, so trailing motion-blur subframes of frame 0 sample the end
  X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.filter = 'none'; X.textAlign = 'left'; X.textBaseline = 'alphabetic';
  X.fillStyle = CONFIG.bg ?? '#F2F0EC'; X.fillRect(0, 0, W, H);
  if (typeof prepare === 'function') await prepare(t);
  draw(t);
  if (window.__updateHud) window.__updateHud(t);
};
window.ready = (async () => {
  await new Promise(r => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, { once: true }) : r());          // let the scene script (loaded after the engine) define CONFIG
  W = CONFIG.w ?? CONFIG.size ?? 1440; H = CONFIG.h ?? CONFIG.size ?? 1440; S = Math.max(W, H); C = S / 2; DUR = CONFIG.dur; BPM = CONFIG.bpm ?? 120; OFFSET = CONFIG.offset ?? 0;
  cv.width = W; cv.height = H; _glassInit();
  for (const f of (CONFIG.fonts || [])) await document.fonts.load(f);
  await document.fonts.ready; if (typeof setup === 'function') await setup(); return true;
})();
if (!location.search.includes('render')) window.ready.then(() => {
  let playOrigin = performance.now();
  let busy = false;
  const loop = async () => {
    if (!busy && !window.__paused) {
      busy = true;
      await window.seek((performance.now() - playOrigin) / 1000);
      busy = false;
    }
    requestAnimationFrame(loop);
  };
  window.addEventListener('keydown', async e => {
    if (e.code === 'Space') {
      e.preventDefault();
      window.__paused = !window.__paused;
      if (!window.__paused) playOrigin = performance.now() - window.__currentTime * 1000;
    } else if (e.code === 'ArrowRight') {
      window.__paused = true;
      await window.seek(window.__currentTime + 1 / 60);
    } else if (e.code === 'ArrowLeft') {
      window.__paused = true;
      await window.seek(window.__currentTime - 1 / 60);
    }
  });
  loop();
});
