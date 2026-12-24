# Smart Router — JEV × decision2 for choosing HOW to make the film

"멋진 애니메이션 만들어 줘"가 평균값 영상(그라데이션 위의 떠다니는 글자)이 되는 이유는 제작 방식을 고르지 않았기
때문이다. 라우터는 주제를 읽고 GitHub의 코드 기반 제작 방식 중 맞는 것을 고른 뒤, **지금 이 환경에서 실제로 돌아가는지**
확인하고서야 장면 코드를 쓰게 한다.

`python scripts/route.py "<주제> · <스타일 락>" [--dur 30] [--final 120] [--audience internal|public] [--music yes|no]
        [--have blender-mcp,pc-bridge,remotion-license] [--signals math=3,physics=2] [--json route.json]`

## decision2와의 대응
| decision2 | 라우터에서 |
|---|---|
| Step 1 결정문 | "이 주제를 어떤 제작 방식으로 만들 것인가. 대안: R0~R7과 그 조합" |
| Step 2 등급 | D1 10초 이하 내부용 · D2 기본 · D3 외부 공개·60초 초과·3D 주경로 · D4 외부 공개 + 의료 표현 |
| Step 3 `/grill-me` | 판정을 바꾸는 질문만. D1 0개 · D2 1개 · D3~D4 3개 |
| Step 4 `/swarm` | A 찬성 = 주제 적합도(완성 화면에서 거꾸로) · B 반대 = 환경·라이선스·손실 · C 숫자 = 렌더 예산 |
| Step 5 근거 원장 | `[사실]` 환경 실측·저장소 문서 · `[진술]` 브리프의 말 · `[가정]` Claude의 판독 · `[미확인]` |
| Step 6 검증관 | 환경 프로브, 점수 차, 라이선스·의료·환자정보 게이트, 박자 교차검증 |
| Step 7 판정 | YES / NO(대안 제시) / TOO TOUGH(질문 또는 5초 샘플 2개로 가름) |
| Step 8 재검토 | 5초 샘플 확인 시점 · 저장소 주 버전이 바뀔 때 |

D3·D4에서 주 경로를 떠받치는 신호가 `[가정]`뿐이면 YES를 내지 않는다(하중 근거 규칙).
외부 모델은 부르지 않는다. 다섯 역할은 이 대화의 Claude와 `route.py`가 맡는다.

## 신호는 Claude가 읽는다
`route.py`의 키워드 사전은 바닥선이다. 브리프를 읽고 0~3으로 판독해 `--signals`로 준다.
`style tone diagram math pixel beat product threeD physics typeui liveaction footage`
- 브리프에 글자 그대로 있는 것 → `[진술]`. 뜻으로 읽은 것 → `[가정]`으로 원장에 남는다.
- 세션에서만 보이는 사실은 `--have`로 준다: Blender 도구(`bl_*`, mcp-for-blender)가 있으면 `blender-mcp`,
  PC가 연결돼 있으면 `pc-bridge`, Remotion 라이선스를 대표님이 확인했으면 `remotion-license`.

## 경로 카드
| | 방식 · 저장소 | 고르는 주제 | 실행 방식 |
|---|---|---|---|
| R0 | motion-film 엔진 (이 스킬) | 타이틀·로고·키네틱 타이포·UI 모프·행사·인포그래픽·단면도, 내장 23톤 | native |
| R1 | Lemo-Opuscar `lemomo-ai/lemo-opuscar` | 이름 붙은 영상 스타일(수묵·페이퍼컷·틸트시프트·스위스·다큐 등 99종) | native(Node 20+, ffmpeg 7+, Python 3.11+) / borrow |
| R2 | Manim `ManimCommunity/manim` | 수식·그래프·기하·확률·데이터 추이의 정밀한 변형 | native / handoff(PC) / borrow |
| R3 | pixelfx `patch-gg/pixelfx` | 2D 도트 이펙트·스프라이트(244종) | adapter: 스프라이트 시트 → 엔진 |
| R4 | librosa `librosa/librosa` | 음악 박자에 맞춘 컷 | `beats.py`가 격자를 만들고 librosa가 교차검증 |
| R5 | Video ShotCraft `Vincentwei1021/video-shotcraft` | 제품·앱·웹 프로모, 이름 붙은 샷 카드 | native(Remotion) / borrow |
| R6 | Blender MCP `ahujasid/mcp-for-blender` | 본격 3D 모델링·재질·조명·카메라 | native(Blender 연결) / handoff / borrow(Three.js) |
| R7 | Rapier `pmndrs/react-three-rapier`의 물리 엔진 | 도미노·낙하·충돌·붕괴 | adapter: 시뮬을 구워 JSON → 엔진 |

실행 방식의 뜻
- **native** 그 저장소의 파이프라인을 그대로 돌린다.
- **adapter** 저장소의 결과물을 데이터로 구워 엔진에 넣는다. `seek(t)`의 결정론, 모션 블러, QA가 그대로 유지된다.
- **borrow** 저장소의 레시피(스타일 문서, 샷 카드)를 실행 시점에 **읽고**, 같은 연출을 엔진으로 구현한다. 손실을 말한다.
- **handoff** 연결된 PC에서 돌리고 결과 클립만 받는다.

전문 경로의 홈 신호가 2 이상이면 범용인 엔진보다 우선한다. 스타일 신호와 내용 신호(수식·도트·물리·제품)가 같이
오면 내용이 주 경로, 스타일은 아트 디렉션 레이어가 된다. 검증된 조합:
`Manim + Opuscar`(교육 다큐) · `Blender + Rapier`(물리 3D) · `ShotCraft/엔진 + 비트 분석`(음악 맞춤 홍보).

