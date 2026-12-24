#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""beats_xcheck.py — second opinion on the beat grid (the V in JEV): beats.py vs librosa.

  python beats_xcheck.py song.mp3 [--target 120] [--json out.json]

beats.py (numpy comb filter, knows about drops and song trim) stays the source of the grid the film is cut to.
librosa (ISC licence) is an independent estimator. If the two agree, the grid is a [사실]; if they don't, it is
[미확인] and you check by ear / by the click sheet before any scene is timed to it.

exit 0 AGREE   tempo within 2 % (octave errors x2 / x0.5 are reported, not accepted) and beats within 70 ms
exit 1 DISAGREE
exit 2 librosa not installed  ->  pip install librosa   (the film can still be made; the grid is single-sourced)
"""
import argparse, json, pathlib, sys

if sys.platform == 'win32':
    for _s in (sys.stdout, sys.stderr):
        try: _s.reconfigure(encoding='utf-8')
        except Exception: pass

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('song'); ap.add_argument('--target', type=float, default=120.0); ap.add_argument('--json')
    a = ap.parse_args()
    import numpy as np, beats
    ours = beats.analyze(a.song, target=a.target)
    bpm_a = float(ours['bpm'])
    grid_a = np.arange(float(ours['first_beat']), float(ours['duration']), float(ours['beat_period']))
    try:
        import librosa
    except ImportError:
        print(f'beats.py: {bpm_a:.2f} BPM · librosa 미설치 → 교차검증 생략 (pip install librosa). 박자 격자는 [미확인] 단일 출처입니다.')
        sys.exit(2)
    y = beats.load(a.song); sr = beats.SR
    tempo, frames = librosa.beat.beat_track(y=y, sr=sr, start_bpm=a.target, units='frames')
    grid_b = librosa.frames_to_time(frames, sr=sr)
    # librosa's tempo is quantised to lag bins (117.45 / 123.05 around 120): measure it from the tracked beats instead
    bpm_b = 60 * (len(grid_b) - 1) / (grid_b[-1] - grid_b[0]) if len(grid_b) > 2 else float(np.atleast_1d(tempo)[0])
    ratio = bpm_b / bpm_a if bpm_a else 0
    octave = next((k for k in (2.0, 0.5, 1.5, 2 / 3) if abs(ratio / k - 1) < 0.02), None)
    tempo_ok = abs(ratio - 1) < 0.02
    off = None
    if len(grid_a) and len(grid_b):
        d = np.abs(grid_b[:, None] - grid_a[None, :]).min(1)      # each librosa beat to the nearest grid line
        off = float(np.median(d))
    phase_ok = off is not None and off < 0.07
    verdict = 'AGREE' if tempo_ok and phase_ok else 'DISAGREE'
    res = dict(verdict=verdict, beats_py_bpm=round(bpm_a, 2), librosa_bpm=round(bpm_b, 2), ratio=round(ratio, 3),
               octave_relation=octave, median_beat_offset_s=None if off is None else round(off, 3), tag='[사실]' if verdict == 'AGREE' else '[미확인]')
    if a.json: pathlib.Path(a.json).write_text(json.dumps(res, indent=1), encoding='utf-8')
    msg = f"{verdict}: beats.py {bpm_a:.2f} BPM · librosa {bpm_b:.2f} BPM"
    if octave: msg += f" (librosa가 {octave:g}배로 읽음: 옥타브 차이 — 곡의 체감 박을 귀로 확인)"
    if off is not None: msg += f" · 박 위치 중앙 오차 {off * 1000:.0f} ms"
    print(msg + f" → 박자 격자 {res['tag']}")
    sys.exit(0 if verdict == 'AGREE' else 1)

if __name__ == '__main__':
    main()
