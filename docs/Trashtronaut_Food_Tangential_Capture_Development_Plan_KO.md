# TRASHTRONAUT 먹이 접선 포획 안정화 개발계획서

- 문서 버전: 1.0
- 작성일: 2026-07-26
- 상태: 구현 및 수용 QA 완료
- 대상 단계: `P1 — 판단 게임 안정화`
- 상위 기획:
  [지구 공전 갈고리 액션 리디자인 GDD](./Trashtronaut_Orbit_Hook_Redesign_GDD_KO.md)
  v0.5

## 1. 문제와 재현 기준

첫 화물을 흡수해 플레이어가 질량 2와 높은 비행 속도를 얻은 뒤, 진행
정면이 아닌 질량 0.25 소형 먹이를 체결하는 순서를 기준 재현으로 삼는다.

수정 전 계측:

| 계측 | 결과 |
|---|---:|
| 체결 0.367초의 플레이어 갈고리 속도 변화 | 1.82 GU/s |
| 같은 시간 먹이 갈고리 속도 변화 | 14.44 GU/s |
| 대상/플레이어 반응 비율 | 7.94배, 이론 질량비 8배 |
| 3.869초 연속 감기 뒤 실제 거리 | 7.34 GU |
| 해당 조합의 흡수 접촉 거리 | 5.38 GU |
| 남은 상대 접선 속도 | 21.45 GU/s |

따라서 양방향 힘이나 렌더 동기화가 빠진 문제는 아니다. 기존 스프링
댐퍼가 줄 방향 상대속도만 줄여, 첫 견인의 횡속도가 두 번째 줄의 상대
각운동량으로 남는 것이 원인이다. 추격 카메라는 공통 이동을 상쇄하므로
먹이는 정지하고 플레이어만 도는 것처럼 보이게 한다.

## 2. 역할별 물리 계약

### 먹이 `food`

- 체결 초반의 자연스러운 상호 선회와 방향 전환은 유지한다.
- 줄이 팽팽하고 휴지 길이가 최소 길이의 마지막 8 GU 구간에 들어오면
  접선 포획 안정화가 부드럽게 켜진다.
- 안정화는 상대 접선 속도만 줄이고 줄 방향 스프링·댐퍼는 바꾸지 않는다.
- 완전 감기 뒤 분쇄기 반경으로 수렴해야 한다.
- 흡수 순간에는 플레이어의 직전 XYZ 속도를 그대로 보존한다.

### 앵커 `anchor`

- 접선 포획 안정화를 적용하지 않는다.
- 질량이 큰 앵커 주위를 플레이어가 선회하거나 그대로 충돌할 수 있다.
- 충돌 전에 놓으면 그 순간의 위치와 속도를 그대로 보존해 새총처럼
  날아간다.

향후 `hazard`는 각 원형의 기획이 별도로 허용하지 않는 한 접선 포획을
기본 비활성으로 둔다.

## 3. 포획력

```text
ropeDirection = normalize(targetPosition - playerPosition)
relativeVelocity = targetVelocity - playerVelocity
relativeRadial =
  ropeDirection * dot(relativeVelocity, ropeDirection)
relativeTangential = relativeVelocity - relativeRadial

reducedMass = playerMass * targetMass / (playerMass + targetMass)
progress = clamp01(
  1 - (ropeLength - minimumRopeLength) / captureRange
)
captureBlend = progress² * (3 - 2 * progress)

captureForceOnPlayer =
  relativeTangential
  * reducedMass
  / captureTimeConstant
  * captureBlend
captureForceOnTarget = -captureForceOnPlayer
```

초기 튜닝:

| 항목 | 대표값 | 조정 범위 |
|---|---:|---:|
| `captureTimeConstant` | 0.4초 | 0.35~0.5초 |
| `captureRange` | 8 GU | 6~10 GU |
| 줄 감기 속도 | 12 GU/s | 10~15 GU/s |

축약질량을 사용하면 완전 활성 상태의 상대 접선 속도가 대상 질량과
무관하게 같은 시정수로 줄어든다. 두 힘의 합은 정확히 0이므로 지구 중력
외의 포획력은 두 바디의 합산 선형 운동량을 바꾸지 않는다. 윈치 모터가
상대 횡운동 에너지와 줄회전 각운동량을 소산하는 것은 의도된 동작이다.

## 4. 코드 변경

### `OrbitHookPhysics.ts`

