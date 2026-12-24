---
name: motion-film
description: Make broadcast-quality motion graphics videos (MP4) from code, run as a director loop: the style is chosen with the user in a short back-and-forth, a smart router (JEV x decision2) picks the production method that fits the topic (native engine with 23 tones, Lemo-Opuscar styles, Manim, pixelfx, librosa beat sync, Video ShotCraft, Blender MCP, Rapier physics) and checks it can run here, then a 5 s sample, a 30 s cut and a 90-180 s final are each looped until the user says OK. Deterministic seek(t) canvas rendered by Playwright at 60fps with real motion blur, beat-locked audio and automated QA. Use whenever the user asks for a motion graphic, animated video, motion design, launch or teaser film, UI or kinetic-type animation, a math, physics, pixel or 3D animation, a visual tone or style for a video (모션그래픽, 영상 만들어줘, 톤, 스타일, 수묵화, 픽셀, 네온, 도미노, 수식 애니메이션, 스마트 라우터), Remotion- or After-Effects-style video, or pastes a motion-design brief, even if they never say skill or video.
---

# motion-film

Code-driven motion design that holds up frame by frame. The output is an MP4 (plus the
self-contained HTML source) built from one rule: **every pixel is a pure function of time**.
A scene file defines `draw(t)`; the engine supplies springs, morphs, glass, goo, iris, camera,
cursor and text swaps; scripts render it with motion blur, lock it to the music and QA it.

Why this beats a Remotion workflow here: Remotion needs Node, React, a bundler and its own
Chromium download (blocked in the sandbox) and renders via a long-lived process that dies at
the tool time limit. This skill is one HTML file + Python, renders in resumable chunks, ships
the hard primitives (dual-edge springs, liquid glass, goo, iris, accordion wordmarks,
direct-manipulation drags), analyses the song itself, and refuses to deliver until QA passes.

## Files

```
scripts/engine.js   the runtime: springs, morphs, glass, goo, iris, camera, cursor, text swaps, stand-ins
scripts/build.py    scene.js + engine + fonts (base64) [+ --lib three] [+ --data STEMS=stems.json] -> ONE self-contained HTML
scripts/render.py   stills | start | status | assemble   (Playwright, subframes, tmix, resumable chunks)
scripts/beats.py    song analysis: BPM, beat grid, downbeats, drop, breakdowns, song trim; SFX peaks
scripts/stems.py    per-instrument analysis (kick/snare/hats onsets, bass/mid envelopes) for audio-reactive tones
scripts/audio.py    mix song + SFX (placed by measured peak), loudnorm -14 LUFS; synth fallback
scripts/qa.py       pops, loop seam, dead time, per-beat activity, one-frame-per-beat sheet
examples/ui_morph_loop.js        validated 7-bar one-shape loop (read this before writing a scene)
examples/launch_film_standalone.js  27 s, 54-beat one-take launch film (choreography reference)
references/engine-api.md     every engine function with signatures and usage
references/choreography.md   beat maps, archetypes, camera, cursor, transition vocabulary
references/techniques.md     glass, goo, iris, wordmark squeeze, flood/contract, drags, footage, stand-ins
references/audio.md          music sync, SFX placement, synth fallback, loudness, loop audio
references/render-qa.md      render math, QA metrics, partial re-render, delivery variants, perf numbers
references/tones.md          23 visual tones: what each fits, its motion law, how to build it, which defaults it lifts
references/world-journey.md  one-take world journey: script table, anchored walker, morph per seam, costumes, gotchas
references/brief-templates.md   the <inputs>/<direction>/<structure>/<build>/<gotchas>/<start> brief format + two full briefs
references/self-verification.md  자가검증 gates, coverage table template, retrospective procedure, LESSONS LOG (read every run)
examples/helpers_16x9_kr.js      proven 16:9 + Korean helper library (TX char-rise text, hump, flood, star4, icons, check)
examples/ndb_awards_16x9_kr.js   accepted 90 s 16:9 Korean award film (carousel of monthly missions, rewards, finale)
examples/world_journey_demo.js   15 s 16:9, 6 tones (hand-drawn→blueprint→pixel→chrome 3D→stems-driven neon→ink), QA PASS
scripts/motion_film_cli.py       one-command wrapper: init | build | stills | render (+ --qa) | qa | demo
scripts/kakao_audio_master.py    KakaoTalk-safe final master: 48 kHz, -15 LUFS, TP ≤ -2.5 dBTP, voice ducking, faststart
references/opus-mastery.md       5 motion invariants (always morph, liquid glass, living backdrop, …) + KakaoTalk audio rules
examples/ndb_awards_2026/        90 s NDB awards reference: scene.js, beatmap, events/sections JSON, built HTML, contact sheet
examples/ui_morph_loop_demo.mp4  rendered 14 s 60 fps 1440² master of ui_morph_loop.js (GitHub repo only; rendered media is left out of the .skill package)
scripts/route.py                  SMART ROUTER: topic -> production method (R0-R7), environment probe, JEV verdict; --selftest
scripts/stage.py                  director-loop ledger: style -> route -> 5 s -> 30 s -> final, OK loop, feedback log
scripts/physics_bake.mjs          Rapier rigid bodies baked to JSON (deterministic) -> physAt()/physHit() in the scene
scripts/pixelfx_sheet.py          pixelfx effect -> sprite-sheet JSON -> fxSheet()/fxFrame() in the scene
scripts/beats_xcheck.py           beat grid cross-check: beats.py vs librosa (AGREE = [사실])
references/director-loop.md       HOW THIS SKILL RUNS: 티키타카 style -> router -> 5 s -> 30 s -> final -> 컨펌 (read first)
references/router.md              route cards, modes (native/adapter/borrow/handoff), gates, licences, verified env facts
examples/router_adapters_demo.js  5 s sample: baked dominoes + pixel effects on the beat grid, QA PASS (+ _world.json)
```

