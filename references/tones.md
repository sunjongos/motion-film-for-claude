# Tones (비주얼 톤 카탈로그)

Source: Ai-Con Lab, "클로드로 만든 모션그래픽 20가지 톤, 전부 코드로 그렸습니다" (2026-10-17), lecture
notes supplied by the user, plus implementation recipes validated in `examples/world_journey_demo.js`.
Read this when choosing a look (step 0b) and when the brief names any tone below.

## Start with three questions (영상의 결론 — every film, before the beat map)
1. **어떤 옷(톤)이 이야기에 어울리나?** Pick the tone from the subject and the audience (table below).
2. **그 옷에 맞는 이야기 방식은?** Cut-based vs. one-take; narration-led vs. music-led; character-led vs. object-led.
3. **그 방식대로 어떻게 움직이나 (모션 법칙)?** Each tone has its own motion law: staggered bloom,
   snap-on-beat, 12 fps stepping, parallax, slow light glide, burst-on-impact. Write it into the beat map.
State all three in one line each in the concept gate (0b). A tone whose motion law is ignored
looks like a filter, not a world.

## Catalog
Columns: **fit** = content it suits · **motion law** = the movement that makes the tone read ·
**recipe** = how to build it with this engine · **overrides** = which art-direction defaults it lifts.

### Ⅰ. Information & storytelling
| tone | fit | motion law | recipe | overrides |
|---|---|---|---|---|
| 손그림 Hand-drawn | 감성 스토리텔링, AI 티 줄이기 | slow, drawn-on; petals open **inside-out with a stagger** (one at a time, not all at once) | `crayon`, `crayonFill`, `paperGrain`; outlines **boil** at 8 fps via `boil(t)` seeds; `spring` per petal with 60–80 ms offsets | warm paper bg instead of off-white UI |
| 콜라주 Collage | 매거진형, 컨셉 강한 콘텐츠 | cut-outs **snap onto the beat** (탁탁) | paper pieces = polygons with drop shadow + slight rotation; `spring(t, beat(n), 3.2, .65)` per piece; `paperGrain`; torn edges with `wob` | slight overshoot allowed (z .6–.65) |
| 화이트보드 Whiteboard | 강의·해설 | the **marker draws exactly when the narration says it**; the eye follows the pen tip | stroke dash progress (`setLineDash([len*u, 1e5])`) timed to narration sentence times; draw a marker cap at the stroke head | — |
| 인포그래픽 Infographic | 데이터, 역사/지리, 프로세스 교육 | **line → number → conclusion**, one at a time; maps keep real road/terrain detail | data-story archetype (choreography.md); count-ups share the bar easing; never reveal all at once | — |
| 미니멀 UI | 앱·IT 서비스 소개 | subtract elements; a cursor presses, the screen moves on smoothly | the existing one-shape UI loop + cursor (`ui_morph_loop.js`) | none — this is the default look |
| 청사진 Blueprint | 구조·원리, 전문 지식 | **pencil outline → dimension lines → parts settle into place** (assembly order) | navy `#123A6B` bg, white 1–2.5 px lines, grid; dash-progress outline, then dimension ticks fade/draw, then parts `spring` down | dark bg; monospace labels |
| 단면도 Cross-section | "어떻게 작동해요?" 기술·원리 | internal parts **light up one by one and mesh/rotate** together | clip the object with a cut plane (2D: clip rect + hatch on the cut face); gears rotate with linked angles (`θ2 = -θ1 * r1/r2`); highlight with a glow pass per part in sequence | glow allowed on highlighted parts only |

### Ⅱ. Depth, space, retro games
| tone | fit | motion law | recipe | overrides |
|---|---|---|---|---|
| 크롬 & 유리 (Y2K) | 패션, 럭셔리, 트렌디 제품 | **never hurry**: slow rotation, light **glides** across the surface | `--lib three`; `gl3()`, `chromeEnv(r)` (gradient dome + soft-box strips, PMREM), `MeshPhysicalMaterial({metalness:1, roughness:.06})`; glass = `transmission:1, ior:1.45`; rotation ≤ 0.35 rad/s; `drawGL` into the 2D frame | real 3D, dark studio bg |
| 시네마틱 3D 공간 | 예고편, 세계관 소개 | **one-take camera** flies through one connected space; almost no cuts | Three.js scene with a camera path (`camAt`-style keys in 3D, eio between keys, zero velocity at ends); fog for depth | 3D camera moves |
| 복셀 Voxel | 어려운 개념을 놀이처럼 | blocks **stack one by one with the narration** | `THREE.InstancedMesh` of boxes; each instance's y = `spring(t, tWord + i*0.04)`; or 2D isometric cubes (3 rhombi) | — |
| 도트 & 픽셀 | 게임 리뷰, 레트로, 숏폼 예능 | **step, don't glide** — 칸 단위로 뚝뚝 (stepped time) | draw at full res then `pixelPass(g, 6)` on the world layer; motion from `stepT(t, 8–12)`; morph `'pixel'` (blocks flip old→new); characters drawn small and scaled nearest | stepping instead of springs; QA `--stepped a:b` |
| 오디오 리액티브 | 뮤직비디오, 타이틀 시퀀스 | **each instrument moves something different**: drum → burst, guitar → line tremble, bass → ground hum | `scripts/stems.py` → `--data STEMS=stems.json`; `stemHit('kick'|'snare'|'hats', t)`, `stemEnv('bass'|'mid', t)`; mapping table below | full-frame accents allowed on onsets; QA `--accents` |

