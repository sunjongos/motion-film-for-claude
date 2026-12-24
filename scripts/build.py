#!/usr/bin/env python3
"""Assemble ONE self-contained HTML film: fonts (base64) + engine.js + scene.js.

usage: python build.py scene.js out.html [--font Family=path_or_gf] ... [--lib three] [--data NAME=file.json] ...

--lib three          inline Three.js r160 (UMD build, from registry.npmjs.org, cached) before the engine,
                     for real-3D tones (chrome/glass, cinematic 3D space, voxels). Use gl3()/drawGL().
--data NAME=f.json   inline a JSON file as `const NAME = {...}` (e.g. STEMS=stems.json for stemHit/stemEnv).

Fonts default to Geist + Archivo (variable, wdth 62-125) fetched from github.com/google/fonts
(raw.githubusercontent.com is reachable from the Claude sandbox; fonts.google.com is not).
A --font value may be a local .ttf/.otf/.woff2 path or 'gf:ofl/<dir>/<file>.ttf'.
"""
import base64, os, re, sys, urllib.request, pathlib

if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

HERE = pathlib.Path(__file__).resolve().parent
CACHE = pathlib.Path.home() / '.cache' / 'motion-film' / 'fonts'
GF = 'https://raw.githubusercontent.com/google/fonts/main/'
DEFAULT = {
    'Geist': 'gf:ofl/geist/Geist%5Bwght%5D.ttf',
    'Archivo': 'gf:ofl/archivo/Archivo%5Bwdth,wght%5D.ttf',
}

def fetch(spec):
    if not spec.startswith('gf:'):
        return pathlib.Path(spec).read_bytes()
    CACHE.mkdir(parents=True, exist_ok=True)
    name = re.sub(r'[^A-Za-z0-9._-]', '_', spec[3:])
    p = CACHE / name
    if not p.exists():
        urllib.request.urlretrieve(GF + spec[3:], p)
    return p.read_bytes()

LIBS = {'three': ('https://registry.npmjs.org/three/-/three-0.160.0.tgz', 'package/build/three.min.js')}

def lib(name):
    import tarfile, io
    url, member = LIBS[name]
    CACHE.parent.mkdir(parents=True, exist_ok=True); p = CACHE.parent / f'{name}.js'
    if not p.exists():
        data = urllib.request.urlopen(url).read()
        with tarfile.open(fileobj=io.BytesIO(data)) as tf: p.write_bytes(tf.extractfile(member).read())
    js = p.read_text(encoding='utf-8')
    if name == 'three':   # silence the r150+ UMD deprecation warning (harmless, but noisy in render logs)
        js = re.sub(r"^console\.warn\([^;]*?\),", "void 0,", js, count=1)   # keep the comma expression valid
    return js

def face(family, data, spec):
    fmt = 'woff2' if spec.endswith('woff2') else ('opentype' if spec.endswith('otf') else 'truetype')
    mime = {'woff2': 'font/woff2', 'opentype': 'font/otf', 'truetype': 'font/ttf'}[fmt]
    stretch = 'font-stretch:62% 125%;' if 'wdth' in spec else ''
    b64 = base64.b64encode(data).decode()
    return (f"@font-face{{font-family:'{family}';src:url(data:{mime};base64,{b64}) format('{fmt}');"
            f"font-weight:100 900;{stretch}font-display:block;}}")

def main():
    a = sys.argv[1:]
    if len(a) < 2:
        print(__doc__); sys.exit(1)
    scene, out = a[0], a[1]
    fonts = dict(DEFAULT)
    for i, x in enumerate(a):
        if x == '--font':
            k, v = a[i + 1].split('=', 1); fonts[k] = v
    libs = [a[i + 1] for i, x in enumerate(a) if x == '--lib']
    datas = [a[i + 1].split('=', 1) for i, x in enumerate(a) if x == '--data']
    pre = ''.join(f'<script>\n{lib(n)}\n</script>\n' for n in libs)
    pre += ''.join(f'<script>const {k} = {pathlib.Path(v).read_text(encoding='utf-8')};</script>\n' for k, v in datas)
    faces = '\n'.join(face(k, fetch(v), v) for k, v in fonts.items())
    engine = (HERE / 'engine.js').read_text(encoding='utf-8')
    sc = pathlib.Path(scene).read_text(encoding='utf-8')
    html = f"""<!doctype html><html><head><meta charset="utf-8"><title>{pathlib.Path(scene).stem}</title>
<style>
{faces}
html,body{{margin:0;height:100%;background:#111;display:flex;align-items:center;justify-content:center}}
canvas{{max-width:100vw;max-height:100vh;width:auto;height:auto}}
</style></head><body><canvas id="c" width="1440" height="1440"></canvas>
{pre}<script>
{engine}
</script>
<script>
{sc}
</script></body></html>"""
    pathlib.Path(out).write_text(html, encoding='utf-8')
    print(f'built {out} ({len(html)//1024} KB, fonts: {", ".join(fonts)}' + (f', libs: {", ".join(libs)}' if libs else '') + (f', data: {", ".join(k for k, _ in datas)}' if datas else '') + ')')

if __name__ == '__main__':
    main()
