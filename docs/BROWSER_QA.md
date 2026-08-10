# Browser compatibility QA

## 문서 적용 범위

아래 2026-07-25 결과와 Stage 1 체크는 기존 무중력 프로토타입의 역사적
회귀 기준이다. 현재 `Orbit Eater` 기본 게임 정의나 완료 조건으로 사용하지
않는다.

새 3D 추격 카메라와 145 GU·90초 공전의 P0.5는 구현을 완료했다. 현재는
그 기반 위에 먹이 흡수, 금지 앵커 충돌, 미사일, FLOW와 `Short` 추출을
연결한 P1 판단 프로토타입을 검증한다. 카메라·궤도 기반 회귀 항목은
[3D 카메라·궤도 재조정 개발계획서](./Trashtronaut_3D_Camera_Orbit_Tuning_Development_Plan_KO.md)를
따르며, 아래 P0.5 기반 체크와 P1 루프 체크를 이후 기능 추가 때마다
함께 반복한다.

## 지원 기준

- 필수: WebGL2, Pointer Events
- 권장: WebGPU, KTX2 GPU 압축 포맷, Web Audio
- 선택: Speech Synthesis, Fullscreen API
- WebGPU 초기화가 실패하면 WebGL2로 자동 폴백한다.
- WebGL1만 가능한 환경은 명시적인 안내와 함께 실행을 중단한다.
- `?forceWebgl`을 붙이면 WebGPU 지원 환경에서도 WebGL2 폴백을 검사할 수
  있다.

## 2026-07-25 자동 QA 결과

| 대상 | 렌더러 | KTX2 낮/밤 | 입력/물리 | 시간 이벤트 | 자막 | 콘솔 |
| --- | --- | --- | --- | --- | --- | --- |
| Playwright Chromium/SwiftShader | WebGL2 | PASS (2K) | PASS | PASS | PASS | 오류 없음 |
| Codex 앱 Chromium | WebGPU | PASS (4K) | PASS | PASS | PASS | 비치명 첫 프레임 GPU 경고 1건 |
| Codex 앱 Chromium `?forceWebgl` | WebGL2 | PASS (4K) | PASS | PASS | PASS | 오류 없음 |

현재 Codex 앱 Chromium의 WebGPU 경로는 첫 프레임에 Babylon.js 9.18.0이
`Destroyed texture ... WebgpuSwapChainTexture used in a submit` 경고를 한 번
출력한다. 이후 렌더링, 4K KTX2 디코딩, Havok 물리, 장면 전환은 정상이며
페이지 오류는 발생하지 않았다. WebGL2 폴백 경로에는 해당 경고가 없다.

Safari와 Microsoft Edge 실기동은 현재 자동화 세션에 연결되어 있지 않아
코드 경로 및 사용자 에이전트 판별 회귀 테스트까지만 완료했다. 릴리스 전에
아래 항목을 실제 브라우저에서 확인한다.

## Legacy Stage 1 회귀 스모크 체크리스트

1. 메뉴에서 HIGH/MEDIUM/LOW를 각각 선택하고 다음 장면의 4K/2K/1K 표시를
   확인한다.
2. Stage 1에서 A를 1초 유지해 Yaw 각속도와 전방 벡터가 변하는지 확인한다.
3. Space를 유지해 `THRUST ON`, 이동 속도, 추진 루프 음향이 함께 켜지는지
   확인한다.
4. `?scene=stage&event=earth-shadow`에서 낮/밤 KTX2와 관제 자막을 확인한다.
5. 탭 숨김/복귀, 창 크기 변경, F 전체화면, Esc 일시정지 후 입력이 붙어
   있지 않은지 확인한다.
6. 개발자 도구에서 페이지 오류와 KTX2 다운로드 실패가 없는지 확인한다.

## Orbit Eater P0.5 기반 회귀 QA

아래 항목은 현재 구현을 유지하기 위한 브라우저 회귀 체크리스트다.

### 장면과 회귀

