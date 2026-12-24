#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""stage.py — the director loop's ledger: style -> route -> 5 s sample -> 30 s cut -> final (90-180 s) -> confirmed.

Nothing longer gets rendered until the shorter thing has an explicit OK. Every stage loops (submit -> feedback ->
submit v+1) until 대표님 says OK in so many words; the words are stored with the approval.

  python stage.py init    DIR --topic "주제" [--final 120]
  python stage.py lock    DIR style "톤 · 이야기 방식 · 모션 법칙 한 줄" --words "대표님 말씀"
  python stage.py lock    DIR route --file route.json            (route.py --json; needs the style lock first)
  python stage.py submit  DIR sample5|cut30|final FILE --qa PASS [--note "무엇을 바꿨나"]
  python stage.py feedback DIR STAGE "대표님 말씀 그대로" [--cls a|b|c|d|e]
  python stage.py approve DIR STAGE --words "OK"
  python stage.py reopen  DIR STAGE --why "..."                  (style/route changed: later stages are voided)
  python stage.py status  DIR                                    (also rewrites DIR/PROJECT.md)
  python stage.py lessons DIR                                    (lines for the Lessons Log)

Feedback classes (self-verification.md): a missed source fact · b wrong concept/hero · c layout/legibility ·
d technical/QA · e taste.  State lives in DIR/project.json, so a later session resumes where this one stopped.
"""
import argparse, datetime, json, pathlib, shutil, subprocess, sys

if sys.platform == 'win32':
    for _s in (sys.stdout, sys.stderr):
        try: _s.reconfigure(encoding='utf-8')
        except Exception: pass

ORDER = ['style', 'route', 'sample5', 'cut30', 'final']
LABEL = dict(style='스타일 확정(티키타카)', route='제작 방식(스마트 라우터)', sample5='5초 샘플', cut30='30초본', final='최종본')
WINDOW = dict(sample5=(4.0, 6.5), cut30=(25.0, 35.0))
CLS = dict(a='원본 사실 누락', b='컨셉·주인공 오류', c='레이아웃·가독성', d='기술·QA', e='취향')
now = lambda: datetime.datetime.now().strftime('%Y-%m-%d %H:%M')

def load(d):
    p = pathlib.Path(d) / 'project.json'
    if not p.exists(): sys.exit(f'{p} 없음: 먼저 init')
    return json.loads(p.read_text(encoding='utf-8'))

def save(d, S):
    d = pathlib.Path(d); d.mkdir(parents=True, exist_ok=True)
    (d / 'project.json').write_text(json.dumps(S, ensure_ascii=False, indent=1), encoding='utf-8')
    (d / 'PROJECT.md').write_text(report(S), encoding='utf-8')

def current(S):
    return next((s for s in ORDER if not S['stages'][s]['approved']), None)

def duration(path):
    if not shutil.which('ffprobe'): return None
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(path)], capture_output=True, text=True)
    try: return float(r.stdout.strip())
    except ValueError: return None

def report(S):
    cur = current(S)
    L = [f"# {S['topic']}", '', f"상태: {'✅ 최종 컨펌 완료' if cur is None else LABEL[cur] + ' 진행 중'} · 최종 길이 목표 {S['final']}초", '']
    for s in ORDER:
        st = S['stages'][s]
        mark = '✅' if st['approved'] else ('▶' if s == cur else '·')
        L.append(f"## {mark} {LABEL[s]}" + (f" — v{len(st['subs'])}" if st['subs'] else ''))
        if st.get('value'): L.append(f"- 확정: {st['value']}")
        for i, v in enumerate(st['subs'], 1): L.append(f"- v{i} {v['at']} · {v['file']}" + (f" · {v['sec']:.1f}s" if v.get('sec') else '') + (f" · QA {v['qa']}" if v.get('qa') else '') + (f" · {v['note']}" if v.get('note') else ''))
        for f in st['feedback']: L.append(f"- 💬 ({f['cls']} {CLS[f['cls']]}) “{f['text']}” ← v{f['on']}")
        if st['approved']: L.append(f"- OK {st['approved']['at']}: “{st['approved']['words']}”")
        L.append('')
    return '\n'.join(L)

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest='cmd', required=True)
    def P(name, *args):
        p = sub.add_parser(name); p.add_argument('dir')
        for a in args: p.add_argument(*a[0], **a[1])
        return p
    P('init', (['--topic'], dict(required=True)), (['--final'], dict(type=float, default=120)))
    P('lock', (['what'], dict(choices=['style', 'route'])), (['value'], dict(nargs='?')), (['--file'], {}), (['--words'], dict(default='')))
    P('submit', (['stage'], dict(choices=ORDER[2:])), (['file'], {}), (['--qa'], dict(choices=['PASS', 'FAIL'])), (['--qa-waived'], {}), (['--note'], dict(default='')))
    P('feedback', (['stage'], dict(choices=ORDER)), (['text'], {}), (['--cls'], dict(choices=list(CLS), default='e')))
    P('approve', (['stage'], dict(choices=ORDER)), (['--words'], dict(required=True)))
    P('reopen', (['stage'], dict(choices=ORDER)), (['--why'], dict(required=True)))
    P('status'); P('lessons')
    a = ap.parse_args()

    if a.cmd == 'init':
        if not 90 <= a.final <= 180: sys.exit('최종 길이는 90~180초(1분 30초~3분) 사이로 정합니다')
        S = dict(topic=a.topic, final=a.final, created=now(), stages={s: dict(approved=None, subs=[], feedback=[]) for s in ORDER})
        save(a.dir, S); print(f"시작: {a.topic} → 다음: {LABEL['style']}"); return
    S = load(a.dir); st = S['stages'].get(getattr(a, 'stage', None) or getattr(a, 'what', None) or 'style')
    cur = current(S)

    if a.cmd == 'lock':
        if a.what == 'route' and not S['stages']['style']['approved']: sys.exit('스타일이 먼저입니다: 티키타카로 스타일을 확정한 뒤 라우터를 돌립니다')
        if a.what == 'route':
            if not a.file: sys.exit('route는 --file route.json 이 필요합니다')
            R = json.loads(pathlib.Path(a.file).read_text(encoding='utf-8'))
            if R['verdict'] != 'YES': sys.exit(f"라우터 판정이 {R['verdict']}입니다: {R['reason']} → 질문·프로토타입으로 풀고 다시 판정")
            st['value'] = f"{R['primary']}[{R['mode']}]" + ''.join(f" + {s}" for s in R['supports']) + (' + audio' if R['audio'] else '') + f" · {R['grade']}"
            st['route'] = {k: R[k] for k in ('primary', 'mode', 'supports', 'audio', 'grade', 'gates', 'loss')}
        else:
            if not a.value: sys.exit('스타일 한 줄이 필요합니다')
            if not a.words: sys.exit('스타일은 대표님이 고른 것이어야 합니다: --words 에 말씀을 그대로 적습니다 ("알아서 해"도 말씀입니다)')
            st['value'] = a.value
        st['approved'] = dict(at=now(), words=a.words or 'router YES')
        save(a.dir, S); print(f"{LABEL[a.what]} 확정 → 다음: {LABEL[current(S)]}"); return

    if a.cmd == 'submit':
        if cur != a.stage: sys.exit(f"지금 단계는 {LABEL[cur] if cur else '완료'}입니다. {LABEL[a.stage]}은(는) 앞 단계 OK 뒤에만 제출합니다")
        if a.qa != 'PASS' and not a.qa_waived: sys.exit('QA PASS가 아니면 보여 드리지 않습니다 (--qa PASS, 또는 사유를 적어 --qa-waived)')
        sec = duration(a.file)
        lo, hi = WINDOW.get(a.stage, (90.0, 180.0))
        if sec is not None and not lo <= sec <= hi: sys.exit(f"{LABEL[a.stage]} 길이는 {lo:g}~{hi:g}초입니다 (지금 {sec:.1f}초)")
        if st['subs'] and len(st['feedback']) < len(st['subs']): sys.exit('직전 버전에 대한 말씀(feedback)이나 OK(approve) 없이 새 버전을 올릴 수 없습니다')
        st['subs'].append(dict(at=now(), file=str(a.file), sec=sec, qa=a.qa or f'waived: {a.qa_waived}', note=a.note))
        save(a.dir, S); print(f"{LABEL[a.stage]} v{len(st['subs'])} 제출 → 대표님께 보여 드리고 OK 또는 수정 말씀을 받습니다"); return

    if a.cmd == 'feedback':
        st['feedback'].append(dict(at=now(), text=a.text, cls=a.cls, on=len(st['subs'])))
        save(a.dir, S); print(f"기록: ({a.cls} {CLS[a.cls]}) → 고쳐서 v{len(st['subs']) + 1} 제출"); return

    if a.cmd == 'approve':
        if a.stage in ('style', 'route'): sys.exit('style·route는 lock으로 확정합니다')
        if cur != a.stage: sys.exit(f"지금 단계는 {LABEL[cur] if cur else '완료'}입니다")
        if not st['subs']: sys.exit('보여 드린 버전이 없습니다')
        if len(st['feedback']) >= len(st['subs']) and st['feedback'][-1]['on'] == len(st['subs']): sys.exit('마지막 버전에 수정 말씀이 달려 있습니다: 고친 버전을 다시 제출한 뒤 OK를 받습니다')
        st['approved'] = dict(at=now(), words=a.words, version=len(st['subs']))
        save(a.dir, S); nxt = current(S)
        print(f"{LABEL[a.stage]} OK (v{len(st['subs'])})" + (f" → 다음: {LABEL[nxt]}" if nxt else ' → ✅ 최종 컨펌 완료: 회고(8단계)와 Lessons Log 반영')); return

    if a.cmd == 'reopen':
        i = ORDER.index(a.stage)
        for s in ORDER[i:]:
            x = S['stages'][s]
            if x['approved'] or x['subs']: x.setdefault('voided', []).append(dict(at=now(), why=a.why, had=len(x['subs'])))
            x['approved'] = None
            if s != a.stage: x['subs'], x['feedback'] = [], []
        save(a.dir, S); print(f"{LABEL[a.stage]}부터 다시: {a.why}"); return

    if a.cmd == 'lessons':
        for s in ORDER:
            for f in S['stages'][s]['feedback']:
                print(f"- {f['at'][:10]} ({f['cls']}) [{LABEL[s]} v{f['on']}] “{f['text']}” → 규칙: ")
        n = sum(len(S['stages'][s]['subs']) for s in ORDER[2:])
        print(f"# 지표: 제출 {n}회 / 단계 3개 (목표: 단계마다 v1 통과 = 3회)"); return

    save(a.dir, S); print(report(S))

if __name__ == '__main__':
    main()