## 어댑터 쓰는 법
**R7 물리** — 실제 강체 시뮬, 렌더 때는 물리 연산 0.
```
node scripts/physics_bake.mjs world.json phys.json        # 결정론: 같은 입력 = 같은 바이트
python scripts/build.py scene.js film.html --data PHYS=phys.json
```
장면에서 `physAt(PHYS, 'd3', t)` → `{x, y, z, q, rz}`, `physHit(PHYS, t, 0.16, 'd3')` → 충돌 직후 1→0.
박자 맞추기: 한 번 굽고 `PHYS.hits`를 읽은 뒤, 히어로 충돌이 박에 떨어지도록 `kicks[].t`를 옮겨 다시 굽는다.
`hits`의 시각은 그대로 `events.json`의 SFX 시각으로 쓴다(측정된 사건에 소리를 붙인다).

**R3 pixelfx** — `python scripts/pixelfx_sheet.py list frost` → `bake ice/frost-nova --out fx.json` → `--data FX_NOVA=fx.json`.
장면: `setup()`에서 `IMG = await fxSheet(FX_NOVA)`, 그리기 `fxFrame(X, FX_NOVA, IMG, t - t0, x, y, 6)`.
큰 이펙트는 시트가 수 MB다. 필요한 것만 굽는다. 저장소의 Patch Pixel 글꼴은 MIT가 아니다: 쓰지 않는다.

**R4 박자** — `python scripts/beats.py song.mp3 --drop-at <히어로 시각>` 후 `python scripts/beats_xcheck.py song.mp3`.
AGREE면 격자는 `[사실]`. DISAGREE면 `[미확인]`: 클릭 시트를 귀로 확인하기 전에는 장면을 그 격자에 맞추지 않는다.

**R2 Manim** — native면 `manim -qh --fps 60 [-t] scene.py Scene`. 전체를 Manim으로 만들거나, 투명 클립을
`ffmpeg -g 1`로 재인코딩해 엔진의 `loadVideo`로 얹는다. borrow면 인포그래픽 톤으로 축 → 선 그리기 → 모프를 구현한다.

**R1 · R5 borrow** — 격리 폴더에 `git clone --depth 1`, 실행하지 않고 읽기만 한다. 해당 `STYLE.md` 또는 샷 카드에서
팔레트·모션 법칙·타이밍만 채택해 `tones.md`의 가까운 레시피로 구현한다.

## 게이트 (판정과 무관하게 지킨다)
- **환자 식별 정보**가 브리프에 있으면 NO. 빼기 전에는 만들지 않는다.
- **의료 표현**(치료·수술·효과·전후 사진)이 있으면 화면 문구는 대표님 확인 뒤에 올린다. 외부 공개면 D4.
- **Lemo-Opuscar 문서**(`STYLE.md` 등)는 CC BY-NC 4.0 + 자기 영상 제작 허용이다. 읽고 따르는 것은 되지만
  이 스킬, GitHub, 납품물에 문서를 **복제하지 않는다**. 크레딧: "Lemo-Opuscar by Lemomo (LemoLab)".
- **mcp-for-blender**는 2.4.0부터 GPL-3.0-or-later다. 코드를 이 스킬에 복사하지 않는다(렌더 결과물은 무관).
- **Remotion**은 개인·소규모 팀은 무료, 회사는 유료 라이선스가 필요할 수 있다. 확인 전에는 R5를 borrow로 돌린다.
- **제3자 저장소**는 격리 폴더에 받는다. 설치 스크립트(`curl … | sh`, `irm … | iex`)는 읽은 뒤에만, PC에서는
  대표님 승인 뒤에만 실행한다.

## 환경에서 확인된 사실 (2026-12-24 실측, Claude 앱 클라우드 작업공간)
| 사실 | 결과 |
|---|---|
| Manim | 설치 불가: manimpango에 리눅스 휠이 없고 Pango 개발 헤더도 없다 → borrow 또는 PC |
| Remotion | `remotion.media`가 차단돼 전용 Chrome을 못 받는다 → R5는 borrow |
| Lemo-Opuscar 원본 | ffmpeg 6.1(7 이상 필요) → borrow |
| pixelfx | Node만으로 시트 내보내기 동작(의존성 0) |
| Rapier | npm 설치와 시뮬 동작, 두 번 구운 결과가 바이트 단위로 같음 |
| librosa | pip 설치 동작, 합성 음원 120·96 BPM에서 `beats.py`와 일치 |
| Blender | 없음 → Three.js로 borrow, 또는 PC의 Blender 도구 |
환경은 바뀐다. 표를 믿지 말고 `route.py --probe`를 돌린다.

## 라이선스 (2026-12-24 확인)
| 저장소 | 라이선스 |
|---|---|
| lemomo-ai/lemo-opuscar | 코드 MIT · 문서 CC BY-NC 4.0(+자기 영상 제작 허용) · 데모 영상 CC BY 4.0 |
| ManimCommunity/manim | MIT |
| patch-gg/pixelfx | MIT (Patch Pixel 글꼴 제외) |
| librosa/librosa | ISC |
| Vincentwei1021/video-shotcraft | Apache-2.0 · Remotion은 별도 |
| ahujasid/mcp-for-blender | GPL-3.0-or-later(2.4.0~) · 2.3.4까지 MIT |
| pmndrs/react-three-rapier | MIT · Rapier(dimforge) Apache-2.0 |

## 검증
`python scripts/route.py --selftest` — 32개 주제의 기대 경로·실행 방식·판정·등급을 대조한다.
라우팅 규칙을 고치면 이 세트에 사례를 먼저 추가하고, 전부 통과한 뒤에만 배포한다.