1. 메뉴 주 버튼과 Enter가 `orbit-3d`, 보조 버튼이 `orbit-2d`로 진입한다.
2. `orbit-2d`의 반지름 230, 주기 20초와 기존 테스트가 유지된다.
3. 3D 시작 시 `camera.mode`가 `CHASE`다.
4. `V`로 `CHASE → EARTHSIDE → TACTICAL`을 순환하고 `C`로 `CHASE`에
   복귀한다.
5. 시점 전환 전후에 플레이어 위치·속도·갈고리·타이머가 변하지 않는다.

### 카메라와 입력

1. 1280×720 순항에서 플레이어가 화면 폭 45~55%, 높이 58~65%에 있다.
2. `CHASE`에서 지구 곡면은 보이지만 지구 원 전체는 보이지 않는다.
3. 우클릭 드래그로 20도 이상 둘러본 뒤 놓고 3초 이상 기다려도 같은
   yaw/pitch/zoom이 유지된다.
4. 유지된 시야에서 보이는 대상에 좌클릭 갈고리를 걸 수 있다.
5. `C` 또는 HUD 버튼을 누르면 기본 `CHASE`와 중립 줌으로 복귀한다.
6. 급격한 해제, 저속, 방사 이동에도 카메라가 뒤집히거나 NaN이 되지 않는다.
   정상 속도에서는 `camera.frame.forward`와 정규화한 플레이어 속도의
   내적이 1에 가깝다.
7. `EARTHSIDE`에서 플레이어 뒤로 지구 곡면이 이어지고, `TACTICAL`에서
   24개 행동 대상과 최대 5개 공유 경사 궤도를 읽을 수 있다.
8. 휠 줌은 `CHASE`·`EARTHSIDE`에서 `0.55~2.2배`, `TACTICAL`에서
   `285~680 GU`를 넘지 않으며 우클릭 해제 후 유지된다.
9. 갈고리 확정 전 모바일 두 손가락을 벌리면 확대되고 모으면 축소되며,
   휠과 같은 제한을 사용한다. 핀치 중에는 갈고리를 발사하거나 게임을
   시작하지 않는다.
10. 핀치 뒤 한 손가락만 남은 상태에서는 모두 놓기 전까지 갈고리 입력으로
    전환되지 않고, `pointercancel` 뒤 제스처 상태가 정상 해제된다.
11. 빈 공간에서 8 CSS px 이상 드래그하면 카메라만 회전하고 게임과
    갈고리는 시작되지 않는다.
12. 이미 갈고리가 비행·체결 중일 때 두 번째 손가락을 대도 줄이 끊기지
    않고 첫 손가락을 놓을 때까지 감기가 유지된다.
13. 갈고리를 발사한 같은 프레임에 `player.facing.mode=grapple`이 되고
    `player.facing.direction`이 플레이어에서 대상까지의 줄 방향과
    일치한다.
14. 체결 중 줄 방향이 변하면 기체 전방도 이를 추적하지만 플레이어의
    곡선 궤적과 속도는 기존 갈고리 물리 결과를 유지한다.
15. 줄을 놓으면 `player.facing.mode=inertial`, `targetId=null`이 되며
    마지막 전방을 유지한다. 기체는 비행 속도 방향으로 자동 복귀하지
    않는다.

### 부유물 밀도와 판독

1. 기본 `CHASE` 시작 화면에는 행동 대상과 전경을 합쳐 32~48개가
   보이고 목표값은 약 42개다.
2. 행동 대상은 24개가 활성이고 갈고리 사거리 안에는 최소 6개,
   그중 먹이 최소 3개와 금지 앵커 최소 1개가 있다.
3. 회색·저채도 전경은 56슬롯 풀 중 20~30개만 활성화되며 물리·충돌·
   피킹·갈고리·라벨 대상이 아니다.
4. 초록 고철, 자홍 화물, 주황 위성을 본체색으로 구분하고, 먹이는 청록
   원, 금지 앵커는 황색 마름모로 역할을 구분할 수 있다. 상시 역할
   마커는 최대 8개, 이름·역할·정확한 거리 이름표는 포커스 1개다.
