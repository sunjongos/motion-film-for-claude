# World journey (원테이크 세계 여행)

The structure behind the Ai-Con Lab 20-tone film: **script first, one sentence = one world, an
anchored character walking in place, and every world grown out of the previous one — no cuts.**
Use it for tone showcases, brand/philosophy films told as a journey, "how we got here" stories,
series intros, and any narration-led piece where the mood should change but the viewer must not
get lost. Reference implementation: `examples/world_journey_demo.js` (6 tones, 15 s, QA PASS).

## Why it works
- The **character is the anchor**. It stays at the same screen spot (walk in place); the WORLD
  scrolls. However wild the tone change, the eye has one fixed point, so 20 looks in 9 minutes
  never feel like a montage.
- **Landscape, not explanation.** Each world is scenery with no signboards or explanatory drawings;
  the narration carries meaning, the world carries mood. Text on screen competes with the voice.
- **Seams are morphs.** The new world grows over the old one through a shaped clip (brush, iris,
  ink blots, page fold, scan, pixel blocks) while BOTH keep scrolling, so motion never stops.

## Workflow (replaces step 1's beat-first plan when the film is narration-led)
1. **Three questions** (tones.md) → which tones, in which order, told how, moving how.
2. **Script table** — write the narration first, one row per sentence:
   ```
   #  sentence (narration)             sec   world / tone      morph in   costume        motion law
   1  "처음엔 손으로 그렸습니다"          3.0   hand-drawn         —          crayon+scarf   petals bloom inside-out
   2  "구조를 이해하면 설계가 됩니다"      3.2   blueprint          fold       white line     outline→dims→parts
   ```
   Sentence length decides world length (narration ≈ 4–5 Korean syllables/s; measure the real VO
   when there is one). Snap each world start to the nearest beat; put the hero tone on the drop.
3. **Ground contract** — every world shares the horizon `HZ`, ground speed `SPEED` and the walker's
   foot line. Far layers use `parallax(t, SPEED, depth<1)`. Break the contract only on purpose
   (e.g. the 3D world's own floor), and keep a contact shadow under the walker in every world.
4. **Worlds** — one `draw(g, t, k)` per world that paints its OWN background; per-world passes
   (`pixelPass`, `asciiPass`, `paperGrain`, `grainFrame`, `vignette`) go inside it — `worldBlend`
   renders each world on its own layer so passes never leak into the neighbour.
5. **Morph per seam** — choose by the pair of tones:
   | morph | reads as | good for |
   |---|---|---|
   | `paint` | ragged brush wipe | analogue → analogue (hand-drawn, collage, clay) |
   | `fold` | page turn | paper-like → technical (hand-drawn → blueprint) |
   | `pixel` | blocks flip old→new while pixels grow/shrink | anything → pixel / voxel / ASCII |
   | `iris` | circle opens from the walker | hero reveal on a drop (→ chrome, cinematic 3D) |
   | `scan` | top-down scanline | → neon, HUD, hologram, cyberpunk |
   | `horizon` | new world rises from the horizon line | landscape → landscape at the same scale |
   | `ink` | noisy blots spread | → ink wash, watercolour, smoke |
   Morph length 0.6–1.2 s (ink longest). A crossfade is not on this list on purpose.
6. **Costume** — the walker's style follows the world (`ck = u < .5 ? k-1 : k`) with a squash-pop
   `sin(clamp((u-.35)/.3)·π)` at the swap, so the change is an action, not a cut. Keep silhouette,
   proportions and eye placement constant across costumes — that is what makes it the same character.
7. **Music** — rock/EDM sections: run `stems.py` and give each instrument its own visual
   (tones.md mapping). Quiet worlds (ink, hand-drawn) sit in breakdowns.
8. Stills at every world's middle AND every morph's middle (`--times`), then QA with
   `--stepped` for pixel/stop-motion worlds and `--accents stems.json:snare,kick` for designed hits.

## Character rules
- Original characters only (never a known mascot, including AI-company mascots); for NDB films the
  brand palette may colour costumes (N green, D blue, B orange).
- `walkCycle(t, stepsPerSec)` gives `legL/legR/armL/armR/bob`; stepped tones pass `stepT(t, 8–12)`.
- Pixel costume: draw into a 1/6-scale canvas and scale up with smoothing off (as in the demo).
- 3D worlds: the walker stays a 2D overlay drawn AFTER `drawGL` (chrome gradient fill sells it).

## Gotchas (each one was hit while building the demo)
- WebGL in headless Chromium works (SwiftShader) but needs `preserveDrawingBuffer:true` — `gl3()` sets it.
- Three.js UMD exists only up to r160; `build.py --lib three` pins 0.160.0 (no `RoomEnvironment`
  in UMD → use `chromeEnv(r)`). Chrome with a dark env reads as black plastic: the env needs a bright
  dome top and soft-box strips.
- A gradient created in world coords but filled inside a translated/scaled body is offset —
  create it in the local coords you fill in.
- The `pixel` morph used to swap worlds in one frame at peak pixel size → an 89-unit pop. It now
  flips blocks in hashed order across u .25–.75.
- Snare flashes with a 12 ms attack pop at 30–60 fps; use ≥ 35 ms attack (`stemHit(n, t, d, .035)`).
- Stepped tones change only every Nth frame: QA reports periodic pops there — pass `--stepped a:b`.
- Throughput (1 vCPU, 1280×720, per subframe): 2D worlds ≈ 0.05–0.1 s; chrome GL world ≈ 0.25 s;
  `asciiPass` ≈ +0.06 s; the 15 s demo at 30 fps / sub 1 / scale .5 rendered in ~4 min.
