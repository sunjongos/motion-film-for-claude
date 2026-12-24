#!/usr/bin/env python3
"""Per-instrument ("stem") analysis so each sound drives a DIFFERENT visual.

  python stems.py song.mp3 --out stems.json [--start 12.34] [--dur 30] [--fps 60]
  python stems.py --stem kick=kick.wav --stem bass=bass.wav ... --out stems.json   (pre-separated stems)
  python stems.py song.mp3 --out stems.json --report                              (prints onset counts / timing)

Why: one beat grid makes the whole screen pulse together. Rock/EDM sections read as "you can
SEE the music" only when kick, snare, hats, bass and the melodic part each move something
different (kick -> camera punch, snare -> flash/shatter, hats -> sparkle, bass -> ground
sway, guitar/mid -> colour or line energy).

Separation strategy (sandbox-safe, numpy/scipy only — Demucs weights can't be downloaded):
  bass/mid envelopes come from the harmonic part of a median-filter HPSS (so kicks don't pump
  the "bass" visual); drum onsets come from the full mix, per band:
  kick   onsets of 30-120 Hz log-flux (sharp transients only)
  snare  onsets of a 1.5-6 kHz noise burst that LASTS ~80 ms (a kick click doesn't), body-weighted
  hats   onsets of >7 kHz flux (short, dense)
  bass   smoothed 40-250 Hz energy (sustain, not hits)
  mid    smoothed 300-3000 Hz energy (guitar / synth / vocal body)
  full   overall loudness
If the user can supply real separated stems (Demucs/Logic/Ableton export), pass them with
--stem name=file: each file is analysed full-band and its name is kept, which is always better.

Validated (audio.py synth, 120 BPM, 12 s, known grid): kick 19/20 hits, 0 false, -2 ms;
snare/clap 8/8, 2 false; hats 36/48 (quiet ghost hats dropped on purpose), 0 false.
Band-split is an approximation: when a bass pluck and a hat coincide, or kick and snare share
a hit, check the --report list against the song and prefer real stems for hero sections.

Output (times are FILM seconds, i.e. already shifted by --start):
  {"fps": 60, "dur": D, "stems": {"kick": {"onsets": [...], "strength": [...], "env": [...]}, ...}}
env = per-frame 0..1 envelope (95th-percentile normalised). Inline it with
`build.py scene.js film.html --data STEMS=stems.json` and read it in draw(t) with the engine's
stemEnv(name, t) / stemHit(name, t, decay) / stemCount(name, a, b) — still a pure function of t.
"""
import argparse, json, subprocess, sys
import numpy as np
from scipy.ndimage import median_filter, uniform_filter1d, maximum_filter1d

if sys.platform == 'win32':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
        sys.stderr.reconfigure(encoding='utf-8')
    except Exception:
        pass

SR = 22050; N = 2048; HOP = 256          # ~11.6 ms hop: hits land within one 60 fps frame


def load(path, start=0.0, dur=None):
    cmd = ['ffmpeg', '-v', 'error', '-ss', str(max(0.0, start)), '-i', path]
    if dur: cmd += ['-t', str(dur)]
    cmd += ['-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']
    x = np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, np.float32).copy()
    if start < 0:  # film starts before the song: pad silence
        x = np.concatenate([np.zeros(int(-start * SR), np.float32), x])
    return x


def spec(x):
    if len(x) < N: x = np.pad(x, (0, N - len(x)))
    fr = 1 + (len(x) - N) // HOP
    idx = np.arange(N)[None, :] + HOP * np.arange(fr)[:, None]
    M = np.abs(np.fft.rfft(x[idx] * np.hanning(N), axis=1))
    return M, np.fft.rfftfreq(N, 1 / SR), (np.arange(fr) * HOP + N / 2) / SR


def band(M, f, lo, hi):
    return M[:, (f >= lo) & (f < hi)]


