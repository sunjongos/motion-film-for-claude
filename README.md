# 🎬 motion-film for Claude

**주제에 맞는 제작 방식을 스스로 고르고, 5초 샘플부터 최종본까지 OK가 날 때까지 다듬는 Claude 스킬.**
코드로 만드는 모션그래픽(MP4) — 모든 픽셀은 시간의 함수 `P = f(t)` 입니다.

> v6.0 (2026-12-24) · 스마트 라우터(JEV × decision2) · 디렉터 루프 · 물리/픽셀/박자 어댑터
> 엔진 자체의 설명은 [docs/ENGINE.md](docs/ENGINE.md), 원 저장소는 [sunjongos/motion-film](https://github.com/sunjongos/motion-film) 입니다.

![5초 샘플: 실제 물리로 쓰러지는 도미노와 픽셀 이펙트](docs/router_adapters_demo.gif)

소리가 있는 원본: [examples/router_adapters_demo.mp4](examples/router_adapters_demo.mp4)

## 이렇게 작동합니다

```
스타일 티키타카 ─▶ 스마트 라우터 ─▶ 5초 샘플 ─▶ 30초본 ─▶ 최종본(1분 30초~3분) ─▶ 컨펌
   (함께 결정)       (제작 방식)      OK까지 루프   OK까지 루프     OK까지 루프
```

1. **스타일 티키타카** — 주제에 맞는 톤 후보 3개와 뜻밖의 1개를 놓고, 최대 3번 주고받아 한 줄로 확정합니다.
2. **스마트 라우터** — 주제를 읽고 GitHub의 코드 기반 제작 방식 중 맞는 것을 고른 뒤, 지금 환경에서 돌아가는지 실측합니다.
3. **5초 샘플** — 영상에서 가장 중요한 5초를 먼저 만듭니다. 톤이 틀렸다면 여기서 압니다.
4. **30초본** — 전체 이야기의 축약판으로 구조·호흡·문구를 확정합니다.
5. **최종본** — 1분 30초~3분. OK 난 장면은 건드리지 않고 펼칩니다.
6. **컨펌** — 각 단계는 "OK"라는 말이 있어야만 넘어갑니다. 받은 말씀은 다음 제작의 규칙이 됩니다.

짧은 것이 OK 나기 전에는 긴 것을 렌더하지 않습니다. 순서는 `scripts/stage.py`가 강제합니다.

## 스마트 라우터

"멋진 애니메이션 만들어 줘"가 늘 비슷한 영상이 되는 이유는 제작 방식을 고르지 않았기 때문입니다.

```bash
python scripts/route.py "복리가 왜 무서운지 원금이 불어나는 곡선으로 설명" --final 120
python scripts/route.py --probe        # 이 환경에서 무엇이 돌아가는지
python scripts/route.py --selftest     # 32개 주제 회귀 시험
```

| | 방식 | 고르는 주제 | 엔진과 만나는 법 |
|---|---|---|---|
| R0 | **motion-film 엔진** (이 저장소) | 타이틀 · 로고 · 키네틱 타이포 · UI 모프 · 인포그래픽, 내장 23톤 | 그대로 |
| R1 | [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) | 이름 붙은 영상 스타일 99종 | 원본 실행, 또는 스타일 문서를 읽고 엔진으로 구현 |
| R2 | [Manim](https://github.com/ManimCommunity/manim) | 수식 · 그래프 · 기하 · 확률 | 원본 실행, PC 위임, 또는 엔진으로 구현 |
| R3 | [pixelfx](https://github.com/patch-gg/pixelfx) | 2D 도트 이펙트 244종 | 스프라이트 시트로 구워 주입 |
| R4 | [librosa](https://github.com/librosa/librosa) | 음악 박자에 맞춘 컷 | `beats.py`의 격자를 교차검증 |
| R5 | [Video ShotCraft](https://github.com/Vincentwei1021/video-shotcraft) | 제품 · 앱 · 웹 프로모 샷 카드 | 원본(Remotion) 실행, 또는 카드를 읽고 엔진으로 구현 |
| R6 | [Blender MCP](https://github.com/ahujasid/mcp-for-blender) | 본격 3D | Blender 연결 시 원본, 없으면 Three.js |
| R7 | [Rapier](https://github.com/pmndrs/react-three-rapier) 물리 | 도미노 · 낙하 · 충돌 | 시뮬을 JSON으로 구워 주입 |

판정은 세 가지입니다. **YES**(이 방식으로 진행) · **NO**(막힘, 대안 제시) · **TOO TOUGH**(질문하거나 5초 샘플 2개로 가름).
근거는 줄마다 `[사실]` `[진술]` `[가정]` `[미확인]` 꼬리표가 붙고, 가정뿐인 근거로는 YES를 내지 않습니다.
적합도가 높아도 환경에서 못 돌리면 그렇게 말합니다. 예를 들어 Claude 앱의 클라우드 작업공간에서는 Manim을 설치할 수
없고(리눅스용 manimpango 휠 없음) Remotion은 전용 Chrome을 받지 못합니다. 라우터는 이것을 실측해서 실행 방식과 손실을 밝힙니다.

자세한 규칙: [references/router.md](references/router.md) · [references/director-loop.md](references/director-loop.md)

## 어댑터: 물리와 픽셀도 `f(t)`로

살아 있는 시뮬레이션을 `draw(t)` 안에서 돌리면 `seek(t)`, 모션 블러, 이어 렌더가 깨집니다. 그래서 굽습니다.

```bash
# 실제 강체 물리 (Rapier, 결정론) → JSON
node scripts/physics_bake.mjs examples/router_adapters_world.json phys.json
# 픽셀 이펙트 → 스프라이트 시트 JSON
python scripts/pixelfx_sheet.py bake fire/torch --out fx_torch.json
python scripts/pixelfx_sheet.py bake explosions/big-explosion --out fx_boom.json
# 한 파일 HTML로
python scripts/build.py examples/router_adapters_demo.js demo.html \
  --data PHYS=phys.json --data FX_TORCH=fx_torch.json --data FX_BOOM=fx_boom.json
```

장면에서는 `physAt(PHYS, 'd3', t)`, `physHit(PHYS, t)`, `fxFrame(X, FX_TORCH, img, t, x, y, 3)` 입니다.
충돌 시각(`PHYS.hits`)은 박자 정렬과 효과음 배치에 그대로 씁니다. 위 5초 샘플이 이 방식으로 만들어졌고 자동 QA를 통과했습니다.

## 설치

**Claude 앱** — 이 폴더를 zip으로 묶어 확장자를 `.skill`로 바꾼 뒤 스킬로 추가합니다.

**Claude Code**
```bash
git clone https://github.com/sunjongos/motion-film-for-claude ~/.claude/skills/motion-film
pip install -r ~/.claude/skills/motion-film/requirements.txt && playwright install chromium
```
ffmpeg가 필요합니다. 라우터의 선택 경로는 필요할 때만 설치합니다: `pip install librosa`, `pip install manim`(Windows·macOS), Node 18+.

## 단계 원장

```bash
python scripts/stage.py init proj --topic "병원 소개" --final 120
python scripts/stage.py lock proj style "수묵 · 원테이크 · 번짐" --words "2번으로"
python scripts/stage.py lock proj route --file route.json
python scripts/stage.py submit proj sample5 out/sample5.mp4 --qa PASS
python scripts/stage.py feedback proj sample5 "글자가 작아" --cls c
python scripts/stage.py approve proj sample5 --words "OK"
python scripts/stage.py status proj
```

## 시험

```bash
python -m pytest tests            # 엔진 5 + 라우터·원장·어댑터 11
python scripts/route.py --selftest
```

## 라이선스와 출처

이 저장소는 MIT 입니다. 라우터가 가리키는 저장소들은 각자의 라이선스를 따르며, 이 저장소에는 그 코드나 문서를 담지 않습니다.

| 저장소 | 라이선스 (2026-12-24 확인) |
|---|---|
| lemomo-ai/lemo-opuscar | 코드 MIT · 스타일 문서 CC BY-NC 4.0(+자기 영상 제작 허용) |
| ManimCommunity/manim | MIT |
| patch-gg/pixelfx | MIT (Patch Pixel 글꼴 제외) |
| librosa/librosa | ISC |
| Vincentwei1021/video-shotcraft | Apache-2.0 (Remotion은 별도 라이선스) |
| ahujasid/mcp-for-blender | GPL-3.0-or-later (2.4.0부터) |
| pmndrs/react-three-rapier · dimforge/rapier | MIT · Apache-2.0 |

`examples/router_adapters_demo.mp4`의 불꽃과 폭발은 pixelfx(Patch, MIT)의 이펙트를 구운 것입니다.
