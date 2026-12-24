/** Java from above: relief in batik contours, the road ridden so far, the plate letter of each stop, clouds, the bike. */
import type { Pose } from "gerak";
import { project3d, seeded } from "gerak/moves";
import { lensOf } from "gerak/three";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
} from "three";
import { blend, clamp01, lerp, smooth } from "../curves";
import { PEAKS, TOWNS, WORLD, kmBetween, onRoute, plateAt, toWorld } from "../geo";
import { CLOUD, HEAVEN, NOISE } from "../glsl";
import { RELIEF, type Relief, model } from "../load";
import { air } from "../palette";
import type { RidePart } from "../score";
import { createSky } from "../sky";
import { type Mover, setters } from "../stage";
import { word } from "../word";
import type { World } from "../world";

const { zenith, horizon, sun, deep, shore, low, mid, high, line, sunAt, lamps, power, time } = air;
const HUES = { zenith, horizon, sun, deep, shore, low, mid, high, line, sunAt, lamps, power, time };

const AIR = /* glsl */ `
uniform vec3 zenith, horizon, sun, deep, shore, low, mid, high, line, sunAt;
uniform float lamps, power, time, far;
${HEAVEN}
vec3 haze(vec3 col, vec3 at) {
  float d = length(at - cameraPosition);
  float f = 1. - exp(-pow(d / far, 2.2));
  vec3 dir = normalize(at - cameraPosition);
  return mix(col, heaven(vec3(dir.x, max(dir.y, 0.), dir.z)), clamp(f, 0., 1.));
}`;

const LAND_VERT = /* glsl */ `
uniform sampler2D relief; uniform vec4 frame;
varying vec3 vAt; varying vec2 vUv;
void main() {
  vUv = uv;
  float h = textureLod(relief, uv, 0.).r;
  vAt = vec3(mix(frame.x, frame.y, uv.x), h * ${RELIEF.toFixed(2)}, mix(frame.z, frame.w, uv.y));
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`;