5. `EARTHSIDE`에서도 총 가시 최소 32개를 유지하고, `TACTICAL`에서는
   카메라 근접 전경을 숨긴다.
6. `render_game_to_text.density`가 행동/전경/총 가시와 사거리 역할 수를
   실제 화면과 동일하게 보고한다.
7. 행동 대상 크기는 소형 18·중형 5·대형 1이고, 대형은 작동 위성
   하나뿐이다.
8. 전경 풀은 초소형 30·소형 18·중형 6·대형 2이며, 최초 30개 활성
   후보 중 대형은 하나뿐이다.
9. 인스턴스의 보이는 지름과 충돌 반지름은 같은 크기 배수를 사용하고,
   소형 대상도 조준 반지름 3 GU와 화면상 48 CSS px 지름의 최소 터치
   영역을 유지한다.
10. 42 GU 이하는 선명한 마커, 42~54 GU는 흐린 마커이며 더 먼 대상은
    포커스·체결 상태가 아니면 숨는다.

### 물리와 스테이지

1. 3D 기준값이 반지름 145, 주기 90초, 원궤도 속도 약 10.123 GU/s다.
2. 결정론적으로 270초 진행했을 때 약 3바퀴를 돌고 반경 오차가 1% 이내다.
3. 10바퀴 단위 테스트와 질량별 상호 견인·해제 속도 보존 테스트를
   통과한다.
4. 순간 궤도의 근지점·원지점과 결합 여부가 텍스트 상태에 노출된다.
5. 기본 프로필은 Long 300초이며 P1 자원 20·180초 추출 개방을 사용한다.
   명시적 `profile=short|medium|long`은 각각 45/90/300초를 유지한다.
6. 오른쪽 디버그 버튼을 끄면 `remainingS`가 `null`이 되고 시간 초과로
   종료되지 않는다. `R` 재시작 뒤에도 OFF가 유지되지만 충돌·위험·목표
   완료는 그대로 작동한다.

### 환경

1. 1280×720, 960×540, 1440×900에서 구도와 HUD 안전 영역을 확인한다.
2. WebGPU와 `?forceWebgl`에서 같은 기능을 확인한다.
3. `npm run typecheck`, `npm test`, `npm run build`를 통과한다.
4. 신규 페이지 오류와 콘솔 오류가 0건이다.
5. 기본 `CHASE` 시작 화면에서 크레이터가 있는 달을 식별할 수 있고,
   시간 진행 후 `scenery.moon`의 위치·공전각·자전각이 변한다.
6. 달의 지구 중심 거리가 440 GU로 유지되며, 달을 클릭해도
   `aim.pickedTargetId`와 `grapple.targetId`는 `null`이다.

## Orbit Eater P1 판단 루프 QA

### 먹이 흡수와 재생성

1. 고철은 좌클릭을 유지해 줄을 완전히 감기 전에는 흡수되지 않는다.
2. 완전 감기 후 고철은 자원 `+1`, 화물은 자원 `+2`가 되고, 먹기 직전과
   직후 플레이어의 XYZ 속도 벡터가 동일하다. 속도 보존율은 1이고
   원래 접선 방향으로 강제 복귀하지 않는다.
3. 흡수된 대상은 물리·화면·피킹·갈고리 목록에서 즉시 빠지며, 고철은
   2.5초, 화물은 4초 뒤 진행 방향 앞에 다시 나타난다.
4. 재생성된 대상은 42 GU 갈고리 사거리 안에 있고 같은 ID가 중복
   생성되지 않는다.
5. 흡수 횟수에 맞춰 드론 외곽 수집 외형이 최대 6개까지 늘어난다.
6. 화물을 먼저 흡수해 플레이어 질량이 2가 된 뒤 옆 방향의 질량 0.25
   고철을 걸어도 무한 선회하지 않고, 체결 후 2.3초 이내에 흡수된다.
7. 이 두 번째 먹이의 `grapple.lastRelease.captureEnabled`는 `true`이고
   완전 감기에서 `captureBlend`는 1이다. 흡수 전후 속도 보존율은
   `1.000 ± 0.001`이다.