Read `references/self-verification.md` (gates + Lessons Log) FIRST, then `references/engine-api.md` and
`examples/ui_morph_loop.js` before writing the first scene. For 16:9 or Korean films start from
`examples/helpers_16x9_kr.js`.
Read `references/opus-mastery.md` for the minimal-UI tone's craft bar (it does not override a chosen tone).
Read the technique/audio/QA references when the brief calls for those things. Read `references/tones.md`
whenever a look/tone must be chosen or is named, and `references/world-journey.md` + the demo for
narration-led or multi-tone films.

## Director loop (how every film request runs)

Read `references/director-loop.md` before anything else. The order is fixed and `scripts/stage.py` enforces it:

1. **스타일 티키타카** — decide the style WITH the user in at most 3 short rounds (propose 3 fitting tones + 1 wild
   card → tune → lock one line). Tappable choices, one question at a time; "알아서 해" means you decide and say so.
   `stage.py lock <dir> style "<line>" --words "<their words>"`
2. **스마트 라우터** — `python scripts/route.py "<topic> · <style lock>" --json route.json` picks the production
   method for the topic and proves it can run in this environment (`references/router.md`). You read the brief and pass
   your own reading with `--signals`; keywords are only a floor. YES → `stage.py lock <dir> route --file route.json`.
   TOO TOUGH → ask the listed question(s) or make two 5 s samples. NO → say why, give the alternative, stop.
   Show the user the 6-line briefing, not the whole report. If the method they named cannot run natively here, say so
   in the first sentence, with the loss.
3. **5초 샘플** — the hero 5 seconds (not the first 5), through the gates below, QA PASS, then show it.
4. **30초본** — the whole story compressed (hook → 2-3 key points → end card). Structure, pacing and copy are settled here.
5. **최종본 1분 30초~3분** — the 30 s structure unfolded; approved scenes stay untouched.
6. **컨펌** — only the user's own words approve a stage (OK · 오케이 · 좋아 · 이대로 · 컨펌). Until then: record the
   feedback (`stage.py feedback`), fix what was said, say what changed in one line, submit v+1. Never self-approve, never
   render a longer stage before the shorter one is approved. Two failed taste fixes in a row mean the style lock is
   wrong: `stage.py reopen <dir> style`.

Phases 0a-8 below are how each of the three renders (5 s, 30 s, final) is made. A one-off request the user explicitly
scopes smaller ("그냥 5초 루프 하나만") still runs the router, then stops at the stage they asked for.

