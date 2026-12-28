/** The wheel that is the O of every word, apart from the other round things so it can be ready before they load.
 *  Radius is 1 and it faces +z. */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Matrix3,
  Matrix4,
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
  Vector3,
} from "three";

const TAU = Math.PI * 2;

export const lathe = (points: [number, number][], segments = 128) => {
  const g = new LatheGeometry(
    points.map(([r, z]) => new Vector2(r, z)),
    segments,
  );
  g.rotateX(Math.PI / 2); // from "y up" to "facing the viewer"
  return g;
};

/** Merges transformed copies of `base` into one BufferGeometry so the tread shares the tyre's shader instead of needing an instanced one. */
function mergeTread(base: BufferGeometry, matrices: Matrix4[]): BufferGeometry {
  const src = base.index ? base.toNonIndexed() : base;
  const posAttr = src.getAttribute("position");
  if (!src.getAttribute("normal")) src.computeVertexNormals();
  const normAttr = src.getAttribute("normal");
  const count = posAttr.count;
  const positions = new Float32Array(count * matrices.length * 3);
  const normals = new Float32Array(count * matrices.length * 3);
  const v = new Vector3();
  const normalMatrix = new Matrix3();
  for (let i = 0; i < matrices.length; i++) {
    const m = matrices[i]!;
    normalMatrix.getNormalMatrix(m);
    const offset = i * count * 3;
    for (let j = 0; j < count; j++) {
      const k = offset + j * 3;
      v.fromBufferAttribute(posAttr, j).applyMatrix4(m);
      positions[k] = v.x;
      positions[k + 1] = v.y;
      positions[k + 2] = v.z;
      v.fromBufferAttribute(normAttr, j).applyMatrix3(normalMatrix).normalize();
      normals[k] = v.x;
      normals[k + 1] = v.y;
      normals[k + 2] = v.z;
    }
  }
  const merged = new BufferGeometry();
  merged.setAttribute("position", new BufferAttribute(positions, 3));
  merged.setAttribute("normal", new BufferAttribute(normals, 3));
  if (src !== base) src.dispose();
  base.dispose();
  return merged;
}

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
  const matrices: Matrix4[] = [];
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
    matrices.push(at.matrix.clone());
  }
  add(mergeTread(new ExtrudeGeometry(block, { depth: 0.05, bevelEnabled: false }), matrices), rubber);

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