### 금지 앵커와 HULL

1. 작동 중인 위성은 황색 금지 앵커이며 자원으로 흡수되지 않는다.
2. 충돌 전에 좌클릭을 놓거나 `E`를 누르면 HULL이 감소하지 않는다.
3. 완전히 감아 충돌하면 갈고리가 끊기고 반동이 발생하며 HULL이
   `3 → 2`처럼 정확히 1만 감소한다.
4. 충돌 직후 0.9초 무적 동안 위성 또는 미사일의 중복 피해가 발생하지
   않는다.
5. HULL 0에서는 `crashed`로 끝나고, 재시작하면 HULL 3과 모든 수집·점수
   상태가 초기화된다.
6. 위성을 놓은 뒤 `grapple.lastRelease.captureEnabled=false`,
   `captureBlend=0`, `captureForce=0`이다. 접선 상대속도와 위성을
   중심으로 한 플레이어 선회는 강제로 제거되지 않는다.

### 지구 방위 미사일

1. 첫 경고는 10초에 시작하고 1.25초 카운트다운 뒤 11.25초에 발사된다.
2. 경고선은 현재 위치가 아니라 플레이어의 2초 뒤 예상 위치를 가리킨다.
3. 미사일은 30 GU/s로 발사되고 첫 0.9초만 제한 유도한 뒤 직선 비행한다.
4. 다음 발사 기준은 직전 발사로부터 14초이며, 큰 충돌 뒤에는 새 경고가
   1.5초 억제된다.
5. 미사일은 피킹·갈고리 대상이 아니고 지구와 달의 전경 물리에도
   포함되지 않는다.
6. 입력 없이 순항하면 미사일 피격으로 HULL이 1 감소한다.
7. 경고 중 화물에 갈고리를 걸어 예상 위치를 벗어나면 피격 대신
   `NEAR MISS`가 발생하고 FLOW와 점수가 증가한다.

### FLOW, 점수와 Short 추출

1. 흡수 성공 후 4초 안에 다음 먹이를 흡수하면 FLOW가 `+0.2` 증가하며
   최대 `×2.0`을 넘지 않는다.
2. 자원은 고정 `+1/+2`로 계산하고 FLOW는 점수에만 적용한다.
3. 금지 위성 충돌과 미사일 피격은 FLOW를 `×1.0`으로 초기화하고 점수를
   감점한다.
4. `Short`는 자원 3을 모아도 15초 전에는 완료되지 않고 생존 상태를
   유지한다.
5. 자원 3과 15초를 모두 만족하면 즉시 `complete`가 되며, 45초 종료까지
   목표를 채우지 못하면 `failed`가 된다.
6. `render_game_to_text`의 `stage.objective`, `collection`, `player.durability`,
   `targets[].active/respawnInS`, `defense`가 화면과 같은 상태를 보고한다.

## 2026-07-26 P1 자동 QA 실측

