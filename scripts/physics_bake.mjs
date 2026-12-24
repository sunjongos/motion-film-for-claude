#!/usr/bin/env node
// physics_bake.mjs — bake a rigid-body simulation (Rapier, deterministic) into JSON the engine reads as a
// pure function of time. Real physics, zero physics at render time: seek(t) stays exact and resumable.
//
//   node physics_bake.mjs world.json phys.json [--fps 30] [--hz 240]
//   build.py scene.js film.html --data PHYS=phys.json      ->  physAt(PHYS, 'd3', t) in the scene
//
// world.json
//   { "dur": 5, "gravity": [0,-9.81,0],
//     "bodies": [
//       {"id":"ground","type":"fixed","shape":"box","size":[40,0.2,10],"pos":[0,-0.1,0],"friction":0.8},
//       {"id":"d","shape":"box","size":[0.12,1,0.5],"pos":[0,0.5,0],"repeat":{"n":14,"step":[0.5,0,0]},"friction":0.5,"restitution":0.05},
//       {"id":"ball","shape":"ball","radius":0.22,"pos":[-2,0.22,0],"vel":[0,0,0],"density":3,"restitution":0.4} ],
//     "kicks": [ {"id":"ball","t":0.5,"impulse":[2.2,0,0]} ] }       <- put the kick on a beat
//   shape: box (size = full extents) | ball (radius) | cylinder (radius, height) | capsule (radius, height)
//   type:  dynamic (default) | fixed.   rot: Euler degrees [x,y,z].   repeat makes ids d0, d1, ...
//
// phys.json
//   { fps, n, dur, bodies:[{id, shape, size|radius|height, p:[x,y,z,...], q:[x,y,z,w,...]}], index:{id:i},
//     hits:[{t, a, b}] }   hits = first contact of each pair, for SFX placed by measured event and for beat checks.
//
// Rapier is fetched once into ~/.cache/motion-film/rapier (npm). Licence: Apache-2.0 (Dimforge).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2), flag = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : +args.splice(i, 2)[1]; };
const FPS = flag('--fps', 30), HZ = flag('--hz', 240);
if (args.length < 2) { console.error('usage: node physics_bake.mjs world.json phys.json [--fps 30] [--hz 240]'); process.exit(1); }
if (HZ % FPS) { console.error(`--hz (${HZ}) must be a multiple of --fps (${FPS})`); process.exit(1); }

