# Babylon.js + TypeScript 지구 렌더링 교체 개발지시서

## 0. Codex에 대한 최상위 명령

당신은 이 프로젝트의 수석 웹 3D 엔지니어다.

현재 저장소에는 Babylon.js + TypeScript로 구현된 기존 지구가 이미 존재한다. 이번 작업의 목표는 기존 게임 전체를 새로 만드는 것이 아니라, **현재 지구 구현을 분석한 뒤 외부 유료 API 없이 동작하는 로컬 에셋 기반의 사실적인 지구 시스템으로 안전하게 교체하는 것**이다.

다음 원칙을 반드시 지킨다.

1. 작업 시작 즉시 저장소 전체 구조와 기존 지구 구현을 분석한다.
2. 분석만 하고 멈추지 말고, 실제 코드 수정·에셋 연결·테스트·오류 수정까지 한 번에 끝낸다.
3. 사용자에게 중간 승인을 요구하지 않는다.
4. 기존 게임의 카메라, 입력, 전투, 타깃, 좌표, 저장 데이터, UI 등 지구와 연결된 기능을 최대한 보존한다.
5. 기존 코드에서 지구 객체를 참조하는 API, mesh name, node hierarchy 또는 서비스가 있다면 무조건 제거하지 말고 호환 계층을 둔다.
6. Cesium ion, Google Maps, Bing Maps, Mapbox 등 실행 중 비용이나 API 키가 필요한 서비스는 사용하지 않는다.
7. 실행 중 외부 지도·영상 API를 호출하지 않는다.
8. 지구 관련 리소스는 프로젝트 정적 에셋으로 포함하고, 네트워크가 끊겨도 동작하게 만든다.
9. 도시 데이터도 런타임 API가 아니라 로컬 JSON으로 포함한다.
10. 기존 구현보다 과도하게 복잡한 GIS 시스템이나 타일 스트리밍 시스템을 만들지 않는다.
11. 최대 확대는 대륙 또는 대형 국가 지형이 대략 보이는 수준으로 제한한다.
12. 도시 건물, 도로, 개별 건축물 렌더링은 구현하지 않는다.
13. 모든 코드는 TypeScript strict 환경을 기준으로 작성한다.
14. 작업 완료 후 빌드, 타입 검사, 린트, 실행 검증을 수행하고 발견된 오류를 수정한다.
15. 작업 결과와 변경 파일, 남은 제한사항을 최종 보고서에 명확하게 남긴다.

---

# 1. 프로젝트 목표

기존 지구 구현을 다음 기능을 가진 새 지구 렌더링 시스템으로 교체한다.

## 1.1 필수 기능

- Babylon.js 기반 구형 지구 메시
- 로컬 NASA 계열 전 지구 주간 텍스처
- 태양 방향에 따른 낮과 밤 표현
- 선택적 야간 도시 불빛 텍스처
- 얇은 대기권 림 효과
- 독립적으로 회전하는 구름 레이어
- 지구 전체 보기부터 대륙 단위 확대까지 가능한 카메라 제한
- 위도·경도를 Babylon.js 월드 좌표로 변환하는 공용 함수
- 로컬 도시 좌표 JSON 로딩
- 도시 좌표를 게임의 공격 지점, 이벤트 위치, 타깃 위치로 사용할 수 있는 API
- 디버그 모드에서 도시 위치를 작은 점으로 표시하는 선택 기능
- 기존 지구 객체와의 호환성 유지
- 외부 유료 서비스 및 런타임 API 호출 없음

## 1.2 선택 기능

다음 기능은 기존 프로젝트 구조와 성능 여유가 있을 때만 구현한다.

- 약한 지표면 Normal Map
- 카메라 거리에 따른 4K/8K 텍스처 선택
- 도시 인구 등급에 따른 점 크기 차등
- 지구 자전 속도 설정
- 게임 내 시간에 따른 태양 방향 변경
- 도시 좌표 기반 선택·클릭·타깃 지정
- KTX2/Basis 압축 텍스처 지원

## 1.3 구현하지 않을 기능

- 실시간 위성영상
- 실제 날씨 데이터
- Cesium ion 연동
- 지도 타일 스트리밍
- Google Earth 또는 Google Maps 데이터
- 도시 건물 3D 모델
- 도로망
- 거리 단위 확대
- DEM 기반 실제 지형 메시 변형
- 초정밀 GIS 좌표 시스템
- 국가 경계 편집 도구

---

# 2. 작업 전 저장소 분석

코드를 수정하기 전에 아래 항목을 반드시 조사하고 기록한다.

## 2.1 기본 구조 확인

다음을 확인한다.

- `package.json`
- Babylon.js 버전
- TypeScript 버전
- 번들러: Vite, Webpack, Parcel 또는 기타
- 렌더 루프 위치
- Scene 생성 위치
- Camera 생성 위치
- AssetManager 사용 여부
- 기존 Material 구조
- ShaderMaterial 또는 NodeMaterial 사용 여부
- 환경설정 파일 위치
- 테스트 프레임워크
- 린트 및 포맷 설정

## 2.2 기존 지구 구현 추적

저장소 전체에서 다음 키워드를 검색한다.

