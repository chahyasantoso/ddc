/** Down on the road: the Vario before dawn, taken apart and put together, and the ride past billboards of photos. */
import type { Pose } from "gerak";
import { project3d } from "gerak/moves";
import { lensOf } from "gerak/three";
import {
  AdditiveBlending,
  Box3,
  BoxGeometry,
  ConeGeometry,
  Euler,
  Group,
  HalfFloatType,
  type IUniform,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderTarget,
} from "three";
import { blend, clamp01, hold, lerp, smooth } from "../curves";
import { model } from "../load";
import { air } from "../palette";
import type { Photos } from "../photos";
import type { Beat, RunPart, Shot } from "../score";
import { createSky } from "../sky";
import { type Mover, setters } from "../stage";
import { word } from "../word";
import type { World } from "../world";
import { HAZE, createGround, roadUniforms } from "./ground";
import { sheetRect } from "./sheet";
import { createVerge } from "./verge";

type View = { x: number; y: number; z: number; lx: number; ly: number; lz: number; fov: number };

/** Where each part of the Vario floats when it is apart, in metres from its place, and how it turns. */
const APART: Record<string, { by: readonly [number, number, number]; turn?: readonly [number, number, number]; late?: number }> = {
  roda_depan: { by: [0.72, 0.18, 0.1] },
  roda_belakang: { by: [-0.62, 0.12, 0.25] },
  garpu: { by: [0.5, 0.42, 0], turn: [0, 0, -8], late: 0.06 },
  sepatbor_depan: { by: [0.82, 0.62, 0], turn: [0, 0, -14], late: 0.04 },
  tameng: { by: [0.42, 0.86, 0], turn: [0, 14, -6], late: 0.1 },
  setang: { by: [0.02, 1.02, 0], turn: [0, 10, 6], late: 0.14 },
  jarum: { by: [-0.12, 1.16, 0], turn: [0, 10, 6], late: 0.18 },
  dek: { by: [0.1, 0.12, 0.55], late: 0.08 },
  bodi: { by: [-0.16, 0.72, -0.5], turn: [0, -8, 0], late: 0.1 },
  jok: { by: [-0.26, 1.08, 0], turn: [0, 0, 7], late: 0.16 },
  ekor: { by: [-0.74, 0.78, 0], turn: [0, 0, 10], late: 0.07 },
  spakbor: { by: [-0.92, 0.42, 0], turn: [0, 0, 16], late: 0.05 },
  mesin: { by: [-0.05, 0.1, 0.42], turn: [0, 12, 0], late: 0.03 },
  knalpot: { by: [-0.42, 0.02, 0.95], turn: [0, -10, 0], late: 0.02 },
  sokbreker: { by: [-0.62, 0.52, 0.42], turn: [0, 0, 12], late: 0.05 },
  rangka: { by: [0, 0.34, -0.1], late: 0 },
  tas: { by: [0.2, 0.98, 0.35], turn: [0, 22, 0], late: 0.2 },
  ransel: { by: [0.42, 0.34, 1.0], turn: [0, 26, 0], late: 0.22 },
  helm: { by: [-0.62, 1.42, 0.2], turn: [0, 34, 0], late: 0.26 },
};

/** What the labels say while the bike is apart; each hangs on a part. */
export const LABELS: readonly { part: string; text: string; from: readonly [number, number]; phone?: readonly [number, number] }[] = [
  { part: "helm", text: "Helm marun", from: [62, -26], phone: [40, -24] },
  { part: "jok", text: "Jok berjaring biru", from: [-150, 8] },
  { part: "setang", text: "Setang dan spidometer", from: [60, -56] },
  { part: "tas", text: "Tas dan jas hujan", from: [80, -30], phone: [-10, -44] },
  { part: "ransel", text: "Ransel, naik di dek", from: [90, 46], phone: [-24, 92] },
  { part: "mesin", text: "Mesin Vario", from: [-60, 110] },
  { part: "ekor", text: "Pelat DDC 2026", from: [-90, 30] },
];

/** The photo the 3D bike turns into: where its axles are, in px of the photo. */
const MATCH = { key: "ddc_1_1777036665229", width: 810, height: 1080, front: [595, 848], rear: [285, 843] } as const;
const WHEELBASE = 1.273;

