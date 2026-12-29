# TRASHTRONAUT: ORBIT EATER

지구 궤도를 공전하며 갈고리로 우주 물체를 붙잡고, 서로 당겨지는 반동으로 속도와 궤도를 바꾸는 3D 웹 게임입니다. 고철과 화물을 먹어 드론을 조립하고, 군사위성의 부품 다섯 개를 뜯어 중앙 코어를 빼앗으면 클리어합니다.

- 플레이: <https://trashtronaut.vercel.app>
- 플레이 영상: <https://www.loom.com/share/bb2d2e262ade4b609f7ec46343c8b39e>
- 기술: Babylon.js 9, TypeScript, Vite, Vitest. WebGPU를 쓰고 안 되면 WebGL2로 바꿉니다.
- 규칙과 수치: [현행 기획서](docs/Trashtronaut_GDD_KO.md)

## 실행

```bash
npm install
npm run dev
```

<http://127.0.0.1:5173>에서 열립니다. 메뉴에서 버튼이나 `Enter`를 누르면 5분짜리 Long 스테이지로 시작합니다.

## 조작

| 입력 | 동작 |
|---|---|
| 마우스 이동 | 조준 |
| 왼쪽 버튼 누르기 / 놓기 | 갈고리 발사와 감기 / 해제 |
| `E` | 갈고리 긴급 절단 |
| `Space` 누르기 | N₂ 역분사. 모바일은 `N₂ 역분사` 버튼, 게임패드는 `LT` |
| 오른쪽 버튼 드래그 | 시야 회전. 놓아도 유지 |
| 휠 / 두 손가락 핀치 | 확대·축소 |
| `V` / `C` | 시점 전환 / 기본 추격 시점 |
| `T` | 스크린샷 미리보기. 저장은 미리보기의 버튼으로 따로 합니다 |
| `R` / `Esc` / `F` | 재시작 / 일시정지 / 전체화면 |

모바일에서는 대상을 길게 눌러 갈고리를 걸고, 빈 곳을 끌어 시야를 돌립니다. 게임패드로는 N₂만 쓸 수 있습니다.

청록 원은 먹이, 황색 마름모는 부딪히면 안 되는 위성, 보라색 캡슐은 청사진, 붉은 위성은 보스입니다. 보스는 누른 채 한 바퀴 돌면 부품이 하나 뜯기고, 손을 뗀 뒤 다시 눌러 반복합니다.

화면의 `DEBUG · 시간 제한` 버튼은 시간 초과만 끕니다. 충돌과 클리어 조건은 그대로입니다.

## 주소 옵션

| 쿼리 | 값 |
|---|---|
| `scene` | `orbit-3d`, `orbit-2d`(2D 물리 실험), `orbit`(실제 단위 궤도 검증). `stage`는 `orbit-3d`와 같음 |
| `profile` | `short`(45초), `medium`(90초), `long`(300초, 기본) |
| `view` | `earthside`, `tactical` |
| `forceWebgl` | WebGL2로 강제 실행 |

아래는 확인용입니다. 모두 `scene=orbit-3d`와 함께 씁니다.

| 쿼리 | 재현하는 상황 |
|---|---|
| `bossAt=<초>` | 군사위성 자동 등장 시각 |
| `assemblyTest=blueprint\|signal` | 청사진 선택 / 보스 호출 캡슐 |
| `guardTest=inner\|outer\|collision` | 내측·외측 경계 활주 / 충돌 직전 구조 |
| `driftTest=empty\|reserve` | 주변에 대상이 없을 때 / 예비 슬롯 구조 |
| `debrisAt=<초>`, `debrisVariant=light\|panel\|cluster` | 파편 첫 경고 / 종류 |
| `tetherAt=<초>`, `ewAt=<초>` | 역전류 펄스 / 전자전 첫 경고 |

`orbit` 장면에서는 `earthCities`(도시 표시)와 `earthNight`(밤 화면)를 붙일 수 있습니다.

`window.render_game_to_text()`는 현재 상태를 JSON으로 돌려주고, `window.advanceTime(밀리초)`는 시간을 고정 간격으로 진행합니다. 브라우저 자동 확인에 씁니다.

## 검증

```bash
npm test
npm run typecheck
npm run build
```

브라우저에서 볼 항목은 [브라우저 확인 목록](docs/BROWSER_QA.md)에 있습니다. 저장소에는 E2E 테스트가 없습니다.

