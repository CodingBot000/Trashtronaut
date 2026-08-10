# ORBIT CLUMP(가제) Babylon.js·TypeScript MVP 개발계획 상세문서

> [!WARNING]
> **LEGACY / 참고 전용 문서.** 이 문서는 폐기 전의 무중력 추진·부착
> 프로토타입 실행계획이다. 현재 게임 정의는
> [리디자인 GDD](../Trashtronaut_Orbit_Hook_Redesign_GDD_KO.md), 다음
> 3D 개발 단계는
> [3D 카메라·궤도 개발계획서](../Trashtronaut_3D_Camera_Orbit_Tuning_Development_Plan_KO.md)를
> 기준으로 한다.

- 문서 버전: 0.9
- 작성 기준일: 2026-07-25
- 대상: Codex 또는 개발자가 이 문서를 기준으로 프로토타입부터 1스테이지 완성까지 구현
- 권장 엔진: Babylon.js
- 언어·도구: TypeScript, Vite, npm, Vitest
- 물리: 커스텀 궤도 적분 + Babylon.js Physics V2/Havok의 로컬 충돌
- 1차 목표 플랫폼: 데스크톱 Chrome·Edge·Safari 최신 안정 버전

> 이 문서는 단순 아이디어 목록이 아니라 실제 구현 순서, 모듈 구조, 물리 모델, 검증 기준, MVP 완료 조건을 정의하는 실행 문서다.

---

## 1. 개발 목표

### 1.1 최종 MVP 목표

다음 흐름이 하나의 웹 빌드에서 동작해야 한다.

1. 지구·달·태양·별이 있는 3D 우주 장면을 표시한다.
2. 실제 지구 중력과 관성으로 플레이어 테스트 물체가 지구를 도는 궤도 검증 장면을 제공한다.
3. 플레이어가 지구 방향 또는 반대 방향으로 힘을 받을 때 궤도가 어떻게 변하는지 확인할 수 있다.
4. 별도의 로컬 우주유영 장면에서 무중력 관성, 회전, 충돌, 물체 부착을 테스트한다.
5. 플레이어 몸에 물총·고무 오리·소화기 등 기능성 물체를 붙이고 그 반작용으로 이동한다.
6. 임시 기본 메시로 만든 수집물과 위험물이 배치된 1스테이지를 플레이한다.
7. 시간, 질량 목표, 점수, 파손, 귀환 링, 승리·실패 결과까지 완성한다.
8. 최종 에셋이 없어도 게임의 핵심 재미를 판단할 수 있어야 한다.

### 1.2 사용자 요구사항과 개발 대응

| 사용자 요구 | 구현 대응 |
|---|---|
| 우주·지구·달 구성 | 다층 지구 렌더러, 달·태양 방향광, 별 배경 |
| 플레이어가 실제로 지구 주위를 도는 테스트 | Earth-centered 2-body 궤도 검증 모드 |
| 무중력·관성 | 글로벌 중력 0의 로컬 강체 + 속도 유지 |
| 지구 방향/반대 방향 이동 시 실제 힘 | 역제곱 중력과 추진 임펄스로 궤도 변화 시각화 |
| 임의 물체와 인터랙션 | 로컬 물리 장면에 랜덤 프리미티브 배치 |
| 1스테이지 | 정거장 생활권 로컬 스테이지 |
| 점수·완료·제약조건 | StageStateMachine, ObjectiveSystem, ScoreSystem |

### 1.3 중요한 물리 용어 정리

- 저궤도에서 떠 있는 상태는 “중력이 없는 상태”가 아니라 지구를 향해 계속 자유낙하하는 상태다.
- 플레이어가 지구 반대 방향으로 움직일 때 작용하는 것은 기본적으로 **장력**이 아니라 **중력**이다.
- 장력은 케이블·안전줄·로프가 연결된 경우에만 별도 힘으로 발생한다.
- 본 MVP는 지구 중력과 관성은 구현하되, 안전줄은 필수 범위에서 제외한다. 필요하면 디버그용 스프링-댐퍼 테더를 선택 기능으로 추가한다.

---

## 2. 기술 선택

### 2.1 권장 스택

- `@babylonjs/core`: 렌더링, 씬, 메시, 카메라, 재질
- `@babylonjs/loaders`: glTF/GLB 로딩
- `@babylonjs/havok`: Physics V2 로컬 충돌
- `vite`: 개발 서버·빌드
- `typescript`: 엄격 모드
- `vitest`: 수학·게임 규칙 단위 테스트
- `eslint`, `prettier`: 코드 품질
- 선택: `@babylonjs/inspector`를 개발 빌드에서만 사용

UI는 MVP에서 React를 추가하지 않고 HTML/CSS 오버레이 또는 Babylon GUI 중 하나로 통일한다. 상태 표시와 메뉴가 많지 않으므로 HTML/CSS 오버레이가 디버깅과 반응형 처리에 유리하다.

### 2.2 Babylon.js 선택 이유

- TypeScript 친화적인 API
- PBR, 포스트프로세스, 파티클, glTF, KTX2 지원
- Physics V2에서 Havok 사용 가능
- WebGL 기반 호환성과 WebGPU 선택 실행 경로
- 게임용 카메라·입력·오디오·자산 로더를 한 생태계에서 관리 가능

공식 참고:

- Physics: https://doc.babylonjs.com/features/featuresDeepDive/physics
- WebGPU: https://doc.babylonjs.com/setup/support/webGPU
- KTX2: https://doc.babylonjs.com/features/featuresDeepDive/materials/using/ktx2Compression
- PBR: https://doc.babylonjs.com/features/featuresDeepDive/materials/using/masterPBR

### 2.3 렌더러 전략

- 기본 경로: WebGL2
- 선택 경로: 지원 기기에서 WebGPU
- WebGPU가 없거나 초기화에 실패하면 자동으로 WebGL2 폴백
- 특정 렌더러에서만 동작하는 셰이더 기능에 MVP 핵심 로직을 의존하지 않는다.
- npm 패키지와 lockfile을 사용하고 CDN의 최신 버전을 런타임에 직접 참조하지 않는다.

### 2.4 물리 엔진의 역할 분리

#### 커스텀 궤도 시스템이 담당

- 지구 중심 위치·속도 상태
- 역제곱 중력
- 원궤도 초기 속도
- 시간 배속
- 궤도 고도·속도·에너지 계산
- 지구 방향·접선 방향·궤도 평면 계산

#### Havok이 담당

- 플레이어 주변 수십~수백 미터의 로컬 충돌
- 자유 물체의 회전과 충돌 임펄스
- 플레이어와 수집물 접촉
- 위험물 충돌
- 부착 전 물체 상호작용

#### Havok이 담당하지 않는 것

- 지구 전체 규모의 중력장
- 지구·달·플레이어를 같은 강체 월드에서 실제 비율로 시뮬레이션
- 부착된 수십 개 물체를 영구적인 독립 강체로 유지

