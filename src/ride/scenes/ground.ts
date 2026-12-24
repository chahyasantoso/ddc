/** The road and the land beside it: asphalt, paint, puddles that mirror the scene, rain rings, pools of light. */
import { type IUniform, Mesh, PlaneGeometry, RepeatWrapping, SRGBColorSpace, ShaderMaterial, type Texture, Vector2 } from "three";
import { HEAVEN, NOISE } from "../glsl";
import { picture } from "../load";
import { air } from "../palette";

/** Haze of the road scene, for every shader in it. */
export const HAZE = /* glsl */ `
uniform vec3 zenith, horizon, sun, deep, shore, low, mid, high, line, sunAt;
uniform float lamps, power, time, travel, dim, beam;
${HEAVEN}
vec3 haze(vec3 col, vec3 at) {
  float d = length(at - cameraPosition);
  vec3 dir = (at - cameraPosition) / d;
  col = mix(col, heaven(vec3(dir.x, abs(dir.y) * .6, dir.z)), 1. - exp(-pow(d / 95., 1.5)));
  return mix(col, deep * .22, dim);
}
/* The headlight, seen from any point: strong ahead of the bike and narrow. */
float lit(vec3 p) {
  vec3 q = p - vec3(.72, .82, 0.);
  float ahead = max(q.x, 0.);
  float cone = exp(-pow(length(q.yz * vec2(1.3, 1.)) / (.16 + ahead * .24), 2.) * 1.6);
  return beam * cone * smoothstep(0., .6, q.x) * 3.2 / (1. + ahead * ahead * .035);
}
/* Leaves overhead let the sun through in patches. */
uniform float canopy;
float shade(vec3 p) {
  vec2 q = vec2(p.x + travel - p.y * .8, p.z + p.y * .4);
  float n = sin(q.x * 1.3 + sin(q.y * 1.7)) * sin(q.y * 1.1 + sin(q.x * .9 + 2.)) + .6 * sin(q.x * 3.1 + q.y * 2.3) * sin(q.y * 3.7 - q.x * 1.1);
  return mix(1., .28 + .95 * smoothstep(.0, .75, n), canopy);
}
float street(vec2 xz) { float x = mod(xz.x + travel, 24.) - 12.; return lamps * exp(-(x * x + (xz.y - 3.2) * (xz.y - 3.2)) / 14.); }
`;

const VERT = /* glsl */ `varying vec3 vAt; void main() { vAt = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.); }`;