## 구조

| 위치 | 역할 |
|---|---|
| [src/app/](src/app) | 엔진 생성, 장면 전환, 런 성장 상태와 체크포인트 |
| [src/scenes/OrbitHook3DScene.ts](src/scenes/OrbitHook3DScene.ts) | 기본 3D 게임. 입력, 표시, HUD, 규칙 연결 |
| [src/gameplay/orbitHook3d/](src/gameplay/orbitHook3d) | Babylon에 의존하지 않는 3D 규칙. 물리, 위협, 보스, 성장, 밀도, 카메라 계산 |
| [OrbitHookTuning.ts](src/gameplay/orbitHook3d/OrbitHookTuning.ts) | 궤도·갈고리·N₂·크기·카메라 기준값 |
| [src/gameplay/orbitHook/](src/gameplay/orbitHook), [OrbitHookScene.ts](src/scenes/OrbitHookScene.ts) | 2D 물리 실험 |
| [src/orbit/](src/orbit), [OrbitalValidationScene.ts](src/scenes/OrbitalValidationScene.ts) | 실제 단위 궤도 검증 |
| [src/earth/](src/earth), [src/celestial/](src/celestial) | 지구 낮밤·구름·대기권, 달, 별 배경 |
| [src/data/orbitHookStages.ts](src/data/orbitHookStages.ts) | Short·Medium·Long 정의와 공전 진행도 |
| [src/platform/](src/platform), [src/audio/](src/audio), [src/settings/](src/settings) | 호환성, 스크린샷 저장, 소리, 품질 설정 |
| [tests/](tests) | 순수 규칙 단위 테스트 |

지구 텍스처와 도시 좌표는 모두 저장소에 있고, 실행 중 외부 지도 API를 부르지 않습니다.

## 문서

| 문서 | 용도 |
|---|---|
| [현행 기획서](docs/Trashtronaut_GDD_KO.md) | 규칙, 수치, 결정 이유, 아직 구현하지 않은 기획 |
| [전투·방어 확장 기획](docs/Trashtronaut_Combat_Evolution_and_Orbital_Defense_Concept_KO.md) | 다음 스테이지 후보. 대부분 미구현 |
| [브라우저 확인 목록](docs/BROWSER_QA.md) | 지원 기준과 수동·자동 확인 항목 |
| [작업 기록](progress.md) | 현재 상태, 남은 일, 주의점 |
| [외부 에셋 출처](THIRD_PARTY_ASSETS.md) | 이미지와 도구의 출처. 지구 에셋은 [별도 표기](public/assets/earth/ATTRIBUTION.md)도 있음 |
| [ORBIT CLUMP 기획서](docs/init/Orbit_Clump_Game_Design_Document_KO.md) | 폐기한 첫 기획. 참고용 |

## 배포

GitHub에 연결된 Vercel이 `main` 푸시를 운영 사이트로 배포합니다.

## 알려진 문제

- **오래 플레이하면 HUD 일부가 한 프레임씩 사라집니다.** WebGPU와 WebGL2 모두에서 재현됐습니다. 유력한 원인은 캔버스 위에 겹친 여러 `backdrop-filter`와 HUD를 `innerHTML`로 통째로 바꾸는 `updateHud`입니다.
- **Short에서는 방위 미사일이 사실상 나오지 않습니다.** 위협 예산이 1인데 미사일 비용은 2입니다. 30초가 지나고 군사위성 부품을 4개 이상 뜯은 때만 예외입니다. 그래도 HUD에는 `DEFENSE SCAN` 시간이 표시됩니다.
- **Short·Medium에도 군사위성이 처음부터 있고 부품을 뜯을 수 있습니다.** 화면에는 `5/5 클리어`라고 안내하지만 이 두 프로필은 자원 목표로만 끝납니다.
- **Short·Medium에서도 디버그 버튼이 `5:00`으로 표시됩니다.** 실제 제한 시간은 45초와 90초입니다.
- **다음 스테이지가 없습니다.** 결과 화면이 예약했다고 알리는 조립 +2는 쓰이지 않고, `새 런 시작`을 누르면 초기화됩니다.
- WebGPU 첫 프레임에 `Destroyed texture` 경고, 장면을 만들 때 빈 위치 버퍼 경고가 한 번씩 나올 수 있습니다. 연속 헤드리스 실행에서는 KTX2 텍스처가 대체 이미지로 바뀔 때가 있습니다.