---

## 3. 가장 중요한 아키텍처 결정: 실제 천체 좌표와 게임 좌표 분리

### 3.1 단일 실제 스케일이 어려운 이유

실제 지구 평균 반지름은 약 6,371km이고, 400km 저궤도 반지름은 약 6,771km다. 우주인은 약 2m다. 지구·달·우주인·볼트를 동일한 3D 좌표 스케일에 그대로 넣으면 다음 문제가 생긴다.

- 우주인이 화면과 깊이 버퍼에서 지나치게 작음
- 카메라 near/far 비율 악화
- GPU 부동소수점 정밀도에 따른 떨림
- 달이 너무 멀어 장면 구성이 어려움
- 로컬 충돌과 천체 궤도 계산의 시간·거리 규모가 지나치게 다름

따라서 상태와 표시를 세 계층으로 분리한다.

### 3.2 좌표 계층

#### A. Astro State — 실제 천체 상태

- 단위: meter, second
- 저장: JavaScript `number`의 배정밀도
- 기준점: 지구 중심
- 포함: 플레이어 테스트 물체, 기준 궤도, 선택적으로 달
- 화면과 직접 1:1 매핑하지 않음

#### B. Orbital Local Frame — 기준 궤도 로컬 좌표

- 단위: meter
- 축 권장:
  - X: 지구 중심에서 바깥쪽인 radial
  - Y: 궤도 진행 방향인 along-track
  - Z: 궤도 평면의 법선인 cross-track
- 플레이어와 수집물의 상대 이동을 표현
- Stage 1의 게임 물리가 동작하는 공간

#### C. Render Space — Babylon.js 표시 좌표

- 로컬 물체: 1 Babylon unit = 1m 권장
- 지구·달: 별도 시각 스케일과 카메라 상대 배치
- 궤도 검증 장면에서는 축소된 지구 중심 뷰 사용
- 본 게임 장면에서는 플레이어를 카메라 근처에 유지하고 지구의 방향·곡률·회전을 갱신

### 3.3 두 개의 실행 장면

#### `OrbitalValidationScene`

- 지구 중심 축소 뷰
- 플레이어를 큰 마커 또는 간단한 우주인으로 표시
- 실제 2-body 수치 적분
- 궤적 선, 고도, 속도, 에너지, 시간 배속 UI 제공
- 사용자가 실제로 지구를 한 바퀴 도는 것을 확인하는 목적

#### `Stage01Scene`

- 플레이어 주변 로컬 3D 공간
- 지구는 큰 배경·환경 요소
- 로컬 상대속도는 수 m/s 수준
- 수집, 부착, 추진, 점수, 귀환을 담당
- 궤도 위상과 지구 방향은 기준 궤도 시스템에서 전달받음

두 장면을 분리하면 “실제 궤도 검증”과 “재미있는 로컬 게임”을 모두 만족하면서 코드의 책임도 명확해진다.

---

## 4. 물리 모델

### 4.1 기준 상수

JPL 공개 수치를 기준으로 설정 파일에 기록한다.

```ts
export const EARTH = {
  meanRadiusM: 6_371_008.4,
  muM3S2: 3.98600435507e14,
};
```

- JPL Earth mean radius: 6371.0084km
- JPL Earth GM: 398600.435507km³/s²

참고:

- https://ssd.jpl.nasa.gov/planets/phys_par.html
- https://ssd.jpl.nasa.gov/astro_par.html

400km 원궤도 기준 계산값:

- 궤도 반지름: 약 6,771.0084km
- 원궤도 속도: 약 7.6726km/s
- 궤도 주기: 약 92.41분

### 4.2 지구 중력

플레이어 위치 벡터를 `r`, 지구 중력계수를 `μ`라 하면 가속도는 다음과 같다.

```text
a = -μ · r / |r|³
```

실제 코드는 0에 가까운 거리, NaN, 무한대 입력을 방어한다.

```ts
function earthGravityAcceleration(positionM: Vec3): Vec3 {
  const r2 = dot(positionM, positionM);
  if (!Number.isFinite(r2) || r2 < 1) throw new Error("Invalid orbital position");
  const invR = 1 / Math.sqrt(r2);
  const scale = -EARTH.muM3S2 * invR * invR * invR;
  return scaleVec(positionM, scale);
}
```

### 4.3 원궤도 초기 속도

```text
v_circular = √(μ / r)
```

초기 위치가 X축 위라면 접선 속도는 Y축에 배치한다.

```ts
const r0 = EARTH.meanRadiusM + 400_000;
const speed = Math.sqrt(EARTH.muM3S2 / r0);
position = [r0, 0, 0];
velocity = [0, speed, 0];
```

### 4.4 적분기

MVP 권장: **Velocity Verlet**

장점:

- 단순 Euler보다 궤도 에너지 드리프트가 작음
- 구현이 간단함
- 고정 시간 간격에서 충분히 안정적

개념:

```text
r(t+dt) = r(t) + v(t)dt + 0.5a(t)dt²
a(t+dt) = gravity(r(t+dt))
v(t+dt) = v(t) + 0.5[a(t)+a(t+dt)]dt
```

권장 기본값:

- `astroFixedDt = 1s`
- 시간 배속 1x, 10x, 100x
- 한 프레임에 필요한 만큼 서브스텝 실행
- 브라우저가 멈췄다 돌아왔을 때 누적 시간이 지나치게 크면 최대 처리량 제한

### 4.5 궤도 검증 테스트

#### 테스트 A — 원궤도

- 고도 400km
- 접선 속도 7.6726km/s
- 10개 궤도 적분
- 반지름 최대 오차 목표: 0.01% 이하
- 특정 구현에서는 1초 Verlet로 훨씬 작은 오차가 가능하지만 지나치게 엄격한 테스트로 플랫폼 차이를 만들지 않는다.

#### 테스트 B — 속도 부족

- 원궤도 속도의 95%
- 근지점 고도가 낮아지는 타원궤도 확인
- 지구 표면 교차 시 재진입 판정

#### 테스트 C — 속도 증가

- 접선 방향으로 +100m/s 임펄스
- 원지점 고도 상승 확인

#### 테스트 D — 지구 반대 방향 방사 임펄스

- radial outward로 +10m/s
- 즉시 직선 탈출하지 않고 타원궤도와 방사 속도 변화 확인
- 중력이 outward 속도를 점차 줄이는지 확인

#### 테스트 E — 지구 방향 임펄스

- radial inward로 -10m/s
- 근지점 하강과 속도 증가 확인

#### 테스트 F — 관성

- 중력을 끈 별도 테스트에서 힘이 없으면 속도·방향이 일정해야 함

### 4.6 달 중력 처리

MVP에서 달은 다음 우선순위로 처리한다.

