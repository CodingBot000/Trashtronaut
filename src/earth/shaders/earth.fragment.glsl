precision highp float;

uniform sampler2D uDayTexture;
uniform sampler2D uNightTexture;
uniform vec3 uSunDirection;
uniform float uNightLightIntensity;
uniform float uAmbientIntensity;
uniform float uHasNightTexture;
uniform float uTwilight;

varying vec2 vUV;
varying vec3 vWorldNormal;

void main(void) {
  vec2 textureUV = vec2(1.0 - vUV.x, vUV.y);
  vec3 normal = normalize(vWorldNormal);
  float nDotL = dot(normal, normalize(uSunDirection));
  float daylight = smoothstep(-0.12, 0.22, nDotL);
  float shadowedDaylight = daylight * mix(1.0, 0.16, uTwilight);
  float nightMask = max(
    1.0 - smoothstep(-0.18, 0.08, nDotL),
    uTwilight * 0.84
  );

  vec3 dayColor = texture2D(uDayTexture, textureUV).rgb;
  vec3 nightColor = texture2D(uNightTexture, textureUV).rgb;
  vec3 litDay = dayColor * mix(uAmbientIntensity, 1.0, shadowedDaylight);
  vec3 nightBase = dayColor * 0.018 * nightMask;
  vec3 cityLights =
    nightColor * nightMask * uNightLightIntensity * uHasNightTexture;

  gl_FragColor = vec4(litDay + nightBase + cityLights, 1.0);
}