def flux(B):
    """Log-spectral flux gated by a real rise in band energy. The gate rejects the
    broadband splatter of a sound that STOPS abruptly (a truncated tail is not a hit)
    and noise-floor wiggle (eps is relative to the band's loud level)."""
    L = np.log1p(B * 20)
    d = np.concatenate([[0], np.maximum(0, np.diff(L, axis=0)).sum(1)])
    E = B.sum(1); eps = np.percentile(E, 99) * 0.02 + 1e-9
    prev = np.concatenate([[E[0], E[0]], E[:-2]])
    rise = np.log(E + eps) - np.log(prev + eps)
    return d * np.clip(rise / 0.5, 0, 1)


def gated(B, look=3):
    """Band flux gated by a real energy RISE (future peak vs. past energy) and loudness.
    Plain log-flux also fires on a decaying kick whose pitch sweeps down through bins, or on
    tails; requiring Efut >> Eprev keeps only true attacks."""
    E = B.sum(1); n = len(E)
    Efut = np.array([E[i:i + look + 1].max() for i in range(n)])
    Eprev = np.concatenate([np.full(look, E[0]), E[:-look]])
    rise = np.clip(np.log2((Efut + 1e-6) / (Eprev + 1e-6)), 0, 1)
    return flux(B) * rise * np.sqrt(Efut / (E.max() + 1e-9))


def norm(v, q=95):
    s = np.percentile(v, q) if np.any(v > 0) else 1.0
    return np.clip(v / (s + 1e-9), 0, 1)


def pick(o, times, min_gap, k=1.6, floor=0.12):
    """Adaptive-threshold peak picking: o > median*k + floor*max, local max, min gap (s)."""
    o = o / (o.max() + 1e-9)
    thr = median_filter(o, size=31) * k + floor
    out, last = [], -1e9
    for i in range(1, len(o) - 1):
        if o[i] > thr[i] and o[i] >= o[i - 1] and o[i] >= o[i + 1] and times[i] - last >= min_gap:
            out.append((float(times[i]), float(o[i]))); last = times[i]
    return out


def keep_strong(hits, rel, win=1.0):
    """Drop hits weaker than rel x the strongest hit within +-win s. Ghost notes and band
    leakage (a bass pluck + hat that looks like a kick) are weaker than the real hits around them."""
    if rel <= 0 or not hits: return hits
    t = np.array([a for a, _ in hits]); s = np.array([b for _, b in hits])
    return [h for h, ti, si in zip(hits, t, s) if si >= rel * s[np.abs(t - ti) <= win].max()]


def env_at_fps(e, times, fps, dur, smooth_s):
    w = max(1, int(round(smooth_s * SR / HOP)))
    e = uniform_filter1d(e, w)
    ft = np.arange(int(round(dur * fps))) / fps
    return norm(np.interp(ft, times, e))


def hpss(M, kt=17, kf=17):
    """Median-filter harmonic/percussive split (Fitzgerald 2010). Sustained notes are horizontal
    lines in the spectrogram (bass, chords, guitar), hits are vertical lines (kick, snare, hats).
    Soft masks keep energy; drums are read from P, bass/mid from H."""
    Hm = median_filter(M, size=(kt, 1)); Pm = median_filter(M, size=(1, kf))
    mp = Pm ** 2 / (Hm ** 2 + Pm ** 2 + 1e-12)
    return M * mp, M * (1 - mp)


