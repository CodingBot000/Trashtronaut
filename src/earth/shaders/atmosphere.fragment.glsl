precision highp float;

uniform vec3 uCameraPosition;
uniform vec3 uSunDirection;
uniform float uIntensity;

varying vec3 vWorldNormal;
varying vec3 vWorldPosition;

void main(void) {
  vec3 normal = normalize(vWorldNormal);
  vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
  vec3 sunDirection = normalize(uSunDirection);

  // A compact single-scattering approximation: the long tangent path is only
  // visible at the limb, while the planet's night side receives almost none.
  float viewCosine = clamp(dot(normal, viewDirection), 0.0, 1.0);
  float tangentPath = pow(1.0 - viewCosine, 7.5);
  float limb = smoothstep(0.12, 0.96, tangentPath);
  float sunCosine = dot(normal, sunDirection);
  float daylight = smoothstep(-0.22, 0.16, sunCosine);
  float terminator = 1.0 - smoothstep(0.0, 0.24, abs(sunCosine + 0.04));

  vec3 nightBlue = vec3(0.012, 0.045, 0.11);
  vec3 rayleighBlue = vec3(0.30, 0.58, 0.92);
  vec3 sunlitLimb = vec3(0.62, 0.78, 1.0);
  vec3 sunsetLimb = vec3(0.96, 0.38, 0.16);
  vec3 color = mix(nightBlue, rayleighBlue, daylight);
  color = mix(color, sunlitLimb, daylight * limb * 0.44);
  color = mix(
    color,
    sunsetLimb,
    terminator * smoothstep(-0.22, 0.05, sunCosine) * 0.18
  );

  float alpha = limb * mix(0.018, 0.38, daylight) * uIntensity;
  gl_FragColor = vec4(color, alpha);
}
