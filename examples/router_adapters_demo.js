/* Router adapters demo — 5 s sample: real rigid-body dominoes (R7 Rapier bake) + pixel effects (R3 pixelfx sheets)
   on the beat grid (R4). Every pixel is still a pure function of t: the physics and the sprites are baked data.

   Build (from the skill root):
     node scripts/physics_bake.mjs examples/router_adapters_world.json phys.json
     python scripts/pixelfx_sheet.py bake fire/torch --out fx_torch.json
     python scripts/pixelfx_sheet.py bake explosions/big-explosion --out fx_boom.json
     python scripts/build.py examples/router_adapters_demo.js demo.html --data PHYS=phys.json --data FX_TORCH=fx_torch.json --data FX_BOOM=fx_boom.json

   Beat sync with physics: bake once, read PHYS.hits, then move the KICK so the hero contact lands on a beat and
   bake again (here: first contact was 0.62 s after the kick, so the kick sits at beat 2 - 0.62 s). */
const CONFIG = { w: 1280, h: 720, dur: 5, bpm: 120, offset: 0, loop: false, bg: '#0B1020', fonts: ['600 24px Geist', '700 44px Geist'] };
const K = 130, GY = 590, OX = 640 - 1.65 * K;            // px per metre, ground line, world x=0 on screen
const COL = ['#2E9E5B', '#2F6FDE', '#F28C28'];            // green / blue / orange
const sx = x => OX + x * K, sy = y => GY - y * K;
let TORCH, BOOM, N = 0, T_LAST = 3;

async function setup() {
  TORCH = await fxSheet(FX_TORCH); BOOM = await fxSheet(FX_BOOM);
  while (PHYS.index['d' + N] !== undefined) N++;
  T_LAST = PHYS.hits[PHYS.hits.length - 1].t;             // last domino's first contact = the hero hit
}

function draw(t) {
  X.fillStyle = CONFIG.bg; X.fillRect(0, 0, W, H);
  // camera: one eased push toward the far end of the chain, zero velocity at both ends
  const u = eio(prog(t, beat(2), beat(7))), zoom = lerp(1, 1.12, u), cx = lerp(640, 720, u);
  X.save(); X.translate(W / 2, H / 2); X.scale(zoom, zoom); X.translate(-cx, -H / 2 - 40 * u);

  // ground grows in from the centre (nothing appears in one frame)
  const g0 = spring(t, 0, 2.4, 0.85, 0.5);
  X.strokeStyle = '#2A3352'; X.lineWidth = 3; X.beginPath(); X.moveTo(640 - 900 * g0, GY); X.lineTo(640 + 900 * g0, GY); X.stroke();

  // torches (pixelfx loop) at both ends of the run, stepped at the sheet's own 30 fps
  const tw = spring(t, beat(0.5), 2.6, 0.8, 0.5);
  if (tw > 0.01) for (const x of [-2.75, 6.05]) { X.save(); X.globalAlpha = clamp(tw); fxFrame(X, FX_TORCH, TORCH, t, sx(x), GY, 3 * tw); X.restore(); }

  // dominoes: baked rigid bodies. Each one rises in on its own stagger, then physics owns it.
  for (let i = 0; i < N; i++) {
    const b = physAt(PHYS, 'd' + i, t), [w, h] = b.body.size, rise = spring(t, 0.04 * i, 3, 0.8, 0.45);
    const flash = physHit(PHYS, t, 0.16, 'd' + i);
    X.save(); X.translate(sx(b.x), sy(b.y)); X.rotate(-b.rz); X.scale(1, Math.max(0.001, rise));
    X.fillStyle = mixc(COL[i % 3], '#FFFFFF', 0.75 * flash);
    rr(X, -w * K / 2, -h * K / 2, w * K, h * K, 5); X.fill(); X.restore();
  }
  // ball
  const ball = physAt(PHYS, 'ball', t), r = ball.body.radius * K, pop = spring(t, beat(0.25), 3, 0.7, 0.4);
  X.fillStyle = '#F4F1EA'; X.beginPath(); X.arc(sx(ball.x), sy(ball.y), Math.max(0, r * pop), 0, TAU); X.fill();

  // hero hit: one-shot pixel explosion where the last domino lands, started exactly at the measured contact
  if (t >= T_LAST) { const last = physAt(PHYS, 'd' + (N - 1), T_LAST); fxFrame(X, FX_BOOM, BOOM, t - T_LAST, sx(last.x) + 40, GY, 2); }
  X.restore();

  // label: its own enter timing, outside the camera
  const a = spring(t, beat(1), 2.6, 0.82, 0.5);
  X.save(); X.globalAlpha = clamp(a); X.fillStyle = '#F4F1EA'; font(X, 44, 'Geist', 700); X.textBaseline = 'top';
  X.fillText('Real physics, baked.', 64, 56 + 18 * (1 - a));
  X.fillStyle = '#8FA0C8'; font(X, 24, 'Geist', 600); X.fillText('Rapier + pixelfx on the beat grid', 66, 112 + 18 * (1 - a)); X.restore();
}
