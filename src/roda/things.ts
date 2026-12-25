/** What can lie in the O: the wheel, the dishes and baskets cut from the ride's own photos, the inner tube, the spinner.
 *  Every thing has a radius of 1 and faces +z. */
import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Path,
  RingGeometry,
  Shape,
  SRGBColorSpace,
  type Texture,
  TorusGeometry,
  Vector2,
} from "three";

const TAU = Math.PI * 2;
const lathe = (points: [number, number][], segments = 128) => {
  const g = new LatheGeometry(
    points.map(([r, z]) => new Vector2(r, z)),
    segments,
  );
  g.rotateX(Math.PI / 2); // from "y up" to "facing the viewer"
  return g;
};

function sidewall(): Texture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.translate(size / 2, size / 2);
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = '400 58px "Bowlby One"';
  const write = (text: string, at: number) => {
    const step = 0.092;
    [...text].forEach((letter, i) => {
      c.save();
      c.rotate(at + (i - (text.length - 1) / 2) * step);
      c.fillText(letter, 0, -size * 0.437);
      c.restore();
    });
  };
  write("GERAK", 0);
  write("80/90-14", TAU / 3);
  write("SBY–BDG", (TAU * 2) / 3);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function wheel(): Group {
  const all = new Group();
  const rubber = new MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.78, metalness: 0 });
  const black = new MeshPhysicalMaterial({
    color: 0x17181b,
    roughness: 0.32,
    metalness: 0.55,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
  });
  const blue = new MeshPhysicalMaterial({ color: 0x1196e0, roughness: 0.3, metalness: 0.1, clearcoat: 1 });
  const steel = new MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.28, metalness: 0.95 });
  const add = (g: BufferGeometry, m: MeshStandardMaterial, z = 0) => {
    const mesh = new Mesh(g, m);
    mesh.position.z = z;
    all.add(mesh);
    return mesh;
  };

  add(
    lathe([
      [0.7, -0.1],
      [0.74, -0.155],
      [0.84, -0.185],
      [0.92, -0.165],
      [0.966, -0.1],
      [0.978, 0],
      [0.966, 0.1],
      [0.92, 0.165],
      [0.84, 0.185],
      [0.74, 0.155],
      [0.7, 0.1],
    ]),
    rubber,
  );
  for (const r of [0.775, 0.9]) add(new TorusGeometry(r, 0.006, 6, 128), rubber, 0.176);

  // Tread blocks, which also give the outline its teeth.
  const N = 44;
  const block = new Shape();
  block.moveTo(-0.045, 0);
  block.lineTo(0.022, 0);
  block.lineTo(0.045, 0.13);
  block.lineTo(-0.022, 0.13);
  block.closePath();
  const tread = new InstancedMesh(new ExtrudeGeometry(block, { depth: 0.05, bevelEnabled: false }), rubber, N * 2);
  const at = new Object3D();
  for (let i = 0; i < N * 2; i++) {
    const side = i % 2 ? 1 : -1;
    const a = ((i + (side > 0 ? 0 : 0.5)) / (N * 2)) * TAU;
    at.position.set(Math.cos(a) * 0.952, Math.sin(a) * 0.952, side * 0.012);
    at.rotation.set(0, 0, 0);
    at.up.set(0, 0, 1);
    at.lookAt(Math.cos(a) * 2, Math.sin(a) * 2, side * 0.012 + side * 0.24);
    at.rotateZ(side > 0 ? 0 : Math.PI);
    at.updateMatrix();
    tread.setMatrixAt(i, at.matrix);
  }
  all.add(tread);

  const words = new Mesh(
    new RingGeometry(0.76, 0.93, 128, 1),
    new MeshStandardMaterial({
      map: sidewall(),
      transparent: true,
      color: 0x9a9da3,
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  words.position.z = 0.1865;
  all.add(words);

  // The rim, its blue stripe, five split spokes, the brake and the hub.
  add(
    lathe([
      [0.6, -0.1],
      [0.63, 0.02],
      [0.655, 0.1],
      [0.715, 0.135],
      [0.735, 0.125],
      [0.72, 0.09],
      [0.67, 0.05],
      [0.64, -0.1],
    ]),
    black,
  );
  add(new TorusGeometry(0.69, 0.011, 8, 128), blue, 0.128);
  const spoke = new Shape();
  spoke.moveTo(-0.075, 0.1);
  spoke.lineTo(-0.05, 0.36);
  spoke.lineTo(-0.135, 0.655);
  spoke.lineTo(-0.055, 0.67);
  spoke.lineTo(0, 0.45);
  spoke.lineTo(0.055, 0.67);
  spoke.lineTo(0.135, 0.655);
  spoke.lineTo(0.05, 0.36);
  spoke.lineTo(0.075, 0.1);
  const arm = new ExtrudeGeometry(spoke, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.014,
    bevelSegments: 3,
  });
  for (let i = 0; i < 5; i++) add(arm, black, 0.02).rotation.z = (i / 5) * TAU;
  const disc = new Shape();
  disc.absarc(0, 0, 0.42, 0, TAU);
  const hole = (x: number, y: number, r: number) => {
    const p = new Path();
    p.absarc(x, y, r, 0, TAU, true);
    disc.holes.push(p);
  };
  hole(0, 0, 0.27);
  for (let i = 0; i < 30; i++)
    hole(Math.cos((i / 30) * TAU) * (i % 2 ? 0.32 : 0.375), Math.sin((i / 30) * TAU) * (i % 2 ? 0.32 : 0.375), 0.014);
  add(new ExtrudeGeometry(disc, { depth: 0.014, bevelEnabled: false, curveSegments: 48 }), steel, -0.05);
  add(
    lathe(
      [
        [0, 0.16],
        [0.075, 0.16],
        [0.09, 0.145],
        [0.1, 0.1],
        [0.155, 0.085],
        [0.17, 0.06],
        [0.17, -0.08],
      ],
      48,
    ),
    black,
  );
  const nut = add(new CylinderGeometry(0.045, 0.045, 0.05, 6), steel, 0.18);
  nut.rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const bolt = add(new CylinderGeometry(0.016, 0.016, 0.03, 6), steel, 0.095);
    bolt.position.set(Math.cos((i / 5) * TAU + 0.3) * 0.13, Math.sin((i / 5) * TAU + 0.3) * 0.13, 0.095);
    bolt.rotation.x = Math.PI / 2;
  }
  return all;
}