1. 시각적 달과 방향·위상 표시
2. 궤도 검증 모드에서 실제 거리 비율 선택 표시
3. 달 중력은 기본 비활성

저궤도 단시간 테스트에서 달 중력은 핵심 재미에 거의 영향을 주지 않으며, N체 시뮬레이션을 추가하면 검증과 좌표계 복잡도만 늘어난다. 후속 단계에서 다음 식으로 선택 구현할 수 있다.

```text
a_moon = μ_moon · (r_moon - r_player) / |r_moon - r_player|³
         - μ_moon · r_moon / |r_moon|³
```

두 번째 항은 지구 중심 좌표계의 공통 가속도를 제거하는 항이다.

### 4.7 로컬 무중력과 관성

`Stage01Scene`에서는 Havok 월드의 전역 중력을 0으로 둔다.

- 자유 물체는 힘이 없으면 기존 선속도·각속도를 유지
- 플레이어 추진은 힘 또는 임펄스로 적용
- 과도한 수치 폭주를 막기 위해 게임용 최대 상대속도와 최대 각속도 제한 가능
- 제한은 물리 검증 모드가 아니라 게임 모드에만 적용

권장 게임 모드 제한:

- 최대 상대 선속도: 25m/s
- 경고 속도: 8m/s
- 일반 부착 목표 속도: 0.3~2.5m/s
- 최대 각속도: 3~5rad/s

### 4.8 기준 궤도와 로컬 물체의 관계

MVP의 안전한 구현 순서:

1. `ReferenceOrbit`가 실제 2-body 궤도로 지구를 돈다.
2. Stage 1은 ReferenceOrbit에 붙은 로컬 좌표 프레임을 사용한다.
3. 플레이어와 수집물은 로컬 프레임에서 수 m/s로 움직인다.
4. 렌더러는 ReferenceOrbit의 지구 방향·진행 방향·태양 방향을 받아 지구 배경을 갱신한다.
5. 게임 모드의 로컬 물체마다 실제 7.7km/s 절대속도를 Havok에 넣지 않는다.

후속 정밀화 단계에서 로컬 위치에 따른 중력 구배 또는 Hill/Clohessy-Wiltshire 상대운동을 추가할 수 있지만, MVP 핵심 수집 재미보다 우선하지 않는다.

### 4.9 선택 기능 — 테더 장력

안전줄 실험이 필요할 때만 별도 모듈로 추가한다.

```text
extension = max(0, currentLength - restLength)
Fspring = -k · extension · direction
Fdamping = -c · dot(relativeVelocity, direction) · direction
Ftether = Fspring + Fdamping
```

- 줄이 느슨할 때 장력 0
- 최대 장력 이상이면 끊어짐
- MVP Stage 1 필수 기능 아님

---

## 5. 프로젝트 구조

```text
orbit-clump/
├─ public/
│  ├─ assets/
│  │  ├─ celestial/
│  │  ├─ audio/
│  │  ├─ textures/
│  │  └─ licenses/
│  └─ favicon.svg
├─ src/
│  ├─ app/
│  │  ├─ GameApp.ts
│  │  ├─ SceneRouter.ts
│  │  └─ AppConfig.ts
│  ├─ core/
│  │  ├─ EngineFactory.ts
│  │  ├─ FixedStepClock.ts
│  │  ├─ EventBus.ts
│  │  ├─ DisposableBag.ts
│  │  └─ math/
│  │     ├─ Vec3d.ts
│  │     ├─ QuaternionUtil.ts
│  │     └─ MathGuard.ts
│  ├─ celestial/
│  │  ├─ EarthRenderer.ts
│  │  ├─ MoonRenderer.ts
│  │  ├─ SunLightController.ts
│  │  ├─ AtmosphereMaterial.ts
│  │  ├─ CloudLayer.ts
│  │  ├─ AuroraRenderer.ts
│  │  └─ StarfieldRenderer.ts
│  ├─ orbit/
│  │  ├─ OrbitalConstants.ts
│  │  ├─ OrbitalState.ts
│  │  ├─ GravityModel.ts
│  │  ├─ VelocityVerletIntegrator.ts
│  │  ├─ OrbitMetrics.ts
│  │  ├─ ReferenceOrbit.ts
│  │  ├─ LocalOrbitalFrame.ts
│  │  └─ OrbitDebugRenderer.ts
│  ├─ physics/
│  │  ├─ HavokBootstrap.ts
│  │  ├─ PhysicsWorld.ts
│  │  ├─ CollisionLayers.ts
│  │  ├─ ImpulseUtil.ts
│  │  └─ OptionalTetherSystem.ts
│  ├─ gameplay/
│  │  ├─ player/
│  │  │  ├─ PlayerController.ts
│  │  │  ├─ PlayerCluster.ts
│  │  │  ├─ AttitudeAssist.ts
│  │  │  └─ PlayerCameraRig.ts
│  │  ├─ attachment/
│  │  │  ├─ AttachmentSystem.ts
│  │  │  ├─ AttachmentPointResolver.ts
│  │  │  ├─ AggregateMassModel.ts
│  │  │  ├─ ClusterCollider.ts
│  │  │  └─ DetachmentSystem.ts
│  │  ├─ propulsion/
│  │  │  ├─ PropulsionSystem.ts
│  │  │  ├─ PropulsionDevice.ts
│  │  │  ├─ WaterGunDevice.ts
│  │  │  ├─ RubberDuckDevice.ts
│  │  │  ├─ ExtinguisherDevice.ts
│  │  │  └─ FanDevice.ts
│  │  ├─ objects/
│  │  │  ├─ CollectibleFactory.ts
│  │  │  ├─ HazardFactory.ts
│  │  │  ├─ PrimitiveAssetFactory.ts
│  │  │  └─ ObjectRegistry.ts
│  │  ├─ stage/
│  │  │  ├─ StageStateMachine.ts
│  │  │  ├─ StageSpawner.ts
│  │  │  ├─ ObjectiveSystem.ts
│  │  │  ├─ ScoreSystem.ts
│  │  │  ├─ RecoveryRing.ts
│  │  │  └─ BoundarySystem.ts
│  │  └─ effects/
│  │     ├─ ThrusterVfx.ts
│  │     ├─ AttachmentVfx.ts
│  │     └─ CollisionFeedback.ts
│  ├─ scenes/
│  │  ├─ BootScene.ts
│  │  ├─ MainMenuScene.ts
│  │  ├─ OrbitalValidationScene.ts
│  │  ├─ ZeroGTestScene.ts
│  │  ├─ Stage01Scene.ts
│  │  └─ ResultScene.ts
│  ├─ ui/
│  │  ├─ HudController.ts
│  │  ├─ OrbitDebugPanel.ts
│  │  ├─ PauseMenu.ts
│  │  ├─ ResultPanel.ts
│  │  └─ AccessibilitySettings.ts
│  ├─ data/
│  │  ├─ objects.ts
│  │  ├─ propulsion.ts
│  │  ├─ stage01.ts
│  │  ├─ scoring.ts
│  │  └─ qualityPresets.ts
│  ├─ debug/
│  │  ├─ DebugFlags.ts
│  │  ├─ PhysicsDebugOverlay.ts
│  │  └─ SpawnDebugMenu.ts
│  ├─ styles/
│  └─ main.ts
├─ tests/
│  ├─ orbit/
│  ├─ attachment/
│  ├─ scoring/
│  └─ stage/
├─ THIRD_PARTY_ASSETS.md
├─ README.md
├─ package.json
├─ tsconfig.json
└─ vite.config.ts
```