```text
Earth
earth
globe
planet
world
sphere
CreateSphere
MeshBuilder.CreateSphere
PBRMaterial
StandardMaterial
ShaderMaterial
TransformNode
latitude
longitude
lat
lon
lng
```

확인할 항목:

- 기존 지구 클래스 또는 생성 함수
- 기존 지구 mesh name
- TransformNode 계층
- 지구 반지름
- 지구 회전축
- 기존 텍스처 경로
- 기존 Material
- 카메라가 지구를 참조하는 방식
- 미사일·위성·공격 지점이 지구를 참조하는 방식
- 지구 충돌 검사 여부
- Picking 여부
- 지구 mesh metadata 사용 여부
- 저장 데이터에 지구 노드 ID가 포함되는지 여부
- 기존 씬에서 지구가 생성되는 순서

## 2.3 호환성 표 작성

실제 구현 전에 내부 작업 메모로 다음 표를 작성한다.

| 기존 요소 | 현재 위치 | 새 구현 대응 | 호환 방식 |
|---|---|---|---|
| Earth mesh | 조사 후 입력 | EarthSurface | 기존 이름 유지 또는 adapter |
| Earth root | 조사 후 입력 | EarthRoot | 기존 Transform 유지 가능 |
| camera target | 조사 후 입력 | EarthRoot.position | 동일 좌표 유지 |
| attack target | 조사 후 입력 | geoToWorld | API 변환 |
| texture | 조사 후 입력 | local day texture | 교체 |

이 표는 최종 보고서에도 요약한다.

---

# 3. 권장 아키텍처

기존 프로젝트 구조를 우선 존중하되, 별도 구조가 없다면 다음 구조를 사용한다.

```text
src/
  earth/
    EarthSystem.ts
    EarthConfig.ts
    EarthTypes.ts
    EarthCoordinates.ts
    EarthMaterialFactory.ts
    EarthTextureLoader.ts
    EarthCloudLayer.ts
    EarthAtmosphereLayer.ts
    EarthCityRepository.ts
    EarthCityMarkerLayer.ts
    EarthCameraController.ts
    shaders/
      earth.vertex.glsl
      earth.fragment.glsl
      atmosphere.vertex.glsl
      atmosphere.fragment.glsl
  assets/
    earth/
      earth-day-4k.webp
      earth-day-8k.webp
      earth-night-4k.webp
      earth-clouds-2k.webp
      earth-normal-2k.webp
      cities.min.json
      ATTRIBUTION.md
```

프로젝트가 `public/assets`를 사용하는 구조라면 해당 규칙에 맞춘다.

예시:

```text
public/assets/earth/
```

경로를 코드 여러 곳에 하드코딩하지 말고 `EarthConfig` 한 곳에서 관리한다.

---

# 4. 공용 타입 설계

## 4.1 EarthConfig

다음과 유사한 설정 타입을 만든다.

```ts
export interface EarthConfig {
  radius: number;
  segments: number;

  rotationSpeedRadiansPerSecond: number;
  axialTiltRadians: number;

  dayTexture4kUrl: string;
  dayTexture8kUrl?: string;
  nightTextureUrl?: string;
  cloudTextureUrl?: string;
  normalTextureUrl?: string;
  cityDataUrl?: string;

  useHighResolutionTexture: boolean;
  enableNightLights: boolean;
  enableClouds: boolean;
  enableAtmosphere: boolean;
  enableNormalMap: boolean;
  enableCityMarkers: boolean;

  earthMeshName: string;
  rootNodeName: string;

  cloudRadiusScale: number;
  atmosphereRadiusScale: number;
  cityMarkerRadiusScale: number;

  minCameraRadiusMultiplier: number;
  maxCameraRadiusMultiplier: number;

  longitudeOffsetDegrees: number;
  invertLongitude: boolean;

  nightLightIntensity: number;
  atmosphereIntensity: number;
  cloudOpacity: number;
}
```

기본값은 별도 상수로 둔다.

```ts
export const DEFAULT_EARTH_CONFIG: EarthConfig = {
  radius: 10,
  segments: 128,
  rotationSpeedRadiansPerSecond: 0.01,
  axialTiltRadians: 0,

  dayTexture4kUrl: '/assets/earth/earth-day-4k.webp',
  dayTexture8kUrl: '/assets/earth/earth-day-8k.webp',
  nightTextureUrl: '/assets/earth/earth-night-4k.webp',
  cloudTextureUrl: '/assets/earth/earth-clouds-2k.webp',
  normalTextureUrl: '/assets/earth/earth-normal-2k.webp',
  cityDataUrl: '/assets/earth/cities.min.json',

  useHighResolutionTexture: true,
  enableNightLights: true,
  enableClouds: true,
  enableAtmosphere: true,
  enableNormalMap: false,
  enableCityMarkers: false,

  earthMeshName: 'earth',
  rootNodeName: 'EarthRoot',

  cloudRadiusScale: 1.006,
  atmosphereRadiusScale: 1.025,
  cityMarkerRadiusScale: 1.003,

  minCameraRadiusMultiplier: 1.8,
  maxCameraRadiusMultiplier: 8,

  longitudeOffsetDegrees: 0,
  invertLongitude: false,

  nightLightIntensity: 1.2,
  atmosphereIntensity: 1,
  cloudOpacity: 0.55,
};
```

