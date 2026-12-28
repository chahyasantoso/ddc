/** The ride's photos as real cards: each has a thickness, bends like paper and catches light. One unit is one CSS px.
 *
 *  All photos share one small sheet of pictures, so none is ever blank. The few that are large on the screen get a sharp picture
 *  of their own, and give it back when others need the room. */
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  type Object3D,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Texture,
  Vector3,
  Vector4,
  type WebGLRenderer,
} from "three";
import { assertNever } from "../lib/assertNever";
import type { Glimpse } from "./pictures";

/** How many sharp pictures may be on their way at once. */
const AT_ONCE = 4;
const CELL = { w: 160, h: 214, across: 8 };
/** The white edge round a photo, and how thick the card is, as shares of its width. */
export const EDGE = 11 / 260;
const THICK = 0.022;

const BEND = /* glsl */ `
  uniform float uBend, uAxis, uTall;
  /** Rolls the card over a cylinder. uBend is the angle it goes round, uAxis turns the cylinder. */
  vec3 bent(vec2 at, float up, inout vec3 n) {
    float c = cos(uAxis), s = sin(uAxis);
    vec2 q = vec2(c * at.x + s * at.y, -s * at.x + c * at.y), m = vec2(c * n.x + s * n.y, -s * n.x + c * n.y);
    float a = q.x * uBend, flat_ = step(abs(uBend), 0.001), k = mix(uBend, 1.0, flat_);
    vec3 out_ = vec3(sin(a), 0.0, cos(a)), along = vec3(cos(a), 0.0, -sin(a));
    vec3 r = vec3(mix(sin(a) / k, q.x, flat_), q.y, mix((cos(a) - 1.0) / k, 0.0, flat_)) + out_ * up;
    n = along * m.x + vec3(0.0, m.y, 0.0) + out_ * n.z;
    n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
    return vec3(c * r.x - s * r.y, s * r.x + c * r.y, r.z);
  }`;

const cardMaterial = () =>
  new ShaderMaterial({
    // Which card lies over which is settled by their order. Only one that `stands` hides what is behind it by its depth.
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uMap: { value: null },
      uRect: { value: new Vector4(0, 0, 1, 1) },
      uBend: { value: 0 },
      uAxis: { value: 0 },
      uTall: { value: 1.305 },
      uSun: { value: new Vector3(-0.42, 0.62, 1).normalize() },
      uBoth: { value: 0 },
      uPaper: { value: new Color("#fffaf0") },
    },
    vertexShader: `${BEND}
    varying vec2 vUv; varying vec3 vN, vP; varying float vFace;
    void main() {
      vec3 n = normal;
      vec3 p = bent(vec2(position.x, position.y * uTall), position.z * ${THICK}, n);
      vUv = uv; vFace = normal.z;
      vec4 at = modelViewMatrix * vec4(p, 1.0);
      vP = at.xyz; vN = normalMatrix * n;
      gl_Position = projectionMatrix * at;
    }`,
    fragmentShader: /* glsl */ `
    uniform sampler2D uMap; uniform vec4 uRect; uniform float uTall, uBend, uBoth; uniform vec3 uSun, uPaper;
    varying vec2 vUv; varying vec3 vN, vP; varying float vFace;
    void main() {
      vec3 n = normalize(vN), v = normalize(-vP);
      vec3 color = uPaper * (abs(vFace) < 0.5 ? 0.72 : vFace < 0.0 ? 0.93 : 1.0);
      if (vFace > 0.5 || (uBoth > 0.5 && vFace < -0.5)) {
        vec2 edge = vec2(${EDGE.toFixed(5)}, ${EDGE.toFixed(5)} / uTall), u = (vUv - edge) / (1.0 - 2.0 * edge);
        vec2 soft = fwidth(u), in_ = smoothstep(-soft, soft, u) * smoothstep(-soft, soft, 1.0 - u);
        vec2 at = clamp(u, 0.004, 0.996);
        color = mix(color, texture2D(uMap, uRect.xy + vec2(at.x, 1.0 - at.y) * uRect.zw).rgb, in_.x * in_.y);
      }
      // A card that lies flat to the viewer shows the photo as it is. Only what turns away or towards the light differs.
      float light = clamp(1.0 + (dot(n, uSun) - uSun.z) * 0.95, 0.38, 1.1);
      float shine = pow(max(dot(n, normalize(uSun + v)), 0.0), 90.0) * 0.13 * smoothstep(0.05, 0.5, abs(uBend)) * step(0.5, vFace);
      gl_FragColor = vec4(color * light + shine, 1.0);
      #include <colorspace_fragment>
    }`,
  });

const shadowMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { uBend: { value: 0 }, uAxis: { value: 0 }, uTall: { value: 1.305 }, uDark: { value: 0.3 } },
    vertexShader: `${BEND}
    varying vec2 vAt;
    void main() {
      vec3 n = vec3(0.0, 0.0, 1.0);
      vAt = position.xy * vec2(1.3, uTall + 0.3);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(bent(vAt, 0.0, n) + vec3(0.02, -0.045, -0.05), 1.0);
    }`,
    fragmentShader: /* glsl */ `
    uniform float uTall, uDark; varying vec2 vAt;
    void main() {
      vec2 d = abs(vAt) - vec2(0.46, uTall * 0.5 - 0.04);
      float far = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      gl_FragColor = vec4(0.05, 0.03, 0.01, uDark * (1.0 - smoothstep(-0.06, 0.15, far)));
    }`,
  });

/** A sharp picture for one card. `seen` is the last drawing that wanted it. */
type Sharp = { seen: number } & (
  | { readonly kind: "loading" }
  | { readonly kind: "ready"; readonly map: Texture; readonly image: ImageBitmap }
  | { readonly kind: "failed" }
);
interface Options {
  renderer: WebGLRenderer;
  count: number;
  url: (i: number, width: number) => string;
  /** How wide a sharp picture is, in its own px, and how many may be held at once. */
  sharp: { width: number; most: number };
  /** Called when a picture came in and the page should be drawn again. */
  arrived: () => void;
}

const parts = (o: Object3D) => o.children as [Mesh<PlaneGeometry, ShaderMaterial>, Mesh<BoxGeometry, ShaderMaterial>];
const each = (o: Object3D, name: string, value: number) =>
  parts(o).forEach((m) => {
    m.material.uniforms[name]!.value = value;
  });
/** What a card's pose may set besides a place. `large` lets it ask for a sharp picture. */
export const CARD_KEYS = {
  bend: (o: Object3D, a: number) => each(o, "uBend", a),
  axis: (o: Object3D, a: number) => each(o, "uAxis", a),
  shown: (o: Object3D, a: number) => {
    o.visible = a > 0;
  },
  large: (o: Object3D, a: number) => {
    o.userData.large = a > 0;
  },
  /** A card that stands on its own can be seen from behind: it is printed on both sides, hides its own far half, and casts no shadow
   *  on the page. */
  stands: (o: Object3D, a: number) => {
    const { material } = parts(o)[1];
    material.uniforms.uBoth!.value = a;
    material.depthTest = material.depthWrite = o.userData.stands = a > 0;
  },
  /** Which card lies over which: the higher one. */
  level: (o: Object3D, a: number) =>
    parts(o).forEach((m, k) => {
      m.renderOrder = a * 1000 + o.userData.index * 2 + k;
    }),
};

