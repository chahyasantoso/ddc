/** What stands beside the road: a forest, rice country or a town, passing by without end. */
import { seeded } from "gerak/moves";
import { AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Euler, Group, type IUniform, InstancedMesh, Matrix4, Mesh, type Object3D, Points, Quaternion, ShaderMaterial, Vector3 } from "three";
import { lerp } from "../curves";
import { NOISE } from "../glsl";
import { model } from "../load";
import type { Place } from "../score";
import { HAZE } from "./ground";

/** Metres of roadside before it repeats, and how much of that lies behind the bike. */
const SPAN = 144;
const BACK = 24;

const PASS = /* glsl */ `float pass(float x) { return mod(x - travel + ${BACK.toFixed(1)}, ${SPAN.toFixed(1)}) - ${BACK.toFixed(1)}; }`;

const PLANT_VERT = /* glsl */ `
#ifdef USE_COLOR
varying vec3 vTint;
#endif
varying vec3 vAt, vN; varying float vSeed; uniform float clear;
${HAZE}
${PASS}
void main() {
  #ifdef USE_COLOR
  vTint = color.rgb;
  #endif
  vec4 at = instanceMatrix * vec4(position, 1.);
  float root = instanceMatrix[3].x; vSeed = fract(root * 7.31 + instanceMatrix[3].z * 3.7);
  float high1 = max(position.y, 0.);
  float sway = sin(time * 1.25 + root * .6 + position.y * .5) * .7 + sin(time * 2.7 + root) * .3;
  at.x += sway * high1 * high1 * .0032; at.z += sway * high1 * high1 * .0021;
  at.x += pass(root) - root;
  if (clear > .5 && instanceMatrix[3].z > 1.) at.xyz = vec3(0., -50., 0.);
  at = modelMatrix * at;
  vAt = at.xyz; vN = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
const PLANT_FRAG = /* glsl */ `
#ifdef USE_COLOR
varying vec3 vTint;
#endif
varying vec3 vAt, vN; varying float vSeed;
uniform float shine;
${HAZE}
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1. : -1.);
  vec3 s = normalize(sunAt);
  #ifdef USE_COLOR
  vec3 tint = vTint * (.8 + .45 * vSeed);
  #else
  vec3 tint = vec3(.2);
  #endif
  float d = dot(n, s);
  vec3 light = mix(horizon, zenith, .5 - .3 * n.y) * .8 + sun * power * (max(d, 0.) * .85 + max(-d, 0.) * .30 + .08) * shade(vAt);
  light += vec3(1., .72, .4) * (lit(vAt) * .8 + street(vAt.xz) * exp(-vAt.y * .22) * .9);
  vec3 col = tint * light * (.45 + .55 * smoothstep(-.2, 1.6, vAt.y)) + shine * vec3(1., .66, .3) * lamps * 2.;
  gl_FragColor = vec4(haze(col, vAt), 1.);
  #include <colorspace_fragment>
}`;

const HOUSE_FRAG = /* glsl */ `
varying vec3 vAt, vN; varying float vSeed; varying vec2 vWall;
${HAZE}
${NOISE}
void main() {
  vec3 n = normalize(vN);
  vec3 wall = mix(vec3(.62, .52, .44), mix(vec3(.28, .42, .50), vec3(.60, .30, .22), step(.66, vSeed)), step(.33, vSeed)) * (.75 + .3 * noise(vAt.xy * 3.));
  vec3 light = mix(horizon, zenith, .5) * .75 + sun * power * max(dot(n, normalize(sunAt)), 0.) + vec3(1., .7, .4) * street(vAt.xz + vec2(0., 5.)) * exp(-vAt.y * .3) * 1.2;
  vec3 col = wall * light;
  // Rows of windows, some with the light on; a shutter and a sign on the ground floor.
  vec2 g = vWall * vec2(.62, .36); vec2 id = floor(g), f = fract(g);
  float pane = step(.18, f.x) * step(f.x, .82) * step(.28, f.y) * step(f.y, .80) * step(1., id.y) * step(abs(n.y), .5);
  float on = step(.52, hash(id + floor(vSeed * 91.)));
  col = mix(col, mix(vec3(.02, .03, .05) + horizon * .22, vec3(1., .63, .26) * (1.1 + .5 * hash(id + 5.)), on * smoothstep(.15, .7, lamps)), pane);
  float sign1 = step(2.25, vWall.y) * step(vWall.y, 2.95) * step(abs(n.y), .5);
  vec3 paint = mix(vec3(1., .54, .012), mix(vec3(.03, .30, .62), vec3(.50, .03, .07), step(.7, vSeed)), step(.4, vSeed));
  col = mix(col, paint * (.4 + .55 * lamps), sign1);
  float shop = step(vWall.y, 2.1) * step(.12, vWall.y) * step(abs(n.y), .5);
  col = mix(col, vec3(1., .72, .42) * (.12 + 1.0 * lamps * step(.45, fract(vSeed * 5.))) * (.7 + .3 * step(.5, fract(vWall.y * 7.))), shop * .8);
  gl_FragColor = vec4(haze(col, vAt), 1.);
  #include <colorspace_fragment>
}`;

const FAR_FRAG = /* glsl */ `
varying vec3 vAt; uniform float flat1;
${HAZE}
${NOISE}
float cone(float a, float at, float wide, float tall) { float d = abs(a - at) / wide; return tall * max(0., 1. - pow(d, .62)); }
void main() {
  vec3 d = normalize(vAt - cameraPosition); float up = abs(d.y) / length(d.xz);
  float a = atan(d.z, d.x);
  vec4 col = vec4(0.);
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float h = .035 + .05 * fbm(vec2(a * (2.2 + k * 1.3) + k * 9., k)) - k * .012;
    if (i == 0) h = max(h, max(cone(a, .38, .62, .27), cone(a, -.55, .42, .17)));
    if (i == 1) h = max(h, cone(a, -.12, .34, .12));
    h *= mix(1., .55, flat1);
    float e = (h - up);
    float in1 = smoothstep(0., fwidth(up) * 1.5, e);
    vec3 c = mix(mix(mid, horizon, .72 - k * .15), low, k * .16);
    float bands = floor(clamp(e / .20, 0., 1.) * 9.);
    c = mix(c, horizon, .10 + .05 * bands * (1. - k * .2));
    float r = e / .20 * 9.; float w = fwidth(r);
    c = mix(c, line, (1. - smoothstep(w * .6, w * 1.7, abs(fract(r - .5) - .5))) * .22 * step(e, .2));
    col.rgb = mix(col.rgb, c, in1); col.a = max(col.a, in1);
  }
  if (col.a < .01) discard;
  gl_FragColor = vec4(mix(col.rgb, deep * .22, dim), col.a);
  #include <colorspace_fragment>
}`;

export interface Verge {
  root: Group;
  /** `clear` leaves out the near side, where the camera of the opening stands. */
  show(place: Place, clear: boolean): void;
}

export async function createVerge(shared: Record<string, IUniform>, phone: boolean): Promise<Verge> {
  const kit = await model("tepi-jalan");
  const random = seeded(77);
  const root = new Group();
  const sets: Record<Place, Group> = { forest: new Group(), open: new Group(), city: new Group() };
  for (const s of Object.values(sets)) root.add(s);
  const dull = { value: 0 };
  const bright = { value: 1 };
  const clear = { value: 0 };
  const plant = (shine: IUniform<number>) =>
    new ShaderMaterial({ uniforms: { ...shared, shine, clear }, vertexShader: PLANT_VERT, fragmentShader: PLANT_FRAG, side: DoubleSide, vertexColors: true });
  const leaf = plant(dull);
  const glass = plant(bright);
  const less = phone ? 0.55 : 1;

  const turn = new Quaternion();
  const at = new Vector3();
  const grow = new Vector3();
  const m = new Matrix4();
  /** Plants `many` of `name` along the span; `where` gives the distance from the middle of the road and the size. */
  const sow = (to: Group, name: string, many: number, where: (i: number) => { z: number; size: number; x?: number; turn?: number }) => {
    const source = kit.getObjectByName(name);
    if (!source) return;
    const count = Math.max(1, Math.round(many));
    source.traverse((o: Object3D) => {
      if (!(o instanceof Mesh)) return;
      const mat = (o.material as { name: string }).name === "lampu" ? glass : leaf;
      const inst = new InstancedMesh(o.geometry, mat, count);
      const r = seeded(name.length * 131 + many);
      for (let i = 0; i < count; i++) {
        const p = where(i);
        turn.setFromEuler(new Euler(0, p.turn ?? r() * Math.PI * 2, 0));
        m.compose(at.set(p.x ?? ((i + r() * 0.9) / count) * SPAN, 0, p.z), turn, grow.setScalar(p.size));
        inst.setMatrixAt(i, m);
      }
      inst.frustumCulled = false;
      to.add(inst);
    });
  };
  const side = (i: number) => (i % 2 === 0 ? 1 : -1);
  const beside = (near: number, far: number, small: number, large: number) => (i: number) => ({ z: side(i) * lerp(near, far, random()), size: lerp(small, large, random()) });

  sow(sets.forest, "jati", 130 * less, beside(5.6, 18, 0.8, 1.35));
  sow(sets.forest, "kelapa_a", 12 * less, beside(6.5, 14, 0.85, 1.15));
  sow(sets.forest, "kelapa_b", 14 * less, beside(6.2, 11, 0.8, 1.1));
  sow(sets.forest, "pisang", 40 * less, beside(6.4, 12, 0.8, 1.4));
  sow(sets.forest, "pakis", 110 * less, beside(2.3, 7, 0.7, 1.5));
  sow(sets.forest, "rumput", 320 * less, beside(1.9, 6, 0.7, 1.5));
  sow(sets.forest, "alang", 120 * less, beside(2.4, 8, 0.7, 1.2));

  sow(sets.open, "kelapa_a", 16, beside(9, 34, 0.9, 1.3));
  sow(sets.open, "kelapa_b", 14, beside(6.5, 22, 0.9, 1.2));
  sow(sets.open, "pisang", 22, beside(5.4, 12, 0.8, 1.3));
  sow(sets.open, "jati", 16, beside(12, 34, 0.8, 1.2));
  sow(sets.open, "alang", 260 * less, beside(4.2, 15, 0.6, 1.1));
  sow(sets.open, "rumput", 420 * less, beside(3.9, 11, 0.7, 1.4));
  sow(sets.open, "tiang", 6, (i) => ({ x: i * 24 + 9, z: -5.2, size: 1, turn: 0 }));
  sow(sets.open, "patok", 3, (i) => ({ x: i * 48 + 6, z: 4.1, size: 1.1, turn: Math.PI / 2 }));

  sow(sets.city, "lampu_jalan", 6, (i) => ({ x: i * 24 + 12, z: 4.4, size: 1, turn: Math.PI / 2 }));
  sow(sets.city, "tiang", 6, (i) => ({ x: i * 24 + 3, z: -4.9, size: 1, turn: 0 }));
  sow(sets.city, "kelapa_b", 6, beside(5.2, 6.4, 0.8, 1));
  sow(sets.city, "pisang", 8, beside(5.2, 6.2, 0.6, 0.9));

  // Shop houses, wall to wall.
  const houses = 44;
  const row = new InstancedMesh(
    new BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new ShaderMaterial({
      uniforms: { ...shared, clear },
      vertexShader: PLANT_VERT.replace("varying float vSeed;", "varying float vSeed; varying vec2 vWall;")
        .replace("float high1 = max(position.y, 0.);", "vec3 big = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vWall = vec2((abs(normal.x) > .5 ? position.z * big.z : position.x * big.x) + 40., position.y * big.y); float high1 = 0.;"),
      fragmentShader: HOUSE_FRAG,
    }),
    houses,
  );
  for (let i = 0; i < houses; i++) {
    const wide = SPAN / (houses / 2);
    m.compose(at.set((Math.floor(i / 2) + 0.5) * wide, 0, side(i) * (12.2 + random() * 0.8)), turn.identity(), grow.set(wide * 0.985, 4.6 + 6.5 * random() ** 1.6, 9));
    row.setMatrixAt(i, m);
  }
  row.frustumCulled = false;
  sets.city.add(row);

  // Halos around the street lamps.
  const halo = new BufferGeometry();
  halo.setAttribute("position", new BufferAttribute(new Float32Array(Array.from({ length: 6 }, (_, i) => [i * 24 + 12, 6.78, 2.75]).flat()), 3));
  const halos = new Points(
    halo,
    new ShaderMaterial({
      uniforms: shared,
      vertexShader: /* glsl */ `${HAZE}\n${PASS}\n varying float vFar; void main() { vec3 p = position; p.x = pass(p.x); vec4 v = viewMatrix * modelMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(projectionMatrix[1][1] * 900. / -v.z, 4., 420.); vFar = exp(v.z / 60.); }`,
      fragmentShader: /* glsl */ `${HAZE}\n varying float vFar; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(1., .62, .26), (exp(-r * r * 7.) * .55 + exp(-r * r * 60.)) * smoothstep(1., .7, r) * lamps * vFar * (1. - dim)); }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  halos.frustumCulled = false;
  sets.city.add(halos);

  // Mountains all round, drawn in the contours of the island.
  const flat = { value: 0 };
  const far = new Mesh(
    new CylinderGeometry(200, 200, 150, 48, 1, true),
    new ShaderMaterial({
      uniforms: { ...shared, flat1: flat },
      vertexShader: /* glsl */ `varying vec3 vAt; void main() { vAt = position + cameraPosition; gl_Position = (projectionMatrix * viewMatrix * vec4(vAt, 1.)).xyww; }`,
      fragmentShader: FAR_FRAG,
      side: BackSide,
      transparent: true,
      depthWrite: false,
    }),
  );
  far.frustumCulled = false;
  far.renderOrder = -9;
  root.add(far);

  return {
    root,
    show(place, near) {
      clear.value = near ? 1 : 0;
      for (const [name, set] of Object.entries(sets)) set.visible = name === place;
      flat.value = place === "city" ? 1 : 0;
    },
  };
}