기존 프로젝트 지구 반지름이 이미 정해져 있다면 기존 값을 유지한다.

## 4.2 도시 타입

사용자가 필요한 것은 좌표이므로 데이터 구조를 최소화한다.

```ts
export interface EarthCityCoordinate {
  id: string;
  lat: number;
  lon: number;
  name?: string;
  countryCode?: string;
  rank?: number;
}
```

최종 배포 데이터는 필요하면 다음처럼 최소화할 수 있다.

```json
[
  { "id": "seoul", "lat": 37.5665, "lon": 126.978 },
  { "id": "tokyo", "lat": 35.6762, "lon": 139.6503 }
]
```

도시 이름이 게임에 필요하지 않다면 `name`은 제거해도 된다. 단, 디버깅과 데이터 검증을 위해 개발 단계에서는 이름을 보존하는 것을 권장한다.

---

# 5. EarthSystem 공용 API

기존 프로젝트가 이미 비슷한 API를 가지고 있다면 그 API를 우선 유지한다.

새로 만들 경우 다음 인터페이스를 제공한다.

```ts
export interface IEarthSystem {
  readonly root: BABYLON.TransformNode;
  readonly surfaceMesh: BABYLON.Mesh;
  readonly radius: number;

  initialize(): Promise<void>;
  update(deltaSeconds: number): void;
  dispose(): void;

  setSunDirection(direction: BABYLON.Vector3): void;
  setRotationEnabled(enabled: boolean): void;
  setCityMarkersVisible(visible: boolean): void;

  geoToLocal(lat: number, lon: number, altitude?: number): BABYLON.Vector3;
  geoToWorld(lat: number, lon: number, altitude?: number): BABYLON.Vector3;
  worldToGeo(worldPosition: BABYLON.Vector3): {
    lat: number;
    lon: number;
    altitude: number;
  };

  getCityById(id: string): EarthCityCoordinate | undefined;
  getCityWorldPosition(id: string, altitude?: number): BABYLON.Vector3 | undefined;
}
```

## 5.1 기존 참조 호환

기존 코드가 다음과 같이 지구를 참조할 가능성이 있다.

```ts
scene.getMeshByName('earth');
```

이 경우 새 surface mesh의 이름을 기존 이름과 동일하게 유지한다.

기존 코드가 기존 지구 클래스 타입을 직접 참조한다면 다음 중 하나를 선택한다.

1. 기존 클래스 내부 구현만 새 `EarthSystem`으로 교체
2. 기존 클래스가 `EarthSystem`을 감싸는 adapter가 되도록 변경
3. 기존 public method를 새 시스템에 그대로 노출

기존 호출부를 대량 변경하는 방식은 피한다.

---

# 6. 지구 표면 메시

## 6.1 메시 생성

Babylon.js 기본 구체를 사용한다.

```ts
const surface = BABYLON.MeshBuilder.CreateSphere(
  config.earthMeshName,
  {
    diameter: config.radius * 2,
    segments: config.segments,
    updatable: false,
  },
  scene,
);
```

권장 세그먼트:

- 데스크톱 기본: 128
- 모바일 또는 저사양: 64~96
- 256 이상은 특별한 이유가 없으면 사용하지 않는다.

## 6.2 계층

```text
EarthRoot
├─ EarthSurface
├─ EarthClouds
├─ EarthAtmosphere
└─ EarthCityMarkers
```

모든 레이어는 `EarthRoot`의 자식으로 둔다.

지구 전체 이동·회전·스케일은 `EarthRoot`에서 처리한다.

## 6.3 충돌과 Picking

기존 지구가 Picking에 사용된다면 surface mesh의 picking을 유지한다.

```ts
surface.isPickable = existingBehavior;
```

구름과 대기권은 picking을 비활성화한다.

```ts
clouds.isPickable = false;
atmosphere.isPickable = false;
```

---

# 7. 지구 텍스처 에셋 정책

## 7.1 필수 텍스처

프로젝트에 다음 정적 텍스처를 준비한다.

```text
earth-day-4k.webp      4096 x 2048
earth-day-8k.webp      8192 x 4096
earth-night-4k.webp    4096 x 2048
earth-clouds-2k.webp   2048 x 1024
earth-normal-2k.webp   2048 x 1024, 선택
```

원본 데이터는 NASA 공개 지구 이미지 계열을 사용한다.

권장 역할:

- day: Blue Marble 또는 이에 준하는 전 지구 주간 영상
- night: Black Marble 또는 이에 준하는 야간 불빛 영상
- clouds: 공개 사용 가능한 전 지구 구름 알파 텍스처
- normal: 주간 이미지나 표고 데이터에서 생성한 약한 노멀 맵

## 7.2 금지 사항

다음은 사용하지 않는다.

- Google Earth 캡처 이미지
- Google Maps 타일
- Bing Maps 타일
- Cesium ion 상용 imagery를 다운로드한 리소스
- 출처와 라이선스가 불명확한 블로그 이미지
- 워터마크가 있는 지도

## 7.3 에셋 확보가 자동으로 불가능한 경우

Codex 실행 환경에서 외부 파일 다운로드가 제한되면 다음을 수행한다.