### 5.1 파일 책임 원칙

- 하나의 클래스가 렌더링, 입력, 점수, 물리를 동시에 담당하지 않는다.
- 장면은 시스템을 조립하고 생명주기를 관리할 뿐 세부 규칙을 직접 구현하지 않는다.
- 물체별 수치는 `data`에 둔다.
- 디버그 장면과 본게임 장면이 동일한 물리 모듈을 재사용한다.
- Babylon `Vector3`를 실제 궤도 상태 저장 형식으로 쓰지 않는다. 궤도 계산은 별도 배정밀도 벡터 타입을 사용한다.
- 모든 이벤트 리스너, 옵저버, 타이머, 물리 바디는 장면 종료 시 해제한다.

---

## 6. 데이터 모델

### 6.1 수집물 정의

```ts
export interface CollectibleDefinition {
  id: string;
  displayName: string;
  category: "micro" | "small" | "medium" | "large" | "hazard";
  shape: PrimitiveShapeSpec;
  color: string;
  massKg: number;
  scoreValue: number;
  sizeTier: number;
  maxAttachRelativeSpeed: number;
  durability: number;
  detachPriority: number;
  propulsionId?: string;
  tags: string[];
}
```

### 6.2 추진 장치 정의

```ts
export interface PropulsionDefinition {
  id: string;
  displayName: string;
  mode: "impulse" | "continuous" | "pulse";
  forceN: number;
  impulseNS?: number;
  durationS?: number;
  cooldownS: number;
  capacity: number;
  rechargeS?: number;
  accuracy: number;
  torqueMultiplier: number;
  vfxId: string;
  sfxId: string;
}
```

MVP의 수치는 실제 장비 추력과 일치할 필요는 없지만, 물리 계산 자체는 힘·질량·시간 관계를 유지한다.

### 6.3 부착 인스턴스

```ts
export interface AttachedItemState {
  instanceId: string;
  definitionId: string;
  localPosition: Vec3;
  localRotation: Quaternion;
  massKg: number;
  durability: number;
  remainingCapacity?: number;
  attachedAtS: number;
}
```

### 6.4 스테이지 정의

```ts
export interface StageDefinition {
  id: string;
  timeLimitS: number;
  targetMassScore: number;
  recoveryMaxSpeedMps: number;
  maxAttachedItems: number;
  zones: StageZoneDefinition[];
  timedEvents: TimedStageEvent[];
  requiredTags?: string[];
  optionalObjectives: OptionalObjectiveDefinition[];
}
```

---

## 7. 지구·달·우주 렌더링 구현

### 7.1 자산 전략

#### 초기 검증

- NASA Earth glTF 또는 단순 구체 + 공개 텍스처
- 달은 단순 구체 + 달 텍스처
- 별은 정적 큐브맵 또는 큰 스카이돔

#### MVP 완성

지구를 다음 레이어로 분리한다.

1. Surface sphere
2. Night-light emissive blending
3. Cloud sphere
4. Atmosphere sphere
5. Aurora ribbons
6. Optional city-light bloom

### 7.2 지구 셰이더 입력

- 태양 방향
- 낮 텍스처
- 야간 불빛 텍스처
- 구름 텍스처
- 바다/육지 반사 마스크
- 카메라 방향
- 대기권 강도
- 노출 프리셋

밤 마스크 예시:

```text
sunDot = dot(surfaceNormal, sunDirection)
nightMask = smoothstep(0.15, -0.15, sunDot)
finalColor = dayLitColor + nightTexture * nightMask * nightIntensity
```

### 7.3 구름

- 지구보다 0.3~0.8% 큰 구체
- 알파 텍스처
- 지표보다 약간 빠른 회전
- 그림자는 MVP에서 실제 그림자맵보다 셰이더의 가짜 음영을 우선

### 7.4 대기권

- 지구보다 1~2% 큰 구체
- 프레넬 기반 림
- 카메라와 태양 방향에 따른 색 변화
- 태양 쪽 일출 경계는 따뜻한 색, 반대쪽은 청색
- 고해상도 볼류메트릭 산란은 MVP 제외

### 7.5 오로라

- 극지방에 2~4개 리본 메시
- UV 방향으로 노이즈 스크롤
- additive 또는 screen 계열 블렌딩
- 밤쪽에서만 강하게 표시
- 품질 프리셋에 따라 리본 수·노이즈 해상도 조절

### 7.6 달

- 실제 위치·방향을 단순화해 계산
- 카메라에서 읽기 좋은 최소 각크기 보장
- 태양 방향광으로 위상 표현
- 본게임에서는 충돌 대상이 아님

### 7.7 자산 파일 구조

```text
public/assets/celestial/earth/
  earth_day_2k.ktx2
  earth_night_2k.ktx2
  earth_clouds_2k.ktx2
  earth_specular_1k.ktx2
  earth_normal_1k.ktx2
public/assets/celestial/moon/
  moon_albedo_2k.ktx2
  moon_normal_1k.ktx2
public/assets/celestial/stars/
  starfield_2k.ktx2
```

원본 자산은 저장소 용량과 라이선스를 고려해 별도 `source-assets` 관리가 가능하며, 실제 배포본에는 최적화된 결과만 포함한다.

### 7.8 라이선스 관리

`THIRD_PARTY_ASSETS.md` 필수 필드:

- 파일명
- 원본 제목
- 출처 URL
- 제작자·기관
- 라이선스 또는 사용 지침
- 수정 내용
- 크레딧 문구
- 다운로드 날짜

NASA 로고·워드마크는 사용하지 않는다. NASA 자료 페이지에 제3자 저작권 표시가 있으면 제외하거나 별도 허가를 확인한다.

---

## 8. 플레이어 구현

### 8.1 초기 플레이어

MVP 플레이어 모델은 다음 중 하나로 시작한다.

- 캡슐 + 구체 + 원기둥으로 만든 단순 우주인
- 무료 라이선스가 명확한 저폴리 우주인 GLB

에셋이 없어도 진행을 멈추지 않는다. 플레이스홀더 우주인은 반드시 다음 기준을 만족한다.

- 머리와 몸 방향을 식별 가능
- 전방 축을 명확히 표시
- 추진 아이템이 붙는 외곽 반경 확보
- 지구 배경 앞에서 잘 보이는 흰색·주황 포인트 사용