export function photoCards({ renderer, count, url, sharp, arrived }: Options) {
  const sheet = document.createElement("canvas");
  sheet.width = CELL.w * CELL.across;
  sheet.height = CELL.h * Math.ceil(count / CELL.across);
  const c = sheet.getContext("2d")!;
  c.fillStyle = "#d9cdb4";
  c.fillRect(0, 0, sheet.width, sheet.height);
  const small = new CanvasTexture(sheet);
  Object.assign(small, {
    colorSpace: SRGBColorSpace,
    flipY: false,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    anisotropy: 4,
  });

  const box = new BoxGeometry(1, 1, 1, 10, 10, 1),
    plane = new PlaneGeometry(1, 1, 10, 10);
  /** Width over height of each photo. */
  const shape: number[] = Array.from({ length: count }, () => 0.75);
  const cell = (i: number) => ({ x: (i % CELL.across) * CELL.w, y: Math.floor(i / CELL.across) * CELL.h });

  const cards = Array.from({ length: count }, (_, i) => {
    const all = new Group(),
      dark = new Mesh(plane, shadowMaterial()),
      card = new Mesh(box, cardMaterial());
    all.name = `photo-${i}`;
    all.userData.index = i;
    all.add(dark, card);
    all.visible = false;
    [dark, card].forEach((m) => {
      m.frustumCulled = false;
    });
    CARD_KEYS.level(all, 0);
    return all;
  });
  const showSmall = (i: number) => {
    const u = parts(cards[i]!)[1].material.uniforms,
      q = cell(i),
      wide = shape[i]! > 1;
    u.uMap!.value = small;
    u.uRect!.value.set(
      (q.x + 0.5) / sheet.width,
      (q.y + 0.5) / sheet.height,
      (CELL.w - 1) / sheet.width,
      (wide ? CELL.w * 0.75 - 1 : CELL.h - 1) / sheet.height,
    );
    each(cards[i]!, "uTall", 2 * EDGE + (1 - 2 * EDGE) * (wide ? 0.75 : 4 / 3));
  };
  cards.forEach((_, i) => showSmall(i));

  const picture = async (i: number, width: number) => {
    const answer = await fetch(url(i, width), { headers: { Accept: "image/webp,*/*" } });
    if (!answer.ok) throw new Error(`Photo ${i}: ${answer.status}`);
    return createImageBitmap(await answer.blob());
  };
  let waiting = 0;
  const redraw = () => {
    waiting = 0;
    small.needsUpdate = true;
    arrived();
  };
  /** Fills the shared sheet. The whole sheet goes to the graphics memory at once, so pictures that come together go together. */
  const fill = async (order: number[]) => {
    const queue = [...order];
    await Promise.all(
      Array.from({ length: 4 }, async () => {
        for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
          const p = await picture(i, CELL.w * 1.35).catch(() => undefined);
          if (!p) continue;
          shape[i] = p.width / p.height;
          const q = cell(i),
            w = CELL.w,
            h = shape[i]! > 1 ? CELL.w * 0.75 : CELL.h,
            k = Math.max(w / p.width, h / p.height);
          c.drawImage(p, (p.width - w / k) / 2, (p.height - h / k) / 2, w / k, h / k, q.x, q.y, w, h);
          p.close();
          if (held.get(i)?.kind !== "ready") showSmall(i);
          waiting ||= window.setTimeout(redraw, 600);
          // Yield after each draw so decoding/blitting multiple photos does not coalesce into a long task.
          await new Promise<void>((r) => setTimeout(r, 0));
        }
      }),
    );
    if (waiting) {
      clearTimeout(waiting);
      redraw();
    }
  };

  // --- Sharp pictures ---------------------------------------------------------------------------------------------------
  const held = new Map<number, Sharp>();
  let turn = 0;
  const letGo = (i: number, s: Sharp) => {
    held.delete(i);
    switch (s.kind) {
      case "ready":
        showSmall(i);
        s.image.close();
        s.map.dispose();
        break;
      case "loading":
      case "failed":
        break;
      default:
        assertNever(s);
    }
  };
  const showSharp = (i: number, map: Texture) => {
    const u = parts(cards[i]!)[1].material.uniforms,
      ratio = shape[i]!,
      want = ratio > 1 ? 4 / 3 : 0.75;
    const w = Math.min(1, want / ratio),
      h = Math.min(1, ratio / want);
    u.uMap!.value = map;
    u.uRect!.value.set((1 - w) / 2, (1 - h) / 2, w, h);
  };
  const load = async (i: number) => {
    const image = await picture(i, sharp.width);
    const map = Object.assign(new Texture(image as never), {
      colorSpace: SRGBColorSpace,
      flipY: false,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      anisotropy: 4,
      needsUpdate: true,
    });
    shape[i] = image.width / image.height;
    renderer.initTexture(map);
    held.set(i, { kind: "ready", seen: turn, map, image });
    showSmall(i);
    showSharp(i, map);
    arrived();
  };
  /** Makes room for one more, if none that is on the page has to go for it. */
  const makeRoom = (): boolean => {
    if (held.size < sharp.most) return true;
    const [i, s] = [...held].reduce((a, b) => (b[1].seen < a[1].seen ? b : a));
    if (s.seen >= turn - 1 || s.kind === "loading") return false;
    letGo(i, s);
    return true;
  };
  const want = (i: number) => {
    const had = held.get(i);
    if (had) {
      had.seen = turn;
      return;
    }
    if ([...held.values()].filter((s) => s.kind === "loading").length >= AT_ONCE || !makeRoom()) return;
    held.set(i, { kind: "loading", seen: turn });
    load(i).catch(() => held.set(i, { kind: "failed", seen: turn }));
  };

  return {
    cards,
    shape,
    fill,
    /** The best picture of photo i that is here now. */
    glimpse(i: number): Glimpse {
      const s = held.get(i);
      if (s?.kind === "ready") return { image: s.image, x: 0, y: 0, w: s.image.width, h: s.image.height };
      return { image: sheet, ...cell(i), w: CELL.w, h: shape[i]! > 1 ? CELL.w * 0.75 : CELL.h };
    },
    /** Sees to the sharp pictures, before each frame: those that show large, then those that will soon. */
    tend(dpr: number, soon: readonly number[]) {
      turn++;
      cards.forEach((o, i) => {
        if (o.visible) {
          parts(o)[0].visible = o.scale.x > 56 && !o.userData.stands;
          if (o.scale.x * dpr > CELL.w * 1.25 && o.userData.large) want(i);
        }
      });
      soon.forEach(want);
    },
  };
}