const FRAG = /* glsl */ `
uniform sampler2D asphalt, bump, grass, mirror;
uniform vec2 res; uniform float wet, rough, half2, street2, rain;
varying vec3 vAt;
${HAZE}
${NOISE}
vec3 ring(vec2 p, float t) {
  vec2 id = floor(p), f = fract(p) - .5; float h = hash(id);
  float a = fract(t * (.8 + h * .5) + h * 7.); vec2 c = (vec2(hash(id + 1.7), hash(id + 9.2)) - .5) * .5;
  float d = length(f - c), r = a * .42; float w = sin((d - r) * 62.) * exp(-abs(d - r) * 26.) * (1. - a);
  return vec3(normalize(f - c + 1e-4) * w, 0.);
}
void main() {
  vec2 p = vec2(vAt.x + travel, vAt.z);
  float d = length(vAt - cameraPosition);
  vec3 view = normalize(cameraPosition - vAt);
  float bend = (noise(vec2(p.x * .35, 1.)) - .5) * .5 * rough;
  float off = abs(p.y + bend) - half2;
  float road = 1. - smoothstep(-.06, .10 + rough * .5, off + (noise(p * 3.) - .5) * (.12 + rough * .7));

  vec3 tar = texture2D(asphalt, p * .26).rgb * mix(.8, 1.15, texture2D(asphalt, p * .043 + .3).g);
  tar *= mix(vec3(.62, .64, .72), vec3(1.05, .86, .66), rough);
  vec3 n = texture2D(bump, p * .26).xyz * 2. - 1.; n = normalize(vec3(n.x, n.z * 1.6, n.y));
  // Paint: yellow dashes in the middle, white lines at the edges, worn away in places.
  float worn = smoothstep(.22, .5, fbm(p * 5.)) * (1. - rough);
  float aa = fwidth(p.y) + .004;
  float mid1 = (1. - smoothstep(.07, .07 + aa, abs(p.y))) * smoothstep(.0, .05, fract(p.x / 7.) - .02) * (1. - smoothstep(.42, .43, fract(p.x / 7.)));
  float edge = 1. - smoothstep(.06, .06 + aa, abs(abs(p.y) - (half2 - .32)));
  tar = mix(tar, vec3(.95, .52, .03), mid1 * worn * .95);
  tar = mix(tar, vec3(.78, .76, .72), edge * worn * .8);

  vec3 turf = texture2D(grass, p * .31).rgb * 1.15;
  turf = mix(turf, mix(low, mid, .6) * 1.1, .45) * (.75 + .5 * noise(p * .4));
  vec3 soil = texture2D(asphalt, p * .4 + .5).rgb * vec3(1.1, .72, .46);
  turf = mix(turf, soil, smoothstep(.9, .2, off + noise(p * 1.4)) * .8);
  vec3 col = mix(turf, tar, road);

  // Standing water.
  float pool = smoothstep(.50, .60, fbm(vec2(p.x * .42, p.y * .8) + 4.)) * wet;
  float damp = wet * mix(.35, 1., road);
  col *= 1. - .5 * damp;
  n = normalize(mix(n, vec3(0., 1., 0.), pool * .96));
  if (rain > .01) { vec3 r = ring(p * 3.4, time) + ring(p * 5.1 + 3.3, time + .37) * .7; n = normalize(n + vec3(r.x, 0., r.y) * .5 * rain * (.35 + pool) * exp(-d * .09)); }

  vec3 s = normalize(sunAt);
  float up = max(dot(n, s), 0.);
  vec3 light = mix(horizon, zenith * 1.5 + .02, .62) * .85 + sun * up * power * .92 * shade(vAt);
  light += vec3(1., .72, .4) * (street(vAt.xz) * 1.6 * street2 + lit(vAt) * 1.4);
  col *= light;

  // What the wet ground mirrors, blurred where the tar is rough.
  float graze = 1. - max(dot(n, view), 0.);
  float gloss = damp * (.10 + .90 * pow(graze, 3.2)) * mix(.42, 1., pool);
  if (gloss > .002) {
    vec2 uv = gl_FragCoord.xy / res + n.xz * vec2(.09, .16) * (1.2 - pool * .7);
    float soft = (1. - pool) * .010 + .0015;
    vec3 m = .4 * texture2D(mirror, uv).rgb + .2 * (texture2D(mirror, uv + vec2(0., soft * 2.)).rgb + texture2D(mirror, uv - vec2(0., soft * 2.)).rgb + texture2D(mirror, uv + vec2(0., soft * 4.)).rgb);
    col = mix(col, m, clamp(gloss, 0., .92));
  }
  gl_FragColor = vec4(haze(col, vAt), 1.);
  #include <colorspace_fragment>
}`;

export interface Ground {
  mesh: Mesh;
  uniforms: Record<string, IUniform>;
}

export async function createGround(shared: Record<string, IUniform>): Promise<Ground> {
  const load = async (name: string, colour: boolean): Promise<Texture> => {
    const t = await picture(`/ride/${name}.webp`);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    if (colour) t.colorSpace = SRGBColorSpace;
    return t;
  };
  const [asphalt, bump, grass] = await Promise.all([load("aspal", true), load("aspal-n", false), load("rumput", true)]);
  const uniforms: Record<string, IUniform> = {
    ...shared,
    asphalt: { value: asphalt },
    bump: { value: bump },
    grass: { value: grass },
    mirror: { value: null },
    res: { value: new Vector2(1, 1) },
    wet: { value: 1 },
    rain: { value: 1 },
    /** Half the road's width in metres, and how much of a track rather than a road it is. */
    half2: { value: 3.4 },
    rough: { value: 0 },
    street2: { value: 0 },
  };
  const mesh = new Mesh(new PlaneGeometry(420, 260).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG }));
  mesh.name = "ground";
  return { mesh, uniforms };
}
export const roadUniforms = (): Record<string, IUniform> => {
  const { zenith, horizon, sun, deep, shore, low, mid, high, line, sunAt, lamps, power, time } = air;
  return { zenith, horizon, sun, deep, shore, low, mid, high, line, sunAt, lamps, power, time, travel: { value: 0 }, canopy: { value: 0 }, dim: { value: 0 }, beam: { value: 1 } };
};