1. 코드 구조를 완성한다.
2. 명확한 파일명과 경로를 만든다.
3. 임시 공개 테스트 텍스처 또는 기존 프로젝트 텍스처로 기능을 검증한다.
4. `ASSET_SETUP.md`에 필요한 원본 파일과 변환 방법을 작성한다.
5. 에셋 부재 때문에 전체 구현을 중단하지 않는다.
6. 텍스처가 없을 때 기본 색상 지구로 동작하는 fallback을 구현한다.

## 7.4 텍스처 로딩

동일 텍스처를 중복 로드하지 않도록 전용 로더 또는 캐시를 사용한다.

```ts
export interface EarthTextureSet {
  day: BABYLON.Texture;
  night?: BABYLON.Texture;
  clouds?: BABYLON.Texture;
  normal?: BABYLON.Texture;
}
```

초기화 중 Promise를 통해 로딩 완료를 보장한다.

텍스처 로딩 실패 시 전체 Scene을 실패시키지 말고 fallback material을 적용한다.

---

# 8. 낮·밤 지구 셰이더

## 8.1 구현 방식

주간과 야간 텍스처를 태양 방향에 따라 혼합해야 하므로 `ShaderMaterial` 또는 기존 프로젝트의 NodeMaterial 시스템을 사용한다.

프로젝트가 이미 셰이더 로딩 규칙을 가지고 있다면 해당 규칙을 따른다.

별도 규칙이 없다면 GLSL 파일을 분리한다.

```text
src/earth/shaders/earth.vertex.glsl
src/earth/shaders/earth.fragment.glsl
```

## 8.2 Vertex Shader 요구사항

최소 전달 값:

- UV
- 월드 좌표
- 월드 노멀

예시 구조:

```glsl
precision highp float;

attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;

uniform mat4 world;
uniform mat4 worldViewProjection;

varying vec2 vUV;
varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main(void) {
  vec4 worldPosition = world * vec4(position, 1.0);
  vUV = uv;
  vWorldPosition = worldPosition.xyz;
  vWorldNormal = normalize(mat3(world) * normal);
  gl_Position = worldViewProjection * vec4(position, 1.0);
}
```

Babylon.js의 normal matrix 처리 또는 non-uniform scale 가능성이 있다면 inverse transpose를 사용한다. 지구 스케일이 uniform이면 단순화할 수 있다.

## 8.3 Fragment Shader 요구사항

필수 uniform:

```text
uDayTexture
uNightTexture
uSunDirection
uNightLightIntensity
uAmbientIntensity
```

권장 계산:

```glsl
float nDotL = dot(normalize(vWorldNormal), normalize(uSunDirection));
float daylight = smoothstep(-0.12, 0.22, nDotL);
float nightMask = 1.0 - smoothstep(-0.18, 0.08, nDotL);
```

최종 색상 개념:

```glsl
vec3 dayColor = texture2D(uDayTexture, vUV).rgb;
vec3 nightColor = texture2D(uNightTexture, vUV).rgb;

vec3 litDay = dayColor * mix(0.08, 1.0, daylight);
vec3 cityLights = nightColor * nightMask * uNightLightIntensity;
vec3 finalColor = litDay + cityLights;
```

해질녘 경계가 지나치게 날카롭지 않도록 `smoothstep` 범위를 조정한다.

## 8.4 야간 텍스처가 없는 경우

야간 텍스처를 끈 경우에도 밤 부분이 검은 구멍처럼 보이지 않게 한다.

```glsl
vec3 nightBase = dayColor * 0.03;
```

## 8.5 감마와 색공간

Babylon.js 버전에 맞게 텍스처 색공간을 확인한다.

- day/night color texture는 sRGB로 취급
- normal texture는 linear
- 최종 출력의 감마 중복 적용을 피한다.

프로젝트의 ImageProcessingConfiguration을 확인하고 기존 색 보정과 충돌하지 않게 한다.

---

# 9. 대기권 레이어

## 9.1 기본 구조

지구보다 약간 큰 구체를 만든다.

```ts
const atmosphere = BABYLON.MeshBuilder.CreateSphere(
  'EarthAtmosphere',
  {
    diameter: config.radius * 2 * config.atmosphereRadiusScale,
    segments: Math.max(64, Math.floor(config.segments / 2)),
  },
  scene,
);
```

## 9.2 렌더링 설정

- `isPickable = false`
- 투명 블렌딩
- depth test 유지
- depth write 비활성화 검토
- 구름보다 바깥쪽
- 카메라 외부 시점에 맞춘 Fresnel 림

## 9.3 대기권 셰이더

다음 개념을 사용한다.

```glsl
float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.0);
float sunAmount = clamp(dot(normal, sunDir) * 0.5 + 0.5, 0.0, 1.0);
float alpha = fresnel * mix(0.25, 1.0, sunAmount) * intensity;
```

과도한 네온색이나 두꺼운 파란 테두리를 피한다.

대기권은 사실적 효과를 완전히 시뮬레이션하는 것이 아니라 우주에서 보이는 얇은 푸른 림을 제공하는 수준으로 제한한다.

---

# 10. 구름 레이어

## 10.1 기본 구조

- 지구 표면보다 약 0.6% 크게 생성
- 투명 구름 텍스처 사용
- surface와 별도 회전
- picking 비활성화