| 시나리오 | 실측 결과 | 상태·화면 아티팩트 |
|---|---|---|
| 고철 완전 감기 | 1.19초 흡수, 자원 +1, 질량 1→1.25 | `output/web-game/density-rhythm-v2/grapple` |
| 화물 완전 감기 | 약 2.11초 흡수, 자원 +2, 질량 1→2 | 권위 튜닝 Chromium 계측 |
| 화물 흡수 관성 | 수정 전 속도 보존율 0.593, 수정 후 1.000; 직전 XYZ 속도 동일 | `output/web-game/momentum-size-final-cargo` |
| 화물 뒤 횡방향 고철 포획 | 수정 전 3.869초 뒤 거리 7.34 GU에서 미흡수, 수정 후 2.019초 체결로 흡수·질량 2→2.25·속도 보존율 1.000 | `output/web-game/food-capture-final` |
| 먹이 포획 상태 | 흡수 직전 `captureEnabled=true`, `captureBlend=1`, 접선 상대속도 7.85 GU/s, 포획력 4.361 | `output/web-game/food-capture-final/state-0.json` |
| 크기 계층·밀도 | 행동 소형/중형/대형 18/5/1, 전경 30/18/6/2, 실제 화면 총 43 | `output/web-game/momentum-size-final-cargo` |
| CHASE 비행 기준축 | 흡수 후 속도 방향과 `camera.frame.forward` 일치 | `output/web-game/momentum-size-final-cargo/state-0.json` |
| 기체 전방·속도 분리 | 위성 체결 중 `facing.mode=grapple`, 줄 방향 추적; 해제 후 `inertial`, 속도 보존·콘솔 오류 0 | `output/player-facing-held-20260727.png`, `output/player-facing-release-20260727/state-0.json` |
| 금지 위성 충돌 | 약 2.92초 충돌, HULL 3→2, 갈고리 강제 해제 | 권위 튜닝 Chromium 계측 |
| 금지 위성 선회 회귀 | 1.935초 견인 뒤 `captureEnabled=false`, 블렌드·포획력 0, 플레이어 24.779 GU/s로 가속, 해제 전후 속도 동일 | `output/web-game/anchor-swing-regression` |
| 시작 화면 밀도 | 행동 24 + 전경 20 = 총 44, 사거리 6 | `output/web-game/density-rhythm-v2` |
| 5.22초 진행 밀도 | 총 44 유지, 콘솔 오류 0 | `output/web-game/density-rhythm-v2/run-5s` |
| 무입력 미사일 피격 | 첫 경고 10초, 발사 11.25초, 12.64초 HULL 3→2 | `output/web-game/p1-missile-impact` |
| 화물 갈고리 미사일 회피 | 피격 0회, 12.75초 `NEAR MISS` 1회 | `output/web-game/p1-missile-evade-cargo-retry` |
| 전체 Short 루프 | 고철+화물로 자원 3, 미사일 이벤트 후 15.01초 `complete` | `output/web-game/p1-full-loop` |

각 자동 시나리오에서 상태 JSON과 실제 캔버스 스크린샷을 함께 확인했다.
먹이 흡수·재생성, 위성 충돌, 미사일 경고·피격·회피와 완료 모달이
텍스트 상태와 일치했으며 신규 페이지 오류나 콘솔 오류는 없었다.

## 2026-07-27 타깃 판독·모바일 입력 QA

| 시나리오 | 실측 결과 | 상태·화면 아티팩트 |
|---|---|---|
| `CHASE` 판독 | 역할 마커 8, 포커스 이름표 1, 먹이 청록 원·앵커 황색 마름모 확인 | `output/readability-cross-view-qa-retry-20260727/chase.png` |
| `EARTHSIDE`·`TACTICAL` | 두 시점 모두 마커 상한 준수, 전술 시점에서 작은 행동 대상 위치 판독 가능 | `output/readability-cross-view-qa-retry-20260727` |
| 모바일 빈 공간 드래그 | 24×14px 이동으로 yaw -8.25도·pitch +4.81도, phase `ready`, grapple `idle` 유지 | `output/readability-mobile-qa-20260727/report.json` |
| 대상 드래그 취소 | 대상에서 18×12px 이동해도 발사 없이 카메라로 전환, 놓은 뒤 구도 유지 | `output/readability-cross-view-qa-retry-20260727/report.json` |
| 갈고리 제스처 소유 | 비행 중 두 번째 손가락을 대고 놓아도 같은 target ID와 `flying` 유지 | `output/readability-mobile-qa-20260727/report.json` |
| 갈고리 전 핀치 | zoom 1→0.75, phase `ready`, grapple `idle`; 한 손가락 잔류 시 `await-release`, 모두 놓으면 `idle` | `output/readability-mobile-qa-20260727/report.json` |
| 2D 회귀 | 반지름 230 GU, 주기 20초, 속도 72.257 GU/s로 정상 시작 | `output/readability-2d-regression-20260727` |

공식 게임 Playwright 클라이언트 캔버스 검사와 390×844,
`deviceScaleFactor=2` 터치 브라우저 검사를 함께 수행했다. 신규 페이지
오류와 콘솔 오류는 0건이며 전체 33개 테스트 파일·173개 테스트,
타입 검사와 프로덕션 빌드가 통과했다.

