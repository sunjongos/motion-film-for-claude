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


function qrs(s) { if (s < 0 || s > 0.24) return 0; if (s < 0.03) return -0.15 * Math.sin(PI * s / 0.03); if (s < 0.09) return Math.sin(PI * (s - 0.03) / 0.06); if (s < 0.13) return -0.35 * Math.sin(PI * (s - 0.09) / 0.04); return 0.12 * Math.sin(PI * (s - 0.13) / 0.11); }
const HB = [[1.5, 70], [2.0, 100], [2.5, 135], [3.0, 175], [3.5, 225]];
const ecgY = tau => 540 - HB.reduce((y, [b, a]) => y + a * qrs(tau - b), 0);
const TILE_X = [720, 960, 1200];

function bgAt(t) { if (t < 10) return INK; if (t < 73) return PAPER; return INK; }
const PALE = 'rgba(255,255,255,0.8)';

/* ================================================================ A  IGNITION  0–10 (ink) */
function tilesA(t) {
  return [0, 1, 2].map(k => {
    const xs = [], ys = [], ws = [], rs = [];
    if (k === 0) xs.push([4.0, 740, 2.2, 0.72, 0.9]); if (k === 2) xs.push([4.5, 1180, 2.2, 0.72, 0.9]);
    xs.push([6.0, TILE_X[k], 2.0, 0.78, 0.95]); ys.push([7.0, 470, 1.8, 0.8, 1.0]);
    const tc = 9.0 + (2 - k) * 0.06;
    xs.push([tc, 960, 2.6, 0.82, 0.45]); ys.push([tc, 540, 2.6, 0.82, 0.45]);
    ws.push([6.0 + k * 0.15, 200, 2.3, 0.74, 0.85]); rs.push([6.0 + k * 0.15, 50, 2.3, 0.74, 0.85]);
    ws.push([tc, 150, 2.6, 0.82, 0.45]); rs.push([tc, 40, 2.6, 0.82, 0.45]);
    const ap = spring(t, 0.5, 2.6, 0.7, 0.8);
    const bm = 1 + 0.35 * hump(t, 5.5 + k * 0.08, 0.4) + 0.5 * hump(t, 1.0, 0.35) + 0.08 * hump(t, 8.0 + k * 0.08, 0.4) + 0.08 * hump(t, 8.5 + k * 0.08, 0.4);
    const w = springTo(t, 28 * ap, ws) * bm, r = springTo(t, 14 * ap, rs) * bm;
    let fill = mixc(WHITE, NDB[k], spring(t, [4.0, 5.0, 4.5][k], 2.6, 0.8, 0.6));
    if (k === 2) fill = mixc(fill, PAPER, spring(t, 9.25, 3, 0.85, 0.25));
    const yb = t < 4.0 ? (t >= 1.0 ? ecgY(t) : 540) : 540;
    return { cx: springTo(t, 960, xs), cy: springTo(t, yb, ys), w, h: w, r, fill };
  });
}
function actA(t) {
  const g = X; g.save(); cam(g, [960, 540, 1 + 0.05 * eio(prog(t, 4.0, 9.0))]);
  if (t >= 1.0 && t < 4.7) {
    const tt = Math.min(t, 4.0), hi = tt, lo = t <= 4.0 ? Math.max(1.0, t - 2.0) : lerp(2.0, 4.0, eio(prog(t, 4.0, 4.6)));
    if (hi > lo) {
      const xOf = tau => 960 - (tt - tau) * 520;
      const gr = g.createLinearGradient(xOf(lo), 0, 960, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.95)');
      g.beginPath(); for (let tau = lo; tau <= hi + 1e-6; tau += 1 / 300) { const x = xOf(tau), y = ecgY(tau); tau === lo ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.lineTo(xOf(hi), ecgY(hi)); g.strokeStyle = gr; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
    }
  }
  for (const b of [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0]) { const p = prog(t, b + 0.06, b + (b < 1.5 ? 1.1 : 0.7)); if (p > 0 && p < 1) ring(g, 960, 540, 16 + eo(p) * (b < 1.5 ? 320 : 90), 3 * (1 - p) + 0.5, WHITE, 0.5 * (1 - p)); }
  const T3 = tilesA(t);
  if (t < 9.6) T3.forEach(s => box(g, s)); else { T3.slice(0, 2).forEach(s => box(g, s)); flood(g, T3[2], ei(prog(t, 9.6, 10.0)), PAPER); }
  if (t < 9.6) ['n', 'd', 'b'].forEach((c, k) => tileLetter(g, t, c, T3[k], 6.4 + k * 0.15, 8.85 + (2 - k) * 0.04));
  [[4.0, 0], [4.5, 2], [5.0, 1], [5.5, 0], [5.58, 1], [5.66, 2], [6.0, 0], [6.15, 1], [6.3, 2]].forEach(([b, k]) => { const p = prog(t, b, b + 0.6); if (p > 0 && p < 1) ring(g, T3[k].cx, T3[k].cy, 16 + eo(p) * (b >= 5.5 && b < 6 ? 170 : 60), 3, NDB[k], 0.7 * (1 - p)); });
  TX(g, t, '남양주백병원', 960, 706, { px: 64, wt: 900, col: WHITE, tin: 7.2, tout: 8.7, stag: 0.04 });
  TX(g, t, 'NAMYANGJU BAEK HOSPITAL', 960, 760, { px: 24, fam: GE, wt: 600, ls: 9, col: '#9AA0AB', tin: 7.5, tout: 8.75, stag: 0.012 });
  g.restore();
}

/* ================================================================ B  TITLE  10–20 */
const CARDB = [[0, { cx: 960, cy: 810, w: 0, h: 0, r: 0 }], [13.5, { w: 620, h: 84, r: 42 }], [15.0, { cy: 540, w: 1580, h: 700, r: 48 }], [19.0, { w: 130, h: 130, r: 65 }]];
function actB(t) {
  const g = X;
  const punch = 1 + 0.07 * (1 - spring(t, 10.0, 1.6, 0.8, 1.4));
  g.save(); cam(g, [960, 540, punch * (1 + 0.025 * (eio(prog(t, 15.2, 18.2)) - eio(prog(t, 18.6, 19.9))))]);
  const gy = springTo(t, 0, [[12.0, -120, 1.8, 0.8, 1.0]]);
  TX(g, t, '2026', 960, 560 + gy, { px: 300, fam: AR, wt: 800, st: 'expanded', tin: 10.0, tout: 14.65, stag: 0.07, dur: 0.55, dyFn: (i, t) => -30 * hump(t, 12.9 + i * 0.07, 0.45) - 20 * hump(t, 13.9 + i * 0.07, 0.4) });
  TX(g, t, 'EXCELLENCE AWARDS', 960, 662 + gy, { px: 58, fam: AR, wt: 800, st: 'expanded', ls: 10, tin: 10.5, tout: 14.7, stag: 0.018, dyFn: (i, t) => -12 * hump(t, 13.4 + i * 0.03, 0.4) });
  const bw = 900, seg = (bw - 24) / 3, bx0 = 960 - bw / 2;
  for (let k = 0; k < 3; k++) {
    const u = eo(prog(t, 11.0 + k * 0.15, 11.45 + k * 0.15)), uo = ei(prog(t, 14.6 + k * 0.06, 14.9 + k * 0.06));
    const bh = 12 + 10 * hump(t, 12.4 + k * 0.1, 0.4);
    if (u > uo) { g.fillStyle = NDB[k]; rr(g, bx0 + k * (seg + 12) + uo * seg, 714 + gy - bh / 2, (u - uo) * seg, bh, 6); g.fill(); }
  }
  TX(g, t, 'NDB 필로소피를 전파하고 실천하는 시상식', 960, 712, { px: 46, wt: 700, col: '#4A4F59', tin: 12.3, tout: 14.7, stag: 0.025 });
  if (t >= 13.5) {
    const s = springState(t, CARDB, 2.1, 0.8, 1.2); const cb = 1 + 0.12 * hump(t, 19.5, 0.4); s.w *= cb; s.h *= cb; s.r *= cb; box(g, s, INK);
    TX(g, t, 'MAY — DECEMBER 2026', 960, 820, { px: 26, fam: GE, wt: 600, ls: 7, col: WHITE, tin: 13.8, tout: 14.75, stag: 0.012 });
    TX(g, t, '남양주 백병원,', 960, 410, { px: 46, wt: 700, col: '#9AA0AB', tin: 15.5, tout: 18.6, stag: 0.04 });
    const cs = springState(t, [[0, { c: WHITE }], [17.0, { c: NG }], [17.5, { c: DB }], [18.0, { c: BO }]], 3.0, 0.85, 0.45).c;
    const tw = TX(g, t, '이달의 빛나는 직원', 960, 640, { px: 150, wt: 900, col: WHITE, tin: 15.9, tout: 18.65, stag: 0.05, colFn: i => (i >= 4 && i <= 6) ? cs : WHITE });
    const sp = spring(t, 17.0, 2.6, 0.6, 0.9) * (1 - ei(prog(t, 18.6, 18.9)));
    if (sp > 0 && tw) { const sx = 960 - tw / 2 + tw * 0.69, sy = 470; star4(g, sx, sy, 42 * sp, (t - 17) * 1.4, cs); star4(g, sx + 52, sy + 40, 18 * sp, -(t - 17) * 1.8, cs); }
    const p = prog(t, 19.5, 20.0); if (p > 0 && p < 1) ring(g, 960, 540, 70 + eo(p) * 90, 3, INK, 0.5 * (1 - p));
  }
  g.restore();
}

/* ================================================================ C/D  PHILOSOPHY + CATEGORIES  20–37 */
const C0 = { cx: 960, cy: 540, w: 130, h: 130, r: 65, fill: INK };
const ST_N = [[0, C0], [20.0, { cx: 520, cy: 480, w: 170, h: 170, r: 44, fill: NG }], [26.0, { cx: 800, cy: 360, w: 110, h: 110, r: 30 }], [30.0, { cx: 650, cy: 610, w: 580, h: 440, r: 40 }], [36.0, { cx: 960, cy: 560, w: 1180, h: 560, r: 44 }]];
const ST_D = [[0, C0], [20.05, { cx: 960, cy: 480, w: 170, h: 170, r: 44, fill: DB }], [26.04, { cx: 960, cy: 360, w: 110, h: 110, r: 30 }], [30.0, { cx: 1270, cy: 610, w: 580, h: 440, r: 40 }], [36.0, { cx: 2900 }]];
const ST_B = [[0, C0], [20.1, { cx: 1400, cy: 480, w: 170, h: 170, r: 44, fill: BO }], [26.08, { cx: 1120, cy: 360, w: 110, h: 110, r: 30 }], [30.0, { cx: 960, cy: 610, w: 0, h: 0, r: 0 }]];
function tileCD(t, k) {
  const s = springState(t, [ST_N, ST_D, ST_B][k], 2.0, 0.78, 1.2);
  const bm = 1 + 0.1 * hump(t, 23.5 + k * 0.5, 0.4) + 0.06 * hump(t, 25.0, 0.4) + (k < 2 ? 0.035 * (hump(t, 33.0 + k * 0.5, 0.4) + hump(t, 34.0, 0.4) + hump(t, 34.5 + k * 0.1, 0.4)) : 0);
  s.w *= bm; s.h *= bm; s.r *= bm; return s;
}
const PHIL = [['New', '새로움에 도전합니다', '어제와 다른 시도를 두려워하지 않는'], ['Different', '다르게 생각합니다', '환자의 입장에서 한 번 더'], ['Much Better', '더 나아집니다', '어제보다 나은 오늘의 진료']];
function actCD(t, carouselOff) {
  const g = X; g.save(); cam(g, [960, 540, 1 + 0.03 * (eio(prog(t, 21.0, 25.5)) - eio(prog(t, 25.6, 26.8))) + 0.05 * (eio(prog(t, 30.5, 34.6)) - eio(prog(t, 34.7, 35.95)))]);
  const S3 = [0, 1, 2].map(k => tileCD(t, k));
  // draw b, d, then n (n becomes the May card)
  [2, 1].forEach(k => { const s = S3[k]; if (s.w > 0.5 && s.cx - s.w / 2 < 1920) box(g, s); });
  if (t < 36.0) box(g, S3[0]);
  ['n', 'd', 'b'].forEach((c, k) => tileLetter(g, t, c, S3[k], 20.35 + k * 0.1, 29.7));
  // philosophy
  const hdr = 'New, Different and Much Better';
  TX(g, t, 'NDB PHILOSOPHY', 960, 170, { px: 22, fam: GE, wt: 600, ls: 8, col: MUTE, tin: 20.2, tout: 25.7, stag: 0.012 });
  TX(g, t, hdr, 960, 252, { px: 50, fam: AR, wt: 800, st: 'expanded', tin: 20.4, tout: 25.75, stag: 0.012, colFn: i => hdr[i] === 'N' ? NG : hdr[i] === 'D' ? DB : hdr[i] === 'B' ? BO : INK });
  PHIL.forEach(([w, l1, l2], k) => {
    const x = [520, 960, 1400][k], a = 21.5 + k * 0.5;
    TX(g, t, w, x, 650, { px: 44, fam: AR, wt: 800, st: 'expanded', col: NDB[k], tin: a, tout: 25.6, stag: 0.025 });
    TX(g, t, l1, x, 712, { px: 32, wt: 900, tin: a + 0.15, tout: 25.62, stag: 0.025 });
    TX(g, t, l2, x, 756, { px: 22, wt: 500, col: '#5E636D', tin: a + 0.3, tout: 25.64, stag: 0.015 });
  });
  TX(g, t, '철학은 말이 아니라, 실천입니다', 960, 560, { px: 44, wt: 700, tin: 26.4, tout: 29.5, stag: 0.03 });
  TX(g, t, '매달 하나의 가치', 960, 700, { px: 100, wt: 900, tin: 26.8, tout: 29.55, stag: 0.05, dyFn: (i, t) => -14 * hump(t, 28.0 + i * 0.04, 0.4) });
  TX(g, t, '그 가치를 가장 잘 실천한 숨은 주인공을 찾습니다', 960, 790, { px: 30, wt: 500, col: '#5E636D', tin: 27.4, tout: 29.6, stag: 0.015 });
  // categories
  TX(g, t, 'MONTHLY AWARDS', 960, 190, { px: 22, fam: GE, wt: 600, ls: 8, col: MUTE, tin: 30.2, tout: 35.7, stag: 0.012 });
  TX(g, t, '개인상과 부서상, 매월 두 개의 이름', 960, 278, { px: 60, wt: 900, tin: 30.4, tout: 35.75, stag: 0.035 });
  [[0, '우수직원', 'EXCELLENT STAFF', '환자와 동료에게 빛이 된 한 사람'], [1, '우수부서', 'EXCELLENT TEAM', '함께 더 나은 내일을 만든 팀']].forEach(([k, a, b, c]) => {
    const s = S3[k], d = k * 0.35; if (t < 30.3 || t > 36.2) return;
    g.save(); rrc(g, s.cx, s.cy, s.w, s.h, s.r); g.clip();
    const ic = spring(t, 30.6 + d, 2.4, 0.7, 0.9) * (1 - ei(prog(t, 35.55, 35.85)));
    if (k === 0) personIcon(g, s.cx, s.cy - 95, 110 * ic, WHITE); else buildingIcon(g, s.cx, s.cy - 95, 110 * ic, WHITE, DB);
    TX(g, t, a, s.cx, s.cy + 45, { px: 62, wt: 900, col: WHITE, tin: 30.9 + d, tout: 35.6, stag: 0.04 });
    TX(g, t, b, s.cx, s.cy + 92, { px: 20, fam: GE, wt: 600, ls: 6, col: PALE, tin: 31.1 + d, tout: 35.6, stag: 0.012 });
    TX(g, t, c, s.cx, s.cy + 150, { px: 26, wt: 500, col: WHITE, tin: 31.4 + d, tout: 35.6, stag: 0.015 });
    g.restore();
    const sp = spring(t, 32.5 + d, 2.6, 0.6, 0.9) * (1 - ei(prog(t, 35.5, 35.8)));
    star4(g, s.cx + s.w / 2 - 50, s.cy - s.h / 2 + 50, 26 * sp, (t - 32) * 1.3, WHITE);
  });
  g.restore();
}

/* ================================================================ E  CALENDAR 5–12월  36–61 */
const MON = ['MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const T0 = i => 37 + 3 * i;
const carOff = t => springTo(t, 0, [1, 2, 3, 4, 5, 6, 7].map(i => [T0(i), -i * 1300, 1.7, 0.82, 1.1]));
const DXSTRIP = i => 430 + i * 151.4;
function card7(t) { return springState(t, [[0, { cy: 560, w: 1180, h: 560, r: 44, fill: DB }], [61.0, { cy: 600, w: 1100, h: 620, r: 36, fill: WHITE }], [69.0, { fill: INK }]], 1.9, 0.82, 1.2); }
const AW = [
  { name: '백(Baek)만불 미소상', d: ['환한 미소로 환자와 동료를 맞이한 부서'], win: ['9병동', '간호부'] },
  { name: '진심 동행상', d: ['진심을 다해 환자의 곁을 함께 걸어간 부서'], win: ['원무팀', '행정-환자유치TF'] },
  { name: '에너지 마스터상', d: ['넘치는 활력으로 현장에 힘을 불어넣은 부서'], win: ['진검팀', '의료기사'] },
  { theme: '배려와 휴식', name: '든든한 동료상', d: ['보이지 않는 곳에서 책임감을 가지고', '묵묵히 지원한 직원'] },
  { theme: '나눔과 풍성', name: '마음 나눔상', d: ['따뜻한 배려와 봉사 정신으로', '나눔을 실천한 직원'] },
  { theme: '전문과 성장', name: '스마트 프로상 (AI)', d: ['창의적인 아이디어와 혁신으로', '업무 효율을 높인 직원'] },
  { theme: '소통과 화합', name: '공감 울림상', d: ['뛰어난 소통과 공감 능력으로', '부서 간 화합에 기여한 직원'] },
  { theme: '결실과 감사', name: '올해의 빛 (Honor)', d: ['한 해 동안 명확한 성과를 창출하고', '모범이 된 최우수 직원'] }];
function pill(g, t, x, y, str, tin, tout, fill, col, px = 24, al = 'left') {
  const w = textW(g, str, px, KR, 700) + 44, u = eo(prog(t, tin, tin + 0.45)) * (1 - ei(prog(t, tout, tout + 0.3)));
  if (u <= 0) return w; const x0 = al === 'right' ? x - w * u : x;
  g.fillStyle = fill; rr(g, x0, y - 26, w * u, 52, 26); g.fill();
  g.save(); g.beginPath(); g.rect(x0, y - 30, w * u, 60); g.clip(); TX(g, t, str, x0 + 22, y + 9, { px, wt: 700, al: 'left', col, tin: tin + 0.1, tout, stag: 0.02 }); g.restore(); return w;
}
function monthContent(g, t, i, col) {
  const t0 = i === 0 ? 36.9 : T0(i), out = T0(i) + 2.65, A = AW[i];
  // watermark month number
  TX(g, t, String(5 + i).padStart(2, '0'), 560, 260, { px: 380, fam: AR, wt: 800, st: 'expanded', al: 'right', col: 'rgba(255,255,255,0.13)', tin: t0 + 0.2, tout: out, stag: 0.08, dur: 0.7 });
  // eyebrow
  TX(g, t, `${5 + i}월`, -520, -190, { px: 40, wt: 900, al: 'left', col: WHITE, tin: t0 + 0.25, tout: out, stag: 0.04 });
  const mw = textW(g, `${5 + i}월`, 40, KR, 900);
  TX(g, t, `${MON[i]} 2026 · 이달의 미션`, -520 + mw + 18, -192, { px: 20, fam: KR, wt: 600, al: 'left', col: PALE, tin: t0 + 0.32, tout: out, stag: 0.012 });
  if (A.theme) pill(g, t, 520, -200, A.theme, t0 + 0.35, out, WHITE, col, 28, 'right');
  else pill(g, t, 520, -200, '★ WINNER', t0 + 0.35, out, WHITE, col, 24, 'right');
  // hero: award name
  const w100 = textW(g, A.name, 100, KR, 900), px = Math.min(118, 100 * 1040 / w100);
  TX(g, t, A.name, -520, -30, { px, wt: 900, al: 'left', col: WHITE, tin: t0 + 0.45, tout: out, stag: 0.045, dur: 0.6, dyFn: (j, t) => -14 * hump(t, T0(i) + 2.0 + j * 0.025, 0.4) });
  const lu = eo(prog(t, t0 + 0.75, t0 + 1.25)) * (1 - ei(prog(t, out, out + 0.3)));
  if (lu > 0) { g.fillStyle = WHITE; rr(g, -520, 12, 120 * lu, 8, 4); g.fill(); }
  // mission lines
  A.d.forEach((ln, j) => TX(g, t, ln, -520, 80 + j * 48, { px: 36, wt: 700, al: 'left', col: WHITE, tin: t0 + 0.9 + j * 0.15, tout: out + j * 0.03, stag: 0.012 }));
  if (A.win) {
    const y = 200, u = eo(prog(t, t0 + 1.25, t0 + 1.7)) * (1 - ei(prog(t, out, out + 0.3)));
    const label = `부서상  ${A.win[0]} · ${A.win[1]}`, w = textW(g, label, 30, KR, 800) + 60;
    if (u > 0) { g.fillStyle = 'rgba(255,255,255,0.2)'; rr(g, -520, y - 34, w * u, 68, 34); g.fill(); }
    TX(g, t, label, -490, y + 11, { px: 30, wt: 800, al: 'left', col: WHITE, tin: t0 + 1.35, tout: out, stag: 0.02 });
    const sp = spring(t, t0 + 1.6, 2.8, 0.6, 0.8) * (1 - ei(prog(t, out, out + 0.3)));
    star4(g, -520 + w + 30, y, 26 * sp * (1 + 0.3 * hump(t, T0(i) + 2.5, 0.4)), (t - t0) * 1.6, WHITE);
  } else {
    TX(g, t, 'ndbTogether 공식 시상식 · 병원장 수여', -520, 215, { px: 22, wt: 500, al: 'left', col: PALE, tin: t0 + 1.3, tout: out, stag: 0.012 });
  }
}
function actE(t) {
  const g = X; const off = carOff(t);
  g.save(); cam(g, [960, 540, 1]);
  for (let i = 0; i < 8; i++) {
    let s;
    if (i === 0) { if (t < 37.0) s = null; else s = { cx: 960 + off, cy: 560, w: 1180, h: 560, r: 44, fill: NG }; }
    else if (i === 7) { const c = card7(t); s = { ...c, cx: 960 + 7 * 1300 + off + 1300 * (1 - spring(t, 36.3, 1.6, 0.85, 1.2)) }; }
    else s = { cx: 960 + i * 1300 + off + 1300 * (1 - spring(t, 36.3, 1.6, 0.85, 1.2)), cy: 560, w: 1180, h: 560, r: 44, fill: NDB[i % 3] };
    if (i === 0 && t < 37.0) s = { ...tileCD(t, 0), cx: tileCD(t, 0).cx + off };
    if (!s || s.cx + s.w / 2 < -40 || s.cx - s.w / 2 > 1960) continue;
    const bump = 1 + 0.025 * hump(t, T0(i) + 2.0, 0.4) + 0.02 * hump(t, T0(i) + 2.5, 0.4) + (i < 7 ? 0.04 * eio(prog(t, T0(i) + 0.4, T0(i) + 2.95)) : 0.04 * (eio(prog(t, 58.4, 60.0)) - eio(prog(t, 60.0, 60.95))));
    g.save(); g.translate(s.cx, s.cy); g.scale(bump, bump);
    box(g, { ...s, cx: 0, cy: 0 });
    if (t < 61.0) { g.save(); rrc(g, 0, 0, s.w, s.h, s.r); g.clip(); monthContent(g, t, i, s.fill); g.restore(); }
    g.restore();
  }
  // header
  TX(g, t, '2026 NDB PHILOSOPHY CALENDAR', 960, 150, { px: 22, fam: GE, wt: 600, ls: 8, col: MUTE, tin: 36.2, tout: 60.6, stag: 0.012 });
  TX(g, t, '매달 하나의 미션, 매달 하나의 상', 960, 218, { px: 44, wt: 900, tin: 36.4, tout: 60.65, stag: 0.02 });
  // month strip
  const tr = eo(prog(t, 36.5, 37.2)) * (1 - ei(prog(t, 60.5, 60.9)));
  if (tr > 0) {
    g.fillStyle = '#DDD8CE'; g.fillRect(DXSTRIP(0), 928, (DXSTRIP(7) - DXSTRIP(0)) * tr, 4);
    const px = springTo(t, DXSTRIP(0), [1, 2, 3, 4, 5, 6, 7].map(i => [T0(i), DXSTRIP(i), 1.7, 0.82, 1.1]));
    g.fillStyle = INK; g.fillRect(DXSTRIP(0), 928, (px - DXSTRIP(0)) * tr, 4);
    for (let i = 0; i < 8; i++) {
      const on = spring(t, i === 0 ? 37.0 : T0(i) + 0.3, 2.8, 0.7, 0.7), ap = spring(t, 36.6 + i * 0.06, 2.6, 0.7, 0.8) * (1 - ei(prog(t, 60.5 + i * 0.02, 60.8 + i * 0.02)));
      circle(g, DXSTRIP(i), 930, (7 + 6 * on) * ap, mixc('#CFCAC0', NDB[i % 3], on));
      TX(g, t, `${5 + i}월`, DXSTRIP(i), 978, { px: 20, wt: 700, col: mixc(MUTE, INK, on), tin: 36.7 + i * 0.06, tout: 60.5 });
    }
  }
  g.restore();
}

/* ================================================================ F  REWARDS  61–73 */
function actF(t) {
  const g = X; g.save(); cam(g, [960, 540, 1 + 0.035 * (eio(prog(t, 62.0, 65.3)) + eio(prog(t, 65.6, 68.8)) + eio(prog(t, 69.2, 72.4)) - eio(prog(t, 65.3, 65.6)) - eio(prog(t, 68.8, 69.2)))]);
  const c6x = 960 - 1300 - 1400 * spring(t, 61.0, 1.8, 0.85, 1.0); if (c6x > -700) box(g, { cx: c6x, cy: 560, w: 1180, h: 560, r: 44, fill: NDB[6 % 3] });
  const cs = { ...card7(t), cx: 960 + 7 * 1300 + carOff(t) };
  if (t < 72.6) { g.save(); g.shadowColor = `rgba(20,24,34,${0.09 * spring(t, 61.0, 1.9, 0.82, 1.2)})`; g.shadowBlur = 60; g.shadowOffsetY = 24; box(g, cs); g.restore(); }
  else flood(g, cs, ei(prog(t, 72.6, 73.0)), INK);
  TX(g, t, '2026 REGISTRY', 960, 190, { px: 22, fam: GE, wt: 600, ls: 8, col: MUTE, tin: 61.4, tout: 72.3, stag: 0.015 });
  TX(g, t, '공식 포상 내역', 960, 256, { px: 54, wt: 900, tin: 61.6, tout: 72.35, stag: 0.04 });
  const L = 410, Tp = 290;
  const nb = spring(t, 61.8, 2.4, 0.7, 0.9) * (1 - ei(prog(t, 72.2, 72.5)));
  const nbc = springState(t, [[0, { c: NG }], [65.5, { c: DB }], [69.0, { c: BO }]], 2.6, 0.85, 0.6).c;
  circle(g, L + 92, Tp + 86, 38 * nb, nbc);
  [['01', 61.9, 65.2], ['02', 65.6, 68.8], ['03', 69.1, 72.3]].forEach(([s, a, b]) => TX(g, t, s, L + 92, Tp + 97, { px: 30, fam: AR, wt: 800, col: WHITE, tin: a, tout: b, stag: 0.04 }));
  TX(g, t, '상금 지원', L + 150, Tp + 99, { px: 34, wt: 700, al: 'left', tin: 62.0, tout: 65.2, stag: 0.03 });
  TX(g, t, '최우수 명예 배지', L + 150, Tp + 99, { px: 34, wt: 700, al: 'left', tin: 65.7, tout: 68.8, stag: 0.03 });
  TX(g, t, '특별상 · AI 선도 혁신상', L + 150, Tp + 99, { px: 34, wt: 700, al: 'left', col: WHITE, tin: 69.2, tout: 72.3, stag: 0.03 });
  // 01 counter
  if (t > 62.2 && t < 65.7) {
    const v = Math.round(200000 * eio(prog(t, 62.6, 63.8)) / 100) * 100, str = v.toLocaleString('en-US');
    const wN = textW(g, '200,000', 150, AR, 800, 'expanded'), wW = textW(g, '원', 84, KR, 900), x0 = 960 - (wN + 18 + wW) / 2, bs = 1 + 0.06 * hump(t, 63.8, 0.4);
    g.save(); g.translate(960, 610); g.scale(bs, bs); g.translate(-960, -610);
    TX(g, t, str, x0 + wN, 660, { px: 150, fam: AR, wt: 800, st: 'expanded', al: 'right', tin: 62.3, tout: 65.2, stag: 0 });
    TX(g, t, '원', x0 + wN + 18, 660, { px: 84, wt: 900, al: 'left', tin: 62.4, tout: 65.22 }); g.restore();
    const u = eo(prog(t, 63.8, 64.3)), uo = ei(prog(t, 65.1, 65.4)), UW = wN + 18 + wW;
    if (u > uo) { const xa = x0 + uo * UW, xb = x0 + u * UW; for (let k = 0; k < 3; k++) { const s0 = Math.max(xa, x0 + k * UW / 3), s1 = Math.min(xb, x0 + (k + 1) * UW / 3); if (s1 <= s0) continue;
      const hh = 10 + 8 * hump(t, 64.2 + k * 0.25, 0.4); g.fillStyle = mixc(NG, NDB[k], spring(t, 64.2 + k * 0.25, 3, 0.85, 0.4)); rr(g, s0 + (k ? 3 : 0), 699 - hh / 2, s1 - s0 - (k ? 3 : 0), hh, 5); g.fill(); } }
    TX(g, t, 'ndbTogether 회의 지정일, 병원장 주관 공식 시상식에서 수여', 960, 800, { px: 30, wt: 500, col: '#5E636D', tin: 64.0, tout: 65.2, stag: 0.01 });
  }
  // 02 badge
  if (t > 65.7 && t < 69.0) {
    const bx = 760, by = 625, sc = spring(t, 65.8, 2.2, 0.68, 1.0) * (1 - ei(prog(t, 68.6, 68.9)));
    const rot = 0.06 * (t - 65.8) + 0.14 * hump(t, 68.0, 0.5);
    g.save(); g.translate(bx, by); g.scale(sc, sc); g.rotate(rot);
    const drop = spring(t, 66.3, 2.2, 0.7, 1.0);
    [[-1, DB], [1, BO]].forEach(([sd, c]) => { if (drop <= 0) return; g.save(); g.rotate(sd * 0.32); g.fillStyle = c; g.beginPath(); const L2 = 80 + 150 * drop; g.moveTo(-34, 60); g.lineTo(34, 60); g.lineTo(34, L2); g.lineTo(0, L2 - 30); g.lineTo(-34, L2); g.closePath(); g.fill(); g.restore(); });
    g.beginPath(); for (let k = 0; k <= 48; k++) { const a = k * TAU / 48, r = 150 * (k % 2 ? 0.94 : 1); k ? g.lineTo(r * Math.cos(a), r * Math.sin(a)) : g.moveTo(r, 0); } g.closePath(); g.fillStyle = INK; g.fill();
    for (let k = 0; k < 3; k++) { const p = eo(prog(t, 66.1 + k * 0.2, 66.55 + k * 0.2)); if (p <= 0) continue; const a0 = -PI / 2 + k * TAU / 3 + 0.07;
      g.beginPath(); g.arc(0, 0, 114, a0, a0 + (TAU / 3 - 0.14) * p); g.strokeStyle = NDB[k]; g.lineWidth = 14; g.lineCap = 'round'; g.stroke(); g.lineCap = 'butt'; }
    g.rotate(-rot);
    TX(g, t, 'ndb', 0, 22, { px: 70, fam: AR, wt: 800, col: WHITE, tin: 66.4, tout: 68.5, stag: 0.05 });
    TX(g, t, 'BEST 2026', 0, 62, { px: 16, fam: GE, wt: 600, ls: 4, col: '#9AA0AB', tin: 66.6, tout: 68.5, stag: 0.012 });
    const sh = prog(t, 67.3, 68.0); if (sh > 0 && sh < 1) { g.save(); g.beginPath(); g.arc(0, 0, 150, 0, TAU); g.clip(); g.rotate(0.5); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(lerp(-260, 260, eio(sh)) - 26, -300, 52, 600); g.restore(); }
    g.restore();
    TX(g, t, '유니폼 전용 프리미엄 배지', 990, 600, { px: 46, wt: 900, al: 'left', tin: 66.6, tout: 68.8, stag: 0.03 });
    TX(g, t, '사내 평판을 나타내는 명예의 상징', 990, 662, { px: 30, wt: 500, al: 'left', col: '#5E636D', tin: 66.9, tout: 68.8, stag: 0.02 });
  }
  // 03 AI
  if (t > 69.2 && t < 72.7) {
    const c3 = spring(t, 69.4, 2.4, 0.7, 0.9) * (1 - ei(prog(t, 72.2, 72.5)));
    const chip = { cx: 650, cy: 610, w: 220 * c3, h: 220 * c3, r: 54 * c3 }; box(g, chip, BO);
    g.save(); rrc(g, chip.cx, chip.cy, chip.w, chip.h, chip.r); g.clip();
    TX(g, t, 'AI', 650, 650, { px: 108, fam: AR, wt: 800, st: 'expanded', col: WHITE, tin: 69.55, tout: 72.2, stag: 0.06 }); g.restore();
    star4(g, 650 + 96 * c3, 610 - 96 * c3, 30 * spring(t, 69.9, 2.6, 0.6, 0.9) * c3, (t - 69.9) * 1.2, WHITE);
    TX(g, t, '업무에 언어모델·자동화를 접목해', 850, 560, { px: 36, wt: 700, al: 'left', col: WHITE, tin: 69.7, tout: 72.2, stag: 0.015 });
    const l2 = '부서 업무 시간을 크게 줄인 ‘스마트 리더’', q = l2.indexOf('‘');
    TX(g, t, l2, 850, 612, { px: 36, wt: 700, al: 'left', col: WHITE, tin: 69.9, tout: 72.22, stag: 0.015, colFn: i => i >= q ? BO : WHITE });
    const SEG = [[0.4, '업무 지능화 40%'], [0.3, '팀워크·전파 30%'], [0.3, '데이터 활용 30%']]; let x = 850; const TW = 620;
    SEG.forEach(([f, lab], k) => {
      const w = TW * f - 8, u = eo(prog(t, 70.4 + k * 0.2, 70.85 + k * 0.2)) * (1 - ei(prog(t, 72.1 + k * 0.04, 72.4 + k * 0.04)));
      const bh = 18 + 10 * hump(t, 71.5 + k * 0.12, 0.4) + 10 * hump(t, 72.0 + k * 0.08, 0.35);
      if (u > 0) { g.fillStyle = NDB[k]; rr(g, x, 699 - bh / 2, w * u, bh, 9); g.fill(); }
      TX(g, t, lab, x, 742, { px: 19, wt: 600, al: 'left', col: '#C9CDD4', tin: 70.5 + k * 0.2, tout: 72.2, stag: 0.01 });
      x += TW * f;
    });
    TX(g, t, 'AI 선도 혁신상 평가 지표', 850, 800, { px: 20, wt: 500, al: 'left', col: '#7E8490', tin: 71.0, tout: 72.2, stag: 0.01 });
  }
  g.restore();
}

/* ================================================================ G  HOW IT WORKS  73–78 (ink) */
const STEPS = [['추천', '누구나 우수직원·우수부서 추천', '구체적 사유와 함께 접수'], ['심사', '선정위원 8인 경영회의', '과반수 결의로 수상자 확정'], ['시상', 'ndbTogether 공식 시상식', '상금 · 명예 배지 수여']];
const SX = [560, 960, 1360];
function actG(t) {
  const g = X; g.save(); cam(g, [960, 540, 1 + 0.04 * eio(prog(t, 73.0, 77.6))]);
  TX(g, t, 'HOW IT WORKS', 960, 230, { px: 22, fam: GE, wt: 600, ls: 8, col: '#7E8490', tin: 73.1, tout: 77.6, stag: 0.012 });
  TX(g, t, '추천에서 시상까지', 960, 300, { px: 56, wt: 900, col: WHITE, tin: 73.2, tout: 77.65, stag: 0.04 });
  for (let k = 0; k < 2; k++) {
    const u = eo(prog(t, 73.7 + k * 0.5, 74.2 + k * 0.5)), uo = ei(prog(t, 77.5, 77.8)); const a = SX[k] + 94, b = SX[k + 1] - 94;
    if (u > uo) { g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(lerp(a, b, uo), 518, (b - a) * (u - uo), 4); }
  }
  const pp = eio(prog(t, 76.0, 77.2)); if (t > 76.0 && t < 77.3) circle(g, lerp(SX[0], SX[2], pp), 520, 10, WHITE);
  STEPS.forEach(([ti, l1, l2], k) => {
    const a = 73.4 + k * 0.5, s = spring(t, a, 2.4, 0.7, 0.9) * (1 - ei(prog(t, 77.6 + k * 0.05, 77.95 + k * 0.05)));
    const bm = 1 + 0.12 * hump(t, 76.0 + k * 0.6, 0.4) + 0.06 * hump(t, 75.0 + k * 0.1, 0.4);
    circle(g, SX[k], 520, 74 * s * bm, NDB[k]);
    if (s > 0.05) { g.save(); g.beginPath(); g.arc(SX[k], 520, 74 * s * bm, 0, TAU); g.clip(); TX(g, t, String(k + 1), SX[k], 548, { px: 80, fam: AR, wt: 800, col: WHITE, tin: a + 0.1, tout: 77.5 }); g.restore(); }
    TX(g, t, ti, SX[k], 668, { px: 44, wt: 900, col: WHITE, tin: a + 0.2, tout: 77.5, stag: 0.04 });
    TX(g, t, l1, SX[k], 718, { px: 24, wt: 500, col: '#C3C7CF', tin: a + 0.35, tout: 77.52, stag: 0.012 });
    TX(g, t, l2, SX[k], 754, { px: 24, wt: 500, col: '#8E939D', tin: a + 0.45, tout: 77.54, stag: 0.012 });
  });
  g.restore();
}

/* ================================================================ H  FINALE  78–90 (ink) */
function actH(t) {
  const g = X;
  const c = t < 85.28 ? [960, 560, 1 + 0.1 * eio(prog(t, 78.0, 85.2))] : [960, 620, 1 + 0.07 * eio(prog(t, 85.3, 90.0))];
  g.save(); cam(g, c);
  TX(g, t, '철학은 실천될 때 문화가 됩니다.', 960, 575, { px: 80, wt: 900, col: WHITE, tin: 78.15, tout: 80.55, stag: 0.035, dyFn: (i, t) => -12 * hump(t, 79.5 + i * 0.03, 0.4) });
  for (let k = 0; k < 3; k++) { const sw = 180, u = eo(prog(t, 78.9 + k * 0.12, 79.35 + k * 0.12)), uo = ei(prog(t, 80.45 + k * 0.05, 80.75 + k * 0.05)); if (u > uo) { g.fillStyle = NDB[k]; rr(g, 960 - 282 + k * (sw + 12) + uo * sw, 625, (u - uo) * sw, 8, 4); g.fill(); } }
  // year roll 2026 -> 2027
  TX(g, t, 'NEXT SEASON', 960, 300, { px: 22, fam: GE, wt: 600, ls: 8, col: '#7E8490', tin: 82.3, tout: 84.7, stag: 0.012 });
  const yw = textW(g, '2026', 260, AR, 800, 'expanded'), w3 = textW(g, '202', 260, AR, 800, 'expanded'), x0 = 960 - yw / 2;
  const ybm = 1 + 0.05 * hump(t, 82.0, 0.45);
  g.save(); g.translate(960, 520); g.scale(ybm, ybm); g.translate(-960, -520);
  TX(g, t, '202', x0, 600, { px: 260, fam: AR, wt: 800, st: 'expanded', al: 'left', col: WHITE, tin: 81.0, tout: 84.7, stag: 0.06 });
  TX(g, t, '6', x0 + w3, 600, { px: 260, fam: AR, wt: 800, st: 'expanded', al: 'left', col: WHITE, tin: 81.18, tout: 81.85 });
  TX(g, t, '7', x0 + w3, 600, { px: 260, fam: AR, wt: 800, st: 'expanded', al: 'left', col: BO, tin: 81.95, tout: 84.75, dur: 0.5 });
  g.restore();
  const L = '2027년에도 계속됩니다';
  TX(g, t, L, 960, 760, { px: 64, wt: 900, col: WHITE, tin: 82.5, tout: 84.7, stag: 0.035, colFn: i => i < 4 ? BO : WHITE });
  // end card
  [0, 1, 2].forEach(k => {
    const gr = spring(t, 85.3 + k * 0.15, 2.3, 0.74, 1.0), bm = 1 + 0.07 * hump(t, 88.5 + k * 0.1, 0.4) + 0.07 * hump(t, 89.2 + k * 0.1, 0.4);
    const w = 170 * gr * bm, s = { cx: TILE_X[k], cy: 420, w, h: w, r: 44 * gr * bm }; if (w > 0.5) box(g, s, NDB[k]);
    const p = prog(t, 85.3 + k * 0.15, 86.1 + k * 0.15); if (p > 0 && p < 1) ring(g, TILE_X[k], 420, 40 + eo(p) * 200, 4 * (1 - p) + 1, NDB[k], 0.7 * (1 - p));
    tileLetter(g, t, 'ndb'[k], s, 85.6 + k * 0.15, 99);
  });
  TX(g, t, 'EXCELLENCE AWARDS', 960, 640, { px: 50, fam: AR, wt: 800, st: 'expanded', ls: 6, col: WHITE, tin: 86.1, stag: 0.015 });
  TX(g, t, '남양주백병원 우수직원 · 우수부서 시상', 960, 700, { px: 32, wt: 700, col: '#A3A8B2', tin: 86.4, stag: 0.025 });
  for (let k = 0; k < 3; k++) { const u = eo(prog(t, 86.8 + k * 0.12, 87.3 + k * 0.12)); if (u > 0) { g.fillStyle = NDB[k]; rr(g, 960 - 210 + k * 144, 740, 132 * u, 8, 4); g.fill(); } }
  TX(g, t, 'New, Different and Much Better', 960, 800, { px: 24, fam: GE, wt: 600, ls: 3, col: '#7E8490', tin: 87.1, stag: 0.012 });
  const pl = spring(t, 87.5, 2.4, 0.72, 0.9); if (pl > 0) box(g, { cx: 960, cy: 880, w: 460 * pl, h: 58 * pl, r: 29 * pl }, BO);
  TX(g, t, 'TO BE CONTINUED · 2027', 960, 888, { px: 20, fam: GE, wt: 600, ls: 6, col: WHITE, tin: 87.7, stag: 0.012 });
  g.restore();
}

/* ---------------------------------------------------------------- main */
let actCDcards = false;
async function setup() { }
function draw(t) {
  X.fillStyle = bgAt(t); X.fillRect(0, 0, W, H);
  if (t < 10.0) actA(t);
  else if (t < 20.0) actB(t);
  else if (t < 36.0) actCD(t, 0);
  else if (t < 61.0) { if (t < 37.5) actCD(t, 0); actE(t); }
  else if (t < 73.0) actF(t);
  else if (t < 78.0) actG(t);
  else actH(t);
}
