precision highp float;

varying vec3 vSkyDirection;

uniform vec3 uSunDirection;
uniform float uNebulaStrength;
uniform float uExposure;

float hash31(vec3 value) {
  value = fract(value * 0.1031);
  value += dot(value, value.yzx + 33.33);
  return fract((value.x + value.y) * value.z);
}

float noise3(vec3 value) {
  vec3 cell = floor(value);
  vec3 local = fract(value);
  local = local * local * (3.0 - 2.0 * local);

  float n000 = hash31(cell + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(cell + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(cell + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(cell + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(cell + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(cell + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(cell + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(cell + vec3(1.0, 1.0, 1.0));

  float x00 = mix(n000, n100, local.x);
  float x10 = mix(n010, n110, local.x);
  float x01 = mix(n001, n101, local.x);
  float x11 = mix(n011, n111, local.x);
  float y0 = mix(x00, x10, local.y);
  float y1 = mix(x01, x11, local.y);
  return mix(y0, y1, local.z);
}

float fbm(vec3 value) {
  float result = 0.0;
  float amplitude = 0.56;
  mat3 rotation = mat3(
    0.00, 0.80, 0.60,
    -0.80, 0.36, -0.48,
    -0.60, -0.48, 0.64
  );

  for (int octave = 0; octave < 3; octave += 1) {
    result += noise3(value) * amplitude;
    value = rotation * value * 2.03 + vec3(1.71, -2.14, 0.83);
    amplitude *= 0.48;
  }
  return result;
}

void main(void) {
  vec3 direction = normalize(vSkyDirection);
  float celestialNorth = direction.y * 0.5 + 0.5;
  vec3 baseColor = mix(
    vec3(0.0018, 0.0040, 0.0110),
    vec3(0.0038, 0.0080, 0.0200),
    celestialNorth
  );

  vec3 galacticNormal = normalize(vec3(0.31, 0.88, -0.36));
  float latitude = abs(dot(direction, galacticNormal));
  float broadBand = 1.0 - smoothstep(0.035, 0.48, latitude);
  float coreBand = 1.0 - smoothstep(0.018, 0.22, latitude);

  float broadNoise = fbm(direction * 1.35 + vec3(0.4, 1.2, -0.7));
  float detailNoise = fbm(direction * 3.2 + vec3(-1.8, 0.6, 1.1));
  float sector = 0.5 + 0.5 * sin(
    dot(direction, normalize(vec3(-0.73, 0.18, 0.66))) * 5.1 +
    broadNoise * 4.0
  );
  sector = smoothstep(0.34, 0.82, sector);

  float diffuseDust = broadBand * mix(0.22, 0.68, broadNoise);
  float structuredDust =
    coreBand * smoothstep(0.52, 0.78, detailNoise) * sector;
  float ambientDust =
    smoothstep(0.53, 0.76, broadNoise) * mix(0.16, 0.28, sector);
  float nebula = clamp(
    (
      diffuseDust * 0.54 +
      structuredDust * 0.64 +
      ambientDust * 0.58
    ) *
      uNebulaStrength *
      uExposure,
    0.0,
    0.105
  );

  vec3 coolViolet = vec3(0.16, 0.20, 0.43);
  vec3 orbitalBlue = vec3(0.08, 0.26, 0.39);
  vec3 nebulaColor = mix(coolViolet, orbitalBlue, broadNoise);
  vec3 color = baseColor + nebulaColor * nebula * 2.15;

  float sunAlignment = max(0.0, dot(direction, normalize(uSunDirection)));
  float sunDisc = smoothstep(
    cos(radians(0.72)),
    cos(radians(0.28)),
    sunAlignment
  );
  float innerHalo = pow(sunAlignment, 420.0) * 0.22;
  float outerHalo = pow(sunAlignment, 72.0) * 0.018;
  vec3 sunColor = vec3(1.0, 0.88, 0.64);
  color += sunColor * (sunDisc * 1.15 + innerHalo + outerHalo);

  gl_FragColor = vec4(color, 1.0);
}
