/* NDB 2026 EXCELLENCE AWARDS — 90 s motion film, 120 BPM, 1920x1080.
   NDB design system: N = green, D = blue, B = orange. Every pixel is a pure function of t. */
const CONFIG = { loop: false, w: 1920, h: 1080, size: 1920, dur: 90, bpm: 120, offset: 0, bg: '#F5F3EE',
  fonts: ['800 100px Archivo', '600 40px Geist', '900 100px "Noto Sans KR"', '700 100px "Noto Sans KR"', '500 100px "Noto Sans KR"', '600 100px "Noto Sans KR"'] };

const INK = '#0B0E15', PAPER = '#F5F3EE', NG = '#00A862', DB = '#1F66F0', BO = '#FF7A1A', MUTE = '#8B909A', WHITE = '#FFFFFF';
const NDB = [NG, DB, BO];
const KR = 'Noto Sans KR', AR = 'Archivo', GE = 'Geist';

/* ---------------------------------------------------------------- helpers */
function F(g, px, fam, wt, st = 'normal') { g.font = `${wt} ${px}px "${fam}"`; g.fontStretch = st; }
const hump = (t, a, d = 0.45) => { const x = prog(t, a, a + d); const s = Math.sin(PI * x); return s * s; };
function box(g, s, fill) { rrc(g, s.cx, s.cy, Math.max(0, s.w), Math.max(0, s.h), Math.max(0, Math.min(s.r, s.w / 2, s.h / 2))); g.fillStyle = fill ?? s.fill; g.fill(); }
function circle(g, x, y, r, col) { if (r <= 0) return; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col; g.fill(); }
function ring(g, x, y, r, w, col, a = 1) { if (r <= 0 || a <= 0) return; g.save(); g.globalAlpha *= a; g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.restore(); }
function cam(g, c) { g.translate(960, 540); g.scale(c[2], c[2]); g.translate(-c[0], -c[1]); }
function star4(g, x, y, R, rot, col) {
  if (R <= 0.5) return; g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
  for (let k = 0; k < 4; k++) { const a = k * PI / 2, b = a + PI / 4; const r2 = R * 0.2;
    if (k === 0) g.moveTo(R * Math.cos(a), R * Math.sin(a));
    g.quadraticCurveTo(r2 * Math.cos(b), r2 * Math.sin(b), R * Math.cos(a + PI / 2), R * Math.sin(a + PI / 2)); }
  g.closePath(); g.fillStyle = col; g.fill(); g.restore();
}
/* Text that rises out of a mask line, char by char; own enter (tin) and exit (tout). */
function TX(g, t, str, x, y, o) {
  const tin = o.tin ?? -1, tout = o.tout ?? 1e9, ch = [...str], n = ch.length;
  const stag = o.stag ?? 0.022, dur = o.dur ?? 0.6, px = o.px;
  if (t < tin || t > tout + 0.4 + n * stag * 0.5) return 0;
  F(g, px, o.fam ?? KR, o.wt ?? 700, o.st ?? 'normal');
  const ls = o.ls ?? 0, adv = ch.map(c => g.measureText(c).width);
  const tot = adv.reduce((a, b) => a + b, 0) + ls * (n - 1);
  const x0 = o.al === 'left' ? x : o.al === 'right' ? x - tot : x - tot / 2, lh = px * 1.25;
  g.save(); if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
  g.beginPath(); g.rect(x0 - px, y - px * 1.1, tot + px * 2, px * 1.45); g.clip();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let xx = x0;
  for (let i = 0; i < n; i++) {
    const ui = eo5(prog(t, tin + i * stag, tin + i * stag + dur));
    const uo = ei(prog(t, tout + i * stag * 0.5, tout + i * stag * 0.5 + 0.32));
    if (ui > 0 && uo < 1 && ch[i] !== ' ') { g.fillStyle = o.colFn ? o.colFn(i, t) : (o.col ?? INK); g.fillText(ch[i], xx, y + (1 - ui) * lh - uo * lh + (o.dyFn ? o.dyFn(i, t) : 0)); }
    xx += adv[i] + ls;
  }
  g.restore(); return tot;
}
function textW(g, str, px, fam, wt, st = 'normal', ls = 0) { F(g, px, fam, wt, st); return [...str].reduce((a, c) => a + g.measureText(c).width, 0) + ls * ([...str].length - 1); }
/* a glyph centred in a box (for logo tiles), rising inside the tile */
function tileLetter(g, t, c, s, tin, tout, col = WHITE) {
  if (t < tin || s.w < 4) return; const ui = eo5(prog(t, tin, tin + 0.55)), uo = ei(prog(t, tout, tout + 0.3)); if (uo >= 1) return;
  const px = s.w * 0.74; F(g, px, AR, 800); const m = g.measureText(c);
  const gy = s.cy + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  g.save(); rrc(g, s.cx, s.cy, s.w, s.h, s.r); g.clip(); g.fillStyle = col; g.textAlign = 'center';
  g.fillText(c, s.cx, gy + (1 - ui) * s.h - uo * s.h); g.restore();
}
function personIcon(g, x, y, s, col) { if (s <= 0.5) return; circle(g, x, y - s * 0.24, s * 0.2, col); g.beginPath(); g.ellipse(x, y + s * 0.34, s * 0.36, s * 0.26, 0, PI, TAU); g.closePath(); g.fillStyle = col; g.fill(); }
function buildingIcon(g, x, y, s, col, holeCol) { if (s <= 0.5) return;
  g.fillStyle = col; rr(g, x - s * 0.32, y - s * 0.42, s * 0.64, s * 0.84, s * 0.06); g.fill();
  g.fillStyle = holeCol; for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { rr(g, x - s * 0.2 + c * s * 0.24, y - s * 0.3 + r * s * 0.22, s * 0.14, s * 0.12, 2); g.fill(); }
  rr(g, x - s * 0.08, y + s * 0.22, s * 0.16, s * 0.2, 2); g.fill();
}
function check(g, x, y, s, col, u = 1, w = 4) {
  if (u <= 0) return; const P = [[-0.45, 0.02], [-0.12, 0.34], [0.48, -0.32]];
  const L1 = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]), L2 = Math.hypot(P[2][0] - P[1][0], P[2][1] - P[1][1]); const L = (L1 + L2) * u;
  g.beginPath(); g.moveTo(x + P[0][0] * s, y + P[0][1] * s);
  if (L <= L1) { const k = L / L1; g.lineTo(x + lerp(P[0][0], P[1][0], k) * s, y + lerp(P[0][1], P[1][1], k) * s); }
  else { const k = (L - L1) / L2; g.lineTo(x + P[1][0] * s, y + P[1][1] * s); g.lineTo(x + lerp(P[1][0], P[2][0], k) * s, y + lerp(P[1][1], P[2][1], k) * s); }
  g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); g.lineCap = 'butt';
}
// flood: rounded rect from a source rect to full-bleed (overscaled), u in 0..1
function flood(g, s, u, col) { const b = { cx: lerp(s.cx, 960, u), cy: lerp(s.cy, 540, u), w: lerp(s.w, 4300, u), h: lerp(s.h, 4300, u), r: lerp(s.r, 700, u) }; box(g, b, col); }
