#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""pixelfx_sheet.py — bring a pixelfx effect (patch-gg/pixelfx, MIT) into a motion-film scene as a sprite sheet.

  python pixelfx_sheet.py list <words...>                       search the 244 effects (ids, tags, descriptions)
  python pixelfx_sheet.py bake fire/torch --out fx_torch.json   [--opts '{"palette":["#102","#215","#43a","#8cf","#fff"]}'] [--seed N] [--fps N]
  python build.py scene.js film.html --data FX_TORCH=fx_torch.json

In the scene:  let TORCH; async function setup(){ TORCH = await fxSheet(FX_TORCH); }
               fxFrame(X, FX_TORCH, TORCH, t - tStart, x, y, 6);        // pivot lands on (x, y), nearest-neighbour

Why a sheet and not the live library: pixelfx effects are stepped simulations (fx.update(dt)); a sheet turns them
into frame = f(t), so seek(t), motion-blur subframes and resumable chunks all stay exact.
The checkout lives in ~/.cache/motion-film/pixelfx (git clone --depth 1; Node 18+, no npm install). The effects are MIT;
the Patch Pixel font in the repo's gallery is NOT covered — don't ship it.
"""
import argparse, base64, json, pathlib, shutil, subprocess, sys

if sys.platform == 'win32':
    for _s in (sys.stdout, sys.stderr):
        try: _s.reconfigure(encoding='utf-8')
        except Exception: pass

REPO = 'https://github.com/patch-gg/pixelfx'
HOME = pathlib.Path.home() / '.cache' / 'motion-film' / 'pixelfx'

def checkout():
    if (HOME / 'tools' / 'render.mjs').exists(): return HOME
    for tool in ('git', 'node'):
        if not shutil.which(tool): sys.exit(f'{tool} not found: pixelfx needs git and Node 18+')
    HOME.parent.mkdir(parents=True, exist_ok=True)
    print('fetching pixelfx (once)...', file=sys.stderr)
    subprocess.run(['git', 'clone', '--depth', '1', '-q', REPO, str(HOME)], check=True)
    return HOME

def commit(root):
    try: return subprocess.run(['git', '-C', str(root), 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True).stdout.strip()
    except Exception: return ''

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    ls = sub.add_parser('list'); ls.add_argument('words', nargs='*')
    bk = sub.add_parser('bake'); bk.add_argument('id'); bk.add_argument('--out', required=True)
    bk.add_argument('--opts'); bk.add_argument('--seed'); bk.add_argument('--fps'); bk.add_argument('--actor', action='store_true', help='keep the stand-in fighter in the frames')
    a = ap.parse_args()
    root = checkout()
    if a.cmd == 'list':
        sys.exit(subprocess.run(['node', 'tools/list.mjs', *a.words], cwd=root).returncode)
    out_dir = root / 'records' / '_motion_film'
    cmd = ['node', 'tools/render.mjs', a.id, '--sheet', '--out', str(out_dir)]
    if not a.actor: cmd.append('--no-actor')
    for k in ('opts', 'seed', 'fps'):
        if getattr(a, k): cmd += [f'--{k}', getattr(a, k)]
    r = subprocess.run(cmd, cwd=root, capture_output=True, text=True)
    if r.returncode: sys.exit(r.stdout + r.stderr)
    name = a.id.split('/')[-1]
    meta_p = next(out_dir.rglob(f'{name}.json'), None)
    if not meta_p: sys.exit(f'no sheet written for {a.id}:\n{r.stdout}{r.stderr}')
    meta = json.loads(meta_p.read_text(encoding='utf-8'))['meta']; px = meta['pixelfx']
    png = (meta_p.parent / meta['image']).read_bytes()
    fx = dict(id=px['id'], name=px['name'], fps=px['fps'], loop=px['loop'], frames=px['frames'], frameSize=px['frameSize'],
              pivot=px['pivot'], columns=px['columns'], dur=round(px['frames'] / px['fps'], 4),
              source=f'{REPO} @{commit(root)}', license='MIT (pixelfx by Patch)', png='data:image/png;base64,' + base64.b64encode(png).decode())
    pathlib.Path(a.out).write_text(json.dumps(fx), encoding='utf-8')
    print(f"baked {fx['id']}: {fx['frames']} frames @{fx['fps']}fps, {fx['frameSize'][0]}x{fx['frameSize'][1]}, {'loop' if fx['loop'] else 'one-shot'} -> {a.out} ({len(png) // 1024} KB)")

if __name__ == '__main__':
    main()