- 일반 갈고리 제약에 선택적 `tangentialCapture` 설정을 추가한다.
- 줄 방향과 접선 방향 상대속도를 분리한다.
- 줄이 느슨하면 포획력은 0이다.
- 기존 방사 장력과 `tension` 의미는 유지한다.
- 상태 관측용 접선 속도, 포획 블렌드, 포획력 크기를 반환한다.

### `OrbitHookTuning.ts`

- 먹이 포획 시정수와 포획 구간 대표값·조정 범위를 단일 기준으로 둔다.

### `OrbitHook3DScene.ts`

- 대상 역할이 `food`일 때만 포획 설정을 갈고리 제약에 전달한다.
- 위치나 속도를 장면 코드에서 직접 덮어쓰지 않는다.
- `render_game_to_text`에 다음을 노출한다.

```text
grapple.captureEnabled
grapple.relativeTangentialSpeed
grapple.captureBlend
grapple.captureForce
```

2D 프로토타입과 3D 앵커에는 이 설정을 전달하지 않는다.

## 5. 자동 테스트

### 순수 물리

- 포획 옵션이 없으면 기존 힘 결과와 동일하다.
- 순수 접선 상대속도에서 포획력 쌍의 합은 각 축 `1e-9` 이하다.
- 질량 조합이 달라도 상대 접선 속도 감쇠 시정수가 같다.
- 순수 줄 방향 상대속도에는 접선 포획력이 0이다.
- 느슨한 줄과 포획 구간 밖에서는 포획력이 0이다.
- 포획 구간 중간은 smoothstep 0.5, 최소 길이는 1이다.
- 포획 설정이 없는 앵커는 기존 선회와 해제 속도를 유지한다.

### 브라우저 수용

1. 화물을 먼저 흡수해 플레이어 질량 2와 비행 관성을 만든다.
2. 진행 정면이 아닌 질량 0.25 소형 먹이를 체결하고 계속 감는다.
3. 먹이가 무한 선회하지 않고 완전 감기 뒤 1초 이내 흡수되는지 확인한다.
4. 흡수 직전·직후 플레이어 속도 보존율 `1.000 ± 0.001`, 방향 오차
   0.1도 이하를 확인한다.
5. 같은 입력으로 앵커를 체결했을 때 `captureEnabled=false`,
   `captureBlend=0`, `captureForce=0`인지 확인한다.
6. 최신 화면과 텍스트 상태를 함께 검사하고 콘솔 신규 오류가 없어야 한다.

## 6. 완료 조건과 튜닝 순서

- 첫 흡수 뒤 횡방향 소형 먹이가 계속 원운동하는 재현이 사라진다.
- 소형 먹이와 화물 모두 완전 감기 뒤 1초 이내 흡수 반경으로 수렴한다.
- 가벼운 먹이가 플레이어보다 더 크게 가속되는 질량 반응은 유지된다.
- 앵커 선회·충돌·마지막 순간 해제 플레이는 변하지 않는다.
- 해제와 흡수 순간에 추가 속도 스냅이나 기준 궤도 복귀가 없다.
- 타입 검사, 전체 테스트, 프로덕션 빌드와 실제 브라우저 QA를 통과한다.

조정이 필요하면 먼저 `captureTimeConstant`만 바꾼다. 포획이 여전히 늦으면
시정수를 줄이고, 초반 선회가 너무 빨리 죽으면 `captureRange`를 줄인다.
줄 강성이나 전체 댐핑을 먼저 올리지 않는다. 그것은 앵커 새총과 모든
질량의 손맛을 함께 바꾸기 때문이다.

## 7. 2026-07-26 완료 실측

- 화물 흡수 뒤 횡방향 질량 0.25 고철:
  - 수정 전: 3.869초 뒤 거리 7.34 GU, 미흡수
  - 수정 후: 2.019초 체결 뒤 흡수, 플레이어 질량 `2 → 2.25`
  - 흡수 직전 `captureEnabled=true`, `captureBlend=1`
  - 흡수 직전 접선 상대속도 7.85 GU/s, 포획력 4.361
  - 흡수 전후 플레이어 속도 보존율 1.000
- 질량 6 금지 위성:
  - 1.935초 견인 뒤 `captureEnabled=false`
  - `captureBlend=0`, `captureForce=0`
  - 플레이어 속도 24.779 GU/s까지 가속되고 해제 전후 속도 동일
- 전체 32개 테스트 파일·154개 테스트, 타입 검사와 프로덕션 빌드 통과
- Chromium WebGL2 실제 화면과 상태 출력 일치, 신규 콘솔 오류 0건
