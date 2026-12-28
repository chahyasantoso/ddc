/** The wheel that is the O of every word, separated so Stage 1 avoids pulling in dishes, tube, and spinner.
 *  Radius is 1 and it faces +z. */
import {
  BufferGeometry,
  CanvasTexture,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Mesh,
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

export const lathe = (points: [number, number][], segments = 56) => {
  const g = new LatheGeometry(
    points.map(([r, z]) => new Vector2(r, z)),
    segments,
  );
  g.rotateX(Math.PI / 2); // from "y up" to "facing the viewer"
  return g;
};

function sidewall(): Texture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.translate(size / 2, size / 2);
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = '400 29px "Bowlby One"';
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
  // Shared standard PBR materials so Stage 1 compiles one shader program without clearcoat variants.
  const black = new MeshStandardMaterial({ color: 0x17181b, roughness: 0.24, metalness: 0.55 });
  const blue = new MeshStandardMaterial({ color: 0x1196e0, roughness: 0.2, metalness: 0.15 });
  const steel = new MeshStandardMaterial({ color: 0xc9ced3, roughness: 0.3, metalness: 0.72 });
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
  for (const r of [0.775, 0.9]) add(new TorusGeometry(r, 0.006, 6, 56), rubber, 0.176);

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
    new RingGeometry(0.76, 0.93, 56, 1),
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
  add(new TorusGeometry(0.69, 0.011, 8, 56), blue, 0.128);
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
  add(new ExtrudeGeometry(disc, { depth: 0.014, bevelEnabled: false, curveSegments: 14 }), steel, -0.05);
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
      32,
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