def analyse_mix(x, fps, dur, rel=0.5):
    M0, f, tt = spec(x); out = {}
    M = M0; _, Hh = hpss(M0)          # drums from the full mix (HPSS smears attacks), bass/mid from the harmonic part
    kick_raw = norm(gated(band(M, f, 30, 120)), 99)
    body = norm(gated(band(M, f, 150, 300)), 99); noise = norm(gated(band(M, f, 1500, 6000)), 99)
    loc = lambda v: maximum_filter1d(v, 9)                        # +-4 hops (~46 ms) coincidence window
    # kick = sub attack WITH a beater click; a bass note (no click) on the same band scores low
    kick_o = kick_raw * (0.25 + 0.75 * loc(noise))
    # snare/clap = a noise burst that LASTS (~70 ms+); a kick's beater click dies in ~10 ms.
    # (No kick suppression: four-on-the-floor puts a kick under every clap.)
    nE = band(M, f, 1500, 6000).sum(1); sus = uniform_filter1d(nE, 7, origin=-3)    # mean of the next ~80 ms
    snare_o = noise * (0.4 + 0.6 * loc(body)) * norm(sus, 99) ** 1.5
    hats_o = norm(gated(band(M, f, 7000, 11000)), 99)
    hats_o = hats_o * np.clip(1 - 1.5 * np.maximum(loc(kick_raw), loc(noise)), 0, 1)   # broadband kick/snare cracks are not hats
    # lat = measured detection latency on a known-grid track (frame-centre stamping), compensated
    for name, o, gap, r, lat in (('kick', kick_o, 0.09, rel * 0.8, 0.0), ('snare', snare_o, 0.10, rel, 0.027),
                                 ('hats', hats_o, 0.05, rel * 0.6, 0.027)):
        hits = [(a + lat, b) for a, b in keep_strong(pick(o, tt, gap), r)]
        out[name] = {'onsets': [round(a, 4) for a, _ in hits], 'strength': [round(b, 3) for _, b in hits],
                     'env': [round(v, 3) for v in env_at_fps(o, tt, fps, dur, 0.03)]}
    for name, lo, hi, sm in (('bass', 40, 250, 0.08), ('mid', 300, 3000, 0.08), ('full', 30, 11000, 0.05)):
        e = np.sqrt((band(M0 if name == 'full' else Hh, f, lo, hi) ** 2).sum(1))
        out[name] = {'onsets': [], 'strength': [], 'env': [round(v, 3) for v in env_at_fps(e, tt, fps, dur, sm)]}
    # the melodic part still gets onsets (chord changes / picking) from its own flux
    mo = pick(gated(band(Hh, f, 300, 3000)), tt, 0.12, k=1.8, floor=0.18)
    out['mid']['onsets'] = [round(a, 4) for a, _ in mo]; out['mid']['strength'] = [round(b, 3) for _, b in mo]
    return out


def analyse_stem(x, fps, dur):
    M, f, tt = spec(x)
    o = gated(band(M, f, 30, 11000)); hits = pick(o, tt, 0.07)
    e = np.sqrt((M ** 2).sum(1))
    return {'onsets': [round(a, 4) for a, _ in hits], 'strength': [round(b, 3) for _, b in hits],
            'env': [round(v, 3) for v in env_at_fps(e, tt, fps, dur, 0.05)]}


def main():
    p = argparse.ArgumentParser()
    p.add_argument('song', nargs='?'); p.add_argument('--stem', action='append', default=[])
    p.add_argument('--out', required=True); p.add_argument('--start', type=float, default=0.0)
    p.add_argument('--dur', type=float); p.add_argument('--fps', type=int, default=60)
    p.add_argument('--report', action='store_true')
    p.add_argument('--rel', type=float, default=0.5, help='drop hits weaker than rel x local max (0 = keep all)')
    a = p.parse_args()
    if not a.song and not a.stem: p.error('give a song or --stem name=file')
    stems = {}
    if a.song:
        x = load(a.song, a.start, a.dur); dur = a.dur or len(x) / SR
        stems.update(analyse_mix(x, a.fps, dur, a.rel))
    for s in a.stem:
        name, path = s.split('=', 1)
        x = load(path, a.start, a.dur); dur = a.dur or len(x) / SR
        stems[name] = analyse_stem(x, a.fps, dur)
    dur = a.dur or max(len(v['env']) for v in stems.values()) / a.fps
    res = {'fps': a.fps, 'dur': round(dur, 3), 'start': a.start, 'stems': stems}
    open(a.out, 'w', encoding='utf-8').write(json.dumps(res, separators=(',', ':')))
    print(f'stems -> {a.out}  ({", ".join(f"{k}:{len(v["onsets"])} hits" for k, v in stems.items())})')
    if a.report:
        for k, v in stems.items():
            if v['onsets']: print(f'  {k:6s} first: {v["onsets"][:8]}')


if __name__ == '__main__':
    main()