/** Metres between two billboards. */
const STEP = 30;
const AWAY = 5.8;

export interface Road {
  scene: Scene;
  lens: Mover;
  parts: Map<string, Mover>;
  /** A part's middle on the stage in CSS px, for its pose and the camera's. */
  spot(part: string, pose: Pose, camera: Pose, stage: Pose): { x: number; y: number };
  /** The photo on the billboard at a point of the stage in CSS px, as last drawn. */
  hit(x: number, y: number): Shot | null;
  /** Where a photo's billboard is on the stage, as last drawn. */
  board(shot: Shot): { x: number; y: number; width: number; height: number } | null;
  /** Compiles its shaders ahead, those of the places not yet seen too. */
  warm(): Promise<unknown>;
  draw(): void;
}

const isMesh = (o: Object3D): o is Mesh => o instanceof Mesh;

export async function createRoad(world: World, photos: Photos): Promise<Road> {
  const { stage, score } = world;
  const { engine, ride, size, renderer } = stage;
  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.06, 420);
  const shared = roadUniforms();
  const u = shared as { travel: IUniform<number>; dim: IUniform<number>; beam: IUniform<number> } & typeof shared;
  const sky = createSky(scene, 0.9, u.dim);
  /** Everything that stands on the ground, so that one flip of it draws the mirror image. */
  const world3 = new Group();
  scene.add(world3);

  const [ground, verge, vario] = await Promise.all([createGround(shared), createVerge(shared, size.phone), model(size.phone ? "vario-ringan" : "vario")]);
  scene.add(ground.mesh);
  world3.add(verge.root);

  // ── The bike ──
  const bike = new Group();
  bike.name = "vario";
  bike.add(vario);
  world3.add(bike);
  let lamp = new Vector3(0.6, 0.85, 0);
  vario.updateMatrixWorld(true);
  // Mirrors and chrome show the road around them: each ray is bounced, then met with the sky or the ground.
  const chrome = new ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `varying vec3 vAt; varying vec3 vN2; void main() { vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vN2 = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `varying vec3 vAt; varying vec3 vN2; ${HAZE}