## Workflow (do the phases in order; each has a gate)

**자가검증 · 자가학습 · 자가발전.** Goal: the user accepts version 1. Every run (a) captures the
whole source from the real rendered page, (b) proves each source fact is on screen before
rendering, (c) turns every user correction into a Lessons Log rule, and (d) at the end proposes
the updated skill back to the user. Gates 0a/0b/1b/3 below come from real failures — never skip them.

### 0a. Source capture  (gate: `source_facts.md` written)
- Read every URL with WebFetch AND a real browser (Claude in Chrome or built-in browser:
  navigate → `get_page_text`, plus a JS dump of leaf text incl. hidden nodes, select options,
  tabs, modals). SPA/Firebase/React pages render client-side; WebFetch returns only a shell.
- **Thin-content alarm:** if the page's purpose implies concrete items (months, award names,
  criteria, winners) that the text lacks, assume rendering failed and re-read in the browser.
  Never conclude "the site doesn't have it" from WebFetch alone.
- List every concrete item (names, months, titles, missions/criteria, winners, numbers,
  slogans, people, brand colors) in `source_facts.md` with its source. Apply brand rules from
  the user's memory (e.g. NDB: N green, D blue, B orange).

### 0b. Concept gate  (gate: one sentence stated)
State what the film is FOR and what the hero content is, derived from the source and the
user's framing (e.g. "NDB 필로소피 실천을 위한 월별 미션 시상 — 매달 상 이름과 미션이 주인공").
In the director loop the style was already locked with the user (step 1): restate that lock here instead of choosing again.
Otherwise answer the **three questions** from `references/tones.md` in one line each — which tone
(옷) fits this story and audience, which telling (컷 vs 원테이크, narration- vs music-led), which
motion law (staggered bloom, snap-on-beat, 12 fps stepping, parallax, slow light glide, burst on
impact). The tone decides the art direction; the off-white UI look below is just the default tone.
If purpose isn't explicit, ask ONE compact question together with format questions (aspect,
music, tone). The user's framing outranks any structure you invent.


### 0c. Intake
If the user pasted a brief in the `<inputs> <direction> <structure> <build> <gotchas> <start>`
format, treat each section as binding (see `references/brief-templates.md`). Otherwise extract
the same six things from their message.

Ask only for inputs you cannot invent well: brand word, their photos/footage, their song,
their accent color, the list of UI states. Ask once, compactly (use the tappable question tool
when available). If the user says "just make it" or the brief's assets can't be fetched,
proceed with **stand-ins** and say exactly which parts are stand-ins in the final message:
- photos → `standinPhoto()` (aligned day/golden pairs share a seed)
- footage → procedural (e.g. wall + swaying leaf shadows) or a user upload
- music/SFX → `audio.py synth` (only as a fallback; real tracks always win)
Sandbox network allows github/raw.githubusercontent (fonts come from google/fonts there) but
blocks mixkit.co, pexels.com, fonts.google.com, unsplash and CDN downloads. Uploaded files
appear in `/mnt/user-data/uploads`.

### 1. Beat map  (gate: written before any scene code)
Write the timeline on the beat grid as a compact table: beat → time → what changes. Rules:
- something happens on **every beat**; nothing holds longer than 1 s unless the brief asks
- the hero moment (zoom landing, reveal) lands exactly on the drop / a downbeat
- quiet visual passages sit in the musical breakdown; the return lands with the beat
- loops: the last frame equals the first — shape, text, camera, cursor position AND speed
- every state change says *how* it morphs (see vocabulary in `references/choreography.md`);
  "fade", "cut", "crossfade", "blur-in" are not morphs
If the brief says to show the beat map first, show it and wait. Save it as `beatmap.md`.
Narration-led films: write the **script table first** (one sentence = one world/scene, its
seconds, tone, morph-in, costume, motion law — `references/world-journey.md`), then snap world
starts to beats and put the hero tone on the drop.

### 1b. Coverage table  (gate: every source fact mapped)
Map each `source_facts.md` row → scene/time → size class (hero / secondary / small). Hero items
are the largest element in their scene (auto-fit long names to the card width). Keep an
**INVENTED** list of every line not from the source. No placeholders (○○○, "coming soon") when
the source has real data.