### 8.2 PlayerController 책임

- 입력 상태 수집
- 회전 토크 또는 목표 각속도 적용
- 선택 추진기 사용 요청
- 자동 자세 안정화
- 카메라 리셋
- 입력 잠금 상태 처리

직접 점수, 스폰, 부착 판정을 수행하지 않는다.

### 8.3 회전 제어

- 입력은 목표 각가속도로 변환
- 자동 안정화는 입력이 없을 때 각속도에 반대되는 약한 토크 적용
- 최대 각속도 제한
- 덩어리 관성 증가에 따라 같은 입력의 회전 반응 감소

### 8.4 기본 비상 능력

첫 추진 아이템을 놓쳤을 때 진행 불능을 막기 위해 다음 중 하나를 선택한다.

권장안:

- 우주복 자체에 무제한이지만 매우 약한 자세회전 보조
- 번역 이동은 첫 물총 또는 오리를 얻어야 가능
- 시작점 주변에 물총을 확정 배치
- 20초 이상 추진 아이템이 없으면 구조 드론이 물총을 가까이 밀어줌

---

## 9. 부착 시스템 구현

### 9.1 상태 전환

```text
FreeObject
  → collision detected
  → attach eligibility check
  → attachment point resolve
  → disable/remove dynamic physics body
  → parent mesh under PlayerCluster
  → update mass/COM/inertia approximation
  → register propulsion if present
  → update score and VFX
  → AttachedObject
```

### 9.2 부착 판정

필수 검사:

- 상대속도
- 크기 등급
- 태그 및 부착 금지
- 최대 부착 수
- 중복 이벤트 방지
- 플레이어가 파손·귀환 중인지

### 9.3 부착 위치

MVP 1차:

- 충돌 지점을 플레이어 클러스터 로컬 좌표로 변환
- 중심에서 최소 부착 반경까지 밀어냄
- 기존 부착물과 과도하게 겹치면 구면 방향을 조금씩 회전하며 빈 위치 탐색
- 기능성 장치는 배출구가 중심 바깥을 향하도록 회전 보정

MVP 2차:

- 덩어리 외곽 샘플 포인트
- 물체 크기에 따른 공간 예약
- 긴 물체용 보조 충돌체

### 9.4 합산 질량 중심

```text
M = Σm_i
COM = Σ(m_i · p_i) / M
```

우주인 본체 질량도 포함한다.

Babylon/Havok 강체의 실제 질량 중심 갱신이 복잡하거나 불안정하면 다음 타협을 사용한다.

- 렌더링 루트와 물리 루트를 분리
- 추진 토크 계산은 커스텀 COM을 사용
- 충돌체는 중심 근사 구체를 유지
- 외관상 물건 위치는 그대로 유지

### 9.5 관성 근사

정밀한 메시 관성 텐서 대신 점질량 근사:

```text
I ≈ I_body + Σ m_i · |p_i - COM|²
```

축별 값을 구해 회전 입력과 추진 토크 반응에 사용한다.

### 9.6 이탈

충돌 임펄스가 임계값을 넘으면:

- 이탈 후보 점수 계산
- 바깥쪽·낮은 내구도·최근 부착 순으로 선택
- 1~N개 분리
- 부모 관계 해제
- 새 물리 바디 생성
- 플레이어 충돌 임펄스의 일부를 분리 물체 속도로 전달

한 프레임에 과도한 바디 생성을 막아 최대 이탈 수를 제한한다.

---

## 10. 추진 시스템 구현

### 10.1 추진 방향

각 장치에 로컬 배출 방향 `exhaustDirectionLocal`을 둔다. 실제 힘은 배출 반대 방향이다.

```ts
const worldForceDirection = deviceMesh
  .getDirection(exhaustDirectionLocal)
  .scale(-1);
```

### 10.2 직선 힘과 토크

```text
F = direction · thrust
τ = (devicePosition - COM) × F
```

- `F`를 플레이어 클러스터에 적용
- `τ`를 각운동에 적용
- 동일 장치라도 COM에서 먼 위치면 더 강하게 회전

### 10.3 물총

- 짧은 연속 힘 또는 반복 펄스
- 물 입자 VFX
- 10회 용량
- 정확한 방향
- 초반 튜토리얼 장치

### 10.4 고무 오리

- 버튼 입력 시 즉시 펄스 임펄스
- 1.2~2초 재사용 대기
- 무제한 또는 느린 자동 재충전
- 꽥 음성, 원형 왜곡 VFX
- 과학적 사실이 아니라 의도적 만화 물리임을 코드 주석과 기획에서 명확히 함

### 10.5 소화기

- 강한 연속 힘
- 짧은 총 사용시간
- 큰 질량 덩어리 이동에 유리
- 분사 시작 시 반동이 커서 회전 제어가 중요

### 10.6 선풍기

- 매우 약한 연속 힘
- 정밀 감속
- 배터리 또는 무제한 저출력

### 10.7 추진 장치 UI

- 장치 목록
- 남은 용량
- 현재 선택
- 예상 직선 방향
- 예상 회전 방향
- 사용 불가 이유

---

## 11. 임시 오브젝트와 1스테이지 제작

### 11.1 PrimitiveAssetFactory

Babylon 기본 메시를 조합해 다음을 생성한다.

- Box
- Sphere
- Cylinder
- Capsule
- Torus
- Plane
- 조합 메시

모든 임시 오브젝트는 정의 데이터만으로 생성되도록 한다.

```ts
createCollectible(definition: CollectibleDefinition): CollectibleInstance
```

### 11.2 오브젝트 구분 규칙

- 카테고리별 색상군
- 기능성 장치는 발광 포인트
- 위험물은 점멸
- 실루엣이 중복되지 않도록 기본 메시 조합
- 색상만으로 의미를 전달하지 않음

### 11.3 Stage 1 구역

```text
Zone A: Emergency Airlock / tutorial
Zone B: Habitation Debris / dense small items
Zone C: Solar Array Corridor / narrow obstacle route
Zone D: Experiment Platform / medium items and hazards
Zone E: Recovery Ring / final objective
```

### 11.4 스폰 방식

- 고정 핵심 아이템: 물총, 오리, 소화기, 필수 샘플
- 시드 기반 랜덤 일반 물체
- 구역별 위치 범위와 속도 범위
- 플레이어 시작 반경 내 위험물 금지
- 수집물끼리 시작부터 겹치지 않도록 rejection sampling 또는 간단한 셀 그리드 사용

### 11.5 이벤트

- 화물 상자 방출
- 일몰
- 회전 패널 활성화
- 파편 파도
- 회수 링 활성화
- 지구 그림자 진입

이벤트는 `TimedStageEvent` 데이터로 정의하고 `StageStateMachine`에서 실행한다.

---

