# 🎬 motion-film — World-Best Code-Driven Motion Graphics Engine

> **"Every pixel is a pure mathematical function of time: $P = f(t)$"**  
> Remotion의 무거운 React/Node/Webpack 종속성을 100% 제거하고, 60fps 결정론적 캔버스 렌더링, 서브프레임 모션 블러, 음악 비트·악기별 스템 동기화, **23가지 비주얼 톤**, 자동화 프레임 차분 QA 게이트, **자가검증·자가학습 루프**를 탑재한 코드 기반 모션그래픽 엔진입니다.

[![Version](https://img.shields.io/badge/version-v3.0%20(2026--10--18)-purple.svg)](#-v30-업데이트-2026-10-18)
[![Python](https://img.shields.io/badge/Python-3.10%2B-blue.svg)](https://www.python.org/)
[![Playwright](https://img.shields.io/badge/Renderer-Playwright--Chromium-2ea44f.svg)](https://playwright.dev/)
[![FFmpeg](https://img.shields.io/badge/FFmpeg-required-red.svg)](https://ffmpeg.org/)
[![Three.js](https://img.shields.io/badge/3D-Three.js%20r160-black.svg)](https://threejs.org/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## 🆕 v3.0 업데이트 (2026-10-18)

| 영역 | 추가·변경 내용 |
| :--- | :--- |
| **비주얼 톤 23종** | `references/tones.md` — 손그림·청사진·크롬 3D·픽셀·다크 네온·사이버펑크·HUD·ASCII·클레이·스톱모션·수묵화·옛 필름 등 23개 톤. 톤마다 **어울리는 콘텐츠 · 모션 법칙 · 엔진 구현 레시피 · 해제되는 기본값**을 표로 정리 |
| **컨셉 게이트 "세 가지 질문"** | 모든 영상은 비트맵 전에 ① 어떤 옷(톤)이 어울리나 ② 그 옷에 맞는 이야기 방식은 ③ 어떤 모션 법칙으로 움직이나 — 를 한 줄씩 확정 |
| **자가검증 · 자가학습 · 자가발전** | `references/self-verification.md` — 게이트 체크리스트(0a~8), 커버리지 표, 회고 절차, **Lessons Log**(사용자 수정 사항이 날짜별 규칙으로 누적). 목표: **1차 버전 수락** |
| **원테이크 월드 저니** | `references/world-journey.md` + `examples/world_journey_demo.js` — 한 문장 = 한 세계, 고정된 캐릭터(anchored walker), 경계마다 모프. 15초 16:9, 6개 톤 연결, QA PASS |
| **악기별 스템 분석** | `scripts/stems.py` — kick/snare/hats 온셋, bass/mid 엔벨로프를 분리해 **악기마다 다른 시각 요소**를 구동 (오디오 리액티브 톤) |
| **진짜 3D** | `build.py --lib three` — Three.js r160 UMD 인라인, `gl3()` / `drawGL()` / `chromeEnv()` |
| **병렬 샤드 렌더** | `render.py start --nshard N` — 코어당 1개 워커, 샤드별 진행률(`progress<k>.json`)·로그·PID |
| **QA 확장** | `qa.py --stepped a:b` (픽셀·스톱모션의 의도된 계단 움직임 면제), `--accents stems.json:snare,kick` (온셋 위 플래시는 의도된 악센트로 분류) |
| **16:9 · 한글 레퍼런스** | `examples/helpers_16x9_kr.js` (한글 글자 상승 텍스트, flood, 아이콘 등), `examples/ndb_awards_16x9_kr.js` (최종 수락된 90초 NDB 어워즈 필름) |
| **엔진 수정** | 대용량(15 MB) 한글 폰트 HTML에서 씬 파싱 전 실행되던 문제 → `DOMContentLoaded` 대기, 16:9 캔버스 지원 |
| **Windows 호환 유지** | 모든 스크립트 UTF-8 콘솔/파일 I/O, `DETACHED_PROCESS` 워커, PID 기반 생존 확인, ffmpeg concat 경로 `as_posix()` |

---

## 🏛️ 1. 왜 Remotion을 압도하는가? (Remotion vs motion-film)

| 비교 항목 | 기존 Remotion 방식 | **motion-film** |
| :--- | :--- | :--- |
| **의존성** | Node.js, React, Webpack/Vite, 500MB+ `node_modules` | **0-npm · 단일 HTML + Python Playwright** |
| **프레임 결정론** | React 렌더 사이클·비동기 훅으로 프레임 스킵 가능 | **`draw(t)` 순수 함수 — 100% 프레임 재현** |
| **모션 블러** | CSS 가짜 블러 또는 고비용 후처리 | **물리 서브프레임 샘플링 + FFmpeg `tmix`** |
| **오디오 싱크** | 파일 시작점 기준 배치 | **SFX 측정 피크 정렬 + 악기별 스템 구동** |
| **룩 (Look)** | 개발자가 매번 처음부터 | **23개 톤 카탈로그 — 톤별 모션 법칙·레시피 내장** |
| **품질 검증** | 육안 수동 검수 | **`qa.py` 프레임 미분: Pop · Hold · Loop Seam 자동 판정** |
| **중단 복구** | 중단 시 0%부터 재렌더 | **3초 청크 + 샤드 병렬 — 마지막 청크부터 재개** |
| **학습** | 없음 | **Lessons Log — 사용자 수정이 다음 실행의 규칙이 됨** |

---

## ⚡ 2. 아키텍처 (Core Architecture)

```
[ Concept Gate ] ──▶ 톤(옷) · 이야기 방식 · 모션 법칙  ← references/tones.md
         │
[ Scene Definition ] ──▶ scene.js (CONFIG + STATES + draw(t))
         │
[ Build ] ──▶ build.py ➔ ONE self-contained HTML
         │      (Base64 폰트 + engine.js [+ --lib three] [+ --data STEMS=stems.json])
         │
         ├─▶ 1. Stills Preview   ──▶ render.py stills --beats ➔ contact_sheet.jpg
         ├─▶ 2. Acoustic Lock    ──▶ beats.py (BPM/Drop) · stems.py (kick/snare/hats/bass/mid)
         │                            audio.py (SFX 피크 믹스, -14 LUFS)
         ├─▶ 3. Chunk Render     ──▶ render.py start --nshard N (3s 청크, 서브프레임 tmix)
         ├─▶ 4. Assemble         ──▶ render.py assemble ➔ film.mp4
         ├─▶ 5. QA Gate          ──▶ qa.py (pops=0, holds=0, loop=PASS, --stepped / --accents)
         └─▶ 6. Kakao Master     ──▶ kakao_audio_master.py (48 kHz, TP ≤ -2.5 dBTP)  [선택]
```

### 핵심 원리
- **시간의 순수 함수** — `Date.now()`, `Math.random()`(→ `rng(seed)`), CSS transition 배제. 같은 `t`는 언제나 같은 픽셀.
- **Closed-form 스프링** — `spring`, `springState`, `dualEdge`(리퀴드 탭/필), `dragValue` & `rubber`.
- **서브프레임 모션 블러** — 프레임당 N개 서브프레임을 `tmix`로 합성.
- **측정 피크 오디오** — 파일 시작점이 아니라 실제 파형 피크를 시각 타격 지점에 맞춤. EBU R128 -14 LUFS.
- **프레임 차분 QA** — 128×128 그레이스케일 미분으로 1프레임 튐, 1초 이상 정지, 루프 솔기 판정. `verdict: "PASS"` 없이는 납품 금지.

---

## 🎨 3. 23가지 비주얼 톤 (Tone Catalog)

톤은 "스타일"이 아니라 **옷 + 모션 법칙**입니다. 톤을 고르면 기본 아트 디렉션(오프화이트 미니멀 UI)이 그 톤의 팔레트·움직임으로 교체되고, 그 톤에 허용된 금지 항목만 풀립니다.

| 그룹 | 톤 | 대표 모션 법칙 |
| :--- | :--- | :--- |
| **Ⅰ. 정보 · 스토리텔링** | 손그림, 콜라주, 화이트보드, 인포그래픽, 미니멀 UI, 청사진, 단면도 | 꽃잎이 안→밖으로 하나씩 · 비트에 탁탁 붙음 · 내레이션 순간에 마커가 그림 · 외곽선 → 치수선 → 부품 안착 |
| **Ⅱ. 깊이 · 공간 · 레트로** | 크롬 & 유리(Y2K), 시네마틱 3D 공간, 복셀, 도트 & 픽셀, 오디오 리액티브 | 서두르지 않는 회전과 빛의 미끄러짐 · 원테이크 카메라 · 칸 단위 계단 움직임 · 악기마다 다른 움직임 |
| **Ⅲ. 미래 기술 · 개발자** | 제너레이티브 파티클, 다크 네온, 사이버펑크, HUD/홀로그램, ASCII | 입자 덩어리가 흩어졌다 다음 형태로 재결합 · 보일 것만 밝힘 · 시차 + 비 + 젖은 바닥 반사 |
| **Ⅳ. 아날로그 · 캐릭터 · 시대** | 클레이, 스톱모션(펠트), 카툰 캐릭터, 애니메, 수묵화, 옛 필름 | 스쿼시 & 스트레치 · 의도된 12 fps · 정지 그림 + 카메라만 이동 · 먹이 천천히 번지고 여백을 남김 |

전체 표(어울리는 콘텐츠 · 구현 레시피 · 해제되는 기본값)와 **악기 → 시각 매핑 표**는 [`references/tones.md`](references/tones.md)에 있습니다.

---

## ✅ 4. 자가검증 게이트 (Self-Verification Gates)

실제 실패에서 만들어진 게이트입니다. 어느 것도 건너뛰지 않습니다.

| 게이트 | 통과 조건 |
| :--- | :--- |
| **0a 소스 캡처** | URL을 WebFetch **와** 실제 브라우저로 모두 읽음 (JS 렌더 사이트 대비), `source_facts.md` 작성 |
| **0b 컨셉** | 목적 + 히어로 콘텐츠 한 문장, 세 가지 질문(톤 · 이야기 방식 · 모션 법칙) 확정 |
| **1 비트맵** | 모든 비트에 시각 변화, 드롭에 히어로, 모프 동사 |
| **1b 커버리지 표** | 모든 소스 사실 → 씬/시간 → 크기 등급. 실제 데이터가 있으면 `○○○` 플레이스홀더 금지 |
| **3 스틸 검수** | 가독성, 히어로가 가장 큼, 겹침·넘침 없음, 텍스트 스왑 ≥ 0.35 s, 브랜드 컬러 |
| **6 QA** | `verdict: PASS` + 비트별 시트 + **프레임 0 직접 확인** |
| **7 납품** | 대체 소재(stand-in)와 **창작 문구(INVENTED) 목록** 명시 |
| **8 회고** | 사용자 수정 → (a) 누락 사실 (b) 컨셉 (c) 레이아웃 (d) 기술 (e) 취향 분류 → Lessons Log에 날짜별 규칙 추가 |

---

## 👑 5. 미니멀 UI 톤의 품질 기준 & 카카오톡 오디오 표준

[`references/opus-mastery.md`](references/opus-mastery.md) — 미니멀 UI 톤에서의 5대 불변 원칙(다른 톤을 선택하면 그 톤의 법칙이 우선합니다).

1. **Never Cut, Never Crossfade** — 모든 요소는 이전 도형의 모프 또는 `iris` 전이.
2. **Liquid Glass & Chromatic Rim** — 실시간 캡처 굴절, 테두리 색수차, 대각 스페큘러 림.
3. **Procedural Parallax & Grain** — 살아 있는 배경, 상시 유영 입자, 필름 그레인.
4. **Size-Compensated Framing** — 객체 크기 변화 시 화면 점유율 자동 보정.
5. **Kinetic Typography & Rolling Counters** — 텍스트 오버슈트 안착, 숫자 롤링.

**카카오톡 공유 시 음성 깨짐 방지** — 44.1 kHz 마스터나 True Peak > -1 dBTP는 카톡의 저비트레이트 AAC 재압축에서 클리핑됩니다. 최종 MP4에 `kakao_audio_master.py`를 적용하세요: 48 kHz, -15 LUFS, True Peak ≤ -2.5 dBTP, 내레이션 시 BGM -10 dB 더킹, `+faststart`.

---

## 🛠️ 6. 빠른 시작 (Quick Start)

### 설치
```bash
git clone https://github.com/sunjongos/motion-film.git
cd motion-film
pip install -r requirements.txt
playwright install chromium
# FFmpeg / FFprobe 를 PATH에 등록
```

### 통합 CLI (`motion_film_cli.py`)
```bash
python scripts/motion_film_cli.py init my_project              # 새 프로젝트 템플릿
python scripts/motion_film_cli.py stills scene.js --beats      # 비트별 콘택트 시트
python scripts/motion_film_cli.py render scene.js --out film.mp4 --qa
python scripts/motion_film_cli.py qa film.mp4 --bpm 120 --loop
python scripts/motion_film_cli.py demo                          # 동봉 데모 검증
```

### 스크립트 직접 사용 (톤 · 3D · 스템 · 병렬 렌더)
```bash
# 빌드: 한글 폰트 + Three.js + 스템 데이터
python scripts/build.py scene.js film.html \
  --font "Noto Sans KR=NotoSansKR[wght].ttf" --lib three --data STEMS=stems.json

# 음악 분석
python scripts/beats.py song.mp3 --target 120 --drop-at 12.0
python scripts/stems.py song.mp3 --out stems.json --start 12.34 --dur 30

# 스틸 → 렌더(코어 수만큼 병렬) → 상태 확인 → 조립
python scripts/render.py film.html stills   --out out --beats
python scripts/render.py film.html start    --out out --sub 4 --nshard 8
python scripts/render.py film.html status   --out out
python scripts/render.py film.html assemble --out out --audio track.wav --name film.mp4

# QA (픽셀/스톱모션 구간 면제, 스템 온셋 악센트 분류)
python scripts/qa.py out/film.mp4 --bpm 120 --stepped 4.0:6.5 --accents stems.json:snare,kick

# 카톡 공유용 최종 마스터
python scripts/kakao_audio_master.py out/film.mp4 --bgm track.wav [--voice vo.wav]
```
> 💡 `status`가 워커 중단을 알리면 `start`를 다시 실행하세요 — 마지막으로 끝난 청크 다음부터 재개합니다.
> 💡 빠른 미리보기는 `--sub 1 --scale 0.5`.

---

## 🎬 7. 프로덕션 파이프라인

```
[0a 소스 캡처] ─▶ [0b 컨셉 · 톤 3질문] ─▶ [0c 인테이크] ─▶ [1 비트맵] ─▶ [1b 커버리지 표]
      ─▶ [2 씬 코드] ─▶ [3 스틸 검수] ─▶ [4 오디오 · 스템] ─▶ [5 청크/샤드 렌더]
      ─▶ [6 QA PASS] ─▶ [7 납품 (stand-in · INVENTED 목록)] ─▶ [8 회고 → Lessons Log]
```

---

## 📂 8. 디렉터리 구조

```
motion-film/
├── SKILL.md                      # 에이전트 스킬 명세 (Claude / Claude Code 플러그인)
├── README.md
├── requirements.txt
├── LICENSE
├── scripts/
│   ├── motion_film_cli.py        # 원커맨드 통합 CLI
│   ├── engine.js                 # 런타임: 스프링·모프·글래스·구·조리개·카메라·커서·톤 패스·gl3
│   ├── build.py                  # scene.js + engine + 폰트 [+ three] [+ data] ➔ 단일 HTML
│   ├── render.py                 # stills | start (샤드) | work | status | assemble
│   ├── beats.py                  # BPM, 비트 그리드, 다운비트, 드롭, SFX 피크
│   ├── stems.py                  # [v3] 악기별 온셋·엔벨로프 (오디오 리액티브)
│   ├── audio.py                  # 피크 정렬 SFX 믹스, -14 LUFS, 신스 대체음
│   ├── kakao_audio_master.py     # 카톡 무결점 오디오 마스터러
│   └── qa.py                     # Pop · Hold · Loop Seam · --stepped · --accents
├── examples/
│   ├── ui_morph_loop.js / .html  # 검증된 7마디 원셰이프 UI 모핑 루프
│   ├── ui_morph_loop_demo.mp4    # 14초 60fps 1440² 마스터 데모
│   ├── launch_film_standalone.js # 27초 54비트 원테이크 런칭 필름
│   ├── world_journey_demo.js     # [v3] 15초 16:9, 6개 톤 월드 저니 (QA PASS)
│   ├── helpers_16x9_kr.js        # [v3] 16:9 + 한글 헬퍼 라이브러리
│   ├── ndb_awards_16x9_kr.js     # [v3] 최종 수락 90초 16:9 NDB 어워즈 필름
│   ├── ndb_awards_beatmap_v1.md  # [v3] 위 필름의 비트맵
│   ├── ndb_awards_2026/          # NDB 어워즈 90초 레퍼런스 (scene, beatmap, events, HTML, 시트)
│   ├── ndb_awards_scene.js
│   └── ndb_awards_contact_sheet.jpg
└── references/
    ├── self-verification.md      # [v3] 게이트 · 커버리지 표 · 회고 · Lessons Log (매 실행 필독)
    ├── tones.md                  # [v3] 23개 비주얼 톤 카탈로그 + 악기→시각 매핑
    ├── world-journey.md          # [v3] 원테이크 월드 저니 아키타입
    ├── opus-mastery.md           # 미니멀 UI 5대 원칙 & 카톡 오디오 표준
    ├── engine-api.md             # 엔진 함수 시그니처 (v3: 톤 패스, gl3, stemHit/stemEnv 등)
    ├── choreography.md           # 비트맵, 아키타입, 카메라, 전환 어휘
    ├── techniques.md             # 글래스, 구, 조리개, flood, 드래그, 스탠드인
    ├── audio.md                  # 음악 싱크, SFX, 스템, 라우드니스
    ├── render-qa.md              # 렌더 수학, QA 지표, 부분 재렌더, 성능
    └── brief-templates.md        # 프로덕션 브리프 템플릿
```

---

## 🎯 9. 레퍼런스 데모

| 데모 | 사양 | 보여주는 것 |
| :--- | :--- | :--- |
| `ui_morph_loop_demo.mp4` | 1440×1440 · 60 fps · 14 s · 120 BPM · Pops 0 · Holds 0 · Loop seam 0.03 · **PASS** | 원셰이프 모프, 리퀴드 글래스, 커서 구동 UI, 무결점 루프 |
| `world_journey_demo.js` | 16:9 · 15 s · 6 톤 · **QA PASS** | 손그림 → 청사진 → 픽셀 → 크롬 3D → 스템 구동 네온 → 수묵화, 경계마다 모프 |
| `ndb_awards_16x9_kr.js` | 16:9 · 90 s · 한글 | 월별 미션 캐러셀, 시상·보상, 피날레 — 자가검증 게이트로 수락된 실제 납품본 |

---

## 📓 Lessons Log

사용자가 고친 모든 것은 [`references/self-verification.md`](references/self-verification.md)의 Lessons Log에 날짜와 분류를 붙여 규칙으로 남고, 다음 실행의 게이트가 됩니다. 예:
- JS 렌더 사이트를 WebFetch로만 읽어 핵심 정보 누락 → 실제 브라우저로도 읽기 (0a)
- 월 숫자가 히어로가 되어 시상명이 작아짐 → 커버리지 표에 히어로 표시, 히어로가 가장 큼 (1b)
- 비루프 필름의 프레임 0에 엔드카드가 보임 → `CONFIG.loop:false`, 프레임 0 확인 (6)
- 픽셀 모프가 한 프레임에 세계를 교체해 89단위 튐 → 해시 순서로 블록 뒤집기 (6)

---

## ⚖️ License

MIT License — 자세한 내용은 [LICENSE](LICENSE)를 참고하세요.