## 2026-07-27 궤도 이탈·N₂ 회수 QA

| 시나리오 | 실측 결과 | 상태·화면 아티팩트 |
|---|---|---|
| 변경 전 안전 궤도 차단 | 연료 100 유지, `safe-orbit`/`blocked`, 갈고리·위치 변화 없음 | `output/nitrogen-director-baseline` |
| 현재 안전 궤도 직접 분사 | 원궤도에서 즉시 발동, 0.15초 동안 속도 10.123→9.223 GU/s·연료 100→95.5·`burning`; 입력 해제 뒤 연료 88.5·`input-release` | `output/nitrogen-always-safe-orbit` |
| 무거운 위성 새총 뒤 분사 | 해제 직후 24.781 GU/s·비결합, 0.8초 분사 중 16.949 GU/s·연료 76·`burning` | `output/nitrogen-plume/active.png` |
| 강한 이탈 회수 연결 | 약 52 N₂ 사용 후 내측 악화 직전 자동 차단, 실제 위험 노출 0초, 외향 점수 0.957·거리 26.776 GU 위성을 회복 앵커로 보장 | `output/nitrogen-anchor-recovery-v2` |
| 데스크톱 HUD | 188×112px 패널, 연료·Δv·`Space` 버튼 표시, 콘솔 오류 0 | `output/nitrogen-hud/desktop.png` |
| 모바일 HUD·터치 격리 | 390×844에서 N₂ 버튼 130×64 CSS px, 터치 홀드가 모바일 N₂ 입력만 소유, 안전 궤도에서 연료 변화 없음 | `output/nitrogen-hud/mobile.png` |

전체 36개 테스트 파일·194개 테스트, 타입 검사, 프로덕션 빌드와
`git diff --check`가 통과했다. 공식 게임 Playwright 클라이언트로
캔버스와 상태 JSON을 함께 검사했고 추가 브라우저 페이지 오류·콘솔
오류는 0건이다.

## 2026-07-27 표류 소프트락 회수 QA

| 시나리오 | 실측 결과 | 상태·화면 아티팩트 |
|---|---|---|
| 정상 3D 순항 | 4.22초에 현재 가용 6개(먹이 5, 앵커 1), 표류 타이머 0·구조 실행 0 | `output/drift-softlock-normal` |
| 기존 대상 소프트 구조 | 1.2초대 `scanning`, 1.5초대 먹이·앵커 예약, 약 1.85초 활성화 | `output/drift-softlock-official-2` |
| 구조 선택지 거리 | 기존 먹이 약 33.1 GU, 앵커 약 36.5 GU에서 `reachable-now`, 최소 선택지 2개 충족 | `output/drift-softlock-official-2` |
| 독립 월드 궤도 | 1.5초 동안 플레이어와 두 구조물의 XYZ 위치가 서로 다른 속도로 변화, 카메라·플레이어 추종 없음 | `output/drift-softlock-official-2` 상태 JSON |
| 구조 먹이 갈고리 | 구조 먹이에 체결·감기 성공, 해제 직전·직후 XYZ 속도 동일 | `output/drift-softlock-hook` |
| 최종 예비 구조 | 기존 행동 바디가 없는 강제 조건에서 약 3.85초에 예비 먹이·앵커 활성화, 거리 약 32.9/36.8 GU | `output/drift-softlock-reserve-fallback` |
| 모바일 HUD | 390×844 DPR 2에서 구조 방향 신호 140×30 CSS px, 기존 HUD와 겹침 없음 | `output/drift-softlock-mobile.png` |
| 2D 회귀 | 기존 반지름 230 GU·주기 20초 상태로 정상 실행 | `output/drift-softlock-2d-regression` |

강제 QA용 `?scene=orbit-3d&driftTest=empty`는 활성 대상을 반대편에
배치해 기존 화면 밖 대상 재활용을 검사한다.
`?scene=orbit-3d&driftTest=reserve`는 기존 행동 바디를 비워 3.5초 최종
예비 슬롯 경로를 검사한다. 두 쿼리는 지정하지 않으면 일반 플레이의
스폰과 상태에 영향을 주지 않는다.

