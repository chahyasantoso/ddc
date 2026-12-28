/** What can lie in the O besides the wheel: the dishes and baskets cut from the ride's own photos, the inner tube, the spinner.
 *  Every thing has a radius of 1 and faces +z. */
import {
  BufferGeometry,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Texture,
  TorusGeometry,
} from "three";
import type { Cut } from "./cuts";
import { lathe } from "./wheel";

export { wheel } from "./wheel";

const TAU = Math.PI * 2;

const HEIGHT: Record<Cut["shape"], (r: number) => number> = {
  plate: (r) => 0.02 + (0.16 * Math.max(0, r - 0.55)) / 0.45 + 0.05 * (1 - r * r),
  bowl: (r) => 0.02 + 0.26 * Math.max(0, (r - 0.62) / 0.38) ** 1.3 + 0.1 * Math.max(0, 1 - (r / 0.75) ** 2),
  basket: (r) => (r > 0.9 ? 0.12 : 0.06 + 0.2 * (1 - (r / 0.95) ** 2)),
  ball: (r) => 0.8 * Math.sqrt(Math.max(0, 1 - r * r)),
};

/** A round thing from a photo, laid over a shape with real depth, so that it tilts and catches light like the thing itself. */
export function dish(cut: Cut, photo: Texture): Group {
  const [cx, cy, rx, ry, deg] = cut.at;
  const [w, h] = cut.of;
  const a = (deg * Math.PI) / 180;
  const rings = 28,
    around = 112;
  const pos: number[] = [],
    uv: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const r = i / rings;
    for (let k = 0; k <= around; k++) {
      const t = (k / around) * TAU;
      const [x, y] = [Math.cos(t) * r, Math.sin(t) * r];
      pos.push(x, y, HEIGHT[cut.shape](r));
      const [ex, ey] = [x * rx, -y * ry];
      uv.push((cx + ex * Math.cos(a) - ey * Math.sin(a)) / w, 1 - (cy + ex * Math.sin(a) + ey * Math.cos(a)) / h);
      if (i < rings && k < around) {
        const p = i * (around + 1) + k;
        index.push(p, p + around + 1, p + 1, p + 1, p + around + 1, p + around + 2);
      }
    }
  }
  const front = new BufferGeometry();
  front.setAttribute("position", new Float32BufferAttribute(pos, 3));
  front.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  front.setIndex(index);
  front.computeVertexNormals();
  const all = new Group();
  all.add(
    new Mesh(
      front,
      new MeshStandardMaterial({
        map: photo,
        emissiveMap: photo,
        emissive: new Color(0xffffff),
        emissiveIntensity: cut.glow ?? 0.76,
        color: 0x747474,
        roughness: 0.85,
        envMapIntensity: 0.3,
      }),
    ),
  );
  const edge = HEIGHT[cut.shape](1);
  if (cut.shape !== "ball")
    all.add(
      new Mesh(
        lathe(
          [
            [0.995, edge],
            [1.004, edge - 0.012],
            [0.8, -0.1],
            [0.5, -0.16],
            [0, -0.16],
          ],
          96,
        ),
        new MeshStandardMaterial({ color: cut.back, roughness: 0.4, side: DoubleSide }),
      ),
    );
  return all;
}

/** An old inner tube, the raft of every river in Java. */
export function tube(): Group {
  const all = new Group();
  const rubber = new MeshPhysicalMaterial({
    color: 0x202226,
    roughness: 0.42,
    clearcoat: 0.5,
    clearcoatRoughness: 0.4,
  });
  const body = new Mesh(new TorusGeometry(0.69, 0.3, 40, 120), rubber);
  body.scale.z = 0.8;
  all.add(body);
  [0xff5a36, 0xffc21a, 0xfff3dc].forEach((color, i) => {
    const band = new Mesh(
      new TorusGeometry(0.69, 0.307, 40, 14, 0.34),
      new MeshStandardMaterial({ color, roughness: 0.6 }),
    );
    band.rotation.z = (i / 3) * TAU + 0.5;
    band.scale.z = 0.8;
    all.add(band);
  });
  const valve = new Mesh(
    new CylinderGeometry(0.022, 0.03, 0.17, 12),
    new MeshStandardMaterial({ color: 0xcaa24a, metalness: 0.9, roughness: 0.3 }),
  );
  valve.position.set(0, -0.37, 0.05);
  all.add(valve);
  return all;
}

/** Back in developer mode: the wheel as the thing that turns while you wait. */
export function spinner(from = 0x1b62f0, to = 0xd6e4ff): Group {
  const all = new Group();
  const n = 10;
  const shape = new CapsuleGeometry(0.105, 0.34, 8, 20);
  for (let i = 0; i < n; i++) {
    const color = new Color(from).lerp(new Color(to), i / (n - 1));
    const bar = new Mesh(
      shape,
      new MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.25, clearcoat: 1 }),
    );
    const t = (-i / n) * TAU + Math.PI / 2;
    bar.position.set(Math.cos(t) * 0.7, Math.sin(t) * 0.7, 0);
    bar.rotation.z = t - Math.PI / 2;
    all.add(bar);
  }
  return all;
}