## 10.2 Material

간단한 StandardMaterial 또는 ShaderMaterial을 사용한다.

권장 설정:

```ts
material.diffuseTexture = cloudTexture;
material.opacityTexture = cloudTexture;
material.useAlphaFromDiffuseTexture = true;
material.alpha = config.cloudOpacity;
material.backFaceCulling = true;
material.disableLighting = false;
```

프로젝트의 조명 구조에 따라 구름이 밤에도 지나치게 하얗게 빛나지 않도록 조정한다.

## 10.3 회전

```ts
cloudLayer.rotation.y += cloudRotationSpeed * deltaSeconds;
```

지구 본체보다 조금 빠르거나 느리게 회전시킨다.

---

# 11. 도시 좌표 시스템

## 11.1 데이터 원칙

도시 좌표는 런타임 API로 받지 않는다.

다음 중 하나를 사용해 로컬 JSON을 만든다.

- Natural Earth Populated Places 기반 데이터
- 프로젝트에서 직접 선정한 주요 도시 목록
- 기존 게임이 사용하는 타깃 도시 목록

사용자가 좌표만 필요하므로 처음에는 100~1,000개 주요 도시만 포함해도 충분하다.

권장 단계:

1. 수도 및 대도시 300개
2. 필요하면 1,000~5,000개로 확장
3. 게임에서 사용하지 않는 필드는 제거

## 11.2 데이터 파일

```text
public/assets/earth/cities.min.json
```

예시:

```json
[
  {
    "id": "seoul",
    "lat": 37.5665,
    "lon": 126.978,
    "name": "Seoul",
    "countryCode": "KR",
    "rank": 1
  }
]
```

## 11.3 Repository

```ts
export class EarthCityRepository {
  private readonly byId = new Map<string, EarthCityCoordinate>();
  private cities: EarthCityCoordinate[] = [];

  async load(url: string): Promise<void>;
  getAll(): readonly EarthCityCoordinate[];
  getById(id: string): EarthCityCoordinate | undefined;
  findNearest(lat: number, lon: number): EarthCityCoordinate | undefined;
}
```

`findNearest`는 필수가 아니다. 구현한다면 도시 수가 적을 때 단순 순회로 충분하다.

## 11.4 위도·경도에서 구면 좌표 변환

공용 함수는 반드시 한 곳에만 구현한다.

```ts
export function geoToLocalPosition(
  latDegrees: number,
  lonDegrees: number,
  radius: number,
  altitude = 0,
  longitudeOffsetDegrees = 0,
  invertLongitude = false,
): BABYLON.Vector3 {
  const lat = BABYLON.Tools.ToRadians(latDegrees);
  const adjustedLon = invertLongitude
    ? -(lonDegrees + longitudeOffsetDegrees)
    : lonDegrees + longitudeOffsetDegrees;
  const lon = BABYLON.Tools.ToRadians(adjustedLon);
  const r = radius + altitude;

  const cosLat = Math.cos(lat);

  return new BABYLON.Vector3(
    r * cosLat * Math.sin(lon),
    r * Math.sin(lat),
    r * cosLat * Math.cos(lon),
  );
}
```

중요:

- 텍스처의 경도 0도 방향과 Babylon.js 구체 UV 방향이 다를 수 있다.
- `longitudeOffsetDegrees`와 `invertLongitude`를 설정으로 둔다.
- 도시 좌표마다 임의 보정하지 않는다.
- 서울, 런던, 뉴욕, 도쿄를 기준으로 텍스처와 좌표가 맞는지 검증한다.

## 11.5 월드 좌표 변환

지구가 이동·회전한 경우 local position을 world position으로 변환한다.

```ts
const local = geoToLocalPosition(...);
const worldMatrix = earthRoot.getWorldMatrix();
const world = BABYLON.Vector3.TransformCoordinates(local, worldMatrix);
```

지구 자전에 따라 도시 월드 좌표가 함께 회전해야 한다.

## 11.6 도시 점 렌더링

도시 점은 필수 렌더링 요소가 아니라 디버그 및 선택 옵션이다.

권장 방식:

- Babylon.js thin instances
- 아주 작은 발광 구 또는 quad
- 하나의 base mesh와 하나의 material 공유
- 각 도시에 별도 Mesh 생성 금지

도시 수가 500 이하라면 일반 인스턴스도 가능하지만 처음부터 thin instance를 권장한다.

도시 점은 다음 조건을 만족한다.

- 카메라가 멀 때 과도하게 크게 보이지 않음
- 지표면에 묻히지 않도록 반지름의 0.2~0.4% 위에 배치
- 밤에만 강하게 보이는 옵션 지원 가능
- 기본값은 off 가능
- 게임 타깃 지점은 별도 marker layer를 사용

---

# 12. 카메라 확대·축소 제한

## 12.1 목표

허용 범위:

- 최대 축소: 지구 전체가 여유 있게 보임
- 기본: 지구 전체가 화면의 대부분을 차지함
- 최대 확대: 대륙 또는 큰 국가 단위 지형을 대략 확인 가능

금지 범위:

- 도시 건물 확인
- 도로 확인
- 텍스처 픽셀이 심하게 깨지는 수준
- 카메라가 지표면 내부로 진입

