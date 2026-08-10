# 게임대회 제출용 AI 활용 기술 문서

## AI 활용에 대한 기술적 설명(예: 구조 설명, AI 대상 주요 프롬프트 및 지시 사항)

### 활용한 AI 도구와 역할 분담

본 프로젝트는 ChatGPT와 OpenAI Codex를 기획 및 개발 보조 도구로
활용했습니다.

#### ChatGPT

- 개발자가 제시한 ‘괴혼의 수집·성장 구조를 우주 유영과 결합한다’는 초기
  아이디어의 구체화
- 게임 규칙, 조작 방식, 카메라, 성장 구조 및 스테이지 구성 논의
- 여러 구현 대안의 장단점 비교
- 게임 기획서와 개발 명세 초안 정리

#### OpenAI Codex

- 기존 저장소와 기획·개발 문서 분석
- Babylon.js·TypeScript 기반 실제 코드 구현
- 물리 로직, 카메라, 갈고리, HUD, 모바일 입력 및 지구 렌더링 구현
- 단위 테스트 작성, 오류 진단 및 회귀 수정
- 브라우저 실행, 화면 캡처와 게임 상태값을 이용한 자동 검증
- Git 커밋·푸시와 Vercel 배포 작업 보조

#### 개발자

- 게임의 핵심 콘셉트와 최종 방향 결정
- AI가 제안한 대안 중 실제 적용할 방식 선택
- 게임을 직접 플레이하고 조작감과 화면 문제 판단
- 스크린샷과 구체적인 피드백 제공
- AI 결과물에 대한 수정 요청과 최종 승인

생성형 AI는 게임 실행 중에는 사용되지 않으며 개발 과정에서만
사용했습니다. 완성된 게임은 OpenAI API나 외부 AI 서비스 연결 없이
브라우저에서 독립적으로 실행됩니다.

### AI 협업 개발 과정

개발은 다음과 같은 반복 과정으로 진행했습니다.

1. 개발자가 자연어로 기능, 문제점 또는 원하는 플레이 감각을 설명합니다.
2. ChatGPT 또는 Codex가 이를 게임 규칙, 기술 요구사항, 제외 범위 및 완료
   조건으로 구조화합니다.
3. 복잡한 기능은 먼저 GDD 또는 개발 명세 문서로 작성합니다.
4. Codex가 저장소를 분석하고 기능을 작은 모듈로 나누어 구현합니다.
5. TypeScript 타입 검사, Vitest 단위 테스트와 프로덕션 빌드를 수행합니다.
6. 브라우저에서 실제 게임을 실행하고 입력, 화면, 상태값 및 콘솔 오류를
   확인합니다.
7. 개발자가 직접 플레이한 뒤 조작감과 화면 구성에 대한 피드백을
   제공합니다.
8. 피드백을 새로운 제약 조건으로 반영하여 다시 구현하고 검증합니다.

AI가 한 번의 프롬프트로 게임 전체를 생성한 방식이 아니라, 사람이 방향을
결정하고 AI가 설계·구현·검증을 지원하는 반복적인 협업 방식으로
제작했습니다.

### AI가 구현을 지원한 기술 구조

프로젝트는 Babylon.js, TypeScript 및 Vite 기반 웹 게임입니다. AI에게 기능
구현을 지시할 때 렌더링 코드와 게임 규칙을 한 파일에 섞지 않고 다음과 같이
책임을 분리하도록 요구했습니다.

- 장면과 카메라를 담당하는 `scenes`
- 공전·중력·갈고리 물리를 담당하는 순수 계산 모듈
- 수집물, 위협, 성장 및 스테이지 진행을 담당하는 `gameplay`
- 지구 표면·구름·대기권을 담당하는 `earth`
- 오디오와 관제 자막을 담당하는 `audio`
- 브라우저 호환성과 품질 설정을 담당하는 `platform`, `settings`
- 렌더링에 의존하지 않는 규칙을 검증하는 단위 테스트

중앙 중력, 궤도 적분, 갈고리 장력과 위험 판정 같은 핵심 규칙은 Babylon.js
장면과 분리해 테스트할 수 있도록 했습니다. 이를 통해 AI가 작성한 결과가
화면상으로 그럴듯하게 보이는 것뿐 아니라, 수치적으로도 의도한 규칙을
따르는지 확인했습니다.

### AI 대상 주요 프롬프트 및 지시 사례

다음 내용은 개발 중 사용한 대표 지시 사항을 제출용으로 요약한 것입니다.

#### 초기 구현

> `docs/init/Orbit_Clump_MVP_Development_Plan_BabylonJS_KO.md` 문서를
> 확인하고 개발을 진행한다. Babylon.js와 TypeScript를 사용하고, 지구
> 중력·궤도·무중력 물리와 수집 성장 구조를 구현한다.