const LAND_FRAG = /* glsl */ `
uniform sampler2D relief; uniform vec4 frame; uniform vec2 texel; uniform float dim;
varying vec3 vAt; varying vec2 vUv;
${AIR}
${NOISE}
float ink(float n, float px) { float w = fwidth(n); float f = abs(fract(n - .5) - .5); return (1. - smoothstep(w * (px - .6), w * (px + .6), f)) * (1. - smoothstep(.22, .55, w)); }
vec3 landHue(float e) { return e < .5 ? mix(low, mid, smoothstep(0., .5, e)) : mix(mid, high, smoothstep(.5, .92, e)); }
void main() {
  vec2 t = texture2D(relief, vUv).rg;
  float h = t.x;
  vec2 span = vec2(frame.y - frame.x, frame.w - frame.z);
  float hx = texture2D(relief, vUv + vec2(texel.x, 0.)).r - texture2D(relief, vUv - vec2(texel.x, 0.)).r;
  float hz = texture2D(relief, vUv + vec2(0., texel.y)).r - texture2D(relief, vUv - vec2(0., texel.y)).r;
  vec3 n = normalize(vec3(-hx * ${RELIEF.toFixed(2)} / (2. * texel.x * span.x), 1., -hz * ${RELIEF.toFixed(2)} / (2. * texel.y * span.y)));
  vec3 s = normalize(sunAt);
  float land = smoothstep(.00035, .0009, h);

  // Land: bands of height like wax and dye, a wax line between them, dots in every other band.
  float e = pow(h, .46);
  float k = e * 17.;
  float band = (floor(k) + .5) / 17.;
  vec3 dye = mix(landHue(band), landHue(e), .25);
  float lit = max(dot(n, s), 0.);
  float slope = 1. - n.y;
  vec3 ground = dye * (.40 + .74 * lit * min(power, 1.3)) + dye * sun * pow(lit, 3.) * .22;
  ground *= 1. - slope * .35;
  vec2 grid = vAt.xz * 11.; grid.x += step(1., mod(grid.y, 2.)) * .5;
  vec2 cell = fract(grid) - .5;
  float gw = fwidth(grid.y);
  float dots = smoothstep(.13 + gw, .13 - gw * .2, length(cell)) * (1. - smoothstep(.12, .3, gw));
  float turn = mod(floor(k), 3.);
  float rows = abs(fract((vAt.x * .8 + vAt.z) * 6.5) - .5), rw = fwidth((vAt.x * .8 + vAt.z) * 6.5);
  float hatch = (1. - smoothstep(.07, .07 + rw, rows)) * step(.35, fract((vAt.x - vAt.z * .8) * 2.2 + floor((vAt.x * .8 + vAt.z) * 6.5) * .5)) * (1. - smoothstep(.12, .3, rw));
  ground = mix(ground, mix(ground, line, .5), (turn < .5 ? dots : turn > 1.5 ? hatch : 0.) * .42);
  ground = mix(ground, line * (.55 + .5 * lit), max(ink(k, 1.) * .55, ink(k - .13, .7) * .3));
  float river = smoothstep(.35, .75, t.y) * (1. - smoothstep(.02, .09, h)) * smoothstep(.001, .004, h) * land;
  ground = mix(ground, mix(shore, line, .25), river * .75);

  // Sea: the same idea turned to water, nested lines that breathe away from the shore.
  float away = t.y * (1. - land);
  float sway = (fbm(vAt.xz * .55 + time * .02) - .5) * .9;
  float w = sqrt(away) * 13. - time * .05 + sway;
  float wb = (floor(w) + .5) / 13.;
  vec3 sea = mix(shore, deep, smoothstep(.0, .72, sqrt(away) + (floor(w) - w + .5) * .05));
  sea += line * ink(w, .9) * mix(.55, .05, smoothstep(.05, .75, sqrt(away)));
  vec3 view = normalize(cameraPosition - vAt);
  vec3 wave = normalize(vec3((noise(vAt.xz * 7. + time * .35) - .5) * .5, 1., (noise(vAt.zx * 7. - time * .3) - .5) * .5));
  float shine = pow(max(dot(reflect(-s, wave), view), 0.), 60.);
  sea += sun * shine * power * 1.1 * exp(-length(cameraPosition - vAt) / 9.);
  sea = mix(sea, mix(horizon, zenith, .4), .5 * pow(1. - max(view.y, 0.), 4.));

  // The map ends in open water: its lines are gone before its edge.
  vec2 rim = min(vUv, 1. - vUv);
  sea = mix(deep, sea, smoothstep(0., .05, rim.x) * smoothstep(0., .1, rim.y));

  vec3 col = mix(sea, ground, land);
  col += line * (1. - land) * smoothstep(.06, .0, sqrt(away)) * .35;
  col = haze(col, vAt);
  col = mix(col, deep * .22, dim);
  gl_FragColor = vec4(col, 1.);
  #include <colorspace_fragment>
}`;

const ROAD_VERT = /* glsl */ `
attribute float km; attribute float side; attribute vec2 out2;
uniform float wide; varying float vKm; varying float vSide; varying vec3 vAt;
void main() {
  vKm = km; vSide = side;
  vec3 p = position;
  float d = distance(cameraPosition, p);
  float w = max(wide, d * .0034);
  p.xz += out2 * side * w;
  vAt = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  // From high up the whole line shows, also behind a mountain.
  gl_Position.z -= mix(.0035, .09, smoothstep(16., 42., d)) * gl_Position.w;
}`;
const ROAD_FRAG = /* glsl */ `
uniform float done, dim; varying float vKm, vSide; varying vec3 vAt;
${AIR}
void main() {
  float ahead = smoothstep(-.4, .4, vKm - done);
  float edge = 1. - smoothstep(.72, 1., abs(vSide));
  float dash = smoothstep(.5, .56, fract(vKm * .22)) * step(abs(vSide), .6);
  vec3 hot = vec3(1., .54, .012);
  vec3 col = mix(hot * (1. + .8 * exp(-max(done - vKm, 0.) * .06)), line, ahead);
  float a = mix(edge, dash * .55, ahead);
  col = haze(col, vAt);
  gl_FragColor = vec4(col, a * (1. - dim * .8));
  #include <colorspace_fragment>
}`;