## 12.2 ArcRotateCamera 사용 시

기존 카메라가 ArcRotateCamera라면 다음 값을 지구 반지름 기준으로 설정한다.

```ts
camera.lowerRadiusLimit =
  earthRadius * config.minCameraRadiusMultiplier;

camera.upperRadiusLimit =
  earthRadius * config.maxCameraRadiusMultiplier;
```

초기 추천:

```text
lowerRadiusLimit = radius * 1.8 ~ 2.2
upperRadiusLimit = radius * 6 ~ 10
```

실제 FOV와 화면 비율을 기준으로 튜닝한다.

## 12.3 기존 카메라 보존

기존 카메라 입력, 관성, 반전, 회전 속도, 목표 추적은 유지한다.

지구 교체를 이유로 카메라 시스템 전체를 재작성하지 않는다.

---

# 13. 기존 게임 기능과 통합

## 13.1 공격 위치

게임에서 위도·경도 기반 공격 지점을 만들 수 있도록 다음 API를 사용한다.

```ts
const target = earthSystem.geoToWorld(lat, lon, altitude);
```

미사일, 레이저, 폭발, 마커는 이 좌표를 기준으로 배치한다.

## 13.2 표면 방향

지구 표면의 바깥쪽 normal은 다음처럼 구한다.

```ts
const center = earthSystem.root.getAbsolutePosition();
const normal = target.subtract(center).normalize();
```

이 normal은 다음에 사용한다.

- 공격 마커 방향
- 폭발 방향
- 미사일 최종 진입 방향
- 라벨 오프셋
- 카메라 타깃

## 13.3 지구 자전 중 타깃 추적

도시나 공격 지점은 고정 월드 좌표로 한 번만 저장하면 안 된다.

지구 자전이 있는 경우 다음 중 하나를 사용한다.

1. 타깃 노드를 EarthRoot의 자식으로 둔다.
2. 매 프레임 위도·경도에서 world position을 다시 계산한다.
3. local position을 저장하고 EarthRoot world matrix로 변환한다.

권장 방식은 local position 저장 + EarthRoot 계층 사용이다.

## 13.4 기존 저장 데이터

기존 저장 데이터가 world position만 저장한다면 가능하면 다음 구조로 마이그레이션한다.

```ts
interface GeoTargetSaveData {
  latitude: number;
  longitude: number;
  altitude: number;
}
```

기존 저장 호환이 필요하면 이전 world position을 그대로 읽는 fallback을 유지한다.

---

# 14. 성능 기준

## 14.1 기본 목표

데스크톱 웹 기준:

- 지구 전체 Scene에서 안정적인 60 FPS 목표
- 저사양 환경에서 30 FPS 이하로 급락하지 않도록 함
- 지구 렌더링 draw call을 최소화
- 도시 점은 thin instances 사용
- 텍스처 중복 로드 금지
- 프레임마다 객체 생성 금지
- 프레임마다 도시 배열 전체 재계산 금지

## 14.2 텍스처 메모리

8K 텍스처는 압축 파일 용량과 GPU 메모리 사용량이 다르다.

다음 전략을 적용한다.

- 기본 4K 모드 제공
- 데스크톱 고품질 옵션에서만 8K
- 모바일에서는 4K 또는 2K
- 가능한 경우 KTX2/Basis 도입
- 8K day + 4K night + clouds를 무조건 동시에 고해상도로 올리지 않음

## 14.3 업데이트 최적화

`update(deltaSeconds)`에서 수행할 작업은 다음 수준으로 제한한다.

- 지구 자전
- 구름 자전
- 필요 시 sun direction uniform 갱신
- 카메라 거리에 따른 도시 marker visible 변경

텍스처 생성, material 생성, 도시 JSON parsing은 update에서 수행하지 않는다.

---

# 15. 오류 처리와 Fallback

## 15.1 텍스처 실패

- day texture 실패: 기본 파란색/갈색 fallback material
- night texture 실패: 야간 불빛 비활성화
- cloud texture 실패: 구름 레이어 비활성화
- normal texture 실패: normal 비활성화

## 15.2 도시 데이터 실패

- 지구 렌더링은 계속 동작
- console warning 기록
- 도시 API는 빈 결과 반환
- 공격 시스템이 도시 데이터에 강제 의존하지 않게 함

## 15.3 Shader 실패

- 컴파일 오류를 숨기지 말고 로그 출력
- 개발 모드에서는 ShaderMaterial 로그 확인
- fallback StandardMaterial 적용 가능하도록 구성

---

# 16. 테스트 요구사항

## 16.1 단위 테스트

가능한 경우 다음을 테스트한다.

### 좌표 변환

- 위도 0, 경도 0
- 북극 90도
- 남극 -90도
- 서울
- 런던
- 뉴욕
- 날짜변경선 ±180도

검증 항목:

- 반환 벡터 길이가 `radius + altitude`와 거의 동일
- 북극 y가 양수
- 남극 y가 음수
- 동일 좌표는 동일 local position 반환
- longitude offset 적용 확인

### Repository

- 도시 JSON 로딩
- ID 조회
- 없는 ID 처리
- 빈 데이터 처리

## 16.2 통합 테스트

다음 시나리오를 직접 실행한다.

