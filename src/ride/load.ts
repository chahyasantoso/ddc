/** Loading: models, pictures, and the relief of Java as a texture the shaders read and numbers the page reads. */
import { type Group, HalfFloatType, DataTexture, DataUtils, LinearFilter, RGFormat, type Texture, TextureLoader } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { WORLD } from "./geo";
import { clamp01 } from "./curves";

const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Promise<Group>>();
/** A model by its file name in public/ride; the same file is loaded once. */
export function model(name: string): Promise<Group> {
  let got = cache.get(name);
  if (!got) cache.set(name, (got = models.loadAsync(`/ride/${name}.glb`).then((g) => g.scene)));
  return got;
}

const pictures = new TextureLoader().setCrossOrigin("anonymous");
export const picture = (url: string): Promise<Texture> => pictures.loadAsync(url);

/** World units a summit of full height stands: relief is drawn about six times steeper than it is. */
export const RELIEF = 2.3;

export interface Relief {
  texture: DataTexture;
  /** World height of the ground, 0 at sea. */
  at(x: number, z: number): number;
  /** Metres above the sea. */
  metres(x: number, z: number): number;
}

export async function loadRelief(): Promise<Relief> {
  const file = await fetch("/ride/java-height.png");
  if (!file.ok) throw new Error(`java-height.png: ${file.status}`);
  const image = await createImageBitmap(await file.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const { width, height } = image;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  image.close();
  const bytes = context.getImageData(0, 0, width, height).data;
  const high = new Float32Array(width * height);
  const half = new Uint16Array(width * height * 2);
  const steps = Uint16Array.from({ length: 4096 }, (_, i) => DataUtils.toHalfFloat(i / 4095));
  const blues = Uint16Array.from({ length: 256 }, (_, i) => DataUtils.toHalfFloat(i / 255));
  for (let i = 0; i < high.length; i++) {
    const h = (bytes[i * 4]! << 4) | (bytes[i * 4 + 1]! >> 4);
    high[i] = h / 4095;
    half[i * 2] = steps[h]!;
    half[i * 2 + 1] = blues[bytes[i * 4 + 2]!]!;
  }
  const texture = new DataTexture(half, width, height, RGFormat, HalfFloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  const share = (x: number, z: number) => {
    const fx = clamp01((x - WORLD.x0) / (WORLD.x1 - WORLD.x0)) * width - 0.5;
    const fy = clamp01((z - WORLD.z0) / (WORLD.z1 - WORLD.z0)) * height - 0.5;
    const x0 = Math.min(width - 2, Math.max(0, Math.floor(fx)));
    const y0 = Math.min(height - 2, Math.max(0, Math.floor(fy)));
    const u = clamp01(fx - x0);
    const v = clamp01(fy - y0);
    const p = y0 * width + x0;
    return (high[p]! * (1 - u) + high[p + 1]! * u) * (1 - v) + (high[p + width]! * (1 - u) + high[p + width + 1]! * u) * v;
  };
  return { texture, at: (x, z) => share(x, z) * RELIEF, metres: (x, z) => share(x, z) * 3800 };
}
