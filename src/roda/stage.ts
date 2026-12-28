/** The Three.js stage over the paper: one world unit is one CSS px at z = 0. */
import {
  CanvasTexture,
  DataTexture,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Group,
  HemisphereLight,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  WebGLRenderer,
} from "three";
import { eyeDistance, VIEW } from "./curves";

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW, 1, 50, 20000);
  // Two-light rig keeps shader light loops minimal while preserving contrast on Stage 1.
  const sun = new DirectionalLight(0xfff2dc, 2.4);
  sun.position.set(-0.5, 0.9, 1.1);
  scene.add(sun, new HemisphereLight(0xfff7ea, 0x383b44, 1.0));

  let envReady = false;
  /** Lazily attaches a lightweight procedural 64x32 studio environment map so Stage 1 avoids PMREM cost. */
  const enableEnv = () => {
    if (envReady) return;
    envReady = true;
    const width = 64,
      height = 32;
    const data = new Uint8Array(width * height * 4);
    const keyLen = Math.hypot(-0.5, 0.9, 1.1);
    const rimLen = Math.hypot(0.75, -0.35, 0.7);
    for (let y = 0; y < height; y++) {
      const v = (y + 0.5) / height;
      const lat = (v - 0.5) * Math.PI;
      const dy = Math.sin(lat);
      const ring = Math.cos(lat);
      for (let x = 0; x < width; x++) {
        const u = (x + 0.5) / width;
        const lon = (u - 0.5) * Math.PI * 2;
        const dx = ring * Math.cos(lon);
        const dz = ring * Math.sin(lon);
        // Subtle dark ground bounce below the horizon, soft studio dome above.
        const sky = Math.max(0, dy);
        const ground = Math.max(0, -dy);
        let r = 0.16 + 0.24 * sky - 0.08 * ground;
        let g = 0.16 + 0.24 * sky - 0.08 * ground;
        let b = 0.18 + 0.25 * sky - 0.09 * ground;
        // Soft overhead bright studio strip.
        const strip = Math.exp(-(((dy - 0.82) / 0.24) ** 2)) * (0.45 + 0.55 * Math.max(0, dz));
        r += strip * 0.68;
        g += strip * 0.66;
        b += strip * 0.62;
        // Warm key highlight aligned with the key light.
        const key = Math.max(0, (dx * -0.5 + dy * 0.9 + dz * 1.1) / keyLen) ** 6;
        r += key * 0.72;
        g += key * 0.64;
        b += key * 0.52;
        // Cool fill bounce aligned with the rim light.
        const fill = Math.max(0, (dx * 0.75 + dy * -0.35 + dz * 0.7) / rimLen) ** 4;
        r += fill * 0.14;
        g += fill * 0.18;
        b += fill * 0.24;
        const i = (y * width + x) * 4;
        data[i] = Math.min(255, Math.round(r * 255));
        data[i + 1] = Math.min(255, Math.round(g * 255));
        data[i + 2] = Math.min(255, Math.round(b * 255));
        data[i + 3] = 255;
      }
    }
    const envTex = new DataTexture(data, width, height);
    envTex.mapping = EquirectangularReflectionMapping;
    envTex.colorSpace = SRGBColorSpace;
    envTex.magFilter = envTex.minFilter = LinearFilter;
    envTex.needsUpdate = true;
    scene.environment = envTex;
    scene.environmentIntensity = 0.55;
  };

  const loader = new TextureLoader().setCrossOrigin("anonymous");
  // Three layers, each over the one before: what lies behind the wheel, the wheel and the dishes, and what flies in front.
  const behind = new Scene(),
    front = new Scene();
  renderer.autoClear = false;
  let before = () => {};
  let paused = false;
  const render = () => {
    if (paused) return;
    before();
    renderer.clear();
    for (const layer of [behind, scene, front]) {
      if (!layer.children.some((o) => o.visible)) continue;
      renderer.clearDepth();
      renderer.render(layer, camera);
    }
  };
  const pictures = new Map<string, Promise<Texture>>();
  const layers = { behind, front };
  return {
    scene,
    camera,
    render,
    renderer,
    enableEnv,
    /** Moves `o` to the layer behind the wheel or the one in front of it. */
    put(o: Object3D, layer: keyof typeof layers) {
      if (o.parent !== layers[layer]) layers[layer].add(o);
    },
    /** Runs `fn` at the start of every drawing. */
    beforeEach(fn: () => void) {
      before = fn;
    },
    /** Holds WebGL draws while the opening DOM letters paint and shaders compile across frames. */
    setPaused(on: boolean) {
      paused = on;
    },
    /** `tall` is the height the page is laid out for; the canvas may be taller once a phone's address bar goes away. */
    resize(width: number, height: number, tall: number, dpr: number) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / tall;
      camera.position.z = eyeDistance(tall);
      // Keep y = 0 at the middle of `tall`, and draw what is below it too.
      if (height !== tall) camera.setViewOffset(width, tall, 0, 0, width, height);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      render();
    },
    /** The same picture is loaded, and held in the graphics memory, once. */
    picture(url: string): Promise<Texture> {
      const had = pictures.get(url);
      if (had) return had;
      const got = loader.loadAsync(url).then((t) => Object.assign(t, { colorSpace: SRGBColorSpace, anisotropy: 8 }));
      pictures.set(url, got);
      return got;
    },
    blank(): Texture {
      const t = new DataTexture(new Uint8Array([255, 243, 220, 255]), 1, 1);
      t.colorSpace = SRGBColorSpace;
      t.needsUpdate = true;
      return t;
    },
    /** A soft round shadow, 1 unit in radius. */
    shadow(): Group {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const x = c.getContext("2d")!;
      const g = x.createRadialGradient(32, 32, 5, 32, 32, 32);
      g.addColorStop(0, "rgba(14,10,6,1)");
      g.addColorStop(0.72, "rgba(14,10,6,.92)");
      g.addColorStop(0.86, "rgba(14,10,6,.42)");
      g.addColorStop(1, "rgba(14,10,6,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      const mesh = new Mesh(
        new PlaneGeometry(2, 2),
        new MeshBasicMaterial({
          map: new CanvasTexture(c),
          transparent: true,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        }),
      );
      mesh.renderOrder = -1;
      const all = new Group();
      all.add(mesh);
      return all;
    },
    darken(o: Object3D, a: number) {
      const m = (o.children[0] as Mesh).material as MeshBasicMaterial;
      m.opacity = a;
      o.visible = a > 0;
    },
    /** Builds the shaders before the first frame, one object per frame so compiles do not stack into a long task. */
    async warm(all: Object3D[]) {
      const was = all.map((o) => o.visible);
      all.forEach((o) => (o.visible = false));
      for (let i = 0; i < all.length; i++) {
        if (i > 0) await new Promise<void>((r) => requestAnimationFrame(() => r()));
        all[i]!.visible = true;
        await renderer.compileAsync(scene, camera);
        all[i]!.visible = false;
      }
      all.forEach((o, i) => (o.visible = was[i]!));
    },
  };
}
export type Stage = ReturnType<typeof createStage>;