const LETTER_VERT = /* glsl */ `
varying vec2 vUv; varying vec3 vAt;
void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); gl_Position.z -= .0028 * gl_Position.w; }`;
const LETTER_FRAG = /* glsl */ `
uniform sampler2D word; uniform float show, dim; varying vec2 vUv; varying vec3 vAt;
${AIR}
${NOISE}
void main() {
  float a = texture2D(word, vUv).a;
  float edge = vUv.y + (noise(vUv * 9.) - .5) * .22;
  float in1 = smoothstep(edge - .02, edge + .02, show * 1.3 - .12);
  float rim = in1 * (1. - smoothstep(edge + .02, edge + .10, show * 1.3 - .12));
  vec3 col = mix(vec3(1., .98, .94), vec3(1., .54, .012), rim);
  gl_FragColor = vec4(haze(col, vAt), a * in1 * .92 * (1. - dim * .85));
  #include <colorspace_fragment>
}`;

const PUFF_VERT = /* glsl */ `
attribute vec4 puff; uniform float dim; varying vec2 vP; varying float vSeed, vNear; varying vec3 vAt;
uniform float time;
void main() {
  // Each cloud turns to face the camera around the upright axis only, like a flat stage cloud.
  vec3 c = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
  c.x = mod(c.x + time * .05 * (.6 + puff.y) + 60., 124.) - 62.;
  vec3 to = cameraPosition - c; float d = length(to);
  vec3 f = normalize(vec3(to.x, to.y * .55, to.z)), r = normalize(cross(vec3(0., 1., 0.), f)), u = cross(f, r);
  vP = position.xy * vec2(1.45, .62);
  vSeed = puff.x;
  vNear = smoothstep(1.6, 4.2, d);
  vAt = c + (r * vP.x + u * vP.y) * puff.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
}`;
const PUFF_FRAG = /* glsl */ `
uniform float dim; varying vec2 vP; varying float vSeed, vNear; varying vec3 vAt;
${AIR}
${CLOUD}
void main() {
  float d = cloud(vP, vSeed);
  float aa = fwidth(d);
  float a = smoothstep(0., aa * 1.5, d) * vNear * (1. - dim);
  if (a < .01) discard;
  float k = clamp(d / .30, 0., 1.) * 6.;
  float band = floor(k) / 6.;
  vec3 outer = mix(zenith, mid, .25), inner = mix(vec3(1.), horizon, .25) * mix(1., .32, lamps * step(.9, 1. - power * .4));
  vec3 middle = mix(zenith * 1.4, shore * 1.3, .6);
  vec3 col = band < .5 ? mix(outer, middle, band * 2.) : mix(middle, inner, band * 2. - 1.);
  float w = fwidth(k);
  float ln = (1. - smoothstep(w * .7, w * 1.7, abs(fract(k - .5) - .5))) * (1. - smoothstep(.25, .6, w));
  col = mix(col, inner, ln * .8);
  gl_FragColor = vec4(haze(col, vAt), a * .96);
  #include <colorspace_fragment>
}`;

const GLOW_VERT = /* glsl */ `
attribute float size, phase; uniform float time, scale; varying float vA; varying vec3 vAt;
void main() {
  vAt = position; vec4 v = viewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * v;
  gl_PointSize = clamp(size * scale / -v.z, 1., 26.);
  vA = .75 + .25 * sin(time * 1.7 + phase);
}`;
const GLOW_FRAG = /* glsl */ `
uniform float dim; varying float vA; varying vec3 vAt;
${AIR}
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float a = (exp(-r * r * 5.) + .5 * smoothstep(.3, .0, r)) * vA * lamps * (1. - dim) * exp(-length(vAt - cameraPosition) / (far * 1.6));
  gl_FragColor = vec4(vec3(1., .62, .22), a);
  #include <colorspace_fragment>
}`;

