/** Shader pieces the scenes share. */
export const NOISE = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

/**
 * A cloud the way the Cirebon batik "mega mendung" draws it: billows on a flat belly, then contours nested inside.
 * `cloud` is how deep a point lies in it: 0 at the outline, growing inwards, negative outside.
 */
export const CLOUD = /* glsl */ `
float cloud(vec2 p, float seed) {
  float d = 9.;
  for (int i = 0; i < 7; i++) {
    float k = float(i), u = k / 6. * 2. - 1.;
    float r = (.20 + .30 * (1. - u * u)) * (.80 + .45 * fract(sin(k * 7.13 + seed) * 43.7));
    vec2 c = vec2(u * .98, r * .55 - .20);
    float q = length((p - c) * vec2(1., 1.15)) - r;
    float h = clamp(.5 + .5 * (d - q) / .05, 0., 1.);
    d = mix(d, q, h) - .05 * h * (1. - h);
  }
  float belly = -.24 - p.y + .03 * sin(p.x * 5. + seed);
  return -max(d, belly);
}
`;

/** The sky's colour in a direction. Haze takes it too, so far things fade into what is behind them. */
export const HEAVEN = /* glsl */ `
vec3 heaven(vec3 d) {
  vec3 s = normalize(sunAt);
  float to = max(dot(normalize(d.xz + 1e-4), normalize(s.xz + 1e-4)) * .5 + .5, 0.);
  // The warm band lies on the sun's side; opposite it the horizon keeps the blue of what is above.
  vec3 far = mix(mix(horizon, zenith * 1.6 + .015, .62), horizon, smoothstep(.42, 1., to));
  vec3 c = mix(far, zenith, pow(clamp(d.y, 0., 1.), .5));
  return c + sun * pow(max(dot(d, s), 0.), 7.) * .22 * min(power, 1.2);
}
`;
