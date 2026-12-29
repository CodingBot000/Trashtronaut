# Third-party assets and tooling

이 프로젝트에 포함된 외부 이미지와 압축 도구의 출처를 기록한다. NASA 및
Khronos Group은 이 프로젝트를 후원하거나 보증하지 않는다.

## Earth daytime texture

- 파일: `public/assets/earth/earth-day-{1024,2048,4096}.ktx2`
- 원본: NASA Earth Observatory, *Blue Marble: Next Generation* December
  global base map
- 제작/크레딧: NASA Earth Observatory; Reto Stöckli, NASA Goddard Space
  Flight Center
- 출처:
  - https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/
  - https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/
- 원본 다운로드:
  https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/december/world.200412.3x5400x2700.jpg

## Earth nighttime texture

- 파일: `public/assets/earth/earth-night-{1024,2048,4096}.ktx2`
- 원본: NASA Scientific Visualization Studio, *Earth at Night*
- 제작/크레딧: NASA GSFC Scientific Visualization Studio; DMSP data
  courtesy Marc Imhoff (NASA GSFC) and Christopher Elvidge (NOAA NGDC);
  city-light image by Craig Mayhew and Robert Simmon (NASA GSFC)
- 출처: https://svs.gsfc.nasa.gov/2916/
- 원본 다운로드:
  https://svs.gsfc.nasa.gov/vis/a000000/a002900/a002916/earthatnight-2048.png

NASA 이미지 사용 기준:
https://www.nasa.gov/nasa-brand-center/images-and-media/

## KTX2 conversion

- 변환 도구: Khronos Group KTX-Software `toktx` 4.4.2
- 도구 출처: https://github.com/KhronosGroup/KTX-Software/releases
- 변환 설정: ETC1S/Basis-LZ, mipmaps, sRGB/BT.709
- 변환 도구 패키지 SHA-256:
  `500bd8f9d63358c3f3a0d83b724c8574436a72c37dc0e4bad90ec1ca38032c3c`

| 파일 | SHA-256 |
| --- | --- |
| earth-day-1024.ktx2 | `260b043129ebf8fe0ea36c6cadf25334d304c01a0f434b9e3f01f03bc3f3fe71` |
| earth-day-2048.ktx2 | `db806127bf5c41f2a58b28c1729af43dfc4d15666d67976d4c837af2790c0e7f` |
| earth-day-4096.ktx2 | `811673395b90ba846e780430a59a2a4d0e4275ca981bad0a84f93c9ebabf0e86` |
| earth-night-1024.ktx2 | `052dce8b086034813eaa8f82d7462f9c5ce67491dff6ecb7a1005c8f8c483dee` |
| earth-night-2048.ktx2 | `98dee46e063381df2b3485ed722b12b77a662887e0a7d91e6d2c9fe9d13bebf3` |
| earth-night-4096.ktx2 | `a611f46d92645f5e787d23377a22a3d89f8d294f32e4604b038c873a17aa2e5f` |

## Runtime decoder

- 패키지: `@babylonjs/ktx2decoder` 9.18.0
- 라이선스: Apache-2.0
- 프로젝트: https://github.com/BabylonJS/Babylon.js

## Earth cloud mask

- 런타임 파일: `public/assets/earth/earth-clouds-2048.png`
- 원본: NASA GSFC Scientific Visualization Studio,
  *Components of the Water Cycle*의 GEOS-5 구름 프레임
- 제작/크레딧: NASA/Goddard Space Flight Center Scientific Visualization
  Studio; William Putman (NASA/GSFC); Cindy Starr (Global Science and
  Technology, Inc.)
- 출처: https://svs.gsfc.nasa.gov/3837/
- 원본 프레임:
  https://svs.gsfc.nasa.gov/vis/a000000/a003800/a003837/frames/2048x1024_2x1_30p/Clouds/clouds.0350.tif
- 수정: 원본 TIFF의 알파 채널을 8비트 회색조 PNG로 추출
- 용도: 실시간 날씨가 아닌 로컬 시각용 전 지구 구름층
- SHA-256:
  `7b9037381799f20ac8f62c3d77f27d23d6903a178019c32547f9f7a4902bbad0`

## City coordinates

- 파일: `public/assets/earth/cities.min.json`
- 구성: 게임 디버그·향후 타깃 API 검증용 주요 도시 34곳
- 데이터: 공개적으로 알려진 위도·경도 사실값을 프로젝트에서 직접 선별
- 런타임 지도·도시 API 호출 없음

## Astronaut model (unused)

- 파일: `public/assets/models/astronaut.glb`
- 원본: 프로젝트 소유자가 제공한 Meshy T-포즈 우주비행사 모델
- 상태: 지운 Stage 1에서 쓰던 모델이며 현재 코드는 불러오지 않음
- SHA-256:
  `121187c2f4a0a5f0471c86cf28f2615c90567fe2d7e99b6bd1abc752c8fd5b50`
