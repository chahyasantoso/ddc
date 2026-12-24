/** Photos over the whole screen, drawn by one shader: each one breaks through the last in nested contours. */
import { type IUniform, Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, type Texture, Vector4 } from "three";
import { clamp01, lerp, smooth } from "../curves";
import { NOISE } from "../glsl";
import { air } from "../palette";
import { type Photos, hasWater, waterMask } from "../photos";
import type { Beat, RunPart } from "../score";
import { setters } from "../stage";
import type { World } from "../world";

export const FULL_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const FRAG = /* glsl */ `
uniform sampler2D a, b, wa, wb;
uniform vec4 ra, rb;       // where the sharp photo lies on the screen: left, top, width, height
uniform vec2 px;           // the screen in px
uniform vec4 has;          // photo a there, photo b there, mask a there, mask b there
uniform float mixed, falls, time, calm;
uniform vec3 deep, line, horizon;
varying vec2 vUv;
${NOISE}

vec3 moved(sampler2D t, sampler2D w, vec2 uv, float there) {
  if (there < .5) return texture2D(t, uv).rgb;
  vec2 m = texture2D(w, uv).rg * calm;
  if (m.x + m.y < .02) return texture2D(t, uv).rgb;
  // Falling water: two copies slide down out of step and take turns, so the slide never ends.
  float p1 = fract(time * .55), p2 = fract(time * .55 + .5);
  float wob = (noise(vec2(uv.x * 60., uv.y * 9. - time * 1.2)) - .5) * .004;
  vec2 d = vec2(wob, .020) * m.x;
  vec3 c = mix(texture2D(t, uv + d * p1 - d * .5).rgb, texture2D(t, uv + d * p2 - d * .5).rgb, abs(p1 * 2. - 1.));
  // Lying water: a slow ripple.
  vec2 r = vec2(noise(vec2(uv.x * 22. + time * .4, uv.y * 90. - time * .9)) - .5, noise(vec2(uv.x * 18. - time * .3, uv.y * 120. + time * .7)) - .5);
  vec3 q = texture2D(t, uv + r * vec2(.010, .006) * m.y).rgb;
  return mix(c, q, step(m.x, m.y));
}

vec3 look(sampler2D t, sampler2D w, vec4 r, float there, vec2 p) {
  vec2 uv = (p - r.xy) / r.zw;
  uv.y = 1. - uv.y;
  vec2 inside = min(uv, 1. - uv) * r.zw * px;   // px inside each edge, negative outside
  float d = min(inside.x, inside.y);
  if (d > 40.) return moved(t, w, uv, there);
  // Past its edge the photo goes on out of focus, in steps like the contours of the land.
  float bend = (fbm(p * px / 170. + 3.) - .5) * 120.;
  float e = -(d + bend * smoothstep(40., -20., d)) / 64.;
  if (e < 0. && d > 0.) return moved(t, w, uv, there);
  float k = floor(max(e, 0.));
  float lod = log2(float(textureSize(t, 0).x)) - 5.6 + k * .3;
  vec2 soft = 1. - abs(mod(uv, 2.) - 1.);   // past the edge the photo runs back, as in a mirror
  vec2 o = .035 / vec2(1., .8);
  vec3 far = .25 * (textureLod(t, soft + o, lod).rgb + textureLod(t, soft - o, lod).rgb + textureLod(t, soft + vec2(o.x, -o.y), lod).rgb + textureLod(t, soft + vec2(-o.x, o.y), lod).rgb);
  far = mix(far, deep, clamp(.16 + k * .11, 0., .82));
  float w1 = fwidth(e);
  float ln = (1. - smoothstep(w1 * .8, w1 * 1.8, abs(fract(e + .5) - .5))) * step(-.4, e) * exp(-max(e, 0.) * .22);
  return mix(far, line, ln * .5);
}

void main() {
  vec2 p = vec2(vUv.x, 1. - vUv.y);
  float s = px.x / px.y;
  // How early each spot changes: from noise in contours, or from the top down where water falls.
  float f = mix(.18 + fbm(vec2(p.x * s, p.y) * 1.7 + 9.) * .9 + (length((p - .5) * vec2(s, 1.)) - .5) * .35, p.y * .86 + noise(vec2(p.x * s * 26., p.y * 1.6)) * .14, falls);
  float go = mixed * 1.5 - .25;
  float gap = f - go;                            // negative where the new photo already shows
  float in1 = step(gap, 0.);
  vec3 under = has.x > .5 ? look(a, wa, ra, has.z, p) : vec3(0.);
  vec3 over = has.y > .5 ? look(b, wb, rb, has.w, p) : vec3(0.);
  float alpha = mix(has.x, has.y, in1);
  vec3 col = mix(under, over, in1);
  // Contours run ahead of the edge.
  float run = gap * 26.;
  float w = fwidth(run);
  float busy = step(.001, mixed) * step(mixed, .999);
  float lines = (1. - smoothstep(w * .9, w * 2., abs(fract(run + .5) - .5))) * step(0., run) * step(run, 4.5) * busy;
  vec3 paint = run < .5 ? vec3(1., .54, .012) : line;
  float ink = lines * (1. - run / 5.5);
  col = mix(col, paint, ink);
  alpha = max(alpha, ink);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}`;

export type Rect = { left: number; top: number; width: number; height: number };