1. Scene 시작 시 지구가 정상 표시됨
2. 카메라 확대·축소가 제한 범위에서 동작함
3. 지구가 회전함
4. 구름이 별도 속도로 회전함
5. 태양 방향에 따라 낮·밤 경계가 이동함
6. 야간 면에서 도시 불빛이 보임
7. 대기권 림이 지구 외곽에서만 보임
8. 도시 디버그 점이 올바른 대륙 위치에 나타남
9. 기존 미사일·공격·타깃 기능이 깨지지 않음
10. 지구 교체 전후 카메라 조작이 동일하게 유지됨
11. 페이지 새로고침 후 콘솔 오류가 없음
12. 프로덕션 빌드가 성공함

## 16.3 좌표 시각 검증

최소 다음 네 도시를 디버그 마커로 표시한다.

```text
서울
도쿄
런던
뉴욕
```

점이 실제 텍스처의 해당 지역에 맞는지 확인한다.

위치가 반대로 나타날 경우 데이터 자체를 수정하지 말고 다음 설정으로 조정한다.

```text
longitudeOffsetDegrees
invertLongitude
```

---

# 17. 교체 작업 순서

다음 순서를 지키되, 각 단계 완료 후 작업을 멈추지 않는다.

## 단계 1: 기존 구현 분석

- 저장소 구조 파악
- 기존 Earth 생성 코드 확인
- 참조 API 확인
- mesh name과 반지름 확인
- 카메라와 공격 시스템 연결 확인

## 단계 2: 교체 설계

- 기존 호출부를 최대한 유지하는 adapter 계획
- EarthConfig 생성
- EarthSystem public API 확정
- 에셋 경로 확정

## 단계 3: 좌표 시스템 구현

- `geoToLocal`
- `geoToWorld`
- 필요 시 `worldToGeo`
- 단위 테스트

## 단계 4: 기본 지구 표면 구현

- EarthRoot
- EarthSurface
- day texture
- 기존 지구 mesh 교체
- 기존 카메라 연결

## 단계 5: 낮·밤 셰이더 구현

- sun direction uniform
- day/night blending
- night texture optional
- fallback 처리

## 단계 6: 구름과 대기권 구현

- cloud layer
- atmosphere layer
- render order와 alpha 문제 해결

## 단계 7: 도시 좌표 로딩

- local JSON
- repository
- debug marker thin instances
- 좌표 위치 검증

## 단계 8: 기존 게임 기능 재연결

- attack target
- missile path
- picking
- camera target
- save data

## 단계 9: 성능 및 품질 조정

- 텍스처 해상도 선택
- 세그먼트 조정
- marker 최적화
- draw call 확인
- 콘솔 경고 제거

## 단계 10: 최종 검증

- typecheck
- lint
- test
- production build
- 실제 실행
- 기존 기능 회귀 확인

---

# 18. 완료 조건

다음 조건을 모두 충족해야 작업 완료로 간주한다.

- [ ] 기존 지구 구현이 새 지구 시스템으로 대체되었다.
- [ ] 기존 게임의 지구 관련 참조가 깨지지 않는다.
- [ ] Babylon.js + TypeScript만으로 동작한다.
- [ ] 외부 유료 API나 Cesium ion을 사용하지 않는다.
- [ ] 실행 중 지도 API 요청이 없다.
- [ ] 주간 지구 텍스처가 정상 표시된다.
- [ ] 최대 확대에서 대륙·대형 지형이 대략 보인다.
- [ ] 태양 방향에 따른 낮과 밤이 표현된다.
- [ ] 야간 불빛 기능이 optional로 동작한다.
- [ ] 구름 레이어가 별도 회전한다.
- [ ] 대기권 림이 표시된다.
- [ ] 도시 좌표 JSON이 로컬에서 로드된다.
- [ ] 위도·경도에서 Babylon.js 월드 좌표를 얻을 수 있다.
- [ ] 도시 디버그 마커를 켜고 끌 수 있다.
- [ ] 서울·도쿄·런던·뉴욕 좌표가 시각적으로 맞는다.
- [ ] 지구 자전 시 도시와 타깃이 함께 이동한다.
- [ ] 카메라가 지표면 내부로 들어가지 않는다.
- [ ] 4K 기본 모드가 동작한다.
- [ ] 8K 에셋이 있을 경우 고품질 모드가 동작한다.
- [ ] 텍스처 실패 시 fallback이 동작한다.
- [ ] 도시 데이터 실패가 Scene 전체 실패로 이어지지 않는다.
- [ ] TypeScript 오류가 없다.
- [ ] 프로덕션 빌드가 성공한다.
- [ ] 브라우저 콘솔에 반복 오류가 없다.

---

# 19. 금지되는 구현 방식

아래 방식은 사용하지 않는다.

- 도시마다 개별 Mesh를 수천 개 생성
- 매 프레임 도시 좌표 전체 재계산
- day/night 텍스처를 CPU Canvas에서 매 프레임 합성
- 8K 텍스처를 여러 material에서 중복 로드
- 기존 Earth 참조를 무시하고 호출부를 무차별 삭제
- 지구 교체와 무관한 게임 시스템 전체 리팩터링
- 단일 거대한 파일에 모든 기능 구현
- 경도 방향 오류를 도시 데이터 수정으로 땜질
- API 키를 소스코드에 삽입
- 외부 지도 서버를 fallback으로 호출
- 실제 지형을 보여주기 위해 구체 메시를 과도하게 변형
- 지나치게 두껍고 밝은 대기권
- bloom을 과도하게 적용한 도시 불빛