이 지시를 바탕으로 프로젝트 구조, 물리 모듈, 장면 전환, 플레이어, 수집물
및 초기 테스트 기반을 구성했습니다.

#### 조작 문제 진단

> 키를 입력해도 실제로 회전하는지 알아보기 어렵다. 입력값, 각속도, 전방
> 벡터와 추진 상태를 화면에 디버그 수치로 표시한다.

단순히 감도를 높이는 대신 실제 입력과 회전 결과를 계측할 수 있는 디버그
HUD를 추가하도록 했습니다. 이후 수치를 확인하면서 조작 방식을 반복
조정했습니다.

#### 물리 규칙을 지키는 긴급 정지

> 긴급멈춤 버튼을 누르더라도 속도를 코드에서 바로 0으로 만들지 않는다.
> 현재 이동 방향의 반대로 자동 회전한 뒤, 실제 질소 추진력으로 필요한
> 만큼 역분사해 멈춘다. 정지 과정에는 조작을 잠그고 상태를 화면에
> 표시한다.

편의 기능을 추가하면서도 우주 유영의 관성과 추진 원칙을 유지하기 위한
제약 조건이었습니다. 자동 회전, 역분사, 오버슈트 방지 및 입력 잠금 상태를
단계별 상태 머신으로 구현했습니다.

#### 지구 렌더링 교체

> 기존 게임 기능은 유지하고 지구 렌더링만 교체한다. 실행 중 유료 지도
> API를 사용하지 않고 NASA 공개 이미지를 로컬 에셋으로 포함한다. 낮과
> 밤, 도시 불빛, 구름, 대기권 및 품질별 텍스처를 구현한다.

이 지시를 통해 기존 참조를 보존하는 어댑터 구조, KTX2 품질 프리셋,
주야간 셰이더, 구름 레이어, 대기권 및 로컬 도시 좌표 시스템을
구성했습니다.

#### 360도 카메라와 우주 배경

> 플레이어가 지구 주변을 계속 공전하고 카메라를 360도로 회전할 수 있다는
> 점을 고려한다. 태양은 실제 방향에 있어야 하고 지구에 의해 가려질 수
> 있어야 한다. 성운과 별은 게임 오브젝트 판독을 방해하지 않는 수준으로
> 표현한다.

카메라에 붙어 움직이는 배경이 아니라 지구 중심의 방향성을 가진 천구,
태양 가림 및 노출 조절 구조를 구현하도록 지시했습니다.

#### 모바일 UI 개선

> 모바일에서는 정보 패널이 화면을 가리지 않도록 접힌 상태로 시작한다.
> 데스크톱에서는 열린 상태로 시작하되 접고 펼칠 수 있어야 한다. 체력은
> 화면 상단 중앙에 항상 표시한다.

같은 게임 상태를 유지하면서 화면 크기에 따라 정보 우선순위와 초기 UI
상태가 달라지도록 구현했습니다.

### AI 결과의 검증과 수정

AI가 작성한 코드와 제안을 그대로 채택하지 않고 다음 방식으로
검증했습니다.

- TypeScript 타입 검사
- Vitest 기반 물리·게임 규칙 단위 테스트
- Vite 프로덕션 빌드
- Playwright 기반 실제 브라우저 조작
- 데스크톱과 모바일 화면 크기별 확인
- WebGL2와 WebGPU 호환성 확인
- `render_game_to_text`를 통한 게임 상태 수치 확인
- 스크린샷 직접 확인
- 브라우저 콘솔 오류 확인
- 개발자의 실제 플레이테스트

초기 결과에서 조작이 지나치게 어렵거나, 카메라 드래그가 유지되지 않거나,
부착 판정 범위가 너무 크거나, 모바일 HUD가 화면을 가리는 문제가
발견됐습니다. 이런 문제는 개발자가 직접 플레이하고 제공한 피드백과
스크린샷을 다시 AI에 전달하여 수정했습니다.

### 제출 문서와 AI 작업 기록

함께 제출하는 `docs` 디렉터리는 AI와 협업하면서 작성하고 갱신한 설계 및
검증 기록입니다.

- [초기 게임 기획서](docs/init/Orbit_Clump_Game_Design_Document_KO.md)
- [초기 MVP 개발계획서](docs/init/Orbit_Clump_MVP_Development_Plan_BabylonJS_KO.md)
- [지구 렌더링 교체 지시서](docs/BabylonJS_Earth_Replacement_Codex_Development_Guide_KR.md)
- [궤도 갈고리 리디자인 GDD](docs/Trashtronaut_Orbit_Hook_Redesign_GDD_KO.md)
- [궤도 이탈·질소 회수 명세](docs/Trashtronaut_Orbit_Departure_and_Nitrogen_Recovery_Development_Spec_KO.md)
- [브라우저 호환성 QA 기록](docs/BROWSER_QA.md)
- [전체 개발 진행 기록](progress.md)