/** Where a photo lies when it fills the screen, in shares of it; `slide` 0 to 1 pans what does not fit. */
export function sheetRect(aspect: number, screen: number, slide: number): Rect {
  const fit = aspect / screen;
  if (fit >= 0.8 && fit <= 1.75) {
    // Close to the screen's own shape: cover it, drifting along whichever side is cut.
    const width = Math.max(1, fit) * 1.04;
    const height = width / fit;
    return { width, height, left: (1 - width) * lerp(0.35, 0.65, slide), top: (1 - height) * lerp(0.62, 0.38, slide) };
  }
  if (fit < 0.8) {
    // A tall photo on a wide screen: as high as the screen, right of the middle, the words on its left.
    const height = 1.0;
    const width = height * fit;
    return { width, height, left: Math.min(0.66, 0.94 - width / 2) - width / 2, top: 0 };
  }
  // A wide photo on a tall screen: the upper two thirds, moving along its whole length.
  const height = 0.64;
  const width = height * fit;
  return { width, height, left: (1 - width) * lerp(0.04, 0.96, slide), top: 0 };
}

export interface Sheet {
  /** Whether it covers the whole screen, so that what is under it need not be drawn. */
  covers(): boolean;
  /** Where a photo of its own is on the stage at a point of the score, in CSS px. */
  box(beat: Beat, t: number): { x: number; y: number; width: number; height: number };
  warm(): Promise<unknown>;
  draw(): void;
}

interface Card {
  beat: Beat;
  texture: Texture | null;
  mask: Texture | null;
}

export function createSheet(world: World, photos: Photos): Sheet {
  const { stage, score } = world;
  const { size, engine, ride } = stage;
  const runs = score.parts
    .filter((p): p is RunPart => p.kind === "run" && p.mode === "sheet")
    .map((part) => ({
      part,
      cards: part.beats.map((beat): Card => {
        const card: Card = { beat, texture: null, mask: null };
        photos.hold(beat.shot, beat.at, beat.until, (t) => (card.texture = t));
        if (hasWater(beat.shot.url)) photos.hold(waterMask(beat.shot.url), beat.at, beat.until, (t) => (card.mask = t));
        return card;
      }),
    }));

  const u = {
    a: { value: null }, b: { value: null }, wa: { value: null }, wb: { value: null },
    ra: { value: new Vector4() }, rb: { value: new Vector4() }, has: { value: new Vector4() }, px: { value: { x: 1, y: 1 } },
    mixed: { value: 0 }, falls: { value: 0 }, calm: { value: stage.calm ? 0 : 1 },
    time: air.time, deep: air.deep, line: air.line, horizon: air.horizon,
  } satisfies Record<string, IUniform>;
  const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: u, vertexShader: FULL_VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false }));
  quad.frustumCulled = false;
  quad.name = "sheet";
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  let now = 0;
  /** What is on screen at `now`: the photo that is there, the one that comes, and how far it has come. */
  const pick = (): { a: Card | null; b: Card | null; mixed: number } | null => {
    for (const { part, cards } of runs) {
      const first = cards[0]!.beat;
      const last = cards.at(-1)!.beat;
      if (now <= first.at - 0.5 || now >= last.until + 0.5) continue;
      if (now < first.at) return { a: null, b: cards[0]!, mixed: smooth(first.at - 0.5, first.at, now) };
      for (let i = 0; i < cards.length; i++) {
        if (now <= cards[i]!.beat.until) return { a: cards[i]!, b: null, mixed: 0 };
        const next = cards[i + 1];
        if (next && now < next.beat.at) return { a: cards[i]!, b: next, mixed: smooth(cards[i]!.beat.until, next.beat.at, now) };
      }
      void part;
      return { a: cards.at(-1)!, b: null, mixed: smooth(last.until, last.until + 0.5, now) };
    }
    return null;
  };
  const rectOf = ({ at, until, shot }: Beat, t: number) => sheetRect(shot.aspect, size.width / size.height, clamp01((t - at + 0.4) / (until - at + 0.8)));
  const put = (card: Card | null, tex: IUniform, mask: IUniform, rect: { value: Vector4 }) => {
    tex.value = card?.texture ?? null;
    mask.value = card?.mask ?? null;
    if (!card) return;
    const r = rectOf(card.beat, now);
    rect.value.set(r.left, r.top, r.width, r.height);
  };

  const el = engine.element(setters(quad, { from: (t) => (now = t) }), { from: 0 });
  el.run((t) => ({ from: t }), {}, { time: ride });

  let full = false;
  const update = () => {
    const on = pick();
    quad.visible = on !== null;
    full = on !== null && on.mixed === 0 && on.a?.texture != null;
    if (!on) return;
    put(on.a, u.a, u.wa, u.ra);
    put(on.b, u.b, u.wb, u.rb);
    u.has.value.set(on.a?.texture ? 1 : 0, on.b?.texture ? 1 : 0, on.a?.mask ? 1 : 0, on.b?.mask ? 1 : 0);
    u.mixed.value = on.mixed;
    u.falls.value = (on.b ?? on.a)!.mask ? 1 : 0;
    u.px.value = { x: size.width, y: size.height };
  };
  return {
    covers: () => (update(), full),
    box(beat, t) {
      const r = rectOf(beat, t);
      return { x: r.left * size.width, y: r.top * size.height, width: r.width * size.width, height: r.height * size.height };
    },
    warm: () => stage.renderer.compileAsync(scene, camera),
    draw() {
      if (quad.visible) stage.renderer.render(scene, camera);
    },
  };
}