type View = { x: number; y: number; z: number; lx: number; ly: number; lz: number; fov: number };

export interface Island {
  scene: Scene;
  camera: PerspectiveCamera;
  lens: Mover;
  /** Where the bike is, in kilometres into the ride, at a point of the scroll. */
  kmAt(t: number): number;
  /** A stop's spot on the stage in CSS px, for the camera pose given. */
  spot(k: number, camera: Pose, stage: Pose): { x: number; y: number; seen: boolean };
  /** Mountains near the road, and where their summits are on the stage for the camera pose given. */
  summits: readonly { name: string; metres: number }[];
  summit(i: number, camera: Pose, stage: Pose): Pose;
  /** Compiles its shaders ahead, so that the first look at it does not stutter. */
  warm(): Promise<unknown>;
  draw(): void;
}

export async function createIsland(world: World, relief: Relief): Promise<Island> {
  const { stage, score, stops, route } = world;
  const { engine, ride, size } = stage;
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.05, 400);
  const far = { value: 30 };
  const dim = { value: 0 };
  const sky = createSky(scene, 2.2, dim);
  const done = { value: 0 };
  const shared = { ...HUES, far, dim };

  // Relief.
  const frame = { value: { x: WORLD.x0, y: WORLD.x1, z: WORLD.z0, w: WORLD.z1 } };
  const { width, height } = relief.texture.image as { width: number; height: number };
  const land = new Mesh(
    new PlaneGeometry(1, 1, size.phone ? 420 : 760, size.phone ? 138 : 250),
    new ShaderMaterial({
      uniforms: { ...shared, relief: { value: relief.texture }, frame, texel: { value: new Vector2(1 / width, 1 / height) } },
      vertexShader: LAND_VERT,
      fragmentShader: LAND_FRAG,
    }),
  );
  // PlaneGeometry's uv runs up; the height map runs down, and the triangles must face up.
  const uv = land.geometry.getAttribute("uv") as BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  land.frustumCulled = false;
  const sea = new Mesh(
    new PlaneGeometry(600, 600).rotateX(-Math.PI / 2).translate(0, -0.012, 0),
    new ShaderMaterial({
      uniforms: shared,
      vertexShader: /* glsl */ `varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vAt; uniform float dim; ${AIR} void main() { gl_FragColor = vec4(mix(haze(deep, vAt), deep * .22, dim), 1.); \n#include <colorspace_fragment>\n }`,
    }),
  );
  scene.add(sea, land);

  // The road.
  const n = route.count;
  const at = new Float32Array(n * 6);
  const km = new Float32Array(n * 2);
  // The road's height, evened out so that it does not follow every fold, and never under the ground.
  const floor = Float32Array.from({ length: n }, (_, i) => relief.at(route.points[i * 2]!, route.points[i * 2 + 1]!));
  const even = floor.map((y, i) => {
    let sum = 0;
    let many = 0;
    for (let j = Math.max(0, i - 9); j <= Math.min(n - 1, i + 9); j++) (sum += floor[j]!, many++);
    return Math.max(y, sum / many);
  });
  const side = new Float32Array(n * 2);
  const out2 = new Float32Array(n * 4);
  const index: number[] = [];
  for (let i = 0; i < n; i++) {
    const x = route.points[i * 2]!;
    const z = route.points[i * 2 + 1]!;
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const dx = route.points[b * 2]! - route.points[a * 2]!;
    const dz = route.points[b * 2 + 1]! - route.points[a * 2 + 1]!;
    const l = Math.hypot(dx, dz) || 1;
    const y = even[i]! + 0.022;
    for (let s = 0; s < 2; s++) {
      at.set([x, y, z], (i * 2 + s) * 3);
      km[i * 2 + s] = (route.km * i) / (n - 1);
      side[i * 2 + s] = s * 2 - 1;
      out2.set([-dz / l, dx / l], (i * 2 + s) * 2);
    }
    if (i > 0) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const ribbon = new BufferGeometry();
  ribbon.setAttribute("position", new BufferAttribute(at, 3));
  ribbon.setAttribute("km", new BufferAttribute(km, 1));
  ribbon.setAttribute("side", new BufferAttribute(side, 1));
  ribbon.setAttribute("out2", new BufferAttribute(out2, 2));
  ribbon.setIndex(index);
  const road = new Mesh(
    ribbon,
    new ShaderMaterial({ uniforms: { ...shared, done, wide: { value: 0.028 } }, vertexShader: ROAD_VERT, fragmentShader: ROAD_FRAG, transparent: true, depthWrite: false, side: 2 }),
  );
  road.frustumCulled = false;
  road.renderOrder = 2;
  scene.add(road);

  // Plate letters, laid over the ground ahead of each stop.
  const here = stops.map((s) => toWorld(s));
  /** The way the road runs around `k` km, as a unit vector: a long look, so the view never twitches. */
  const heading = (k: number, reach: number) => {
    const a = onRoute(route, k - reach);
    const b = onRoute(route, k + reach);
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (b.x - a.x) / l, z: (b.z - a.z) / l };
  };
  /** Where the camera looks when it stands at a stop: along the last stretch, turned towards the west. */
  const facing = stops.map((_, k) => {
    const h = heading(route.stopKm[k]!, 26);
    const x = h.x * 0.55 - 0.75;
    const z = h.z * 0.55;
    const l = Math.hypot(x, z) || 1;
    return { x: x / l, z: z / l };
  });
  const letters = stops.map((stop, k) => {
    const text = plateAt(stop);
    if (stops.some((other, j) => j < k && kmBetween(other, stop) < 14)) return null;
    const { texture, aspect } = word(text);
    // A tall screen has less room beside the road.
    const wide = Math.min(2.5 * aspect, size.wide ? 9 : 2.6);
    const tall = wide / aspect;
    const g = new PlaneGeometry(1, 1, 56, 56);
    const p = g.getAttribute("position") as BufferAttribute;
    const f = facing[k]!;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * wide;
      const v = (p.getY(i) + 0.5) * tall + 0.45;
      const x = here[k]!.x + f.x * v - f.z * u;
      const z = here[k]!.z + f.z * v + f.x * u;
      p.setXYZ(i, x, relief.at(x, z) + 0.03, z);
    }
    const show = { value: 0 };
    const mesh = new Mesh(
      g,
      new ShaderMaterial({ uniforms: { ...shared, word: { value: texture }, show }, vertexShader: LETTER_VERT, fragmentShader: LETTER_FRAG, transparent: true, depthWrite: false, side: 2 }),
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.name = `letter-${k}`;
    scene.add(mesh);
    return setters(mesh, { show: (v) => ((show.value = v), (mesh.visible = v > 0.001)) });
  });

  // Clouds.
  const random = seeded(12);
  const count = size.phone ? 26 : 46;
  const puffs = new InstancedMesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({ uniforms: shared, vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, transparent: true, depthWrite: false }),
    count,
  );
  const puff = new Float32Array(count * 4);
  const m = new Matrix4();
  for (let i = 0; i < count; i++) {
    m.setPosition(lerp(WORLD.x0, WORLD.x1, (i + random()) / count), 1.75 + random() * 1.3, lerp(WORLD.z0, WORLD.z1, random()));
    puffs.setMatrixAt(i, m);
    puff.set([random() * 40, random(), 1.0 + random() * 1.5, 0], i * 4);
  }
  puffs.geometry.setAttribute("puff", new InstancedBufferAttribute(puff, 4));
  puffs.frustumCulled = false;
  puffs.renderOrder = 6;
  scene.add(puffs);

  // Town lights.
  const spots: number[] = [];
  const sizes: number[] = [];
  const phases: number[] = [];
  const big = new Set(["Jakarta", "Surabaya", "Bandung", "Semarang", "Bekasi", "Tangerang", "Yogyakarta", "Malang", "Solo", "Bogor"]);
  for (const [name, town] of Object.entries(TOWNS)) {
    const c = toWorld(town);
    const many = big.has(name) ? 90 : 22;
    const wide = big.has(name) ? 1.15 : 0.5;
    for (let i = 0; i < many; i++) {
      const a = random() * Math.PI * 2;
      const r = wide * random() * random() * 1.2;
      const x = c.x + Math.cos(a) * r;
      const z = c.z + Math.sin(a) * r;
      const y = relief.at(x, z);
      if (y < 0.002) continue;
      spots.push(x, y + 0.03, z);
      sizes.push(0.035 + 0.075 * random() ** 3);
      phases.push(random() * 9);
    }
  }
  for (let i = 0; i < n; i += 3) {
    spots.push(route.points[i * 2]! + (random() - 0.5) * 0.16, relief.at(route.points[i * 2]!, route.points[i * 2 + 1]!) + 0.03, route.points[i * 2 + 1]! + (random() - 0.5) * 0.16);
    sizes.push(0.03 + 0.03 * random());
    phases.push(random() * 9);
  }
  const lights = new BufferGeometry();
  lights.setAttribute("position", new BufferAttribute(new Float32Array(spots), 3));
  lights.setAttribute("size", new BufferAttribute(new Float32Array(sizes), 1));
  lights.setAttribute("phase", new BufferAttribute(new Float32Array(phases), 1));
  const scale = { value: 900 };
  const glows = new Points(
    lights,
    new ShaderMaterial({ uniforms: { ...shared, scale }, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending }),
  );
  glows.frustumCulled = false;
  glows.renderOrder = 4;
  scene.add(glows);

  // The bike, far larger than life so that it reads from above.
  const bike = new Group();
  bike.name = "bike";
  scene.add(bike);
  // At the end it stands alone over the whole island at night, so it gets a light of its own. (Only the bike is lit by lamps here.)
  const lamp = new HemisphereLight(0xfff0d6, 0x8a7cc0, 0);
  scene.add(lamp);
  void model("vario-mini").then((mini) => {
    const turned = new Object3D();
    turned.add(mini.clone());
    turned.scale.setScalar(0.34);
    bike.add(turned);
    stage.redraw();
  });

  // The score, read as one path.
  const rides = score.parts.filter((p): p is RidePart => p.kind === "ride");
  const end = score.parts.at(-1)!;
  const travel = (p: RidePart, t: number) => {
    const u = clamp01((t - p.from) / (p.arrive - p.from));
    // Off gently, then steady, then to a stand.
    return u * u * (3 - 2 * u) * 0.6 + smooth(0.08, 0.92, u) * 0.4;
  };
  const kmAt = (t: number) => {
    let out = 0;
    for (const p of rides) if (t >= p.from) out = lerp(route.stopKm[p.stop - 1]!, route.stopKm[p.stop]!, travel(p, t));
    return out;
  };

  const lensAt = (km: number, back: number, up: number, ahead: number, f: { x: number; z: number }, turn = 0): View => {
    const p = onRoute(route, km);
    const y = relief.at(p.x, p.z);
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const dx = f.x * c - f.z * s;
    const dz = f.x * s + f.z * c;
    const x = p.x - dx * back;
    const z = p.z - dz * back;
    return { x, y: Math.max(y + up, relief.at(x, z) + 0.7), z, lx: p.x + dx * ahead, ly: y * 0.8, lz: p.z + dz * ahead, fov: 0 };
  };
  const follow = (km: number, u: number): View => {
    const far = Math.sin(Math.PI * u);
    return lensAt(km, 3.5 + far * 0.6, 1.75 + far * 0.75, 2.1, heading(km, 22), 0.32 * Math.sin(u * Math.PI * 2));
  };
  const arrival = (k: number): View => lensAt(route.stopKm[k]!, 3.3, 3.4, 1.25, facing[k]!, 0);
  const lingering = (k: number, turn: number): View => lensAt(route.stopKm[k]!, 4.0, 3.1, 1.1, facing[k]!, turn);
  const whole = (u: number): View =>
    size.wide
      ? { x: lerp(-1, 1, u), y: lerp(30, 35, u), z: lerp(46, 43, u), lx: lerp(-1, 1, u), ly: 0, lz: 8.5, fov: 0 }
      : { x: lerp(40, 35, u), y: lerp(24, 33, u), z: 0.5, lx: lerp(0, 5, u), ly: 0, lz: 0, fov: 0 };

  const viewAt = (t: number): View => {
    let k = 0;
    for (const p of score.parts) {
      if (t > p.to && p !== end) {
        if (p.kind === "ride") k = p.stop;
        continue;
      }
      if (p.kind === "ride") {
        const u = clamp01((t - p.from) / (p.arrive - p.from));
        const from = lingering(p.stop - 1, 0.5);
        const go = follow(kmAt(t), u);
        const stay = blend(arrival(p.stop), lingering(p.stop, 0.05), smooth(p.arrive, p.to, t) * 0.4);
        return blend(blend(from, go, smooth(0, 0.3, u)), stay, smooth(0.66, 1.08, u + (t > p.arrive ? 0.1 : 0)));
      }
      if (p.kind === "end") return blend(lingering(stops.length - 1, 0.5), whole(clamp01((t - p.from) / (p.to - p.from))), smooth(p.from, p.from + 1.5, t));
      // While photos play over it, the view goes slowly round the stop.
      let last = p;
      let first = p;
      for (const q of score.parts) if (q.kind === "run" && q.stop === k) (q.from < first.from && (first = q), q.to > last.to && (last = q));
      const u = clamp01((t - first.from) / (last.to - first.from));
      return blend(blend(arrival(k), lingering(k, 0.05), 0.4), lingering(k, 0.5), smooth(0, 1, u));
    }
    return whole(1);
  };

  const target = { x: 0, y: 0, z: 0 };
  setters(camera, {
    lx: (v) => (target.x = v),
    ly: (v) => (target.y = v),
    lz: (v) => (target.z = v),
    fov: (v) => {
      camera.fov = v;
      camera.updateProjectionMatrix();
    },
  });
  camera.name = "island-lens";
  const lens = engine.element(camera, { x: 0, y: 5, z: 5, lx: 0, ly: 0, lz: 0, fov: 40 });
  /** A narrow screen sees the same width of land through a wider lens. */
  const fov = () => (size.wide ? 40 : 58);
  lens.run((t) => ({ ...viewAt(t), fov: fov() }), {}, { time: ride });

  const rider = engine.element(bike, { x: 0, y: 0, z: 0, rotateY: 0, rotateX: 0, scale: 1 });
  rider.run(
    (t) => {
      const km = kmAt(t);
      const p = onRoute(route, km);
      const h = heading(km, 2.2);
      // The model rides along +x; a turn about y brings that to the road's heading.
      const turn = (Math.atan2(-h.z, h.x) * 180) / Math.PI;
      const last = smooth(end.from + 0.2, end.from + 1.4, t);
      return { x: p.x, y: relief.at(p.x, p.z) + 0.03, z: p.z, rotateY: turn, rotateX: 0, scale: 1 + 5 * last };
    },
    {},
    { time: ride },
  );
  const shine = engine.element(setters(lamp, { glow: (v) => (lamp.intensity = v) }), { glow: 0 });
  shine.run((t) => ({ glow: 13 * smooth(end.from + 0.2, end.from + 1.4, t) }), {}, { time: ride });

  const line2 = engine.element(setters(road, { km: (v) => (done.value = v) }), { km: 0 });
  line2.run((t) => ({ km: kmAt(t) }), {}, { time: ride });

  letters.forEach((mesh, k) => {
    if (!mesh) return;
    const el = engine.element(mesh, { show: 0 });
    const part = rides.find((p) => p.stop === k);
    const from = part ? part.arrive - 0.55 : 0;
    el.run((t) => ({ show: smooth(from, from + 0.75, t) * (1 - smooth(end.from + 0.3, end.from + 1.1, t)) }), {}, { time: ride });
  });

  // Under photos the land steps back.
  const veil = engine.element(setters(new Object3D(), { dim: (v) => (dim.value = v) }), { dim: 0 });
  veil.run(
    (t) => {
      let d = 0;
      for (const p of score.parts) if (p.kind === "run" && p.mode !== "sheet" && p.mode !== "road") d = Math.max(d, 0.74 * smooth(p.from - 0.1, p.beats[0]!.at - 0.1, t) * (1 - smooth(p.to - 0.35, p.to + 0.15, t)));
      return { dim: d };
    },
    {},
    { time: ride },
  );

  stage.onResize(() => {
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    scale.value = size.height * stage.renderer.getPixelRatio() * 1.4;
  });

  // Only mountains within sight of the road get a name.
  const near = PEAKS.filter((peak, k) => {
    // Two summits this close would write over each other.
    if (PEAKS.some((other, j) => j < k && kmBetween(other, peak) < 9)) return false;
    const p = toWorld(peak);
    for (let i = 0; i < n; i += 6) if (Math.hypot(route.points[i * 2]! - p.x, route.points[i * 2 + 1]! - p.z) < 5.5) return true;
    return false;
  }).map((peak) => {
    const p = toWorld(peak);
    // The top on the map, found around where the list puts it.
    let best = { x: p.x, y: relief.at(p.x, p.z), z: p.z };
    for (let i = -8; i <= 8; i++)
      for (let j = -8; j <= 8; j++) {
        const x = p.x + i * 0.05;
        const z = p.z + j * 0.05;
        const y = relief.at(x, z);
        if (y > best.y) best = { x, y, z };
      }
    return { name: peak.name, metres: peak.metres, at: { ...best, y: best.y + 0.06 } };
  });

  const eye = new PerspectiveCamera();
  return {
    scene,
    summits: near,
    summit(i, pose, box) {
      eye.position.set(pose["x"]!, pose["y"]!, pose["z"]!);
      eye.lookAt(pose["lx"]!, pose["ly"]!, pose["lz"]!);
      eye.fov = pose["fov"]!;
      eye.aspect = box["width"]! / box["height"]!;
      const { at } = near[i]!;
      const s = project3d(at, lensOf(eye), { width: box["width"]!, height: box["height"]! });
      const away = Math.hypot(at.x - eye.position.x, at.y - eye.position.y, at.z - eye.position.z);
      const seen = s.visible && s.y > box["height"]! * 0.1 && s.y < box["height"]! * 0.7 && s.x > box["width"]! * 0.24 && s.x < box["width"]! * 0.92;
      return { x: s.x, y: s.y, opacity: seen ? smooth(13, 9, away) * smooth(1.6, 3, away) : 0 };
    },
    camera,
    lens,
    kmAt,
    spot(k, pose, box) {
      eye.position.set(pose["x"]!, pose["y"]!, pose["z"]!);
      eye.lookAt(pose["lx"]!, pose["ly"]!, pose["lz"]!);
      eye.fov = pose["fov"]!;
      eye.aspect = box["width"]! / box["height"]!;
      const p = here[k]!;
      const s = project3d({ x: p.x, y: relief.at(p.x, p.z) + 0.05, z: p.z }, lensOf(eye), { width: box["width"]!, height: box["height"]! });
      return { x: s.x, y: s.y, seen: s.visible };
    },
    warm: () => (stage.renderer.initTexture(relief.texture), stage.renderer.compileAsync(scene, camera)),
    draw() {
      sky.update();
      camera.lookAt(target.x, target.y, target.z);
      const d = Math.hypot(camera.position.x - target.x, camera.position.y - target.y, camera.position.z - target.z);
      far.value = 9 + d * 3.1;
      stage.renderer.render(scene, camera);
    },
  };
}
