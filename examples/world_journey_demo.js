/* World journey demo — 6 tones, one take, an anchored walker, stems-driven neon section.
   Build:  python scripts/build.py examples/world_journey_demo.js film.html --lib three --data STEMS=stems.json
   (STEMS is optional: without it the neon world still runs, just without the per-instrument hits.)
   Worlds (2.5 s each, 120 BPM => 5 beats): hand-drawn -> blueprint -> pixel -> chrome 3D (on the drop)
   -> dark neon (audio-reactive) -> ink wash. Every morph is a clip that GROWS — no crossfades. */
const CONFIG = { w: 1280, h: 720, dur: 15, bpm: 120, offset: 0, loop: false, bg: '#000' };
const HZ = 720 * 0.70, SPEED = 230;                     // horizon/ground line, ground scroll px/s
const WT = [0, 2.5, 5, 7.5, 10, 12.5];                  // world starts (the 3D reveal lands on the drop at 7.5)

/* ---------- character: original "pebble" walker, costume per world ---------- */
function drawWalker(g, t, k, pop) {
  const p = walkCycle(t, 1.9), x = W / 2, y = HZ + p.bob * 6, s = 1 + .14 * pop;   // pop = costume-change squash
  const body = (q, fill, line, lw) => {
    q.save(); q.translate(x, y); q.scale(s * (1 + .04 * pop), s * (1 - .08 * pop));
    q.lineCap = 'round'; q.lineWidth = lw; q.strokeStyle = line;
    for (const [a, dx] of [[p.legL, -14], [p.legR, 14]]) { q.beginPath(); q.moveTo(dx, -40); q.lineTo(dx + Math.sin(a) * 34, -40 + Math.cos(a) * 38); q.stroke(); }
    q.fillStyle = fill; q.beginPath(); q.ellipse(0, -92, 46, 58, 0, 0, TAU); q.fill(); if (lw) q.stroke();
    for (const [a, dx] of [[p.armL, -44], [p.armR, 44]]) { q.beginPath(); q.moveTo(dx, -96); q.lineTo(dx + Math.sin(a) * 26 * Math.sign(dx), -96 + Math.cos(a) * 34); q.stroke(); }
    q.fillStyle = line; for (const ex of [-14, 12]) { q.beginPath(); q.arc(ex + 8, -108, 4.5, 0, TAU); q.fill(); }
    q.restore();
  };
  if (k === 0) {                                         // hand-drawn: crayon outline that boils at 8 fps
    body(X, '#F2B35B', 'rgba(0,0,0,0)', 0);
    const b = boil(t), pts = [];
    for (const [a, dx] of [[p.legL, -14], [p.legR, 14]]) crayon(X, [[x + dx * s, y - 40 * s], [x + (dx + Math.sin(a) * 34) * s, y + (-40 + Math.cos(a) * 38) * s]], '#3B2A1E', 6, b + dx);
    for (const [a, dx] of [[p.armL, -44], [p.armR, 44]]) crayon(X, [[x + dx * s, y - 96 * s], [x + (dx + Math.sin(a) * 26 * Math.sign(dx)) * s, y + (-96 + Math.cos(a) * 34) * s]], '#3B2A1E', 5, b + dx + 3); for (let i = 0; i <= 36; i++) { const a = i / 36 * TAU; pts.push([x + Math.cos(a) * 46 * s, y - 92 * s + Math.sin(a) * 58 * s]); }
    crayon(X, pts, '#3B2A1E', 5, b, { closed: true });
    crayon(X, [[x - 40, y - 74], [x, y - 66], [x + 42, y - 76]], '#C8402F', 9, b + 5);   // scarf
  } else if (k === 1) {                                  // blueprint: white line drawing + dimension tick
    body(X, 'rgba(255,255,255,.06)', '#EAF2FF', 3);
    X.save(); X.strokeStyle = 'rgba(234,242,255,.7)'; X.lineWidth = 1.5; X.setLineDash([6, 5]);
    X.beginPath(); X.moveTo(x + 70, y - 150); X.lineTo(x + 70, y); X.stroke(); X.setLineDash([]);
    X.fillStyle = '#EAF2FF'; X.font = '600 14px monospace'; X.fillText('H 150', x + 78, y - 70); X.restore();
  } else if (k === 2) {                                  // pixel: draw small, scale up nearest, step 12 fps
    const c = mk(Math.ceil(W / 6), Math.ceil(H / 6)), q = c.getContext('2d'); q.scale(1 / 6, 1 / 6);
    const keep = X; const pose = walkCycle(stepT(t, 8), 1.9);
    q.translate(x, HZ); q.fillStyle = '#E8513A'; q.fillRect(-40, -150, 80, 110); q.fillStyle = '#2A1E5C';
    q.fillRect(-40 + Math.round(pose.legL * 3) * 6, -42, 24, 42); q.fillRect(16 + Math.round(pose.legR * 3) * 6, -42, 24, 42);
    q.fillStyle = '#fff'; q.fillRect(-12, -128, 12, 12); q.fillRect(12, -128, 12, 12);
    keep.save(); keep.imageSmoothingEnabled = false; keep.drawImage(c, 0, 0, c.width * 6, c.height * 6); keep.restore();
  } else if (k === 3) {                                  // chrome: glossy gradient + rim highlight
    const gr = X.createLinearGradient(-50, -150, 50, -30);   // body() draws in walker-local coords
    gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(.35, '#8C96A8'); gr.addColorStop(.55, '#1C2230'); gr.addColorStop(.7, '#C9D3E6'); gr.addColorStop(1, '#5A6478');
    body(X, gr, '#C9D3E6', 6);
  } else if (k === 4) {                                  // neon outline (snare flashes it)
    const hit = stemHit('snare', t, .15, .035);
    neon(X, q => { q.ellipse(x, y - 92, 46, 58, 0, 0, TAU); }, '#FF3DCB', 3, 16, .8 + .6 * hit);
    const pp = walkCycle(t, 1.9);
    neon(X, q => { for (const [a, dx] of [[pp.legL, -14], [pp.legR, 14]]) { q.moveTo(x + dx, y - 40); q.lineTo(x + dx + Math.sin(a) * 34, y - 40 + Math.cos(a) * 38); } }, '#3DE8FF', 3, 12);
  } else {                                               // ink: solid ink body, brush legs
    body(X, '#16161A', '#16161A', 7);
    X.save(); X.fillStyle = '#B3261E'; X.fillRect(x + 30, y - 40, 14, 14); X.restore();   // tiny red seal accent
  }
}