전체 37개 테스트 파일·205개 테스트, 타입 검사, 프로덕션 빌드와
`git diff --check`가 통과했다. 공식 게임 Playwright 클라이언트와
390×844 DPR 2 터치 브라우저에서 캔버스·상태 JSON·DOM 배치를 함께
검사했으며 신규 페이지 오류와 콘솔 오류는 0건이다.

## 2026-07-27 실제 속도 방향 화살표 QA

| 시나리오 | 실측 결과 | 상태·화면 아티팩트 |
|---|---|---|
| 기본 `CHASE` | 플레이어 `(640, 464.5)`에서 74px 떨어진 `(678, 401)`, 실제 속도 투영각 약 -59.1° | `output/velocity-arrow-screen/chase-final.png` |
| 갈고리 방향 전환 뒤 | 기체 전방·속도 정렬값 0.8972로 달라진 상태에서도 화살표는 정규화한 실제 속도 방향 유지 | `output/velocity-arrow-grapple` |
| `TACTICAL` | 플레이어 `(824.2, 390.6)`, 화살표 `(796.3, 459.1)`·각도 112.2°로 거리 74px 유지 | `output/velocity-arrow-screen/tactical-final.png` |
| 모바일 | 390×844 DPR 2에서 42×42 CSS px, 플레이어와 74px 간격, N₂ 패널 및 하단 상태창과 겹침 없음 | `output/velocity-arrow-screen/mobile.png` |

처음 검토한 월드 3D 메시 화살표는 추격 카메라가 속도축을 정면으로 볼 때
원형 점처럼 보이는 문제가 있었다. 최종안은 실제 XYZ 속도 12 GU 앞
지점을 화면에 투영하고, 그 방향각으로 연두색 `속도` 화살표를 회전한다.
대상 조준·갈고리 입력을 가리지 않도록 포인터 이벤트는 받지 않는다.

전체 37개 테스트 파일·205개 테스트, 타입 검사, 프로덕션 빌드와
`git diff --check`가 통과했다. `CHASE`, 갈고리 해제, `TACTICAL`,
390×844 DPR 2 화면의 신규 페이지 오류와 콘솔 오류는 0건이다.

## 2026-07-28 속력 보존형 궤도 경계 활주 QA

1. `?guardTest=outer`에서 게임을 시작하고 외측 반지름이 190 GU에
   고정되는지 확인한다.
2. `?guardTest=inner`에서 내측 반지름이 120 GU에 고정되는지 확인한다.
3. 두 경우 모두 바깥 방향 방사 속도가 0이 되고, 전환 전후 전체 속력은
   유지되며 `rescueCount`는 증가하지 않아야 한다.
4. `boundaryRedirectCount`, `lastBoundaryRedirectAtS`,
   `lastBoundaryRedirectSide`가 상태 출력에 기록되는지 확인한다.
5. `?guardTest=collision`에서는 예외적으로 `rescueCount: 1`, 반지름
   125 GU와 1.2초 보호 상태가 기록되어야 한다.
6. 모든 경계 활주에서 활성 갈고리, HULL, FLOW와 점수는 유지되어야 한다.

실측 결과 외곽은 190 GU·11.305 GU/s, 내곽은 120 GU·8.970 GU/s,
두 경우 모두 방사 속도 0과 `rescueCount: 0`을 기록했다. 외곽 활주
중 실제 먹이 갈고리를 0.317초 체결해 22.987 GU/s로 가속한 뒤에도
경계 활주와 HULL 3/3을 유지했다. 충돌 재현만 125 GU로 긴급 구조됐다.
전체 45개 테스트 파일·255개 테스트, 타입 검사, 프로덕션 빌드와
`git diff --check`가 통과했고 신규 브라우저 오류는 없었다. 연속
헤드리스 실행에서는 기존 KTX2 디코더가 간헐적으로 지구 텍스처 폴백을
사용했으며, 폴백 뒤 화면과 게임 진행은 정상이다.