/** Where a round thing lies in a photo: its middle, half axes and turn, in the photo's own pixels. */
export interface Cut {
  photo: number;
  of: [number, number];
  at: [number, number, number, number, number];
  shape: "plate" | "bowl" | "basket" | "ball";
  back: number;
  glow?: number;
}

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

/** The sides of a barrel: staves with a dark line between them. */
function staves(): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 64;
  const c = canvas.getContext("2d")!,
    n = 20,
    wide = canvas.width / n;
  for (let i = 0; i < n; i++) {
    c.fillStyle = `hsl(${27 + ((i * 7) % 5)} 52% ${43 + ((i * 11) % 7) * 1.7}%)`;
    c.fillRect(i * wide, 0, wide, canvas.height);
    c.fillStyle = "#4a2a14";
    c.fillRect(i * wide, 0, 3, canvas.height);
  }
  return Object.assign(new CanvasTexture(canvas), { colorSpace: SRGBColorSpace, anisotropy: 8 });
}

/** A wooden barrel, `high` times as high as its radius. It stands behind the page: its top is at z = 0 and faces +z. */
export function barrel(high: number): Group {
  const all = new Group();
  const wood = new MeshStandardMaterial({ map: staves(), roughness: 0.72 }),
    top = new MeshStandardMaterial({ color: 0x8a5528, roughness: 0.8 }),
    iron = new MeshStandardMaterial({ color: 0x3b3f45, roughness: 0.45, metalness: 0.7 });
  const bulge = (u: number) => 0.86 + 0.14 * Math.sin(Math.PI * u); // u runs from the top down
  const between = (from: number, to: number, more: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i): [number, number] => {
      const u = to + ((from - to) * i) / n; // from the bottom up, so that the outside is the front
      return [bulge(u) + more, -u * high];
    });
  all.add(new Mesh(lathe(between(0, 1, 0, 16)), wood));
  all.add(
    new Mesh(
      lathe([
        [bulge(0), 0],
        [0, 0],
      ]),
      top,
    ),
  );
  for (const u of [0.06, 0.26, 0.74, 0.94]) all.add(new Mesh(lathe(between(u - 0.03, u + 0.03, 0.018, 2)), iron));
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
  for (let i = 0; i < n; i++) {
    const color = new Color(from).lerp(new Color(to), i / (n - 1));
    const bar = new Mesh(
      new CapsuleGeometry(0.105, 0.34, 8, 20),
      new MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.25, clearcoat: 1 }),
    );
    const t = (-i / n) * TAU + Math.PI / 2;
    bar.position.set(Math.cos(t) * 0.7, Math.sin(t) * 0.7, 0);
    bar.rotation.z = t - Math.PI / 2;
    all.add(bar);
  }
  return all;
}