/* ---------- worlds ---------- */
function handDrawn(g, t) {
  g.fillStyle = '#F6F0E3'; g.fillRect(0, 0, W, H); const b = boil(t);
  for (let L = 0; L < 2; L++) {                          // far hills (slow), near hills
    const off = parallax(t, SPEED, .2 + .3 * L), pts = [];
    for (let x = -40; x <= W + 40; x += 40) pts.push([x, HZ - 80 + L * 40 - 60 * noise1((x - off) / 300 + L * 10, 3)]);
    crayonFill(g, [...pts, [W + 40, H], [-40, H]], L ? '#8DBF6A' : '#B9D7A0', 11 + L, { gap: 8 });
    crayon(g, pts, '#3B5B2A', 4, b + L * 13);
  }
  crayon(g, [[-20, HZ], [W + 20, HZ]], '#3B2A1E', 5, b + 40);
  const off = parallax(t, SPEED, 1);                      // flowers bloom inside-out, staggered, as they enter
  for (let i = 0; i < 14; i++) {
    const fx = 160 + i * 230 + off; if (fx < -80 || fx > W + 80) continue;
    const tIn = (160 + i * 230 - W * .95) / SPEED;      // time this flower crosses 95 % of the frame
    crayon(g, [[fx, HZ], [fx + 4, HZ - 70]], '#3B5B2A', 4, b + i);
    for (let p = 0; p < 6; p++) {
      const u = spring(t, tIn + p * .07, 2.4, .7, .8), a = p / 6 * TAU + i;
      if (u <= 0) continue; const r = 22 * u;
      g.save(); g.translate(fx + 4 + Math.cos(a) * r * .8, HZ - 72 + Math.sin(a) * r * .8); g.rotate(a);
      g.fillStyle = ['#E86A5C', '#F2B35B', '#B784D9'][i % 3]; g.globalAlpha = .85; g.beginPath(); g.ellipse(0, 0, 14 * u, 8 * u, 0, 0, TAU); g.fill(); g.restore();
    }
  }
  paperGrain(g, 3, .12);
}
function blueprint(g, t) {
  g.fillStyle = '#123A6B'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(234,242,255,.08)'; g.lineWidth = 1; const go = parallax(t, SPEED, 1) % 40;
  for (let x = go; x < W; x += 40) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0; y < H; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  g.strokeStyle = '#EAF2FF'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, HZ); g.lineTo(W, HZ); g.stroke();
  const off = parallax(t, SPEED, 1);
  for (let i = 0; i < 10; i++) {                          // pencil outline -> dimension line -> parts settle
    const bx = 120 + i * 340 + off; if (bx < -260 || bx > W + 60) continue;
    const tIn = (120 + i * 340 - W * .9) / SPEED + 2.5, w = 180, h = 120 + (i % 3) * 30;
    const u1 = eio(prog(t, tIn, tIn + .5)), u2 = eo(prog(t, tIn + .35, tIn + .65));
    g.save(); g.strokeStyle = 'rgba(234,242,255,.55)'; g.lineWidth = 1.5; g.setLineDash([2 * (w + h) * u1, 4000]);
    g.strokeRect(bx, HZ - h, w, h); g.setLineDash([]);
    g.globalAlpha = u2; g.beginPath(); g.moveTo(bx, HZ + 26); g.lineTo(bx + w, HZ + 26); g.moveTo(bx, HZ + 18); g.lineTo(bx, HZ + 34); g.moveTo(bx + w, HZ + 18); g.lineTo(bx + w, HZ + 34); g.stroke();
    g.fillStyle = '#EAF2FF'; g.font = '500 13px monospace'; g.fillText(`${w * 10} mm`, bx + w / 2 - 28, HZ + 48); g.restore();
    const drop = spring(t, tIn + .6, 2.6, .75, .7);         // roof part lands on a spring
    g.save(); g.strokeStyle = '#EAF2FF'; g.lineWidth = 2.5; g.globalAlpha = clamp(drop * 3);
    g.beginPath(); g.moveTo(bx - 10, HZ - h - (1 - drop) * 140); g.lineTo(bx + w / 2, HZ - h - 70 - (1 - drop) * 140); g.lineTo(bx + w + 10, HZ - h - (1 - drop) * 140); g.stroke(); g.restore();
  }
}
function pixel(g, t) {
  const ts = stepT(t, 12);                                // game-like stepping
  g.fillStyle = '#5C94FC'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#FFFFFF'; for (let i = 0; i < 6; i++) { const cx = ((i * 300 + parallax(ts, SPEED, .2)) % (W + 300) + W + 300) % (W + 300) - 150; g.fillRect(cx, 90 + (i % 3) * 50, 120, 36); g.fillRect(cx + 24, 66 + (i % 3) * 50, 60, 30); }
  const off = parallax(ts, SPEED, 1);
  for (let x = ((off % 48) + 48) % 48 - 48; x < W; x += 48) { g.fillStyle = '#C84C0C'; g.fillRect(x, HZ, 46, 46); g.fillRect(x, HZ + 48, 46, 46); g.fillStyle = '#FCBC88'; g.fillRect(x + 4, HZ + 4, 38, 4); }
  for (let i = 0; i < 12; i++) { const cx = 300 + i * 260 + off; if (cx < -40 || cx > W + 40) continue;
    const bob = Math.round(Math.sin(ts * 6 + i) * 2) * 6; g.fillStyle = '#FCD000'; g.fillRect(cx, HZ - 140 + bob, 30, 42); g.fillStyle = '#FFF4A0'; g.fillRect(cx + 6, HZ - 134 + bob, 6, 30); }
  pixelPass(g, 6);
}
let GL = null;
function chrome(g, t) {
  const { r, scene, cam, objs } = GL; const off = parallax(t, SPEED, 1) / 140;     // world units
  objs.forEach((o, i) => { o.position.x = o.userData.x0 + off; o.rotation.y = t * .35 + i; o.rotation.x = t * .2 + i * .5; });
  cam.position.set(Math.sin(t * .15) * .6, 1.4, 9 - (t - 7.5) * .25); cam.lookAt(0, .8, 0);    // slow, never hurried
  g.fillStyle = '#0B0D14'; g.fillRect(0, 0, W, H); drawGL(g, r, scene, cam);
}
function darkNeon(g, t) {
  g.fillStyle = '#05040B'; g.fillRect(0, 0, W, H);
  const kick = stemHit('kick', t, .16), bass = stemEnv('bass', t), hats = 'hats';
  const hz = HZ + Math.sin(t * 9) * 3 * bass;              // bass makes the ground hum
  for (let L = 0; L < 2; L++) {                           // skyline outlines, near fast / far slow (parallax)
    const off = parallax(t, SPEED, .25 + .45 * L);
    neon(g, q => { let x = ((off % 160) + 160) % 160 - 160; q.moveTo(x, hz); while (x < W + 160) { const hh = 60 + 90 * hash2(Math.floor((x - off) / 160), L, 9) + L * 40; q.lineTo(x, hz - hh); q.lineTo(x + 120, hz - hh); q.lineTo(x + 120, hz); x += 160; q.lineTo(x, hz); } },
      L ? '#3DE8FF' : '#7A5CFF', L ? 2.5 : 1.5, L ? 14 : 8, L ? .9 : .5);
  }
  const gOff = ((parallax(t, SPEED, 1) % 80) + 80) % 80;   // perspective floor grid; kick brightens it
  neon(g, q => { for (let i = -20; i <= 20; i++) { q.moveTo(W / 2 + i * 30, hz); q.lineTo(W / 2 + i * 260 + gOff * (i / 6), H); }
    for (let j = 1; j < 7; j++) { const y = hz + Math.pow(j / 7, 2) * (H - hz); q.moveTo(0, y); q.lineTo(W, y); } }, '#FF3DCB', 1.5, 10, .35 + .65 * kick);
  const s = _stem(hats);                                  // hats -> sparkles born at each onset
  if (s) for (let i = Math.max(0, _bisect(s.onsets, t) - 8); i <= _bisect(s.onsets, t); i++) {
    if (i < 0) continue; const age = t - s.onsets[i]; if (age < 0 || age > .5) continue; const r = rng(i * 7 + 1);
    const px = r() * W, py = r() * hz * .8, a = 1 - age / .5; g.save(); g.globalAlpha = a; g.fillStyle = '#fff'; g.shadowColor = '#3DE8FF'; g.shadowBlur = 12;
    g.beginPath(); g.arc(px, py, 2 + 3 * a, 0, TAU); g.fill(); g.restore(); }
  const flash = stemHit('snare', t, .09, .035);           // snare -> brief flash; 35 ms attack so it never pops in one frame
  if (flash > .05) { g.save(); g.globalAlpha = .12 * flash; g.fillStyle = '#FF3DCB'; g.fillRect(0, 0, W, H); g.restore(); }
  vignette(g, .6); scanlines(g, 3, .08);
}
function inkWash(g, t) {
  g.fillStyle = '#F3EEE2'; g.fillRect(0, 0, W, H);
  for (let L = 0; L < 3; L++) {                           // layered mountains, lighter = farther, lots of empty paper
    const off = parallax(t, SPEED, .1 + .25 * L); g.save(); g.filter = `blur(${6 - L * 2}px)`; g.fillStyle = `rgba(22,22,26,${.12 + L * .16})`;
    g.beginPath(); g.moveTo(-50, H); for (let x = -50; x <= W + 50; x += 20) g.lineTo(x, HZ - 30 - 200 * Math.pow(noise1((x - off) / (260 - L * 50) + L * 7, 5), 2.2) + L * 40); g.lineTo(W + 50, H); g.fill(); g.restore();
  }
  for (let i = 0; i < 4; i++) {                           // ink drops spread slowly, never fill the frame
    const t0 = 12.9 + i * .45, u = eo(prog(t, t0, t0 + 1.6)); if (u <= 0) continue; const r = rng(i + 30);
    g.save(); g.globalAlpha = .55 * (1 - .4 * u); g.filter = 'blur(3px)'; g.fillStyle = '#16161A';
    g.beginPath(); for (let a = 0; a <= 40; a++) { const th = a / 40 * TAU, R = 40 * u * (.8 + .4 * noise1(th * 3 + i, 2)); const px = 120 + r() * 0 + i * 300 + Math.cos(th) * R, py = 140 + i * 30 + Math.sin(th) * R; a ? g.lineTo(px, py) : g.moveTo(px, py); } g.fill(); g.restore();
  }
  g.strokeStyle = 'rgba(22,22,26,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, HZ + 2); g.lineTo(W, HZ + 2); g.stroke();
  paperGrain(g, 8, .1);
}

