/** Mega mendung clouds that close over the screen while one 3D scene takes the place of the other. */
import { easeTo } from "gerak/moves";
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial } from "three";
import { clamp01 } from "../curves";
import { CLOUD } from "../glsl";
import { air } from "../palette";
import { CLOUD as HALF } from "../score";
import { setters } from "../stage";
import type { World } from "../world";
import { FULL_VERT } from "./sheet";

const FRAG = /* glsl */ `
uniform float cover, wide, time; uniform vec3 zenith, horizon, sun, deep, shore, line; uniform float lamps;
varying vec2 vUv;
${CLOUD}
void main() {
  vec2 p = (vUv - .5) * vec2(wide, 1.);
  vec3 col = vec3(0.); float a = 0.;
  // Back to front, rows of clouds slide in from both sides; the last ones are the largest.
  for (int i = 0; i < 11; i++) {
    float k = float(i), side = mod(k, 2.) * 2. - 1.;
    float late = k / 11. * .30;
    float u = smoothstep(late, late + .70, cover);
    float scale = .52 + .035 * k + wide * .16;
    vec2 at = vec2(side * mix(wide * .5 + scale * 1.6, wide * (.02 + .20 * fract(k * .37)), u), mix(.46, -.48, fract(k * .618 + .1)) - .1);
    float d = cloud((p - at) / scale, k * 3.7 + 1.) * scale;
    float aa = fwidth(d) + .0006;
    float in1 = smoothstep(0., aa * 1.5, d);
    float n = clamp(d / (scale * .34), 0., 1.) * 6.;
    float band = floor(n) / 6.;
    vec3 rim = mix(deep, zenith, .35 + .05 * mod(k, 3.));
    vec3 heart = mix(mix(vec3(1.), horizon, .28), line, lamps * .5);
    vec3 middle = mix(zenith * 1.5, shore * 1.35, .6);
    vec3 c = band < .5 ? mix(rim, middle, band * 2.) : mix(middle, heart, band * 2. - 1.);
    float w = fwidth(n);
    c = mix(c, heart, (1. - smoothstep(w * .7, w * 1.8, abs(fract(n - .5) - .5))) * .7 * step(.4, n));
    col = mix(col, c, in1); a = max(a, in1);
  }
  // Fully closed, the last gaps are filled in too.
  float shut = smoothstep(.9, 1., cover);
  col = mix(mix(deep, zenith, .4), col, a); a = max(a, shut);
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`;

export interface Clouds {
  shut(): boolean;
  warm(): Promise<unknown>;
  /** Closes the clouds, calls `then` behind them, and opens them again: for going somewhere far at once. */
  cut(then: () => void): void;
  draw(): void;
}

export function createClouds(world: World): Clouds {
  const { stage, score } = world;
  const cover = { value: 0 };
  const wide = { value: 1 };
  const { zenith, horizon, sun, deep, shore, line, lamps, time } = air;
  const quad = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({ uniforms: { cover, wide, zenith, horizon, sun, deep, shore, line, lamps, time }, vertexShader: FULL_VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false }),
  );
  quad.frustumCulled = false;
  quad.name = "clouds";
  const scene = new Scene();
  scene.add(quad);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const seams = score.swaps.filter((s) => s.clouds).map((s) => s.at);
  const el = stage.engine.element(setters(quad, { cover: (v) => ((cover.value = clamp01(v)), (quad.visible = v > 0.001)) }), { cover: 0 });
  el.run((t) => ({ cover: seams.reduce((n, at) => Math.max(n, clamp01(1.12 * (1 - Math.abs(t - at) / HALF))), 0) }), {}, { time: stage.ride });
  el.lane("cut", { mode: "add" });
  let busy = false;
  stage.onResize(() => (wide.value = stage.size.width / stage.size.height));
  return {
    shut: () => cover.value >= 0.999,
    cut(then) {
      if (stage.calm || busy) return then();
      busy = true;
      const { engine } = stage;
      const now = engine.time().current;
      el.run(easeTo, { to: { cover: 1.15 }, ms: 520 }, { lane: "cut" });
      el.run(easeTo, { to: { cover: 0 }, ms: 760 }, { lane: "cut", at: now + 700 });
      const stop = engine.cross(engine.time(), now + 560, () => {
        stop();
        busy = false;
        then();
      });
    },
    warm: () => stage.renderer.compileAsync(scene, camera),
    draw() {
      if (quad.visible) stage.renderer.render(scene, camera);
    },
  };
}