## 12. 점수·목표·게임 완료

### 12.1 StageStateMachine

```text
Loading
→ Intro
→ Playing
→ ObjectiveReached
→ ExtractionOpen
→ Extracting
→ Success / EmergencyRecovery / Failure
→ Result
```

### 12.2 ObjectiveSystem

추적 항목:

- 현재 질량 점수
- 붙인 오브젝트 수
- 특정 태그 수집 수
- 사용한 추진 아이템 종류
- 남은 시간
- 회수 링 활성 여부

### 12.3 ScoreSystem

점수 이벤트는 직접 합산하지 않고 명시적 이벤트로 기록한다.

```ts
interface ScoreEvent {
  type: "collect" | "set" | "collision" | "detach" | "extract" | "time";
  amount: number;
  sourceId?: string;
  timestampS: number;
}
```

결과 화면에서 점수 내역을 재구성할 수 있어야 한다.

### 12.4 회수 링

- 발광 토러스
- 진입 방향 표시
- 플레이어 클러스터 중심이 링 평면을 통과할 때 판정
- 외곽 반경이 링 내부 반경보다 크면 돌출물 경고
- 상대속도 상한 확인
- 성공 시 물리를 서서히 감쇠하고 결과 연출

### 12.5 긴급 구조

제한 시간 종료 시 즉시 검은 화면으로 실패시키지 않는다.

- 구조 드론 또는 견인광이 플레이어를 잡음
- 목표 미달이면 낮은 등급 결과
- 최종 덩어리와 수집 목록은 보여줌
- 재도전 동기 유지

---

## 13. UI 구현

### 13.1 HTML 구조 예시

```text
#game-root
  canvas#render-canvas
  #hud
    #timer
    #mass-score
    #growth-tier
    #velocity
    #propulsion-panel
    #objective-panel
    #warning-panel
  #orbit-debug-panel
  #pause-menu
  #result-panel
```

### 13.2 디버그 패널

`OrbitalValidationScene` 표시값:

- 시뮬레이션 시간
- 시간 배속
- 고도
- 속도
- 원궤도 기준 속도 차이
- 특정 궤도 에너지
- 각운동량
- 근지점·원지점 추정
- 적분 스텝 수
- 궤적 표시 토글

`Stage01Scene` 표시값:

- FPS
- 활성 물리 바디 수
- 부착물 수
- 클러스터 질량
- 근사 COM
- 선속도·각속도
- 현재 추진 힘·토크
- 드로우콜·메시 수

### 13.3 디버그 기능

개발 키:

- `F1`: Inspector
- `F2`: 물리 디버그
- `F3`: 궤도 패널
- `F4`: 수집물 스폰 메뉴
- `F5`: 목표 즉시 달성
- `F6`: 일몰/밤 전환
- `F7`: 플레이어 속도 0
- `F8`: 부착물 전부 분리

프로덕션 빌드에서는 제거하거나 URL 플래그가 있을 때만 활성화한다.

---

## 14. 개발 단계와 완료 기준

## Phase 0 — 저장소·빌드 기반

### 작업

- Vite + TypeScript 프로젝트 생성
- strict mode
- Babylon.js 패키지 설치
- ESLint, Prettier, Vitest 구성
- 엔진 생성과 리사이즈 처리
- SceneRouter와 dispose 규칙 구현
- README 실행 명령 작성

### 완료 기준

- `npm install`, `npm run dev`, `npm run build`, `npm test` 성공
- 빈 Babylon 씬이 렌더링됨
- 장면 전환 20회 후 이벤트·캔버스·오디오 중복 없음

---

## Phase 1 — 지구·달·우주 장면

### 작업

- EarthRenderer 기본 구체
- 낮 텍스처
- 방향광과 낮·밤 경계
- 야간 도시 불빛
- 구름 레이어
- 대기권 림
- 달과 별 배경
- 카메라 프리셋
- 자산 라이선스 명세 시작

### 완료 기준

- 카메라를 움직여도 지구 가장자리 대기권이 안정적으로 보임
- 태양 방향을 바꾸면 낮·밤 경계와 도시 불빛이 반대로 이동
- 구름이 지표와 다른 속도로 회전
- 달이 태양 방향에 따라 위상을 보임
- 기본 데스크톱 환경에서 60FPS 목표

### 제외

- 오로라 고급 셰이더
- 최종 색보정
- 초고해상도 8K 자산

---

## Phase 2 — 실제 궤도 검증 장면

### 작업

- Vec3d
- GravityModel
- VelocityVerletIntegrator
- OrbitalState
- 원궤도 초기화
- 궤적 선
- 시간 배속
- 고도·속도·에너지 HUD
- 지구 방향·반대 방향·접선 방향 임펄스 버튼

### 완료 기준

- 400km 초기 원궤도가 지구를 반복해서 돎
- 1x, 10x, 100x에서 NaN·폭주 없음
- 원궤도 10회 동안 반지름 오차 0.01% 이하
- 접선 가속 시 궤도 반대편 고도가 상승
- 접선 감속 시 반대편 고도가 하강
- 지구 방향/반대 방향 임펄스가 타원궤도 변화를 만듦
- 지표와 교차하면 재진입 이벤트 발생

### 테스트

- `gravityModel.test.ts`
- `circularOrbit.test.ts`
- `impulseOrbitChange.test.ts`
- `integratorStability.test.ts`

---

## Phase 3 — 로컬 무중력·관성 테스트

### 작업

- Havok 초기화
- 중력 0 로컬 월드
- 플레이어 캡슐 강체
- 기본 6DOF 회전 입력
- 약한 비상 자세 안정화
- 랜덤 상자·구체·원기둥 30개
- 충돌과 속도 HUD
- 제3인칭 카메라

### 완료 기준

- 입력이 없으면 플레이어와 물체가 속도를 유지
- 충돌 시 서로 튕기고 각운동 발생
- 프레임레이트가 변해도 고정 스텝 동작이 크게 달라지지 않음
- 플레이어가 3D 공간에서 지구 방향을 잃었을 때 `R`로 재정렬 가능
- 물리 바디 수 100개에서 목표 프레임 유지

---

## Phase 4 — 부착·덩어리·추진

### 작업

- AttachmentSystem
- 상대속도 기반 부착
- PlayerCluster 자식 전환
- 질량·COM·관성 근사
- 물총
- 고무 오리
- 소화기
- 선풍기
- 추진 방향·토크 표시
- 강한 충돌 시 이탈

### 완료 기준

- 낮은 상대속도 충돌은 부착, 높은 속도는 튕김
- 20개 이상 붙여도 물리 떨림이 발생하지 않음
- 질량 증가 시 같은 물총 추력으로 가속도가 감소
- 중심에서 먼 추진기가 더 큰 회전을 만듦
- 부착물 분리 후 다시 자유 물체가 됨
- 추진 장치 잔여 사용량이 UI에 표시됨