const WORLDS = [
  { t0: WT[0], draw: handDrawn },
  { t0: WT[1], draw: blueprint, morph: 'fold', dur: .8 },
  { t0: WT[2], draw: pixel, morph: 'pixel', dur: .7 },
  { t0: WT[3], draw: chrome, morph: 'iris', dur: .9 },      // the hero reveal: iris from the walker, on the drop
  { t0: WT[4], draw: darkNeon, morph: 'scan', dur: .6 },
  { t0: WT[5], draw: inkWash, morph: 'ink', dur: 1.2, seed: 11 },
];

async function setup() {
  const r = gl3(W, H), scene = new THREE.Scene(), env = chromeEnv(r); scene.environment = env;
  const cam = new THREE.PerspectiveCamera(38, W / H, .1, 100);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 1, roughness: .06 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: .02, transmission: 1, thickness: 1.2, ior: 1.45 });
  const objs = []; const geos = [new THREE.TorusKnotGeometry(.7, .24, 160, 24), new THREE.SphereGeometry(.8, 64, 32), new THREE.TorusGeometry(.75, .28, 48, 96)];
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(geos[i % 3], i % 4 === 1 ? glassM : mat); m.userData.x0 = -6 + i * 3.4; m.position.set(m.userData.x0, 1.2 + (i % 2) * .8, -2 - (i % 3) * 1.5); scene.add(m); objs.push(m); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshPhysicalMaterial({ color: '#10131c', metalness: .6, roughness: .25 }));
  floor.rotation.x = -PI / 2; scene.add(floor);
  scene.add(new THREE.HemisphereLight('#bcd2ff', '#100c08', .5));
  GL = { r, scene, cam, objs };
}

function draw(t) {
  const { k, u } = worldBlend(X, t, WORLDS, { cx: W / 2, cy: HZ - 92, horizon: HZ });
  // costume swaps at the middle of the morph with a squash-pop (never a cut)
  const ck = u < .5 && k > 0 ? k - 1 : k, pop = k > 0 ? Math.sin(clamp((u - .35) / .3) * PI) : 0;
  X.save(); X.globalAlpha = .25; X.fillStyle = ck === 4 ? '#FF3DCB' : '#000';      // contact shadow keeps him on the ground
  X.beginPath(); X.ellipse(W / 2, HZ + 4, 42, 7, 0, 0, TAU); X.fill(); X.restore();
  drawWalker(X, t, ck, pop);                               // pixel costume is pre-pixelated in drawWalker
}