---

# 20. 권장 구현 파일 책임

## EarthSystem.ts

- 전체 생명주기
- root 생성
- surface/cloud/atmosphere/city layer 조립
- public API 노출
- update/dispose

## EarthConfig.ts

- 설정 타입
- 기본값
- 환경별 품질 preset

## EarthCoordinates.ts

- 위도·경도 변환
- local/world 변환
- 역변환
- 좌표 테스트

## EarthMaterialFactory.ts

- 표면 ShaderMaterial
- atmosphere ShaderMaterial
- cloud material
- fallback material

## EarthTextureLoader.ts

- 에셋 로딩
- 캐시
- 오류 처리
- 품질별 URL 선택

## EarthCityRepository.ts

- JSON 로드
- 조회
- 최소 검증

## EarthCityMarkerLayer.ts

- thin instance 생성
- 표시 on/off
- 거리별 표시 정책
- dispose

## EarthCameraController.ts

기존 카메라 코드와 분리할 필요가 있을 때만 생성한다.

- 확대 제한
- 초기 framing
- EarthRoot target 연결

기존 카메라 코드가 명확하면 별도 파일을 만들지 말고 기존 파일을 최소 수정한다.

---

# 21. 에셋 출처 문서

`ATTRIBUTION.md`를 생성한다.

예시 구조:

```md
# Earth Asset Attribution

## Day Earth Texture
- Source: NASA Earth imagery / Blue Marble 계열
- Local file: earth-day-4k.webp, earth-day-8k.webp
- Modifications: resize, color adjustment, WebP conversion

## Night Lights Texture
- Source: NASA Black Marble 계열
- Local file: earth-night-4k.webp
- Modifications: resize, contrast adjustment, WebP conversion

## City Coordinates
- Source: Natural Earth Populated Places 또는 프로젝트 직접 구축 목록
- Local file: cities.min.json
- Modifications: selected fields only, converted to compact JSON
```

NASA 로고를 게임 UI에 사용하지 않는다.

출처 표기는 에셋 문서나 게임 크레딧에 넣을 수 있도록 유지한다.

---

# 22. 품질 프리셋

가능하면 다음 프리셋을 제공한다.

```ts
export type EarthQualityPreset = 'low' | 'medium' | 'high';
```

## low

- day 2K 또는 4K
- night off 또는 2K
- clouds 1K
- segments 64
- city markers off
- normal off

## medium

- day 4K
- night 4K
- clouds 2K
- segments 96
- city markers optional
- normal off

## high

- day 8K
- night 4K
- clouds 2K~4K
- segments 128
- city markers optional
- normal optional

품질 프리셋 도입이 기존 설정 시스템과 충돌하면 최소한 4K/8K 선택 상수만 둔다.

---

# 23. 최종 보고 형식

모든 구현을 완료한 뒤 다음 형식으로 보고한다.

```md
# Earth Replacement Implementation Report

## 완료 내용
- 기존 Earth 구현 위치
- 새 EarthSystem 적용 위치
- 유지한 기존 API
- 추가한 기능

## 변경 파일
- 파일별 변경 이유

## 에셋
- 실제 연결한 텍스처
- 임시 또는 누락된 텍스처
- 필요한 수동 에셋 작업

## 검증
- typecheck 결과
- lint 결과
- test 결과
- production build 결과
- 실행 확인 결과

## 성능
- draw call 변화
- 텍스처 해상도
- 도시 수
- 주요 최적화

## 남은 제한사항
- 구현하지 않은 기능
- 향후 개선 사항
```

단순히 “완료했다”고만 말하지 말고 실제 파일과 검증 결과를 구체적으로 기록한다.

---

# 24. 최종 실행 명령

이 문서를 읽은 즉시 다음을 수행하라.

1. 현재 저장소를 분석한다.
2. 기존 지구 구현과 모든 참조를 찾는다.
3. 기존 게임 호환성을 유지하는 교체 계획을 내부적으로 세운다.
4. 계획만 출력하고 멈추지 않는다.
5. 새 `EarthSystem`과 필요한 보조 모듈을 구현한다.
6. 기존 지구를 실제로 교체한다.
7. 로컬 텍스처 경로와 fallback을 연결한다.
8. 도시 좌표 로컬 JSON과 좌표 변환 API를 구현한다.
9. 카메라 확대 제한을 적용한다.
10. 기존 전투·타깃·입력 기능을 재연결한다.
11. 테스트와 빌드를 수행한다.
12. 발견된 오류를 직접 수정한다.
13. 최종 보고서를 작성한다.

**사용자에게 추가 질문을 하지 말고, 저장소에서 확인 가능한 내용은 직접 확인하여 합리적으로 결정하라. 에셋 원본 파일만 실행 환경에서 확보할 수 없다면 코드와 경로, fallback, 에셋 준비 문서까지 완성한 뒤 그 사실을 최종 보고서에 명시하라.**
