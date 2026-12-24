/** The sky and the light of the hour, the same for every 3D scene. */
import { AmbientLight, BackSide, Color, DirectionalLight, HemisphereLight, Mesh, type Scene, ShaderMaterial, SphereGeometry } from "three";
import { HEAVEN, NOISE } from "./glsl";
import { air } from "./palette";

const VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.);
  gl_Position = p.xyww;
}`;

const FRAG = /* glsl */ `
uniform vec3 zenith, horizon, sun, sunAt, deep;
uniform float lamps, power, time, flip, dim;
varying vec3 vDir;
${NOISE}
${HEAVEN}
void main() {
  vec3 d = normalize(vDir) * vec3(1., flip, 1.);
  vec3 col = heaven(d);
  float s = max(dot(d, normalize(sunAt)), 0.);
  col += sun * (pow(s, 60.) * .5 + smoothstep(.9993, .9996, s) * 3.) * min(power, 1.2);
  // Stars, only where the sky is dark enough.
  vec2 g = d.xz / (.35 + d.y) * 46.;
  vec2 id = floor(g);
  float h = hash(id);
  vec2 o = fract(g) - .5 - (vec2(hash(id + 3.1), hash(id + 7.7)) - .5) * .7;
  float star = step(.86, h) * smoothstep(.09, .0, length(o)) * (.55 + .45 * sin(time * (1. + h * 3.) + h * 40.));
  col += star * smoothstep(.04, .4, d.y) * smoothstep(.55, 1., lamps) * vec3(.8, .88, 1.);
  // Streaks of cloud low down.
  float c = fbm(vec2(atan(d.z, d.x) * 5., d.y * 26. - time * .004));
  col = mix(col, mix(col, sun, .4), smoothstep(.52, .8, c) * smoothstep(0., .06, d.y) * (1. - smoothstep(.12, .42, d.y)) * .55);
  gl_FragColor = vec4(mix(col, deep * .22, dim), 1.);
  #include <colorspace_fragment>
}`;

export interface Sky {
  /** Takes the colours of the hour; call it before the scene is drawn. */
  update(): void;
  /** Turns sky and light upside down, for drawing what wet ground mirrors. */
  mirror(on: boolean): void;
  sun: DirectionalLight;
}

export function createSky(scene: Scene, strength = 1, dim: { value: number } = { value: 0 }): Sky {
  const { zenith, horizon, sun: tint, deep, sunAt, lamps, power, time } = air;
  const flip = { value: 1 };
  const dome = new Mesh(
    new SphereGeometry(1, 32, 20),
    new ShaderMaterial({ uniforms: { flip, dim, deep, zenith, horizon, sun: tint, sunAt, lamps, power, time }, vertexShader: VERT, fragmentShader: FRAG, side: BackSide, depthWrite: false }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  const sun = new DirectionalLight();
  const fill = new HemisphereLight();
  const base = new AmbientLight();
  scene.add(dome, sun, sun.target, fill, base);
  const ground = new Color();
  return {
    sun,
    mirror(on) {
      flip.value = on ? -1 : 1;
      sun.position.y = Math.abs(sun.position.y) * flip.value;
      fill.position.y = flip.value;
    },
    update() {
      const { x, y, z } = sunAt.value;
      sun.position.set(x, y, z).multiplyScalar(30).add(sun.target.position);
      sun.color.copy(tint.value);
      sun.intensity = 3 * power.value * strength;
      fill.color.copy(zenith.value).lerp(horizon.value, 0.45);
      fill.groundColor.copy(ground.copy(horizon.value).multiplyScalar(0.4));
      fill.intensity = 2.2 * strength;
      base.color.copy(horizon.value);
      base.intensity = 0.35 * strength;
    },
  };
}