### 2. Scene code
Write `scene.js` against the engine. Skeleton:

```js
const CONFIG = { size: 1440, dur: 14, bpm: 120, offset: 0, bg: '#ECEAE6',
                 fonts: ['600 40px Geist', '800 100px Archivo'] };
const B = n => beat(n);                       // beat index -> seconds (uses CONFIG.bpm/offset)
const STATES = [[0, {w: 380, h: 116, r: 58, fill: '#0B0B0C'}], [B(2), {w: 116, h: 116, r: 58}], ...];
async function setup() { /* build stand-in photos, load footage, precompute layouts */ }
function draw(t) {
  const st = springState(t, STATES, 2.6, 0.78, 0.5);    // the one shape
  const zoom = Math.pow(Math.min(S * .74 / st.w, S * .74 / st.h), .75);
  X.save(); applyCam(X, [C, C, zoom]);                   // camera follows the shape
  X.fillStyle = st.fill; rrc(X, C, C, st.w, st.h, st.r); X.fill();
  // content layers, each with its OWN enter/exit times
  drawCursor(X, t, CURSOR_KEYS, CLICKS);                 // inside the camera so it scales
  X.restore();
}
```
Non-negotiables (they are what make it look designed rather than templated):
- **Pure function of t.** No `Date`, no `Math.random()` (use `rng(seed)`), no state carried
  between frames, no CSS transitions/timers, no `will-change` on anything the camera scales.
- **Springs, not tweens,** for anything that "arrives": `spring`, `springTo` (sum of one spring
  per change), `springState`, `dualEdge`. Damping 0.7–0.85 = tiny overshoot at most. Use `eio`
  only for camera moves, cursor paths, wipes and progress — things that start and stop.
- **Settle springs before the next state** (`settle` ≤ the gap to the next change, typically
  one beat). Unsettled springs at act boundaries are the #1 source of pops.
- **Objects change shape instead of cutting.** Every scene is made out of the previous one.
- **Text in a morphing container gets its own enter and exit timing**, or it overlaps.
- **Drags are direct manipulation:** while held, value = f(cursor position) (`dragValue`);
  on release it springs from wherever it was. Past limits use `rubber()`.
- Keep geometry in world coordinates; let `applyCam` frame it. Draw the cursor inside the camera.

Build: `python scripts/build.py scene.js film.html [--font Family=gf:ofl/dir/File.ttf]`

### 3. Stills  (gate: look at the sheet and fix before the full render)
```
python scripts/render.py film.html stills --out out --beats --scale 0.5
```
Then `view out/contact_sheet.jpg` and 4–6 hero frames at full size. Check against the coverage table:
every fact visible and readable at phone size, hero items biggest, no overlap between
neighbouring cards/columns, no text past card edges (measure widths), text swaps separated
≥ 0.35 s, brand colours right. Check every beat: state correct, nothing cramped, text
readable at phone size, nothing off-grid, no unintended empty frames. For tricky moments add
`--times 2.75 3.02 ...`. Fix and repeat. Never start the full render with a known issue.

### 4. Audio
With a real song: `python scripts/beats.py song.mp3 --target 120 --drop-at <film drop time>`
→ use `bpm`, set `CONFIG.offset` / trim the song at `song_start` so the song starts on a
downbeat and the drop lands on the hero frame. Then write `events.json` (one SFX per visual
event) and `python scripts/audio.py mix --dur D --song song.mp3 --song-start S --events events.json --sfx-dir sfx [--loop] --out track.wav`.
SFX are placed by their **measured peak**, not file start. Output is loudnormed to -14 LUFS.
Audio-reactive sections: `python scripts/stems.py song.mp3 --out stems.json --start S --dur D`,
build with `--data STEMS=stems.json`, and give each instrument ONE visual (kick → camera punch /
ground, snare → flash ≥ 35 ms attack, hats → sparkles, bass → ground hum, mid → line tremble).
Without a song: `audio.py synth --dur D --bpm 120 --sections sections.json --out-dir audio`
creates a stand-in song and SFX kit, then mix as above. Details: `references/audio.md`.
**Sharing on KakaoTalk / mobile:** a 44.1 kHz master or a true peak above -1 dBTP clips when Kakao
re-encodes to low-bitrate AAC. Finish with `python scripts/kakao_audio_master.py film.mp4 --bgm song.wav [--voice vo.wav]` (48 kHz, -15 LUFS,
TP ≤ -2.5 dBTP, `+faststart`) on the assembled MP4.

