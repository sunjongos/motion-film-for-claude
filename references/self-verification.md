# Self-verification, self-learning, self-improvement

Read this file at the start of every run. Its Lessons Log is the memory of past corrections.

## Gate checklist (copy into the task list)
- [ ] L1 Style locked WITH the user (티키타카 ≤ 3 rounds); their words stored: `stage.py lock … style`
- [ ] L2 Router run: `route.py` verdict YES and locked; mode (native/adapter/borrow/handoff) and loss stated to the user
- [ ] L3 Ladder respected: 5 s sample OK → 30 s cut OK → final (90-180 s) OK; every shown version QA PASS; no self-approval
- [ ] 0a Source captured with WebFetch AND a real browser; thin-content alarm checked; `source_facts.md` written
- [ ] 0b Concept sentence stated (purpose + hero content), from source + user framing; tone chosen with the three questions (tones.md): 옷 · 이야기 방식 · 모션 법칙
- [ ] 1  Beat map on the beat grid (every beat, hero on drops, morph verbs)
- [ ] 1b Coverage table: every fact → scene/time → size class; INVENTED list; no placeholders when data exists
- [ ] 3  Stills reviewed vs coverage table (readable, hero biggest, no overlap/overflow, swaps ≥0.35 s, brand colours)
- [ ] 6  QA PASS (pops, holds, loop) + per-beat sheet + frame 0 viewed
- [ ] 7  Delivery message lists stand-ins and INVENTED copy
- [ ] 8  Retrospective: corrections logged below; plugin repackaged at project end

## Coverage table template
| source fact | scene / time | size class | on screen? |
|---|---|---|---|

## Retrospective procedure
1. Classify each user correction: (a) missed source fact (b) wrong concept/hero (c) layout/legibility (d) technical/QA (e) taste.
2. Which gate should have caught it? Add a dated rule below.
3. Tighten that gate's wording in SKILL.md.
4. At project end repackage the plugin (cowork-plugin → customize → .plugin) and send it to the user.

## Lessons Log
- 2026-10-09 (a) JS-rendered site read with WebFetch only; monthly awards/missions invisible → read every URL in a real browser too; thin-content alarm.
- 2026-10-09 (b) Built a generic award-program opener; user's purpose was philosophy-practice monthly missions (Kyocera-style) → concept gate before the beat map; user framing outranks invented structure.
- 2026-10-09 (b/c) Month number was the visual hero, award name small → coverage table marks hero items; hero is the largest element, auto-fit to width.
- 2026-10-09 (a) ○○○ placeholders/empty slots while the site listed winners → no placeholders when real data exists.
- 2026-10-09 (d) Frame 0 showed the end card (blur subframes wrapped) → CONFIG.loop:false; always inspect frame 0.
- 2026-10-09 (d) Render worker crashed on negative ellipse radius from spring overshoot → clamp sizes ≥ 0.
- 2026-10-09 (d) Pops from elements removed one frame early at act switches → keep drawing until covered or animate out.
- 2026-10-09 (d) 15 MB HTML: scene script not parsed when engine's setTimeout fired → engine waits for DOMContentLoaded (patched).
- 2026-10-18 (e) Learned from Ai-Con Lab's 20-tone Claude film: tone choice was implicit (default off-white UI look for everything) → three questions at the concept gate; tones.md catalog with fit + motion law per tone; world-journey archetype (anchored walker, one sentence = one world, shaped-clip morphs); per-instrument stems for audio-reactive sections; Three.js for real 3D.
- 2026-10-18 (d) Pixel morph swapped worlds in one frame → 89-unit pop → blocks flip in hashed order; snare flash with 12 ms attack popped → ≥ 35 ms attack; stepped tones need `qa.py --stepped`.
- 2026-12-24 (b) "멋진 영상" requests kept landing on the same default look because the production METHOD was never chosen → smart router (route.py, JEV x decision2) before any scene code; vague briefs return TOO TOUGH with the route-changing questions.
- 2026-12-24 (d) The best-fit method can be un-runnable here: Manim (manimpango has no Linux wheel) and Remotion (remotion.media blocked) fail in the Claude cloud workspace → the router probes the environment and states the mode and the loss instead of failing mid-production.
- 2026-12-24 (d) Live physics/sprite sims in draw(t) would break seek(t) → bake them (physics_bake.mjs, pixelfx_sheet.py); contact times feed both the beat alignment and the SFX events.
- 2026-12-24 (d) librosa's reported tempo is quantised to lag bins (117.45 for a 120 BPM track) → compare tempos from tracked beat spans, not from the headline number (beats_xcheck.py).
- 2026-12-24 (e) Long renders before the look was agreed wasted versions → director loop: style 티키타카 → router → 5 s → 30 s → final, each looped until the user's explicit OK (stage.py).