### Ⅲ. Future tech & developer
| tone | fit | motion law | recipe | overrides |
|---|---|---|---|---|
| 제너레이티브 파티클 | 음악 비주얼라이저, 인트로 | **one particle mass scatters and regathers into the next shape** (morph, never cut) | N points with deterministic home positions per shape (sample text/shape pixels via an offscreen canvas); position = lerp between shape A and B with per-particle delay + `noise2` drift; additive blend on dark bg | particles + glow allowed |
| 다크 네온 | AI, 보안, 블록체인 | restraint: **light only what must be seen**; one moving light pulls the eye | `#05040B` bg, `neon(g, path, color, w, glow)`; ≤ 2 hues; most of the frame stays black; `vignette` | glow allowed (dark only) |
| 사이버펑크 | SF 세계관, 게임, 테크 트렌드 | **parallax** (near fast, far slow) + rain + wet-floor reflections | `parallax(t, speed, depth)` per layer; rain = deterministic streaks from `rng(seed+boil(t,30))`; reflection = flipped skyline with `globalAlpha .25` and blur; neon signs | glow, particles (rain) |
| HUD / 홀로그램 | 첨단 제품 리뷰, 데이터 대시보드 | **many small motions at once**: lines flicker in, numbers spin, panels pop | translucent cyan panels; panel pop = `spring` scale from 0.85; flicker = `hash2(boil(t,24), id) > .3` during the first 0.3 s only; counters roll; `scanlines` | multiple simultaneous motions |
| 아스키 ASCII | 코딩 강의, Claude Code 활용기, AI 사고 과정 | scattered glyphs **gather into one dimensional picture** | render the world normally on its layer then `asciiPass(g, cell, {fg, chars})`; for the gather: cell size springs from large to small, or glyph positions lerp from random to grid | monospace; green/amber on black |

### Ⅳ. Analogue, character, period
| tone | fit | motion law | recipe | overrides |
|---|---|---|---|---|
| 클레이 Clay | 친근한 서비스, 딱딱한 개념을 귀엽게 | **squash & stretch**: pressed, then pops back elastic (통) | pastel fills + soft radial highlight + contact shadow; scale (1+s, 1-s) with s = spring overshoot (z .45–.55); `stepT(t, 24)` optional | bouncy easing allowed |
| 스톱모션 (펠트) | 언박싱, 인형극, 수공예 감성 | **12 fps on purpose** — 한 땀 한 땀 | every animated value uses `stepT(t, 12)`; felt texture = `paperGrain` + fibre strokes; tiny per-step jitter `wob(..., 1.5, boil(t,12))` | 12 fps stepping; QA `--stepped` |
| 카툰 캐릭터 | 마스코트, 대중·어린이 교육 | the character **acts**: breathes, jumps when surprised, bounces when happy | thick outlines; idle breath `1 + .02*sin(t*2.5)`; anticipation → action → overshoot on emotional beats | bouncy easing allowed |
| 애니메(일본풍) | 감성·극적 반전 | **hold the drawing, move only the camera**; at the key moment, **speed lines burst** | slow camera pan/zoom on a still layer; the hit = radial speed lines (rays from a point, length eo-in over 0.15 s) + white flash on a downbeat | flash allowed on the hit only |
| 수묵화 Ink wash | 전통·역사·동양 철학 | ink **spreads slowly**; **leave the paper empty** (여백) | rice-paper bg `#F3EEE2`, layered blurred ridges (`filter: blur`, darker = nearer), ink blots = noisy circles growing with `eo` over 1–2 s; morph `'ink'`; red seal as the only colour | blur allowed |
| 옛 필름 Vintage film | 회고, 근현대사, 다큐 아카이브 | projector feel: grain, gate weave, flicker | sepia grade; `grainFrame(g, t, .12, 24)`; weave = translate by `noise1(boil(t,24))*2`; flicker = brightness ±4 % per 24 fps step; vertical scratches from `hash2` | grain, flicker |

## Audio-reactive mapping (stems.py → engine)
| stem | analysis | good visual target | helper |
|---|---|---|---|
| kick | sub attack + beater click | camera punch (scale +2–4 %), ground/grid brightness, shockwave ring | `stemHit('kick', t, .16)` |
| snare / clap | lasting 1.5–6 kHz burst | flash (≤ 15 % alpha), shatter, character pose snap | `stemHit('snare', t, .09, .035)` (≥ 2-frame attack) |
| hats | > 7 kHz short hits | sparkles born at each onset (position from `rng(onset index)`) | `_stem('hats').onsets` + age |
| bass | harmonic 40–250 Hz energy | ground hum / horizon sway / low glow | `stemEnv('bass', t)` |
| mid (guitar, synth, vocal) | harmonic 300–3000 Hz energy + onsets | line tremble amplitude, colour energy | `stemEnv('mid', t)` |
Rules: one stem → one visual property (don't let kick and snare both flash the frame);
strength-weight every hit; real separated stems (Demucs/DAW export) beat the band split.

## Character-led world journey
See `world-journey.md`: an anchored character walks in place while worlds change around it;
its costume changes per tone at the middle of each morph with a squash-pop.