### 5. Full render  (resumable; never one long blocking call)
```
python scripts/render.py film.html start  --out out --sub 4 --nshard $(nproc)   # one detached worker per core, chunks of 3 s
python scripts/render.py film.html status --out out              # poll with `sleep 240` between calls
python scripts/render.py film.html assemble --out out --audio track.wav --name film.mp4
```
Each tool call is capped near 300 s and the container can pause between turns, killing
background jobs — that is why chunks are saved individually. If `status` says the worker is
dead, run `start` again; it resumes after the last finished chunk. `--sub 4` = 4 subframes
blended with tmix (true motion blur). Use `--sub 1 --scale 0.5` for quick previews.
If a worker dies, read `out/render<k>.log` (a JS exception kills it) before restarting.
After a fix, also re-render chunks whose camera curve changed, not only the edited scene.
Windows works too: workers detach with `DETACHED_PROCESS`, liveness is read from `out/worker<k>.pid`,
and all scripts force UTF-8 console/file I/O (Korean paths and logs).

### 6. QA  (gate: verdict PASS before delivery)
```
python scripts/qa.py out/film.mp4 --bpm 120 --offset 0 [--loop] [--stepped 5.3:7.6] [--accents stems.json:snare,kick] --sheet out/qa_beats.jpg
```
- `pops`: frames whose change is >3× their neighbours → find the cause (an element appearing
  in one frame, an unsettled spring at a scene switch, a flood that isn't overscaled)
- `holds`: >1 s of near-stillness → add motion (camera push, reactive detail) or tighten timing
- `loop`: the last→first step must look like any other step
- `quiet_beats`: informational; make sure each is intentional
- `--stepped` / `--accents`: exempt deliberate 8–12 fps stepping and designed hits on stem onsets
  (say so in the delivery message); everything else still has to pass
Fix → delete only the affected chunk markers (`out/chunks/NNNN.done`) → `start` → `assemble`.
Look at `qa_beats.jpg` yourself, too, and frame 0 of the final MP4.

### 7. Deliver
`present_files` the MP4 first, then the HTML source and `beatmap.md`. In the message: length,
resolution, fps, what QA checked, and an explicit list of stand-ins AND the INVENTED list with
an offer to swap in real assets/copy. Don't paste the code. Reply in the user's language.

### 8. Retrospective  (자가학습 · 자가발전)
`python scripts/stage.py lessons <dir>` lists every piece of feedback from the loop with its stage and version: turn
each into a rule below.
After delivery and after EVERY user correction: classify it (a missed source fact, b wrong
concept/hero, c layout/legibility, d technical/QA, e taste), name the gate that should have
caught it, append one rule to the Lessons Log in `references/self-verification.md`, and tighten
that gate's wording. When the project ends (or the user asks), repackage this plugin with the
updated files (cowork-plugin skill → customize → .plugin) so the next run starts smarter.
Metric: versions until the user accepts. Target: 1.

## Art direction defaults (override only when the brief or the chosen tone says so)
The defaults below are the **minimal-UI tone**. A tone from `references/tones.md` replaces them
with its own palette and motion law and lifts only the bans its row lists (e.g. dark neon allows
glow, cyberpunk allows rain particles, clay allows bouncy squash, stop-motion steps at 12 fps).
Crossfades and dead time stay banned in every tone.
- Canvas: warm off-white (#F4F1EA / #ECEAE6); UI black #0B0B0C and white; one accent at most.
- Type: Geist for UI; Archivo 800 at `fontStretch:'expanded'` (wdth 125) for wordmarks/display.
- Motion: springs everywhere (f 2–3 Hz, z 0.7–0.85); camera eases with zero velocity ends;
  zoom so each moment fills the frame; cursor moves on eased paths and really clicks/drags.
- Banned unless asked: crossfades, blur-ins, brightness "developing", 3D flips, particles,
  glows, bouncy easing, gradients on UI chrome, mismatched icon stroke weights, dead time,
  holds > 1 s, anything that looks like a template.
- One continuous take beats cuts. A black flood → contract is the strongest "cut" allowed.

## Gotchas (each one cost a re-render)
- **Router first, even when the answer looks obvious.** The fit can be right and the environment wrong: in the Claude
  cloud workspace Manim cannot be installed (no Linux wheel for manimpango, no Pango headers) and Remotion cannot fetch
  its Chrome. `route.py` knows; a guess doesn't.
- **Third-party repos are read, not vendored.** Lemo-Opuscar's STYLE.md files are CC BY-NC: follow them at run time,
  never copy them into this skill, a repo or a deliverable. mcp-for-blender is GPL from 2.4.0: don't copy its code.
- **Physics and sprites enter as baked data** (`physics_bake.mjs`, `pixelfx_sheet.py`), never as a live simulation in
  `draw(t)`: a stepped sim breaks seek(t), motion-blur subframes and resumable chunks.
- **Physics on the beat:** contacts land where the solver puts them. Bake, read `PHYS.hits`, move the kick so the hero
  contact lands on a beat, bake again. Use the same `hits` times for the SFX events.
- `backdrop-filter:url()` misreads displacement maps in Chromium → glass clones the scene (`glass()` does this).
- A flood must overscale past the corners and take ~0.3 s, or half the screen changes in one frame.
- Skia mis-fills sub-pixel degenerate polygons at some canvas positions (iris blades at zero
  aperture left a wedge hole) → floor apertures at 1 px; `iris()` handles it.
- Elements that "appear" in one frame (seams, shadows, labels) are pops. Grow them in.
- The engine loads before the scene; compute layout in `setup()` if `CONFIG.size` ≠ 1440.
- Canvas `filter: blur()` is fine for short content swaps (UI style) but never as a transition in launch-film style.
- Footage: re-encode all-intra (`ffmpeg -g 1`), load via blob URL, await `seeked` before drawing (`loadVideo`/`seekVideo`, called from `prepare(t)`). `python -m http.server` can't range-seek.
- A child with `visibility: visible` shows through a hidden parent (DOM scenes): use inherit.
- **16:9 / any aspect:** set `CONFIG.w`, `CONFIG.h` (engine sizes the canvas to W×H, S = max). `applyCam`/`floodRect`
  assume a square — write your own camera (`translate(W/2,H/2) scale translate(-cx,-cy)`).
- **Korean text:** Archivo/Geist have no Hangul. Download Noto Sans KR variable from
  `raw.githubusercontent.com/google/fonts/main/ofl/notosanskr/NotoSansKR%5Bwght%5D.ttf` and pass
  `--font "Noto Sans KR=<path>"`. The ~15 MB HTML is why the engine waits for DOMContentLoaded.
- **Non-loop films:** set `CONFIG.loop: false`, or frame 0's blur subframes wrap to the end card.
- Springs overshoot below 0: clamp radii/sizes before `arc`/`ellipse` (IndexSizeError kills the worker).
- Pops at act switches usually mean something stopped drawing one frame early (a card under a
  flood, a carousel neighbour) — keep drawing it until covered or animate it out. N converging
  tiles with shadows: per-tile alpha `1-(1-a)^(1/N)`.
- Scene must not redeclare engine globals; `node --check` engine+scene concatenated.
- Per-world passes (`pixelPass`, `asciiPass`, grain) must run on that world's layer — use
  `worldBlend`, which renders every world on its own layer; on the main canvas they eat the neighbour.
- Three.js: `build.py --lib three` (r160 UMD, the last with a UMD build); `gl3()` sets
  `preserveDrawingBuffer` (else blank readback); chrome needs a bright env (`chromeEnv`).
- Gradients are in the coordinates of the transform you fill in — create them in local coords.
- Throughput on one core at 1440²: ~0.05 s per simple subframe, ~0.35 s with several glass elements. Budget: `frames × sub × cost`.