void main() {
  vec3 v = normalize(vAt - cameraPosition), n = normalize(vN2);
  vec3 r = reflect(v, faceforward(n, v, n));
  // The two mirrors are set for the rider and curved outwards: the road behind fits in each.
  if (abs(n.x) > .95 && abs(vAt.y - 1.19) < .06 && abs(abs(vAt.z) - .285) < .1)
    r = normalize(vec3(-1., (vAt.y - 1.183) * 6., (vAt.z - sign(vAt.z) * .285) * 6. + sign(vAt.z) * .06));
  vec3 flat2 = normalize(vec3(r.x, .02, r.z));
  vec3 col = heaven(vec3(r.x, max(r.y, 0.), r.z));
  float turn = atan(r.z, -r.x);
  float ridge = .035 + .05 * pow(.5 + .5 * sin(turn * 4.3 + 1.), 2.) + .02 * sin(turn * 11.);
  col = mix(col, mix(heaven(flat2), mix(low, deep, .4), .45), smoothstep(ridge + .006, ridge - .006, r.y));
  if (r.y < 0.) {
    float k = -vAt.y / r.y;
    vec3 p = vAt + r * k;
    float off = abs(p.z), soft = .02 + k * .012;
    vec3 tar = mix(vec3(.05, .05, .065), heaven(flat2), .12) * (.5 + .5 * min(power, 1.)) ;
    tar = mix(tar, vec3(.95, .52, .03) * .8, smoothstep(.09 + soft, .07, off) * step(fract((p.x + travel) / 7.), .42));
    tar = mix(tar, vec3(.7), smoothstep(.08 + soft, .06, abs(off - 3.05)));
    vec3 side = mix(low, mid, .6) * .5;
    col = mix(mix(tar, side, smoothstep(3.35, 3.5 + soft, off)), heaven(flat2), 1. - exp(-pow(k / 70., 1.5)));
  }
  gl_FragColor = vec4(mix(col * .92, deep * .22, dim), 1.);
  #include <colorspace_fragment>
}`,
    side: 2,
  });
  const dims: MeshStandardMaterial[] = [];
  vario.traverse((o) => {
    if (!isMesh(o)) return;
    const mat = o.material as MeshStandardMaterial;
    if (!dims.includes(mat)) dims.push(mat);
    if (mat.name === "krom") {
      o.material = chrome;
      return;
    }
    if (mat.name === "lampu") {
      const box = new Box3().setFromObject(o);
      if (box.max.x > lamp.x - 0.4) lamp = box.getCenter(new Vector3()).setX(box.max.x);
    }
  });
  const named = new Map<string, Object3D>();
  for (const node of [...vario.children]) named.set(node.name, node);
  const rider = named.get("pengendara");
  if (rider) rider.visible = false;
  // The needle turns about the dial's own axis, which leans back towards the rider.
  const needle = named.get("jarum");
  const dial = new Object3D();
  dial.name = "putar";
  if (needle) {
    const pivot = new Object3D();
    pivot.name = "jarum";
    pivot.position.copy(needle.position);
    pivot.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(-0.7, 0.714, 0).normalize());
    vario.add(pivot);
    // A layer of its own to turn in, so that the turn is about the dial's axis and not the needle's.
    pivot.add(dial);
    pivot.updateMatrixWorld(true);
    dial.attach(needle);
    needle.name = "jarum-besi";
    named.set("jarum", needle);
  }

  const beamCone = new Mesh(
    new ConeGeometry(1, 1, 28, 1, true).translate(0, -0.5, 0).rotateZ(Math.PI / 2),
    new ShaderMaterial({
      uniforms: shared,
      vertexShader: /* glsl */ `varying vec3 vL; varying vec3 vN2; varying vec3 vV; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.); vV = normalize(cameraPosition - w.xyz); vN2 = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `varying vec3 vL; varying vec3 vN2; varying vec3 vV; ${HAZE} void main() { float a = pow(1. - clamp(vL.x, 0., 1.), 2.2) * pow(abs(dot(normalize(vN2), vV)), 1.6); gl_FragColor = vec4(vec3(1., .8, .55), a * beam * .16 * (1. - dim)); }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: 2,
    }),
  );
  beamCone.position.copy(lamp);
  beamCone.scale.set(9, 1.9, 1.9);
  world3.add(beamCone);
  const flare = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms: shared,
      vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv - .5; vec4 v = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.); v.xy += position.xy * 1.5; v.z += .12; gl_Position = projectionMatrix * v; }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; ${HAZE} void main() { float r = length(vUv) * 2.; float a = exp(-r * r * 26.) * 1.5 + exp(-r * 5.) * .35 + exp(-abs(vUv.y) * 90.) * exp(-abs(vUv.x) * 7.) * .7; gl_FragColor = vec4(vec3(1., .86, .64), a * smoothstep(1., .55, r) * beam * (1. - dim)); }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  flare.position.copy(lamp);
  world3.add(flare);

  // What the paint and chrome mirror: the hour's sky, and lamps that draw long highlights.
  const room = new Scene();
  const roomSky = createSky(room);
  const bar = (x: number, y: number, z: number, w: number, h: number, heat: number) => {
    const m = new Mesh(new BoxGeometry(w, h, w), new MeshBasicMaterial({ color: 0xffffff }));
    (m.material as MeshBasicMaterial).color.setRGB(heat, heat * 0.86, heat * 0.7);
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  bar(3, 4, 6, 5, 0.5, 5);
  bar(-6, 3, 3, 0.6, 4, 4);
  bar(5, 2.5, -5, 0.5, 4, 5);
  const floor = new Mesh(new PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0x14161c }));
  floor.position.y = -1;
  room.add(floor);
  const bake = new PMREMGenerator(renderer);
  let baked = -9;
  let env: WebGLRenderTarget | null = null;
  const surroundings = () => {
    if (Math.abs(air.hour.value - baked) < 0.07) return;
    baked = air.hour.value;
    roomSky.update();
    const next = bake.fromScene(room, 0.03, 0.1, 100);
    env?.dispose();
    env = next;
    scene.environment = next.texture;
  };

  // ── The letters behind the bike ──
  const tall = size.wide ? 2.4 : 2.05;
  const type = [..."DDC"].map((letter, i) => {
    const { texture, aspect } = word(letter, size.wide ? "normal" : "extra-expanded");
    const wide = tall * aspect;
    const mesh = new Mesh(
      new PlaneGeometry(wide, tall).translate(0, tall / 2, 0),
      new ShaderMaterial({
        uniforms: { ...shared, word: { value: texture } },
        vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `uniform sampler2D word; varying vec2 vUv; varying vec3 vAt; ${HAZE} void main() { float a = texture2D(word, vUv).a; if (a < .02) discard; vec3 col = mix(vec3(1., .50, .02), vec3(1., .96, .88), smoothstep(-.1, .8, vUv.y)) * .86; gl_FragColor = vec4(mix(haze(col, vAt), col, .8) * (1. - dim), a); \n#include <colorspace_fragment>\n }`,
        transparent: true,
        side: 2,
      }),
    );
    mesh.name = `huruf-${i}`;
    mesh.renderOrder = -1;
    world3.add(mesh);
    return { mesh, wide };
  });
  // They stand across the view of the opening shot.
  const LEAN = 0.42;
  if (size.wide) {
    const gap = 0.16;
    const sum = type.reduce((n, l) => n + l.wide + gap, -gap);
    let x = -sum / 2;
    for (const { mesh, wide } of type) {
      const along = x + wide / 2;
      mesh.position.set(along * Math.cos(LEAN) - 1.45, 0, -3.0 - along * Math.sin(LEAN));
      mesh.rotation.y = LEAN;
      x += wide + gap;
    }
  } else
    type.forEach(({ mesh }, i) => {
      mesh.position.set(-0.9, (2 - i) * tall * 0.93 + 0.05, -2.6);
      mesh.rotation.y = LEAN;
    });

  // ── Where the camera stands ──
  const hero = score.parts[0]!;
  const parts = score.parts[1]!;
  const runs = score.parts.filter((p): p is RunPart => p.kind === "run" && p.mode === "road");
  const match = score.parts.flatMap((p) => (p.kind === "run" && p.mode === "sheet" ? p.beats : [])).find((b) => b.shot.url.includes(MATCH.key));

  /** Looking at the bike from its right so that both axles lie where they are in the photo. */
  const matched = (): View => {
    const r = sheetRect(MATCH.width / MATCH.height, size.width / size.height, 0.4 / ((match ? match.until - match.at : 1) + 0.8));
    const fov = 22;
    const share = ((MATCH.front[0] - MATCH.rear[0]) / MATCH.height) * r.height;
    const high = WHEELBASE / share;
    const distance = high / 2 / Math.tan((fov * Math.PI) / 360);
    const sx = r.left + (r.width * (MATCH.front[0] + MATCH.rear[0])) / 2 / MATCH.width;
    const sy = r.top + (r.height * (MATCH.front[1] + MATCH.rear[1])) / 2 / MATCH.height;
    const x = -(sx - 0.5) * high * (size.width / size.height);
    const y = 0.25 - (0.5 - sy) * high;
    return { x, y, z: distance, lx: x, ly: y, lz: 0, fov };
  };
  const opening = (t: number): View => {
    const p = smooth(0, hero.to, t);
    const a = size.wide ? 0.42 + 0.1 * p : 0.42;
    const d = size.wide ? lerp(6.6, 5.9, p) : lerp(10.2, 9.0, p);
    const ly = size.wide ? lerp(0.66, 0.72, p) : lerp(1.3, 1.2, p);
    return { x: Math.sin(a) * d - 0.1, y: lerp(0.62, 0.95, p), z: Math.cos(a) * d - 0.6, lx: size.wide ? -0.25 : 0.0, ly, lz: 0, fov: size.wide ? 36 : 50 };
  };
  const workshop = (t: number): View => {
    const p = clamp01((t - parts.from) / (parts.to - parts.from));
    const a = lerp(0.52, -0.5, smooth(0.05, 0.95, p));
    const d = size.wide ? 5.1 : 8.8;
    const aside = size.wide ? -0.66 : 0;
    return { x: Math.sin(a) * d + aside, y: lerp(1.35, 1.75, p), z: Math.cos(a) * d, lx: aside, ly: size.wide ? 1.08 : 0.95, lz: 0, fov: size.wide ? 40 : 46 };
  };

  // ── Riding past the photos ──
  const board = (i: number) => (i % 2 === 0 ? 1 : -1);
  /** Metres ridden within a run: slow past a photo, quick between two. */
  const travelIn = (run: RunPart, t: number) => {
    const goal = (i: number) => i * STEP + 34 - AWAY;
    const b = run.beats;
    if (t <= b[0]!.at) {
      const u = clamp01((t - run.from + 0.55) / (b[0]!.at - run.from + 0.55));
      return goal(0) - 30 * (1 - u) ** 2.2;
    }
    for (let i = 0; i < b.length; i++) {
      const beat = b[i]!;
      if (t <= beat.until) return goal(i) + 0.7 * clamp01((t - beat.at) / (beat.until - beat.at));
      const next = b[i + 1];
      if (next && t < next.at) {
        const u = smooth(beat.until, next.at, t);
        return lerp(goal(i) + 0.7, goal(i + 1), u);
      }
    }
    const last = b.at(-1)!;
    return goal(b.length - 1) + 0.7 + 34 * clamp01((t - last.until) / (run.to + 0.55 - last.until)) ** 1.7;
  };
  const runAt = (t: number): RunPart | null => runs.find((r) => t > r.from - 0.7 && t < r.to + 0.7) ?? null;
  const cockpit = (run: RunPart, t: number): View => {
    // The head turns to the photo it passes and back to the road.
    let look = 0;
    run.beats.forEach((b, i) => (look += board(i) * hold(b.at - 0.36, b.at + 0.04, b.until - 0.04, b.until + 0.24, t)));
    const s = Math.abs(look);
    const yaw = look * (size.wide ? 0.27 : 0.57);
    const dip = Math.sin(travelIn(run, t) * 0.9) * 0.008;
    return {
      x: -0.62,
      y: 1.5 + dip,
      z: 0,
      lx: -0.62 + Math.cos(yaw) * 6,
      ly: 1.5 + dip + lerp(-0.62, size.wide ? 0.42 : 0.05, s),
      lz: Math.sin(yaw) * 6,
      fov: size.wide ? 54 : 74,
    };
  };
  const viewAt = (t: number): View => {
    const run = runAt(t);
    if (run) return cockpit(run, t);
    if (t < hero.to) return opening(t);
    const still = matched();
    const go = blend(opening(hero.to), workshop(t), smooth(hero.to, hero.to + 0.9, t));
    return blend(go, still, smooth(parts.to - 0.8, parts.to + 0.5, t));
  };

  const target = new Vector3();
  setters(camera, {
    lx: (v) => (target.x = v),
    ly: (v) => (target.y = v),
    lz: (v) => (target.z = v),
    fov: (v) => {
      camera.fov = v;
      camera.updateProjectionMatrix();
    },
  });
  camera.name = "road-lens";
  const lens = engine.element(camera, { x: 0, y: 1, z: 6, lx: 0, ly: 1, lz: 0, fov: 40 });
  lens.run((t) => ({ ...viewAt(t) }), {}, { time: ride });

  // The pointer leans the opening view a little, on its own lane.
  const tiltX = engine.value(0);
  const tiltY = engine.value(0);
  if (!size.phone && !stage.calm) {
    addEventListener("pointermove", (e) => (tiltX.set(e.clientX / innerWidth - 0.5), tiltY.set(e.clientY / innerHeight - 0.5)), { passive: true });
    const soft = { stiffness: 40, damping: 13 };
    lens.run((n) => ({ x: n * 0.5, z: n * -0.16 }), {}, { lane: "tilt-x", time: engine.smooth(tiltX, soft) });
    lens.run((n) => ({ y: n * -0.22 }), {}, { lane: "tilt-y", time: engine.smooth(tiltY, soft) });
  }

  // ── The parts ──
  // Where each part turns, and its middle as seen from there, before the engine moves anything.
  const rests = new Map<string, { at: Vector3; middle: Vector3 }>();
  for (const [name, node] of named) {
    const at = node.getWorldPosition(new Vector3());
    rests.set(name, { at, middle: new Box3().setFromObject(node).getCenter(new Vector3()).sub(at) });
  }
  const apart = (t: number, late: number) => {
    const open = smooth(parts.from + 0.55 + late * 1.6, parts.from + 1.35 + late * 1.6, t);
    const shut = smooth(parts.to - 1.15 - late * 1.2, parts.to - 0.45 - late * 1.2, t);
    // A little past its place on the way out, and pressed home on the way back.
    const over = open + 0.09 * Math.sin(open * Math.PI) * open;
    return over * (1 - shut) - 0.035 * Math.sin(shut * Math.PI) * shut;
  };
  const movers = new Map<string, Mover>();
  for (const [name, node] of named) {
    const to = APART[name];
    if (!to) continue;
    const [bx, by, bz] = to.by;
    const [rx, ry, rz] = to.turn ?? [0, 0, 0];
    const wheel = name.startsWith("roda");
    const host = name === "jarum" ? dial.parent! : node;
    const el = engine.element(host, { x: 0, y: 0, z: 0, rotateX: 0, rotateY: 0, rotate: 0 });
    el.run(
      (t) => {
        const n = apart(t, to.late ?? 0);
        const run = runAt(t);
        const roll = wheel ? -((run ? travelIn(run, t) : (t - 1) * 1.6) / 0.25) * (180 / Math.PI) : 0;
        // Narrow screens keep the parts closer in.
        const k = size.wide ? 1 : 0.8;
        return { x: bx * n * k, y: by * n, z: bz * n * k, rotateX: rx * n, rotateY: ry * n, rotate: rz * n + roll };
      },
      {},
      { time: ride },
    );
    if (!wheel && name !== "jarum") {
      // Weightless while apart: each part bobs on its own, and only then.
      const phase = name.length * 1.7 + bx * 9;
      const open = engine.value(0);
      engine.watch(ride, (t) => open.set(clamp01(apart(t, to.late ?? 0))));
      el.lane("float", { mode: "add", weight: open });
      el.run((ms) => ({ y: Math.sin(ms / 900 + phase) * 0.022, rotateX: Math.sin(ms / 1300 + phase) * 2.2 }), {}, { lane: "float", time: stage.ambient });
    }
    movers.set(name, el);
  }
  if (needle) {
    // The needle shows how fast you scroll.
    const pace = engine.value(0);
    engine.watch(ride, () => pace.set(Math.min(1, Math.abs(ride.speed) / 2.6)));
    const swing = engine.element(dial, { rotate: 210 });
    // 0 to 120 km/h is 210 degrees of the dial, clockwise; the model's needle points at 120.
    swing.run((n) => ({ rotate: 210 * (1 - Math.min(1.08, Math.max(-0.02, n))) }), {}, { time: stage.calm ? pace : engine.smooth(pace, { stiffness: 60, damping: 9 }) });
  }

  type.forEach(({ mesh }, i) => {
    const el = engine.element(mesh, { y: 0, opacity: 1 });
    const from = hero.to * 0.62 + i * 0.12;
    el.run((t) => ({ y: -smooth(from, from + 1.0, t) * (tall * (size.wide ? 1.05 : 3.2)), opacity: 1 }), {}, { time: ride });
    el.run((ms) => ({ y: -tall * 1.05 * (1 - smooth(0, 1, (ms - 150 - i * 130) / 1300)) }), {}, { lane: "entry" });
  });

  // Light, wet and distance, as one pose.
  const mood = engine.element(
    setters(new Object3D(), {
      dim: (v) => (u.dim.value = v),
      beam: (v) => (u.beam.value = v),
      wet: (v) => (ground.uniforms["wet"]!.value = v),
      lift: (v) => (u.travel.value = v),
      glow: (v) => (ground.uniforms["rain"]!.value = v),
    }),
    { dim: 0, beam: 1, wet: 1, lift: 0, glow: 1 },
  );
  const firstRun = score.parts.find((p) => p.kind === "run");
  mood.run(
    (t) => {
      const run = runAt(t);
      if (run) return { dim: 0, beam: run.hour > 0.8 ? 0.9 : 0, wet: run.hour > 0.8 ? 0.85 : run.place === "forest" ? 0.1 : 0.2, lift: travelIn(run, t), glow: 0 };
      const under = firstRun && firstRun.kind === "run" && firstRun.mode !== "sheet" ? 0.8 * hold(firstRun.from, firstRun.beats[0]!.at, firstRun.beats.at(-1)!.until, firstRun.to, t) : 0;
      return { dim: under, beam: 1 - 0.75 * hold(parts.from + 0.3, parts.from + 1, parts.to - 0.6, parts.to - 0.35, t), wet: lerp(1, 0.75, smooth(hero.to, parts.from + 1, t)), lift: 0, glow: 1 - smooth(hero.to - 0.3, hero.to + 0.8, t) };
    },
    {},
    { time: ride },
  );

  // ── Billboards ──
  const steel = new MeshStandardMaterial({ color: 0x5b6068, metalness: 0.7, roughness: 0.45 });
  const frame = new MeshStandardMaterial({ color: 0xf2efe6, metalness: 0.1, roughness: 0.6 });
  const signs = runs.flatMap((run) =>
    run.beats.map((beat: Beat, i) => {
      const wide = beat.shot.aspect > 1 ? 5.0 : 3.15;
      const high = wide / beat.shot.aspect;
      const g = new Group();
      const y = Math.max(0.75, 2.75 - high / 2);
      const post = new BoxGeometry(0.13, y + high * 0.9, 0.13);
      for (const s of [-0.34, 0.34]) {
        const p = new Mesh(post, steel);
        p.position.set(s * wide, (y + high * 0.9) / 2, -0.14);
        g.add(p);
      }
      const back = new Mesh(new BoxGeometry(wide + 0.2, high + 0.2, 0.1), frame);
      back.position.set(0, y + high / 2, -0.06);
      const map: IUniform<Texture | null> = { value: null };
      const heat = { value: 0.6 };
      const there = { value: 0 };
      const print = new Mesh(
        new PlaneGeometry(wide, high),
        new ShaderMaterial({
          uniforms: { ...shared, map, heat, there },
          vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
          fragmentShader: /* glsl */ `uniform sampler2D map; uniform float heat, there; varying vec2 vUv; varying vec3 vAt; ${HAZE} void main() { vec3 c = mix(deep, texture2D(map, vUv).rgb, there); gl_FragColor = vec4(haze(c * heat, vAt), 1.); \n#include <colorspace_fragment>\n }`,
        }),
      );
      print.position.set(0, y + high / 2, 0.0);
      g.add(back, print);
      const s = board(i);
      g.position.set(0, 0, s * 4.35);
      // Turned to face the rider as the bike comes level with the reading distance.
      g.rotation.y = -Math.PI / 2 - s * 0.42;
      g.name = `baliho-${beat.shot.id}`;
      world3.add(g);
      photos.hold(beat.shot, beat.at, beat.until, (t) => ((map.value = t), (there.value = t ? 1 : 0)));
      const el = engine.element(setters(g, { glow: (v) => (heat.value = v), show: (v) => (g.visible = v > 0) }), { x: 0, y: 0, glow: 0.6, show: 0 });
      el.run(
        (t) => {
          const on = t > run.from - 0.7 && t < run.to + 0.7;
          const x = i * STEP + 34 - (on ? travelIn(run, t) : 0);
          return { x, y: 0, glow: 0.5 + 0.5 * hold(beat.at - 0.5, beat.at - 0.1, beat.until + 0.05, beat.until + 0.4, t), show: on && x > -8 && x < 95 ? 1 : 0 };
        },
        {},
        { time: ride },
      );
      return { shot: beat.shot, stand: g, print, wide, high };
    }),
  );

  // ── Drawing ──
  const mirror = new WebGLRenderTarget(16, 16, { type: HalfFloatType, samples: 0 });
  ground.uniforms["mirror"]!.value = mirror.texture;
  stage.onResize(() => {
    camera.aspect = size.width / size.height;
    camera.updateProjectionMatrix();
    const k = size.phone ? 0.4 : 0.55;
    mirror.setSize(Math.round(size.width * k), Math.round(size.height * k));
    renderer.getDrawingBufferSize(ground.uniforms["res"]!.value as never);
  });

  const ray = new Raycaster();
  const pointer = new Vector2();
  const eye = new PerspectiveCamera();
  const local = new Vector3();
  const turned = new Euler();
  const DEG = Math.PI / 180;
  let place = "";
  let seat = true;
  return {
    scene,
    lens,
    parts: movers,
    spot(part, pose, cam, box) {
      eye.position.set(cam["x"]!, cam["y"]!, cam["z"]!);
      eye.lookAt(cam["lx"]!, cam["ly"]!, cam["lz"]!);
      eye.fov = cam["fov"]!;
      eye.aspect = box["width"]! / box["height"]!;
      const { at: rest, middle } = rests.get(part)!;
      turned.set(pose["rotateX"]! * DEG, pose["rotateY"]! * DEG, pose["rotate"]! * DEG, "ZXY");
      local.copy(middle).applyEuler(turned).add(rest);
      local.set(local.x + pose["x"]!, local.y + pose["y"]!, local.z + pose["z"]!);
      const s = project3d(local, lensOf(eye), { width: box["width"]!, height: box["height"]! });
      return { x: s.x, y: s.y };
    },
    hit(x, y) {
      pointer.set((x / size.width) * 2 - 1, 1 - (y / size.height) * 2);
      ray.setFromCamera(pointer, camera);
      const up = signs.filter((s) => s.stand.visible);
      const first = ray.intersectObjects(up.map((s) => s.print), false)[0];
      return up.find((s) => s.print === first?.object)?.shot ?? null;
    },
    board(shot) {
      const sign = signs.find((s) => s.shot === shot);
      if (!sign?.stand.visible) return null;
      const at = [-0.5, 0.5].flatMap((u) => [-0.5, 0.5].map((v) => sign.print.localToWorld(new Vector3(u * sign.wide, v * sign.high, 0)).project(camera)));
      if (at.some((p) => p.z > 1)) return null;
      const xs = at.map((p) => (p.x / 2 + 0.5) * size.width);
      const ys = at.map((p) => (0.5 - p.y / 2) * size.height);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    },
    warm: () => (surroundings(), renderer.compileAsync(scene, camera)),
    draw() {
      const t = ride.current;
      const run = runAt(t);
      const now = run ? run.place : "open";
      const { half2, rough, street2 } = ground.uniforms as Record<string, IUniform<number>>;
      const key = `${now}${run ? "" : "-still"}`;
      if (key !== place) {
        place = key;
        verge.show(run ? now : "open", run === null);
        half2!.value = now === "forest" ? 1.55 : 3.4;
        rough!.value = now === "forest" ? 1 : 0;
        shared["canopy"]!.value = now === "forest" && run ? 1 : 0;
        street2!.value = now === "city" ? 1 : 0;
      }
      // In the saddle the bags, the helmet and the seat are behind you.
      const riding = run !== null;
      if (riding === seat) {
        seat = !riding;
        for (const n of ["helm", "tas", "jok", "bodi", "ekor", "spakbor"]) named.get(n)!.visible = seat;
      }
      for (const { mesh } of type) if (riding) mesh.visible = false; else mesh.visible = t < hero.to * 0.62 + 1.4;
      sky.update();
      surroundings();
      scene.environmentIntensity = (0.55 + 0.35 * air.power.value) * (1 - u.dim.value * 0.93);
      sky.sun.intensity *= 1 - u.dim.value * 0.95;
      camera.lookAt(target);
      camera.updateMatrixWorld();
      if ((ground.uniforms["wet"]!.value as number) > 0.03) {
        renderer.getDrawingBufferSize(ground.uniforms["res"]!.value as never);
        ground.mesh.visible = false;
        world3.scale.y = -1;
        sky.mirror(true);
        renderer.setRenderTarget(mirror);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        sky.mirror(false);
        world3.scale.y = 1;
        ground.mesh.visible = true;
      }
      renderer.render(scene, camera);
    },
  };
}