이 문서들은 단순한 최종 결과 설명이 아니라, 요구사항이 어떻게 기술 명세로
변환됐고 구현과 테스트 결과에 따라 어떻게 수정됐는지를 보여주는 AI 협업
기록입니다.

## 외부 에셋 / 오픈소스 출처

### 지구 렌더링 에셋

지구는 Babylon.js로 생성한 구형 메시 위에 주간 지표, 야간 도시 불빛 및
구름 텍스처를 각각 적용하여 표현했습니다. 지구의 낮과 밤, 대기권 및 조명
효과는 프로젝트에서 구현한 셰이더로 합성하며, 실행 중 외부 지도·영상 API를
호출하지 않습니다. 아래 원본 이미지는 프로젝트 내부의 정적 에셋으로 가공해
포함했습니다.

#### 주간 지구 표면

- 사용 파일: `public/assets/earth/earth-day-{1024,2048,4096}.ktx2`
- 원본: NASA Earth Observatory, *Blue Marble: Next Generation* December global base map
- 제작 및 크레딧: NASA Earth Observatory; Reto Stöckli, NASA Goddard Space Flight Center
- 출처:
  - <https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/>
  - <https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/>
- 원본 이미지: <https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/december/world.200412.3x5400x2700.jpg>
- 가공 내용: 1K·2K·4K 해상도로 리사이즈하고 mipmap을 생성한 뒤 ETC1S/Basis-LZ 방식의 KTX2 텍스처로 변환

#### 야간 도시 불빛

- 사용 파일: `public/assets/earth/earth-night-{1024,2048,4096}.ktx2`
- 원본: NASA GSFC Scientific Visualization Studio, *Earth at Night*
- 제작 및 크레딧: NASA GSFC Scientific Visualization Studio; DMSP data courtesy Marc Imhoff (NASA GSFC) and Christopher Elvidge (NOAA NGDC); city-light image by Craig Mayhew and Robert Simmon (NASA GSFC)
- 출처: <https://svs.gsfc.nasa.gov/2916/>
- 원본 이미지: <https://svs.gsfc.nasa.gov/vis/a000000/a002900/a002916/earthatnight-2048.png>
- 가공 내용: 1K·2K·4K 해상도로 리사이즈하고 mipmap을 생성한 뒤 ETC1S/Basis-LZ 방식의 KTX2 텍스처로 변환

#### 구름 레이어

- 사용 파일: `public/assets/earth/earth-clouds-2048.png`
- 원본: NASA GSFC Scientific Visualization Studio, *Components of the Water Cycle*의 GEOS-5 전 지구 구름 프레임 `clouds.0350.tif`
- 제작 및 크레딧: NASA/Goddard Space Flight Center Scientific Visualization Studio; William Putman (NASA/GSFC); Cindy Starr (Global Science and Technology, Inc.)
- 출처: <https://svs.gsfc.nasa.gov/3837/>
- 원본 프레임: <https://svs.gsfc.nasa.gov/vis/a000000/a003800/a003837/frames/2048x1024_2x1_30p/Clouds/clouds.0350.tif>
- 가공 내용: 원본 TIFF의 알파 채널을 8비트 회색조 PNG로 추출
- 용도: 실시간 기상 정보가 아닌 시각 표현용 로컬 구름 레이어

### 지구 텍스처 처리에 사용한 오픈소스 소프트웨어

#### Khronos Group KTX-Software

- 사용 도구: `toktx` 4.4.2
- 용도: NASA 원본 이미지를 ETC1S/Basis-LZ, mipmap, sRGB/BT.709 설정의 KTX2 텍스처로 변환
- 프로젝트 및 배포처: <https://github.com/KhronosGroup/KTX-Software/releases>

#### Babylon.js KTX2 Decoder

- 패키지: `@babylonjs/ktx2decoder` 9.18.0
- 용도: 브라우저에서 KTX2 지구 텍스처 디코딩
- 라이선스: Apache License 2.0
- 프로젝트: <https://github.com/BabylonJS/Babylon.js>

### 사용 및 표기 안내

- NASA 이미지는 NASA의 이미지 및 미디어 사용 지침을 따릅니다:
  <https://www.nasa.gov/nasa-brand-center/images-and-media/>
- NASA 로고나 상표를 게임 UI에 사용하지 않았습니다.
- NASA 및 Khronos Group은 이 프로젝트를 후원하거나 보증하지 않습니다.
- Google Earth, Google Maps, Bing Maps, Cesium ion 등의 지도 이미지나 실행 중 외부 지도 API는 사용하지 않았습니다.