### 테스트

- `attachmentEligibility.test.ts`
- `aggregateMass.test.ts`
- `centerOfMass.test.ts`
- `propulsionTorque.test.ts`
- `detachmentSelection.test.ts`

---

## Phase 5 — Stage 1 콘텐츠

### 작업

- PrimitiveAssetFactory
- 12종 이상 일반 수집물
- 4종 추진물
- 3종 위험물
- 5개 구역
- 시드 랜덤 스폰
- 정거장 플레이스홀더 구조물
- 시간 이벤트
- 경계 복귀 시스템
- 낮→밤→그림자 연출

### 완료 기준

- 시작 시 물총을 반드시 발견 가능
- 5분 동안 성장 단계가 최소 3회 변화
- 파편 파도와 구조물 통로가 정상 작동
- 모든 필수 아이템이 플레이스홀더 실루엣으로 구분됨
- 10회 연속 플레이에서 진행 불가능한 스폰 없음

---

## Phase 6 — 점수·완료·결과

### 작업

- ObjectiveSystem
- ScoreSystem
- StageStateMachine
- 회수 링
- 제한 시간
- 성공·긴급 구조
- 결과 화면
- 최고 점수 localStorage
- 재시작

### 완료 기준

- 목표 질량 달성 전 회수 링 비활성
- 목표 달성 후 회수 링 활성
- 진입 속도가 너무 높으면 튕기거나 실패 안내
- 성공·시간초과·파손 결과가 각각 구분됨
- 재시작 시 이전 물리 바디와 이벤트가 남지 않음
- 새로고침 후 최고 점수 유지

---

## Phase 7 — 시각·사운드·최적화

### 작업

- 오로라 리본
- 블룸 품질 조절
- 추진 VFX
- 부착 VFX
- 관제 자막과 기본 음성/효과음
- KTX2 변환
- LOD·인스턴싱
- 품질 프리셋
- 멀미 완화 옵션

### 완료 기준

- High/Medium/Low 프리셋 전환 가능
- 모바일급 저사양 에뮬레이션에서 프리셋이 실제 부하를 줄임
- 지구 비주얼이 점수·HUD 가독성을 방해하지 않음
- 게임 시작 전 필수 자산 로딩 진행률 표시
- 초기 전송량과 GPU 메모리 사용을 기록

---

## Phase 8 — QA·배포 빌드

### 작업

- 브라우저 호환 테스트
- 입력 포커스·탭 전환·일시정지
- 리사이즈·전체화면
- 오디오 정책 대응
- 예외 화면
- 프로덕션 소스맵 정책
- 정적 호스팅 빌드
- 라이선스 문서 점검

### 완료 기준

- Chrome, Edge, Safari 최신 안정판에서 시작·플레이·결과까지 완료
- WebGPU 실패 시 WebGL2 폴백
- 탭을 오래 비활성화했다 돌아와도 물리 폭주 없음
- 화면 크기 변경 시 UI 깨짐 없음
- 모든 외부 자산이 `THIRD_PARTY_ASSETS.md`에 기록됨
- `npm run build` 결과를 정적 서버에서 실행 가능

---

## 15. 테스트 전략

### 15.1 단위 테스트

- 중력 방향·크기
- 원궤도 속도
- 적분 안정성
- 궤도 에너지 계산
- 부착 가능 여부
- 질량 중심
- 추진 토크
- 이탈 우선순위
- 점수 공식
- 목표 완료 조건

### 15.2 통합 테스트

- 플레이어가 물총을 부착하고 사용
- 질량 증가 후 가속도 변화
- 고속 충돌 후 일부 이탈
- 목표 질량 달성 후 회수 링 활성
- 결과 화면까지 상태 전환

### 15.3 수동 플레이테스트 체크리스트

1. 첫 30초 내 물총을 발견하는가
2. 추진 방향을 이해하는가
3. 지구 방향을 잃어도 복구 가능한가
4. 부착 성공과 충돌 실패가 명확히 구분되는가
5. 성장 단계 상승이 눈에 띄는가
6. 덩어리가 커졌을 때 조작이 무겁지만 답답하지 않은가
7. 회수 링 진입 목표가 명확한가
8. 실패 장면도 웃긴가
9. 지구의 일몰·밤 장면이 플레이를 방해하지 않는가
10. 다시 플레이할 이유가 있는가

### 15.4 수치 회귀 테스트

개발 중 물리 상수를 변경할 때 스냅샷 수치를 비교한다.

- 400km 원궤도 속도
- 1회 궤도 주기
- +100m/s 접선 임펄스 후 예상 원지점 범위
- 물총 1초 사용 후 100kg, 200kg 덩어리 속도 변화
- 동일 충격에서 이탈 물체 수

---

## 16. 성능 예산

### 16.1 1차 목표

- 데스크톱: 1080p, 60FPS 목표
- 중급 모바일 웹 확장 시: 30FPS 이상
- 활성 동적 강체: 100개 내외
- 부착물: 40개
- 장식 인스턴스: 200~500개
- 방향광: 1개
- 실시간 그림자: 플레이어·주요 구조물에 제한

### 16.2 최적화 우선순위

1. 부착물 독립 물리 제거
2. 먼 장식 인스턴싱
3. KTX2 텍스처
4. 지구 텍스처 품질 프리셋
5. 그림자 캐스터 제한
6. 파티클 수와 블룸 해상도 조절
7. 불필요한 매 프레임 객체 할당 제거
8. 물리·렌더 업데이트 주기 분리

### 16.3 피해야 할 구현

- 모든 부착물의 실시간 메시 콜라이더
- 모든 물체의 실시간 그림자
- 지구·달을 실제 거리로 한 장면에 배치하고 플레이어 충돌까지 처리
- 렌더 루프에서 배열·벡터를 대량 생성
- 고정 스텝 없이 프레임 `deltaTime`을 그대로 궤도 적분에 사용
- 붙은 물체를 매 프레임 부모 변경
- 8K PNG 여러 장을 그대로 배포

---

## 17. 품질 프리셋

| 항목 | High | Medium | Low |
|---|---|---|---|
| 렌더 스케일 | 1.0 | 0.8 | 0.65 |
| 지구 텍스처 | 4K | 2K | 1K~2K |
| 블룸 | Full/half-res | half-res | 끔 또는 스프라이트 |
| 오로라 리본 | 4 | 2 | 1 또는 정적 텍스처 |
| 그림자 | 2048 | 1024 | 512/끔 |
| 먼 장식 | 500 | 300 | 150 |
| 파티클 | 100% | 60% | 30% |

처음 실행 시 간단한 GPU·해상도 기준으로 프리셋을 추천하되 이용자가 변경할 수 있어야 한다.

---

## 18. 저장

MVP는 서버가 없다.

`localStorage` 저장 항목:

- 최고 점수
- 최고 질량
- 옵션
- 품질 프리셋
- 접근성 설정
- 튜토리얼 완료 여부

저장 실패 또는 차단 시 게임은 계속 실행되고 세션 기록만 유지한다.

---

## 19. 오류 처리

### 19.1 필수 방어

- WebGL/WebGPU 초기화 실패
- Havok WASM 로딩 실패
- 필수 텍스처 로딩 실패
- 오디오 재생 정책 차단
- 궤도 상태 NaN·Infinity
- 물리 바디 생성 실패
- localStorage 예외

### 19.2 폴백

- 지구 고급 셰이더 실패 → 기본 PBR 구체
- 야간 텍스처 실패 → 낮 텍스처만
- 오로라 실패 → 비활성
- Havok 실패 → 궤도 검증 장면만 실행하고 명확한 오류 표시
- 고해상도 자산 실패 → 저해상도 자산

오류를 조용히 삼키지 말고 개발 모드 콘솔과 사용자용 간단한 메시지를 분리한다.

---

## 20. Codex 실행 지침

1. 문서의 Phase 0부터 Phase 8까지 순서대로 구현한다.
2. 최종 3D 에셋이 없다는 이유로 작업을 중단하지 말고 기본 메시로 대체한다.
3. 구현되지 않은 핵심 기능을 주석·TODO만 남기고 완료 처리하지 않는다.
4. 각 Phase 종료 시 빌드·테스트를 실행하고 실패를 해결한 뒤 다음 단계로 이동한다.
5. 물리 검증 모드와 게임 모드를 하나의 거대한 클래스에 합치지 않는다.
6. 실제 궤도 상수와 게임 보정값을 분리한다.
7. 모든 밸런스 값은 설정 데이터로 옮긴다.
8. 브라우저 탭 비활성화 후 복귀 시 누적 `deltaTime`을 제한한다.
9. 외부 자산을 추가할 때마다 라이선스 명세를 갱신한다.
10. 플레이 가능한 완성 흐름은 `메뉴 → 궤도 테스트 또는 게임 → 결과 → 재시작`이다.
11. 개발 중 임시 디버그 기능은 유용하게 유지하되 프로덕션에서는 숨긴다.
12. 시스템 간 의존성은 인터페이스와 이벤트로 제한하고 전역 싱글턴 남용을 피한다.

---

## 21. MVP 완료 정의

다음 항목이 모두 충족돼야 MVP 완료로 본다.

### 천체·그래픽

- 지구, 달, 태양, 별 렌더링
- 낮·밤, 도시 불빛, 구름, 대기권
- 최소 일몰 또는 지구 그림자 연출

### 실제 궤도 테스트

- 400km 원궤도 동작
- 시간 배속
- 지구 방향·반대 방향·접선 임펄스 테스트
- 고도·속도·궤적 HUD
- 자동 테스트 통과

### 로컬 물리

- 무중력 관성
- 3D 회전
- 자유 물체 충돌
- 상대속도 기반 부착
- 질량 증가
- 부착 위치 기반 토크
- 이탈

### 게임 시스템

- 물총·오리·소화기·선풍기
- 일반 수집물 12종 이상
- 위험물 3종 이상
- Stage 1 구역과 이벤트
- 점수·시간·목표
- 회수 링
- 성공·긴급 구조·결과

### 안정성

- 장면 재시작 누수 없음
- 프로덕션 빌드 성공
- 주요 브라우저 실행
- 라이선스 문서 존재
- 치명적인 NaN·물리 폭주 없음

---

## 22. 구현 우선순위가 충돌할 때의 판단

1. 플레이 불능 버그
2. 궤도·관성·부착의 핵심 규칙
3. 조작 가독성
4. 점수·완료 흐름
5. 성능
6. 지구 시각 품질
7. 사운드·코미디
8. 추가 수집물

지구 비주얼은 프로젝트의 핵심이지만, 물건을 붙이고 추진하는 핵심 루프가 재미없으면 그래픽만으로 게임이 성립하지 않는다. 반대로 핵심 물리가 검증된 뒤에는 일반 수집물 수를 늘리는 것보다 지구의 낮·밤·대기권 품질을 높이는 편이 프로젝트 정체성에 더 중요하다.

---

## 23. 공식 참고자료

### Babylon.js

- Physics V2 / Havok  
  https://doc.babylonjs.com/features/featuresDeepDive/physics
- WebGPU support  
  https://doc.babylonjs.com/setup/support/webGPU
- KTX2 compressed textures  
  https://doc.babylonjs.com/features/featuresDeepDive/materials/using/ktx2Compression
- PBR materials  
  https://doc.babylonjs.com/features/featuresDeepDive/materials/using/masterPBR

### 물리·천체

- NASA, What is Microgravity?  
  https://www.nasa.gov/centers-and-facilities/glenn/what-is-microgravity/
- NASA, Gravity & Mechanics  
  https://science.nasa.gov/learn/basics-of-space-flight/chapter3-2/
- NASA, Orbits and Kepler’s Laws  
  https://science.nasa.gov/solar-system/orbits-and-keplers-laws/
- JPL Astrodynamic Parameters  
  https://ssd.jpl.nasa.gov/astro_par.html
- JPL Planetary Physical Parameters  
  https://ssd.jpl.nasa.gov/planets/phys_par.html
- NASA Earth Facts  
  https://science.nasa.gov/earth/facts/
- NASA Moon Facts  
  https://science.nasa.gov/moon/facts/

### 그래픽·라이선스

- NASA Earth 3D Model  
  https://science.nasa.gov/resource/earth-3d-model/
- NASA Black Marble 2016  
  https://svs.gsfc.nasa.gov/30876/
- Solar System Scope Textures  
  https://www.solarsystemscope.com/textures/
- NASA Images and Media Usage Guidelines  
  https://www.nasa.gov/nasa-brand-center/images-and-media/
- NASA Brand Guidelines  
  https://www.nasa.gov/nasa-brand-center/brand-guidelines/

---

## 24. 최종 개발 판단

이 MVP는 “실제 지구-달 우주를 완전한 한 개 물리 월드로 재현”하는 프로젝트가 아니다. 그렇게 시작하면 규모·정밀도·조작 문제가 핵심 재미를 압도한다.

올바른 구현은 다음의 결합이다.

1. **실제 상수와 적분기를 사용하는 독립 궤도 검증 장면**
2. **기준 궤도를 따라 이동하는 로컬 무중력 게임 공간**
3. **Havok을 이용한 충돌과 자유 물체 상호작용**
4. **부착 후 단순화된 덩어리 물리**
5. **다층 셰이더로 표현한 아름다운 지구**

이 구조는 사용자가 요구한 실제 궤도 움직임을 검증할 수 있고, 동시에 물총과 고무 오리로 비대칭 쓰레기 덩어리를 조종하는 캐주얼 게임을 안정적으로 구현할 수 있다.
