#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""route.py — Smart Router for motion-film (JEV x decision2)

Picks the production method that fits the TOPIC, out of the code-driven methods on GitHub,
then checks that the pick can actually run in THIS environment before any scene code is written.

  J  Judge    YES (go with this route) | NO (blocked, alternative given) | TOO TOUGH (ask / prototype two)
  E  Evidence every line tagged [사실] probe/source  [진술] the brief's own words  [가정] a reading  [미확인]
  V  Verify   environment probe, licence rules, safety gates, score margin

usage
  python route.py "주제 또는 브리프" [--dur 30] [--final 120] [--audience internal|public] [--music yes|no|unknown]
                  [--have blender-mcp,pc-bridge,remotion-license] [--signals math=3,physics=2]
                  [--no-net] [--json route.json] [--md route.md]
  python route.py --probe [--no-net]     environment facts only (JSON)
  python route.py --selftest             routing regression set (exit 1 on any miss)

--signals   Claude's own reading of the brief (0-3 per need). Keywords are only a floor; a reading that
            the brief does not literally say is recorded as [가정], and at D3/D4 a pick that rests only on
            [가정] returns TOO TOUGH (confirm with one question) instead of YES.
--have      facts only the agent can see: tools/skills in the session, a linked PC, a Remotion licence.
--env-json  inject a saved probe (tests, or a probe taken on the user's PC).

Needs: style tone diagram math pixel beat product threeD physics typeui liveaction footage
"""
from __future__ import annotations
import argparse, importlib.util, json, os, pathlib, platform, re, shutil, subprocess, sys

if sys.platform == 'win32':
    for _s in (sys.stdout, sys.stderr):
        try: _s.reconfigure(encoding='utf-8')
        except Exception: pass

HERE = pathlib.Path(__file__).resolve().parent
CACHE = pathlib.Path.home() / '.cache' / 'motion-film'
NEEDS = ['style', 'tone', 'diagram', 'math', 'pixel', 'beat', 'product', 'threeD', 'physics', 'typeui', 'liveaction', 'footage']

# ----------------------------------------------------------------------------- routes
# fit = base + sum(weight[need] * signal[need]).  home = the need that makes a route a SUPPORT route.
ROUTES = {
    'engine':    dict(n='R0', name='motion-film 엔진', repo='sunjongos/motion-film', lic='MIT', home='typeui', base=1.5,
                      w=dict(typeui=3, tone=3, diagram=2.5, product=1.5, style=1.2, beat=1.0, math=0.8, pixel=0.8, threeD=0.6, physics=0.3)),
    'opuscar':   dict(n='R1', name='Lemo-Opuscar 스타일', repo='lemomo-ai/lemo-opuscar', lic='코드 MIT · STYLE.md 문서 CC BY-NC 4.0(+자기 영상 제작 허용)', home='style', base=0,
                      w=dict(style=3, diagram=2.0, tone=1.5, math=0.4)),
    'manim':     dict(n='R2', name='Manim', repo='ManimCommunity/manim', lic='MIT', home='math', base=0, w=dict(math=3, diagram=0.8)),
    'pixelfx':   dict(n='R3', name='pixelfx', repo='patch-gg/pixelfx', lic='MIT (Patch Pixel 글꼴 제외)', home='pixel', base=0, w=dict(pixel=3)),
    'shotcraft': dict(n='R5', name='Video ShotCraft', repo='Vincentwei1021/video-shotcraft', lic='Apache-2.0 · Remotion은 별도 라이선스', home='product', base=0,
                      w=dict(product=3, typeui=0.8)),
    'blender':   dict(n='R6', name='Blender MCP', repo='ahujasid/mcp-for-blender', lic='GPL-3.0-or-later (2.4.0부터, 2.3.4까지 MIT) · 렌더 결과물은 무관', home='threeD', base=0,
                      w=dict(threeD=3, physics=0.6)),
    'rapier':    dict(n='R7', name='Rapier 물리', repo='pmndrs/react-three-rapier (엔진: dimforge/rapier.js)', lic='MIT · Rapier Apache-2.0', home='physics', base=0,
                      w=dict(physics=3, threeD=0.4)),
}
AUDIO = dict(n='R4', name='librosa 비트 분석', repo='librosa/librosa', lic='ISC')
EXITS = {  # not motion graphics from code: hand over instead of forcing a route
    'liveaction': ('ai-ad-video / Higgsfield', '실사·생성형 영상은 코드 모션그래픽이 아닙니다'),
    'footage':    ('video-edit-motion-graphics', '기존 영상 편집·자막 작업입니다'),
}

# keyword floor: (regex, need, strength, is_explicit_repo_name)
LEX = [
    (r'매님|manim|3blue1brown', 'math', 3, 1),
    (r'수식|방정식|함수|좌표|미분|적분|확률|통계|분포|복리|기하|증명|벡터|행렬|수학|대기행렬|회귀|곡선|그래프|equation|formula|graph\b|plot\b|calculus|probabilit|geometry|math', 'math', 2, 0),
    (r'픽셀 ?fx|pixelfx', 'pixel', 3, 1),
    (r'픽셀|도트|8 ?비트|16 ?비트|스프라이트|레트로 ?게임|pixel|sprite|8-?bit|retro game', 'pixel', 2, 0),
    (r'리브로사|librosa', 'beat', 3, 1),
    (r'박자|비트마다|비트에|비트 ?싱크|리듬|음악에 맞|노래에 맞|bpm|후렴|드롭|뮤직 ?비디오|오디오 ?리액티브|beat|rhythm|music video|audio.?reactive|sync(ed)? to', 'beat', 2, 0),
    (r'샷 ?크래프트|shot ?craft', 'product', 3, 1),
    (r'카드 ?스택|프롬프트 ?박스|타이핑|앱 소개|앱 홍보|서비스 소개|웹사이트|랜딩|화면 ?녹화|튜토리얼|saas|ui 연출|제품 ?(프로모|홍보|소개|컷)|product (promo|video|launch)|app (promo|demo)|landing page|tutorial', 'product', 2, 0),
    (r'블렌더|blender', 'threeD', 3, 1),
    (r'3d|3 ?차원|입체|모델링|재질|스튜디오 조명|턴테이블|제품 렌더|3d 캐릭터|modeling|turntable|material', 'threeD', 2, 0),
    (r'라피어|rapier', 'physics', 3, 1),
    (r'물리|충돌|낙하|도미노|튕기|튕겨|탄성|중력|마찰|무너지|붕괴|굴러|물리 ?시뮬|내구성|강체|physics|collision|domino|bounc|gravity|rigid.?body|drop test', 'physics', 2, 0),
    (r'오퍼스카|opuscar|레모', 'style', 3, 1),
    (r'스타일로|화풍|수묵|페이퍼 ?컷|종이 ?오리기|붉은 종이|틸트 ?시프트|미니어처|아이소메트릭|아이소매트릭|우키요에|수채|유화|판화|리소그래프|스위스 ?스타일|뉴스릴|다큐|애니메풍|일본 ?애니|셀 ?애니|크레용|칠판|그림책|\bstyle\b|ink wash|paper.?cut|tilt.?shift|isometric|ukiyo|watercolor|risograph|swiss|newsreel|documentary|anime', 'style', 2, 0),
    (r'네온|사이버펑크|hud|홀로그램|아스키|ascii|클레이|스톱 ?모션|펠트|복셀|voxel|크롬|글래스|리퀴드|y2k|콜라주|파티클|손그림|neon|cyberpunk|hologram|clay|stop.?motion|chrome|glass|collage|particle|hand.?drawn', 'tone', 2, 0),
    (r'단면도|청사진|인포그래픽|화이트보드|구조도|분해도|원리를|작동 원리|해부|프로세스|blueprint|cross.?section|infographic|whiteboard|exploded|how .* works', 'diagram', 2, 0),
    (r'키네틱|타이포|로고|인트로|오프닝|타이틀|루프|모프|시상|행사|티저|런치 ?필름|kinetic|typograph|logo|\bintro\b|opener|\btitle|loop|morph|teaser|launch film', 'typeui', 2, 0),
    (r'실사|실제 배우|포토리얼|촬영한 것처럼|모델이 나오|photoreal|live.?action', 'liveaction', 3, 0),
    (r'기존 영상|찍은 영상|촬영 영상|클립을? ?이어|이어 ?붙|컷 ?편집|자막 ?넣|자막 ?처리|existing (video|footage)|trim|subtitle', 'footage', 3, 0),
]
MEDICAL = r'환자|치료|수술|시술|효능|질환|질병|검진|임상|의료기기|위험을? ?(예측|읽)|치료 ?효과|부작용|전후 ?사진|완치|의료 ?광고|진단|처방|patient|treatment|surgery'
PATIENT_ID = r'환자 ?(실명|이름|사진|영상|차트)|차트 ?번호|주민 ?번호|진료 ?기록'


# ----------------------------------------------------------------------------- V: environment probe
def _ver(cmd, pat=r'(\d+)\.(\d+)'):
    exe = shutil.which(cmd[0])
    if not exe: return None
    try:
        out = subprocess.run([exe] + cmd[1:], capture_output=True, text=True, timeout=8)
        m = re.search(pat, (out.stdout or '') + (out.stderr or ''))
        return [int(m.group(1)), int(m.group(2))] if m else [0, 0]
    except Exception:
        return None

def _reach(url):
    curl = shutil.which('curl')
    try:
        if curl:
            r = subprocess.run([curl, '-sI', '-o', os.devnull, '-w', '%{http_code}', '--max-time', '5', url], capture_output=True, text=True, timeout=8)
            return r.stdout.strip()[:1] in ('2', '3')
        import urllib.request
        return urllib.request.urlopen(urllib.request.Request(url, method='HEAD'), timeout=5).status < 400
    except Exception:
        return False

def probe(net=True):
    has = lambda m: importlib.util.find_spec(m) is not None
    p = dict(os=sys.platform, py=list(sys.version_info[:2]), cores=os.cpu_count() or 1,
             node=_ver(['node', '-v']), ffmpeg=_ver(['ffmpeg', '-version'], r'version n?(\d+)\.(\d+)'),
             blender=_ver(['blender', '--version']), git=bool(shutil.which('git')),
             mods={m: has(m) for m in ('numpy', 'scipy', 'playwright', 'librosa', 'manim')},
             pango_dev=False, cached=dict(pixelfx=(CACHE / 'pixelfx' / 'tools' / 'render.mjs').exists(),
                                          rapier=(CACHE / 'rapier' / 'node_modules' / '@dimforge').exists()))
    if shutil.which('pkg-config'):
        try: p['pango_dev'] = subprocess.run(['pkg-config', '--exists', 'pangocairo'], timeout=5).returncode == 0
        except Exception: pass
    p['net'] = {k: _reach(u) for k, u in dict(github='https://raw.githubusercontent.com/github/gitignore/main/README.md',
                                              npm='https://registry.npmjs.org/three/latest', pypi='https://pypi.org/simple/pip/',
                                              remotion='https://remotion.media/').items()} if net else None
    return p

def _ge(v, a, b=0): return bool(v) and (v[0] > a or (v[0] == a and v[1] >= b))

def modes(p, have):
    """route -> (mode, [evidence lines], loss). mode: native | adapter | borrow | handoff | blocked"""
    net = p.get('net') or {}
    unknown_net = p.get('net') is None
    ok = lambda k: unknown_net or net.get(k, False)
    m, node18, node20 = {}, _ge(p['node'], 18), _ge(p['node'], 20)
    pc = 'pc-bridge' in have
    eng = p['mods']['numpy'] and p['mods']['playwright'] and bool(p['ffmpeg'])
    m['engine'] = ('native' if eng else 'blocked', [f"[사실] python {p['py'][0]}.{p['py'][1]}, playwright {'있음' if p['mods']['playwright'] else '없음'}, ffmpeg {'있음' if p['ffmpeg'] else '없음'}"],
                   '' if eng else 'pip install -r requirements.txt && playwright install chromium')
    # R2 manim — manimpango ships no Linux wheel: needs Pango dev headers there
    if p['mods']['manim']:
        m['manim'] = ('native', ['[사실] manim 설치됨'], '')
    elif (p['os'] in ('win32', 'darwin') or p['pango_dev']) and ok('pypi'):
        m['manim'] = ('native', ['[사실] manim 미설치이나 설치 가능(pip install manim)'], '첫 실행 전 설치 1회')
    elif pc:
        m['manim'] = ('handoff', ['[사실] 이 환경은 Pango 개발 헤더가 없어 manimpango 빌드 불가', '[사실] 연결된 PC가 있음'], 'PC(Claude Code)에서 Manim 렌더 → 클립을 받아 엔진에 얹음')
    else:
        m['manim'] = ('borrow', ['[사실] 이 환경은 Pango 개발 헤더가 없어 manimpango 빌드 불가(리눅스 휠 없음)'], 'Manim 문법(축→곡선 그리기→변형)을 엔진으로 구현. 수식 조판은 LaTeX→SVG로 대체')
    # R3 pixelfx — node only; sprite sheet -> engine
    if node18 and (p['cached']['pixelfx'] or (p['git'] and ok('github'))):
        m['pixelfx'] = ('adapter', [f"[사실] node {p['node'][0]} · pixelfx는 의존성 0, 시트 내보내기 가능"], '')
    else:
        m['pixelfx'] = ('borrow', ['[사실] node 18+ 또는 GitHub 접근이 없음'], '엔진의 도트 톤(pixelPass·stepT)으로 직접 그림. 244종 기성 이펙트는 못 씀')
    # R7 rapier — node + npm; bake -> JSON -> engine
    if node18 and (p['cached']['rapier'] or ok('npm')):
        m['rapier'] = ('adapter', [f"[사실] node {p['node'][0]} · Rapier 결정론 시뮬을 JSON으로 구워 엔진에 주입"], '')
    else:
        m['rapier'] = ('borrow', ['[사실] node 18+ 또는 npm 접근이 없음'], '스프링·포물선으로 흉내만 냄. 연쇄 충돌은 부정확')
    # R1 opuscar — native needs Node 20+, ffmpeg 7+, Python 3.11+
    if node20 and _ge(p['ffmpeg'], 7) and _ge(p['py'], 3, 11) and ok('github'):
        m['opuscar'] = ('native', ['[사실] Node 20+ · ffmpeg 7+ · Python 3.11+ 충족'], '')
    elif ok('github'):
        why = 'ffmpeg 7 미만' if not _ge(p['ffmpeg'], 7) else ('Node 20 미만' if not node20 else 'Python 3.11 미만')
        m['opuscar'] = ('borrow', [f"[사실] Opuscar 원본 파이프라인 요건 미충족({why})"], '해당 스타일의 STYLE.md를 실행 시점에 읽고 엔진으로 구현(문서는 스킬·산출물에 복제 금지)')
    else:
        m['opuscar'] = ('borrow', ['[사실] GitHub 접근 불가'], '엔진 내장 23톤 중 가장 가까운 톤으로 대체')
    # R5 shotcraft — Remotion: own Chrome download + company licence
    remo = node18 and ok('npm') and (unknown_net or net.get('remotion', False))
    if remo and 'remotion-license' in have:
        m['shotcraft'] = ('native', ['[사실] Remotion 실행 가능', '[진술] Remotion 라이선스 확인됨'], '')
    elif ok('github'):
        why = 'Remotion 회사 라이선스 미확인' if remo else 'Remotion 전용 Chrome 내려받기 불가'
        m['shotcraft'] = ('borrow', [f"[사실] {why}"], '샷 카드(.md)를 실행 시점에 읽어 같은 연출을 엔진으로 구현. Motion Workbench·剪映 내보내기는 없음')
    else:
        m['shotcraft'] = ('borrow', ['[사실] GitHub 접근 불가'], '엔진의 choreography.md 어휘로 대체')
    # R6 blender
    if 'blender-mcp' in have or p['blender']:
        m['blender'] = ('native', ['[사실] Blender ' + ('MCP 도구 연결됨' if 'blender-mcp' in have else f"{p['blender'][0]}.{p['blender'][1]} 설치됨(헤드리스 bpy 스크립트)")], '')
    elif pc:
        m['blender'] = ('handoff', ['[사실] 이 환경에 Blender 없음', '[사실] 연결된 PC가 있음'], 'PC에서 Blender + MCP 실행 필요(설치 스크립트는 대표님 확인 후에만)')
    else:
        m['blender'] = ('borrow', ['[사실] Blender 없음'], '엔진의 Three.js(--lib three)로 구현. 정교한 모델링·사실적 조명은 제한')
    return m


# ----------------------------------------------------------------------------- E: signals
def read_signals(brief, forced):
    sig, ev = {k: 0 for k in NEEDS}, []
    low = brief.lower()
    for pat, need, s, explicit in LEX:
        hit = re.search(pat, low)
        if hit and s > sig[need]:
            sig[need] = s
            ev.append((need, '[진술]', f"브리프에 '{hit.group(0)}'" + (' (저장소 직접 지명)' if explicit else '')))
    for k, v in forced.items():
        if k in sig and v != sig[k]:
            ev = [e for e in ev if e[0] != k] + [(k, '[가정]', f'Claude 판독 {k}={v} (브리프에 글자 그대로는 없음)')]
            sig[k] = v
    return sig, ev

def grade(brief, dur, audience, primary, medical):
    g, why = 2, ['되돌릴 수 있으나 재렌더 비용 발생']
    if dur <= 10 and audience != 'public': g, why = 1, ['10초 이하 내부용: 다시 만들기 쉬움']
    if audience == 'public' or dur > 60 or primary == 'blender':
        g, why = 3, [x for x in ['외부 공개' if audience == 'public' else '', '60초 초과' if dur > 60 else '', '3D 렌더는 재작업 비용 큼' if primary == 'blender' else ''] if x]
    if audience == 'public' and medical: g, why = 4, ['외부 공개 + 의료 표현: 의료광고 규제·평판']
    return g, why

GRADE = {1: ('Low', 0, '프로토타입 생략, 바로 제작'), 2: ('Medium', 1, '주 경로 5초 프로토타입 → 승인 후 확장'),
         3: ('High', 3, '상위 2개 경로 5초 프로토타입 비교 → 승인 후 확장'), 4: ('Extra High', 3, '상위 2개 프로토타입 + 문구·라이선스 게이트 + 스틸 승인')}

QUESTIONS = [
    ('무엇을 보여 주는 영상입니까?', ['수식·데이터 원리', '제품·서비스 화면', '입체(3D) 사물·공간', '분위기·스타일 중심'], 'primary'),
    ('음악이 있습니까?', ['제가 가진 곡 사용', '새로 만들어 주세요', '음악 없이'], 'beat'),
    ('어디서 만듭니까?', ['Claude 앱(클라우드)만', 'PC 연결됨', 'Claude Code(PC)'], 'env'),
]

def budget(dur, cores, heavy):
    lo, hi = (0.05, 0.35)
    f = dur * 60 * 4
    return f, round(f * lo / max(1, cores) / 60, 1), round(f * (hi if heavy else 0.12) / max(1, cores) / 60, 1)

STEPS = {
    ('engine', 'native'): ['0a~1b 게이트 → scene.js → build.py → render.py stills'],
    ('manim', 'native'): ['pip install manim (최초 1회)', 'manim -qh --fps 60 [-t] scene.py Scene  → 전체를 Manim으로, 또는 투명 클립을 엔진에 loadVideo로 합성'],
    ('manim', 'handoff'): ['PC에서: pip install manim → manim -qh --fps 60 -t scene.py Scene', '받은 클립을 ffmpeg -g 1 로 재인코딩 → 엔진 loadVideo'],
    ('manim', 'borrow'): ['축 → 선 그리기(dash progress) → 모프의 Manim 문법을 engine 인포그래픽 톤으로 구현', '수식: latex + dvisvgm → SVG → 이미지로 로드'],
    ('pixelfx', 'adapter'): ['python scripts/pixelfx_sheet.py list <단어>', 'python scripts/pixelfx_sheet.py bake fire/torch --out fx_torch.json', 'build.py --data FX_TORCH=fx_torch.json → 엔진에서 stepT로 프레임 재생'],
    ('pixelfx', 'borrow'): ['tones.md 도트&픽셀 레시피(pixelPass, stepT 8~12fps)'],
    ('rapier', 'adapter'): ['world.json 작성(바닥·도미노·공 등)', 'node scripts/physics_bake.mjs world.json phys.json', 'build.py --data PHYS=phys.json → 엔진에서 physAt(PHYS, id, t)'],
    ('rapier', 'borrow'): ['포물선+스프링으로 근사, 충돌 시점은 손으로 지정'],
    ('opuscar', 'native'): ['claude plugin marketplace add lemomo-ai/lemo-opuscar → install', '스타일 지명 → Opuscar의 AGENTS.md 절차 그대로'],
    ('opuscar', 'borrow'): ['git clone --depth 1 lemomo-ai/lemo-opuscar (격리 폴더, 실행 안 함)', 'styles/<style>/STYLE.md 를 읽고 팔레트·모션 법칙만 채택', 'tones.md의 가까운 톤 레시피로 엔진에서 구현 · 출처 표기 "Lemo-Opuscar by Lemomo (LemoLab)"'],
    ('shotcraft', 'native'): ['npx skills add Vincentwei1021/video-shotcraft', '샷 카드 이름 지명 → Remotion 렌더'],
    ('shotcraft', 'borrow'): ['references/shots/<category>/<card>.md 를 읽고 파라미터(타이밍·이징·카메라)만 채택', '엔진의 스프링·카메라로 구현, QA는 qa.py'],
    ('blender', 'native'): ['Blender MCP(bl_* 또는 mcp-for-blender)로 씬·재질·조명·카메라 → 60fps 렌더', '물리가 필요하면 Rapier 구운 궤적 또는 Blender 강체'],
    ('blender', 'handoff'): ['대표님 PC에 Blender와 MCP 설치 확인(설치 명령은 보여 드리고 승인 후 실행)', '그 전까지는 Three.js 프로토타입으로 방향 확인'],
    ('blender', 'borrow'): ['build.py --lib three · gl3()/chromeEnv()/drawGL()'],
}


# ----------------------------------------------------------------------------- J: judge
def decide(brief, dur=30, audience='internal', music='unknown', have=(), forced=None, p=None, net=True, final=120):
    forced, have = forced or {}, set(have)
    p = p or probe(net)
    sig, sev = read_signals(brief, forced)
    md = modes(p, have)
    fit = {r: round(R['base'] + sum(w * sig[n] for n, w in R['w'].items()), 2) for r, R in ROUTES.items()}
    rank = sorted(fit, key=lambda r: -fit[r])
    for r in ROUTES:                       # a repo the user names outright wins the tie-break
        if any(e[0] == ROUTES[r]['home'] and '직접 지명' in e[2] for e in sev): fit[r] += 2
    rank = sorted(fit, key=lambda r: -fit[r])
    named = {r for r in ROUTES if any(e[0] == ROUTES[r]['home'] and '직접 지명' in e[2] for e in sev)}
    primary = rank[0]
    # the engine is the generalist canvas: a specialist whose home need is clearly asked for outranks it
    eng_home = max(sig['typeui'], sig['tone'], sig['diagram'])
    spec = [r for r in rank if r != 'engine' and sig[ROUTES[r]['home']] >= 2]
    if primary == 'engine' and eng_home < 2 and spec: primary = spec[0]
    # a style is an art-direction LAYER when the subject itself calls for another method (Manim + Opuscar, ...)
    layer = None
    if primary == 'opuscar' and 'opuscar' not in named:
        subj = [r for r in rank if ROUTES[r]['home'] in ('math', 'pixel', 'physics', 'product') and sig[ROUTES[r]['home']] >= 2]
        if subj: primary, layer = subj[0], 'opuscar'
    medical = bool(re.search(MEDICAL, brief)); patient = bool(re.search(PATIENT_ID, brief))
    g, gwhy = grade(brief, dur, audience, primary, medical)
    strength, qmax, proto = GRADE[g]
    supports = [r for r in rank if r not in (primary, 'engine') and sig[ROUTES[r]['home']] >= 2
                and not (primary == 'opuscar' and r == 'blender' and 'blender' not in named)]   # Opuscar has its own coded-3D styles
    audio = sig['beat'] >= 1 or music == 'yes'
    content = sum(sig[k] for k in NEEDS if k not in ('liveaction', 'footage'))
    exit_to = next((k for k in EXITS if sig[k] >= 3 and content == 0), None)
    mode, mev, loss = md[primary]
    rivals = [r for r in rank if r != primary and r not in supports and not (r == 'engine' and eng_home < 2 and primary != 'engine')
              and not (primary == 'opuscar' and r == 'blender' and 'blender' not in named)]
    second = rivals[0]
    gap = (fit[primary] - fit[second]) / max(1e-9, fit[primary])
    stated = any(e[0] in ROUTES[primary]['w'] and e[1] == '[진술]' for e in sev) or (primary == 'engine' and audio)
    notice = ''
    if primary in named and mode not in ('native', 'adapter'):
        notice = f"지명하신 {ROUTES[primary]['name']} 원본은 이 작업공간에서 돌릴 수 없어 '{MODE_KO[mode]}' 방식으로 갑니다"

    kills, gates = [], []
    if patient: kills.append('환자 식별 정보가 브리프에 있음 → 식별 정보를 빼기 전에는 제작하지 않음')
    if mode == 'blocked': kills.append(f"{ROUTES[primary]['name']} 실행 불가: {loss}")
    if medical: gates.append('의료 표현 포함: 문구(효과·전후·치료 표현)는 대표님 확인 후 화면에 올림. 환자 식별 정보 금지')
    if 'opuscar' in [primary] + supports: gates.append('Opuscar STYLE.md는 읽고 따르기만 함. 스킬·GitHub·납품물에 문서 복제 금지(CC BY-NC), 크레딧 표기')
    if 'shotcraft' in [primary] + supports and md['shotcraft'][0] == 'native': gates.append('Remotion은 회사 사용 시 유료 라이선스일 수 있음')
    if 'blender' in [primary] + supports: gates.append('mcp-for-blender는 2.4.0부터 GPL-3.0: 코드를 스킬에 복사하지 않음(렌더 결과물은 무관). PC 설치 스크립트는 승인 후 실행')
    gates.append('제3자 저장소는 격리 폴더에 받고, 설치 스크립트는 읽은 뒤에만 실행')

    questions = []
    if exit_to:
        verdict, reason = 'NO', f"{EXITS[exit_to][1]} → {EXITS[exit_to][0]} 스킬이 맞습니다"
    elif kills:
        verdict, reason = 'NO', kills[0]
    elif content == 0 or (content == sig['beat'] and not audio):
        verdict, reason = 'TOO TOUGH', '브리프에 제작 방식을 가를 단서가 없습니다(모호한 요청은 평균값 영상이 됩니다)'
        questions = QUESTIONS[:max(1, qmax)]
    elif g >= 3 and not stated:
        verdict, reason = 'TOO TOUGH', '주 경로를 떠받치는 단서가 [가정]뿐입니다'
        questions = QUESTIONS[:1]
    elif gap < 0.15 and g >= 2:
        verdict, reason = 'TOO TOUGH', f"{ROUTES[primary]['name']}와 {ROUTES[second]['name']}의 적합도 차가 {gap:.0%}뿐입니다. 5초 프로토타입 두 개로 가릅니다"
    else:
        verdict, reason = 'YES', f"주제 적합도 1위({fit[primary]} vs {fit[second]}), 실행 방식 {mode}"

    heavy = primary in ('blender',) or sig['threeD'] >= 2 or 'glass' in brief.lower()
    frames, tlo, thi = budget(dur, p['cores'], heavy)
    ladder = {name: list(budget(sec, p['cores'], heavy)[1:]) for name, sec in (('sample5', 5), ('cut30', 30), ('final', final))}
    conf = '높음' if verdict == 'YES' and mode in ('native', 'adapter') and gap >= 0.3 and stated else ('중간' if verdict == 'YES' else '낮음')
    steps = []
    for r in [primary] + supports:
        steps += [f"{ROUTES[r]['n']} {x}" for x in STEPS.get((r, md[r][0]), [])]
    if audio:
        steps.append('R4 python scripts/beats.py song.mp3 --drop-at <히어로 시각> → python scripts/beats_xcheck.py song.mp3 (librosa와 BPM 대조)')
    return dict(brief=brief, verdict=verdict, reason=reason, grade=f'D{g}', strength=strength, grade_why=gwhy, prototype=proto,
                primary=primary, mode=mode, loss=loss, notice=notice, layer=layer, second=second, supports=supports, audio=audio, exit=EXITS[exit_to][0] if exit_to else None,
                fit=fit, rank=rank, signals=sig, signal_evidence=[list(e) for e in sev], modes={r: list(md[r]) for r in md},
                gates=gates, kills=kills, questions=[dict(q=q, options=o, changes=c) for q, o, c in questions],
                budget=dict(subframes=frames, minutes=[tlo, thi], ladder=ladder, final=final, cores=p['cores'], basis='SKILL.md 실측 0.05~0.35 s/서브프레임'),
                confidence=conf, steps=steps, dur=dur, audience=audience, probe=p)


MODE_KO = dict(native='원본 그대로 실행', adapter='결과를 구워 엔진에 주입', borrow='레시피만 빌려 엔진으로 구현', handoff='연결된 PC에서 실행', blocked='실행 불가')
_v = lambda v: f'{v[0]}.{v[1]}' if v else '없음'

def to_md(d):
    R = ROUTES
    P = R[d['primary']]
    L = []
    if d['verdict'] == 'YES':
        sup = ''.join(f" + {R[s]['name']}" for s in d['supports']) + (' + 비트 분석' if d['audio'] else '')
        L.append(f"대표님, 이 주제는 {P['n']} {P['name']}{sup} 방식이 가장 적합합니다({MODE_KO[d['mode']]})." + (f" 다만 {d['notice']}." if d['notice'] else ''))
    elif d['verdict'] == 'NO':
        L.append(f"대표님, 이 요청은 그대로는 진행하지 않는 것이 맞습니다. {d['reason']}.")
    else:
        L.append(f"대표님, 아직 경로를 확정할 수 없습니다. {d['reason']}.")
    L += ['', '⚡ JEV 3초 브리핑',
          f"- 판정: {d['verdict']} · 등급 {d['grade']} · 추론 {d['strength']} ({', '.join(d['grade_why'])})",
          f"- 추천 경로: {P['n']} {P['name']} · {MODE_KO[d['mode']]} [{d['mode']}]" + (f" — 손실: {d['loss']}" if d['loss'] else ''),
          f"- 함께 쓰는 경로: " + (', '.join(f"{R[s]['name']}[{d['modes'][s][0]}]" + (' (아트 디렉션 레이어)' if s == d['layer'] else '') for s in d['supports']) or '없음') + (' · R4 비트 분석' if d['audio'] else ''),
          f"- 버린 경로: " + (', '.join(f"{R[r]['name']}({d['fit'][r]:g})" for r in d['rank'] if r != d['primary'] and r not in d['supports'] and d['fit'][r] > 0) or '해당 없음'),
          f"- 신뢰도: {d['confidence']} — 뒤집히는 조건: 5초 프로토타입이 의도와 다를 때, 또는 실행 환경이 바뀔 때",
          '', 'E 근거 (하중 근거 ★)']
    for need, tag, txt in d['signal_evidence']:
        star = '★' if need in P['w'] else ''
        L.append(f"- {star}{tag} {txt}")
    for line in d['modes'][d['primary']][1]:
        L.append(f"- ★{line}")
    for s in d['supports']:
        L.append(f"- {d['modes'][s][1][0]} → {R[s]['name']} [{d['modes'][s][0]}]")
    L.append(f"- [사실] 라이선스: {P['lic']}")
    b = d['budget']
    L += ['', 'V 검증', f"- 환경 실측: python {_v(d['probe']['py'])} · node {_v(d['probe']['node'])} · ffmpeg {_v(d['probe']['ffmpeg'])} · blender {_v(d['probe']['blender'])} · 코어 {b['cores']}" + (' · 네트워크 미점검' if d['probe'].get('net') is None else ''),
          f"- 렌더 예산(60fps × 4서브프레임, 코어 {b['cores']}): 5초 샘플 {b['ladder']['sample5'][0]}~{b['ladder']['sample5'][1]}분 · 30초본 {b['ladder']['cut30'][0]}~{b['ladder']['cut30'][1]}분 · 최종 {int(b['final'])}초 {b['ladder']['final'][0]}~{b['ladder']['final'][1]}분 [{b['basis']}]"]
    if b['ladder']['final'][1] > 45: L.append('- 최종본 렌더가 길어집니다: --sub 2 로 낮추거나 PC(코어 많은 쪽)에서 렌더 권장')
    L += [f"- 게이트: {x}" for x in d['gates']]
    if d['questions']:
        L += ['', f"사전 질문 (판정을 바꾸는 것만, 최대 {len(d['questions'])}개)"] + [f"- {q['q']}  ( {' / '.join(q['options'])} )" for q in d['questions']]
    L += ['', '리스크와 효과', f"- 1차 효과: 주제에 맞는 제작 문법을 처음부터 써서 '평균값 영상'을 피함",
          '- 2차 효과: 경로·환경·손실이 기록으로 남아 다음 영상의 판정이 빨라지고, 저장소 버전이 바뀌면 재검토 근거가 됨',
          '- 조기 경보: 프로토타입 스틸이 톤 설명과 다름 · 렌더가 예산의 2배 초과 · 저장소 설치 실패']
    if d['steps']:
        L += ['', '다음 행동'] + [f"{i + 1}. {s}" for i, s in enumerate(d['steps'])] + [f"{len(d['steps']) + 1}. {d['prototype']}"]
    L += ['', f"재검토: 5초 프로토타입 스틸 확인 시점 · 저장소 주 버전이 바뀔 때", '외부 모델 미호출 · 내부 5역할']
    return '\n'.join(L)


# ----------------------------------------------------------------------------- regression set
CLOUD = dict(os='linux', py=[3, 13], cores=2, node=[22, 0], ffmpeg=[6, 1], blender=None, git=True, pango_dev=False,
             mods=dict(numpy=True, scipy=True, playwright=True, librosa=True, manim=False), cached=dict(pixelfx=False, rapier=False),
             net=dict(github=True, npm=True, pypi=True, remotion=False))
PC = dict(CLOUD, os='win32', ffmpeg=[7, 1], blender=[4, 2], mods=dict(CLOUD['mods'], manim=True), net=dict(CLOUD['net'], remotion=True))
CASES = [  # brief, kwargs, expectations
    ('복리가 왜 무서운지 원금이 시간에 따라 곡선을 그리며 불어나는 모습을 매님으로 그려 줘', {}, dict(primary='manim', mode='borrow', verdict='YES')),
    ('복리가 왜 무서운지 원금이 시간에 따라 곡선을 그리며 불어나는 모습', dict(p=PC), dict(primary='manim', mode='native')),
    ('픽셀 FX 저장소로 중세 기사와 마법사의 멋진 결투 장면을 만들어 줘', {}, dict(primary='pixelfx', mode='adapter')),
    ('이 노래의 박자를 분석해서 클립을 비트마다 바꿔 줘. 후렴에만 컷을 더 빠르게', {}, dict(primary='engine', audio=True, verdict='YES')),
    ('이 저장소를 참고해 카드 스택 모션그래픽으로 우리 앱 소개 영상을 만들어 줘', {}, dict(primary='shotcraft', mode='borrow')),
    ('도미노가 연쇄로 쓰러지는 장면', dict(dur=8), dict(primary='rapier', mode='adapter', grade='D1')),
    ('신제품을 3D로 모델링해서 스튜디오 조명과 카메라로 돌려 보여 줘', dict(p=PC), dict(primary='blender', mode='native', grade='D3')),
    ('신제품을 3D로 모델링해서 스튜디오 조명과 카메라로 돌려 보여 줘', {}, dict(primary='blender', mode='borrow')),
    ('레모 오퍼스카에서 틸트 시프트 미니어처 스타일로 우리 동네 카페를 소개하는 20초 영상', dict(dur=20), dict(primary='opuscar', mode='borrow')),
    ('수묵화 스타일로 우리 회사 소개 영상을 30초로. 전체 색감은 남색 위주로 절제', dict(p=PC), dict(primary='opuscar', mode='native')),
    ('NDB 이달의 빛나는 직원 시상식 오프닝 타이틀', {}, dict(primary='engine', mode='native', verdict='YES')),
    ('공이 계단을 튕기며 떨어지는 3D 영상', dict(p=PC), dict(both=('blender', 'rapier'), primary='blender', verdict='YES')),
    ('제품 내구성 낙하 테스트 시뮬레이션을 3D로', dict(p=PC), dict(both=('blender', 'rapier'))),
    ('병상 가동률과 대기시간의 관계를 대기행렬 수식과 그래프로 설명하는 내부 교육 영상', {}, dict(primary='manim')),
    ('정규분포가 왜 종 모양인지 다큐 스타일로 설명', dict(p=PC), dict(both=('manim', 'opuscar'), primary='manim', layer='opuscar', verdict='YES')),
    ('척추 내시경 수술의 작동 원리를 단면도로 보여 주는 환자 교육 영상', dict(audience='public'), dict(primary='engine', grade='D4')),
    ('멋진 애니메이션을 만들어 줘', {}, dict(verdict='TOO TOUGH')),
    ('기존 촬영 영상 3편을 이어 붙이고 자막 넣어 줘', {}, dict(verdict='NO', exit='video-edit-motion-graphics')),
    ('실사 모델이 나오는 병원 광고', {}, dict(verdict='NO', exit='ai-ad-video / Higgsfield')),
    ('kinetic typography logo reveal synced to the beat', {}, dict(primary='engine', audio=True)),
    ('환자 실명과 차트 번호가 보이는 수술 전후 사진으로 홍보 영상', dict(audience='public'), dict(verdict='NO')),
    ('우리 병원 소개 영상', dict(audience='public', forced=dict(style=2)), dict(verdict='TOO TOUGH')),
    ('도미노가 연쇄로 쓰러지는 장면', dict(p=dict(CLOUD, node=None)), dict(primary='rapier', mode='borrow')),
    ('인디 게임 홍보 트레일러를 레트로 도트 그래픽으로, 타격 이펙트와 효과음까지', {}, dict(primary='pixelfx', medical_gate=False)),
    ('숏폼 릴스: 음악 비트에 맞춰 제품 컷 전환이 빠른 제품 홍보 영상', dict(music='yes'), dict(primary='shotcraft', audio=True, verdict='YES')),
    ('우리 병원 로고 리빌 5초 루프', dict(dur=5), dict(primary='engine', grade='D1', verdict='YES')),
    ('explain Bayes theorem with animated equations and probability graphs', dict(p=PC), dict(primary='manim', mode='native')),
    ('쌓아 둔 블록 탑이 무너지는 장면', {}, dict(primary='rapier')),
    ('다크 네온 톤으로 AI 보안 서비스 인트로', {}, dict(primary='engine', mode='native')),
    ('Add a subtitle track to my existing video', {}, dict(verdict='NO', exit='video-edit-motion-graphics')),
    ('틸트 시프트 미니어처 3D 스타일로 병원 주변 동네 소개', dict(p=PC), dict(verdict='YES', primary='opuscar', mode='native')),
    ('매님으로 푸리에 급수 설명', dict(have=['pc-bridge']), dict(primary='manim', mode='handoff', verdict='YES')),
]

def selftest():
    bad = 0
    for brief, kw, exp in CASES:
        kw = dict(kw); kw.setdefault('p', CLOUD)
        d = decide(brief, **kw)
        miss = []
        for k, v in exp.items():
            if k == 'both':
                got = {d['primary'], *d['supports']}
                if not set(v) <= got: miss.append(f"both{v} got {sorted(got)}")
            elif k == 'medical_gate':
                if any('의료' in x for x in d['gates']) != v: miss.append('medical gate')
            elif d.get(k) != v: miss.append(f"{k}: want {v} got {d.get(k)}")
        bad += bool(miss)
        print(('FAIL ' if miss else 'ok   ') + f"{d['verdict']:<9} {d['grade']} {d['primary']:<9}[{d['mode']:<7}] +{','.join(d['supports']) or '-'}{' +audio' if d['audio'] else ''}  | {brief[:44]}" + (f"   <- {miss}" if miss else ''))
    print(f"{len(CASES) - bad}/{len(CASES)} passed")
    return bad


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('brief', nargs='?'); ap.add_argument('--dur', type=float, default=30)
    ap.add_argument('--final', type=float, default=120, help='planned final length in seconds (90-180)')
    ap.add_argument('--audience', choices=['internal', 'public'], default='internal')
    ap.add_argument('--music', choices=['yes', 'no', 'unknown'], default='unknown')
    ap.add_argument('--have', default=''); ap.add_argument('--signals', default='')
    ap.add_argument('--env-json'); ap.add_argument('--no-net', action='store_true')
    ap.add_argument('--json'); ap.add_argument('--md')
    ap.add_argument('--probe', action='store_true'); ap.add_argument('--selftest', action='store_true')
    a = ap.parse_args()
    if a.selftest: sys.exit(1 if selftest() else 0)
    if a.probe: print(json.dumps(probe(not a.no_net), ensure_ascii=False, indent=1)); return
    if not a.brief: ap.error('brief required')
    forced = {k: int(v) for k, v in (x.split('=') for x in a.signals.split(',') if x)}
    bad = set(forced) - set(NEEDS)
    if bad: ap.error(f"unknown need(s) {sorted(bad)}; use {NEEDS}")
    p = json.loads(pathlib.Path(a.env_json).read_text(encoding='utf-8')) if a.env_json else None
    d = decide(a.brief, a.dur, a.audience, a.music, [h for h in a.have.split(',') if h], forced, p, not a.no_net, a.final)
    md = to_md(d)
    if a.json: pathlib.Path(a.json).write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding='utf-8')
    if a.md: pathlib.Path(a.md).write_text(md, encoding='utf-8')
    print(md)

if __name__ == '__main__':
    main()