const dir = join(homedir(), '.cache', 'motion-film', 'rapier');
if (!existsSync(join(dir, 'node_modules', '@dimforge', 'rapier3d-compat'))) {
  mkdirSync(dir, { recursive: true });
  console.error('fetching @dimforge/rapier3d-compat (once)...');
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['i', '--prefix', dir, '--no-audit', '--no-fund', '@dimforge/rapier3d-compat@0.21'], { stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32' });
}
const RAPIER = createRequire(join(dir, 'x.js'))('@dimforge/rapier3d-compat');
const _warn = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = _warn;

const W = JSON.parse(readFileSync(args[0], 'utf8'));
const g = W.gravity ?? [0, -9.81, 0];
const world = new RAPIER.World({ x: g[0], y: g[1], z: g[2] });
world.timestep = 1 / HZ;
const quat = ([x, y, z] = [0, 0, 0]) => {
  const r = Math.PI / 360, [cx, sx, cy, sy, cz, sz] = [Math.cos(x * r), Math.sin(x * r), Math.cos(y * r), Math.sin(y * r), Math.cos(z * r), Math.sin(z * r)];
  return { x: sx * cy * cz - cx * sy * sz, y: cx * sy * cz + sx * cy * sz, z: cx * cy * sz - sx * sy * cz, w: cx * cy * cz + sx * sy * sz };
};
const list = [], byHandle = new Map(), ids = new Set();
for (const b of W.bodies) {
  const n = b.repeat?.n ?? 1, st = b.repeat?.step ?? [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const id = b.repeat ? `${b.id}${i}` : b.id, p = (b.pos ?? [0, 0, 0]).map((v, k) => v + st[k] * i);
    if (ids.has(id)) { console.error(`duplicate body id "${id}"`); process.exit(1); }
    ids.add(id);
    const desc = (b.type === 'fixed' ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(...p).setRotation(quat(b.rot));
    if (b.vel) desc.setLinvel(...b.vel);
    if (b.angvel) desc.setAngvel({ x: b.angvel[0], y: b.angvel[1], z: b.angvel[2] });
    if (b.ccd) desc.setCcdEnabled(true);
    const rb = world.createRigidBody(desc);
    let cd;
    if (b.shape === 'ball') cd = RAPIER.ColliderDesc.ball(b.radius);
    else if (b.shape === 'cylinder') cd = RAPIER.ColliderDesc.cylinder(b.height / 2, b.radius);
    else if (b.shape === 'capsule') cd = RAPIER.ColliderDesc.capsule(b.height / 2, b.radius);
    else if (b.shape === 'box') cd = RAPIER.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2);
    else { console.error(`unknown shape "${b.shape}" on "${b.id}"`); process.exit(1); }
    cd.setRestitution(b.restitution ?? 0.1).setFriction(b.friction ?? 0.6).setDensity(b.density ?? 1).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
    const col = world.createCollider(cd, rb);
    byHandle.set(col.handle, id);
    list.push({ id, rb, out: { id, shape: b.shape, ...(b.size && { size: b.size }), ...(b.radius && { radius: b.radius }), ...(b.height && { height: b.height }), fixed: b.type === 'fixed', p: [], q: [] } });
  }
}
const find = id => list.find(o => o.id === id);
const kicks = (W.kicks ?? []).map(k => ({ ...k, done: false }));
for (const k of kicks) if (!find(k.id)) { console.error(`kick: no body "${k.id}"`); process.exit(1); }

const r4 = v => Math.round(v * 1e4) / 1e4, N = Math.round(W.dur * FPS) + 1, per = HZ / FPS;
const queue = new RAPIER.EventQueue(true), seen = new Set(), hits = [];
const sample = () => { for (const o of list) { const t = o.rb.translation(), q = o.rb.rotation(); o.out.p.push(r4(t.x), r4(t.y), r4(t.z)); o.out.q.push(r4(q.x), r4(q.y), r4(q.z), r4(q.w)); } };
sample();
for (let f = 1, step = 0; f < N; f++) {
  for (let s = 0; s < per; s++, step++) {
    const t = step / HZ;
    for (const k of kicks) if (!k.done && t >= k.t) {
      const rb = find(k.id).rb;
      if (k.impulse) rb.applyImpulse({ x: k.impulse[0], y: k.impulse[1], z: k.impulse[2] }, true);
      if (k.torque) rb.applyTorqueImpulse({ x: k.torque[0], y: k.torque[1], z: k.torque[2] }, true);
      k.done = true;
    }
    world.step(queue);
    queue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const a = byHandle.get(h1), b = byHandle.get(h2), key = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (!seen.has(key)) { seen.add(key); hits.push({ t: r4((step + 1) / HZ), a, b }); }
    });
  }
  sample();
}
const bodies = list.map(o => o.out), index = Object.fromEntries(bodies.map((b, i) => [b.id, i]));
const out = { fps: FPS, n: N, dur: W.dur, hz: HZ, engine: `rapier3d ${RAPIER.version()}`, bodies, index, hits: hits.filter(h => h.t > 0.02) };
writeFileSync(args[1], JSON.stringify(out));
console.log(`baked ${bodies.length} bodies x ${N} frames @${FPS}fps (sim ${HZ} Hz) -> ${args[1]} (${Math.round(JSON.stringify(out).length / 1024)} KB), ${out.hits.length} first contacts`);
