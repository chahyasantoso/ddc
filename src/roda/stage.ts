/** The Three.js stage over the paper: one world unit is one CSS px at z = 0. */
import {
  AmbientLight,
  CanvasTexture,
  CustomBlending,
  DataTexture,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  Object3D,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { eyeDistance, VIEW } from "./curves";

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new Scene();
  const camera = new PerspectiveCamera(VIEW, 1, 50, 20000);
  const sun = new DirectionalLight(0xfff2dc, 2.4);
  sun.position.set(-0.5, 0.9, 1.1);
  scene.add(sun, new AmbientLight(0xffffff, 0.25));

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
    /** Gives the metal and rubber a room to reflect. It is slow, so it has a frame to itself, before `warm`. */
    addRoom() {
      const pmrem = new PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      scene.environment = pmrem.fromScene(room, 0.03).texture;
      scene.environmentIntensity = 0.7;
      room.dispose();
      pmrem.dispose();
    },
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
      c.width = c.height = 256;
      const x = c.getContext("2d")!;
      const g = x.createRadialGradient(128, 128, 20, 128, 128, 128);
      g.addColorStop(0, "rgba(14,10,6,1)");
      g.addColorStop(0.72, "rgba(14,10,6,.92)");
      g.addColorStop(0.86, "rgba(14,10,6,.42)");
      g.addColorStop(1, "rgba(14,10,6,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
      const mesh = new Mesh(
        new PlaneGeometry(2, 2),
        new MeshBasicMaterial({
          map: new CanvasTexture(c),
          // Three.js draws see-through things after solid ones, so a `transparent` shadow would lie over its own wheel.
          // Counted as solid, with the usual blending spelled out, it is drawn first.
          transparent: false,
          blending: CustomBlending,
          blendSrcAlpha: OneFactor,
          blendDstAlpha: OneMinusSrcAlphaFactor,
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
