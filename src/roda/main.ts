/** RODA: one wheel rolls from Surabaya to Bandung and is the O of every word on the way. Moved by gerak. */
import { createEngine, type Element as Moved, type Engine } from "gerak";
import {
  createCanvasWriter, createDomWriter, createFrameClock, createFrameRecorder, drag, isDomNode, obeyReducedMotion, pauseWhenHidden, ready,
  routeWriters, scrollValue, showFrames,
} from "gerak/dom";
import { clamp, createHand, kick, mix, seeded, snapTo, springTo, throwOut } from "gerak/moves";
import { createThreeWriter } from "gerak/three";
import { Group, Object3D } from "three";
import { sized } from "../ride/text";
import { type Drop, drawDrop } from "./drops";
import { createStage } from "./stage";
import {
  CARD, COLOR, giveWay, io, knocked, type Letter, orbAt, out, type Plan, type Pose, RIM, seg, setColumn, setWord, sheetAt,
  spinAt, TAU, V, wake, type Word, zoomAt,
} from "./score";
import { type Cut, dish, spinner, tube, wheel } from "./things";

interface Shot { id: number; url: string; caption: string }
interface Stop { name: string; shots: Shot[] }
interface Photo extends Shot { stop: string }

/** A thing the page moves but never shows: numbers that others derive from. */
class Ghost { constructor(readonly name: string) {} }

const stage = document.querySelector<HTMLElement>("#stage")!;
const stops: Stop[] = JSON.parse(document.querySelector("#data")!.textContent!).stops;
const photos: Photo[] = stops.flatMap((s) => s.shots.map((p) => ({ ...p, stop: s.name })));
const byId = new Map(photos.map((p) => [p.id, p]));

const CUTS: Record<string, Cut> = {
  nasgor: { photo: 12, of: [810, 1080], at: [629, 774, 174, 88, 8], shape: "plate", back: 0xf4f1ea },
  soto: { photo: 21, of: [810, 1080], at: [405, 651, 402, 396, 0], shape: "plate", back: 0xc8202f },
  baso: { photo: 43, of: [810, 1080], at: [423, 675, 372, 290, 3], shape: "bowl", back: 0xf4f6f4 },
  tomat: { photo: 16, of: [810, 1080], at: [606, 593, 87, 49, 8], shape: "basket", back: 0x8d5a3a },
  cabai: { photo: 16, of: [810, 1080], at: [636, 536, 74, 36, 10], shape: "basket", back: 0x8d5a3a },
  rawit: { photo: 16, of: [810, 1080], at: [491, 521, 66, 35, 6], shape: "basket", back: 0x8d5a3a },
  kol: { photo: 16, of: [810, 1080], at: [222, 700, 58, 50, 0], shape: "ball", back: 0xdfe9c0 },
};
const LIST = [
  { text: "GASPOL", o: 4, place: "Surabaya", in: ["roda"] },
  { text: "NASGOR", o: 4, place: "Nganjuk", in: ["nasgor"] },
  { text: "WONOSOBO", o: 3, place: "Wonosobo", in: ["kol", "tomat", "rawit", "cabai"] },
  { text: "SOTO", o: 1, place: "Purwokerto", in: ["soto", "soto"] },
  { text: "GOMBLANG", o: 1, place: "Curug Gomblang", in: ["ban"] },
  { text: "BASO", o: 3, place: "Tasikmalaya", in: ["baso"] },
  { text: "NGODING", o: 2, place: "Bandung", in: ["tunggu"] },
];
const SBY = [9, 10], NGJ = [11, 12, 13], CURUG = [24, 25, 31, 27, 32, 33, 26, 34, 35, 36, 37, 38];

// --- Making nodes ----------------------------------------------------------------------------------------------------
const make = (cls: string, html = "", tag = "div") => {
  const node = document.createElement(tag);
  node.className = cls;
  node.innerHTML = html;
  stage.appendChild(node);
  return node;
};

const measure = document.createElement("canvas").getContext("2d")!;
const FACE = '400 1000px "Bowlby One"';

async function start() {
  await Promise.all([document.fonts.load('400 40px "Bowlby One"', "RODASGPLNGMBYUR!"), document.fonts.load('500 20px "Gabarito Variable"')]);
  measure.font = FACE;
  const box = measure.measureText("H");
  const cap = box.actualBoundingBoxAscent / 1000;
  const face = { cap, drop: (box.fontBoundingBoxAscent - box.fontBoundingBoxDescent) / 2000, advance: (c: string) => measure.measureText(c).width / 1000 };

  // --- The plan: every place, for this window --------------------------------------------------------------------------
  const probe = document.querySelector<HTMLElement>("#probe")!;
  let words!: { roda: Word; gaspol: Word; nasgor: Word; gomblang: Word; byur: Word; list: Word[] };
  let plan!: Plan;
  const lay = () => {
    const W = stage.clientWidth;
    const H = probe.clientHeight; // the height with the phone's address bar showing
    const phone = W / H < 0.9;
    const m = phone ? W * 0.045 : W * 0.03;
    const row = (rows: string[], wide: string, y: number, tall: number, inset = 0) => setWord(face, phone ? rows : [wide], m + inset, H * y, W - 2 * (m + inset), H * tall);
    const roda = phone ? setWord(face, ["RO", "DA"], m, H * 0.2, W - 2 * m, H * 0.26) : setWord(face, ["RODA"], m, H * 0.16, W - 2 * m, H * 0.54);
    const gaspol = row(["GAS", "POL"], "GASPOL", phone ? 0.09 : 0.1, phone ? 0.17 : 0.36);
    const nasgor = row(["NAS", "GOR"], "NASGOR", phone ? 0.09 : 0.1, phone ? 0.17 : 0.36);
    const gateTall = W * 0.98 * (1348 / 828); // on a phone the word hangs from the gate's crossbar
    const gomblang = phone ? setWord(face, ["GOM", "BLANG"], W * 0.19, H * 0.95 - gateTall * 0.745, W * 0.62, H * 0.12) : setWord(face, ["GOMBLANG"], W * 0.5 - H * 0.55, H * 0.45, H * 1.1, H * 0.2);
    const byur = setWord(face, ["BYUR!"], m, H * (phone ? 0.1 : 0.075), W - 2 * m, H * (phone ? 0.3 : 0.25));
    // The list: the widest left and right sides decide its size.
    const width = (t: string) => [...t].reduce((n, c) => n + (c === "O" ? cap * 1.113 : face.advance(c) * 0.985), 0);
    const left = Math.max(...LIST.map((l) => width(l.text.slice(0, l.o)))), right = Math.max(...LIST.map((l) => width(l.text.slice(l.o + 1))));
    const size = Math.min((W - 2 * m) / (left + right + cap * 1.12), ((H * (phone ? 0.68 : 0.86)) / LIST.length / cap) * 0.84);
    const step = phone ? Math.min(size * cap * 2.05, H * 0.11) : (H * 0.88) / LIST.length;
    const cx = (W - (right - left) * size) / 2;
    const list = setColumn(face, LIST, cx, (H - step * (LIST.length - 1) - size * cap) / 2, step, size);
    words = { roda, gaspol, nasgor, gomblang, byur, list };
    const hub = phone ? W * 0.345 : H * 0.345;
    const card = phone ? W * 0.56 : Math.min(H * 0.36, W * 0.24);
    plan = {
      W, H, phone, roda: roda.slots[0]!, gaspol: gaspol.slots[0]!, nasgor: nasgor.slots[0]!, gomblang: gomblang.slots[0]!,
      column: list.map((w, i) => w.slots[LIST[i]!.text.slice(0, LIST[i]!.o).split("O").length - 1]!),
      roll: phone ? W * 0.34 : H * 0.29, ground: H * (phone ? 0.93 : 0.92),
      table: { x: W * (phone ? 0.5 : 0.6), y: H * (phone ? 0.61 : 0.66), r: phone ? W * 0.27 : H * 0.25 },
      pool: { x: W / 2, y: H * (phone ? 0.6 : 0.635), r: phone ? W * 0.2 : H * 0.145 },
      hub: { x: W / 2, y: H * 0.5, r: hub }, near: card / (CARD * hub), top: H * (phone ? 0.335 : 0.345),
    };
  };
  lay();

  // --- Engine ----------------------------------------------------------------------------------------------------------
  const gl = document.querySelector<HTMLCanvasElement>("#gl")!;
  const wet = document.querySelector<HTMLCanvasElement>("#wet")!;
  const three = createStage(gl);
  const looking = new URLSearchParams(location.search).has("frames");
  let now = 0;
  const recorder = looking ? createFrameRecorder(createFrameClock(), { part: () => String(Math.floor(now / 100) * 100) }) : undefined;
  const dom = createDomWriter();
  const drops = createCanvasWriter<Drop>({ canvas: wet, draw: drawDrop });
  const solid = createThreeWriter({
    render: three.render, view: { camera: three.camera, canvas: gl },
    custom: { kind: (o, k) => { o.children[0]!.children.forEach((c, i) => (c.visible = i === k)); }, dark: (o, a) => three.darken(o, a) },
  });
  type Node = HTMLElement | Object3D | Drop | Ghost;
  const unseen = { write() {}, detach() {} };
  const writer = routeWriters((n: Node): n is HTMLElement => isDomNode(n), dom as never, routeWriters((n: Node): n is Object3D => n instanceof Object3D, solid as never, routeWriters((n: Node): n is Ghost => n instanceof Ghost, unseen as never, drops as never) as never) as never);
  const engine = createEngine({ clock: recorder?.clock ?? createFrameClock(), writer: writer as never }) as unknown as Engine<Node>;
  obeyReducedMotion(engine);
  if (recorder) showFrames(recorder);
  if (import.meta.env.DEV || looking) Object.assign(window, { roda: { engine, V } });

  const size = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    three.resize(stage.clientWidth, stage.clientHeight, plan.H, dpr);
    wet.width = stage.clientWidth * dpr;
    wet.height = stage.clientHeight * dpr;
    drops.redraw?.();
  };
  size();

  // --- What drives everything --------------------------------------------------------------------------------------------
  const scroll = scrollValue(engine);
  const touch = matchMedia("(pointer: coarse)").matches;
  const smooth = engine.smooth(scroll.value, touch ? { stiffness: 260, damping: 32 } : { stiffness: 95, damping: 19.5 });
  const page = engine.element(new Ghost("page"), { v: 0 });
  page.run((n) => ({ v: n * V.end }), {}, { time: smooth });
  const mark = document.querySelector<HTMLElement>("#mark")!;
  engine.watch(smooth, (n) => {
    now = n * V.end;
    mark.classList.toggle("pale", now > V.night + 50 && now < V.ring + 26);
  });
  /** The scroll, held to one scene's own stretch: outside it the scene costs nothing. */
  const between = (a: number, b: number) => engine.derive(new Ghost(`v${a}`), [page], (p) => ({ v: clamp(p.v!, a, b) }));

  const ambient = engine.pausableTime();
  pauseWhenHidden(ambient, stage);
  const breath = engine.element(new Ghost("breath"), { t: 0 });
  breath.run((t) => ({ t: t / 1000 }), {}, { time: ambient });
  /** The same time, but only while the scroll is between a and b. */
  const awake = (a: number, b: number) => engine.derive(new Ghost(`t${a}`), [breath, page], (t, p) => ({ t: p.v! > a && p.v! < b ? t.t! : 0 }));

  const px = engine.value(0), py = engine.value(0);
  if (!touch) addEventListener("pointermove", (e) => { px.set(e.clientX / innerWidth - 0.5); py.set(e.clientY / innerHeight - 0.5); }, { passive: true });
  const gaze = engine.element(new Ghost("gaze"), { x: 0, y: 0 });
  gaze.run((x) => ({ x }), {}, { time: engine.smooth(px, { stiffness: 70, damping: 15 }) });
  gaze.run((y) => ({ y }), {}, { time: engine.smooth(py, { stiffness: 70, damping: 15 }) });

  // --- The O ---------------------------------------------------------------------------------------------------------------
  const texture = async (c: Cut) => three.picture(sized(byId.get(c.photo)?.url ?? "", c.of[0]));
  const dishes = Object.fromEntries(await Promise.all(Object.entries(CUTS).map(async ([k, c]) => [k, dish(c, await texture(c).catch(() => three.blank()))]))) as Record<string, Group>;
  const KINDS = ["roda", "nasgor", "ban"] as const;
  const body = new Group();
  const spin = new Group();
  const theWheel = wheel();
  const theTube = tube();
  spin.add(theWheel, dishes.nasgor!.clone(), theTube);
  body.add(spin);
  body.name = "orb";
  const shade = three.shadow();
  three.scene.add(shade, body);

  // What the visitor's own hand adds to the wheel of photos, in px along its rim.
  const push = engine.element(new Ghost("push"), { x: 0 });
  const handOnWheel = createHand(engine, push, { axis: "x" });
  const rimPx = () => plan.hub.r * plan.near * RIM;
  const pushed = (x: number) => (x / rimPx()) * (180 / Math.PI);

  const orb = engine.derive(new Ghost("o"), [page], (p) => {
    const o = orbAt(plan, p.v!);
    return { x: o.x, y: o.y, r: o.r, roll: o.roll, tiltX: o.tiltX, turn: o.turn, kind: KINDS.indexOf(o.kind), lift: o.lift, floor: o.floor, o: o.o };
  });
  const flatten = (r: number) => Math.min(1, 300 / r);
  const bodyMoved = engine.derive(body, [orb, gaze], (o, g) => {
    const calm = o.floor! > 0 ? 0.3 : 1;
    return { x: o.x! - plan.W / 2, y: plan.H / 2 - o.y!, z: o.r! * 0.18 * flatten(o.r!), scale: o.r!, scaleZ: flatten(o.r!), rotateX: -o.tiltX! + g.y! * 26 * calm * flatten(o.r!), rotateY: o.turn! + g.x! * 34 * calm * flatten(o.r!), kind: o.kind!, opacity: o.o! };
  });
  const spun = engine.derive(spin, [orb, push, page], (o, h, p) => ({ rotate: -o.roll! - (p.v! > V.near ? pushed(h.x!) : 0) }));
  engine.derive(shade, [orb], (o) => {
    const l = o.lift!, f = o.floor!, r = o.r!, tall = Math.cos((o.tiltX! * Math.PI) / 180);
    return { x: o.x! - plan.W / 2 + r * 0.05 * (1 - f) + l * r * 0.2, y: plan.H / 2 - o.y! - r * mix(0.1 + l * 0.5, 0.97, f), scaleX: r * mix(1.17 + l * 0.2, 1.0, f), scaleY: r * mix((1.17 + l * 0.2) * tall, 0.13, f), dark: o.o! * mix(0.42, 0.18, clamp(l, 0, 1)) * (r > plan.H * 0.8 ? 0 : 1) };
  });

  // --- Sheets of paper: the grounds ----------------------------------------------------------------------------------------
  const sheet = (k: "coral" | "night" | "jungle", z: number, inner: string) => {
    const node = make(`sheet ${k}`, `<div class="still">${inner}</div><i class="lip ${k === "night" ? "lip-l" : ""}"></i>`);
    const still = node.firstElementChild as HTMLElement;
    const v = between(V[k] - 1, V[k] + 70);
    const x = (at: number) => (k === "night" ? Math.max(0, sheetAt(plan, k, at) + 40) : Math.min(0, sheetAt(plan, k, at) - plan.W - 40));
    engine.derive(node, [v], (p) => ({ x: x(p.v!), z, opacity: p.v! >= V[k] ? 1 : 0 }));
    engine.derive(still, [v], (p) => ({ x: -x(p.v!) }));
    return node;
  };
  sheet("coral", 10, `<div class="road"></div>`);
  sheet("night", 20, `<div class="pave"></div>`);
  sheet("jungle", 30, "");

  /** When the wheel in front of sheet `k` reaches x, and how far what it hits there has flown since. */
  const reach = (k: "coral" | "night" | "jungle", x: number) => {
    const full = plan.W + plan.roll * 2.4, span = k === "coral" ? 52 : k === "night" ? 56 : 58;
    return V[k] + (k === "night" ? (plan.W + plan.roll * 1.2 - x) / full : (x + plan.roll * 1.2) / full) * span;
  };
  const hit = (k: "coral" | "night" | "jungle", x: number, v: number) => {
    const t = reach(k, x) - ((plan.roll * 0.7) / plan.W) * 40;
    return seg(v, t, t + 27);
  };

  // --- Letters -------------------------------------------------------------------------------------------------------------
  const letterNode = (l: Letter, color: string) => {
    const node = make("letter", "", "span");
    node.appendChild(Object.assign(document.createElement("span"), { textContent: l.char }));
    node.style.color = color;
    return node;
  };
  const fitLetter = (node: HTMLElement, l: Letter) => {
    node.style.cssText += `;left:${l.x - l.w / 2}px;top:${l.y - l.h}px;width:${l.w}px;height:${l.h}px;font-size:${l.size}px;line-height:${l.h}px;--drop:${l.h / 2 - face.drop * l.size}px`;
  };
  const refit: (() => void)[] = [];
  interface Set { nodes: HTMLElement[]; at: number[]; moved: readonly Moved<Node>[] }
  const setLetters = (word: () => Word, color: string, inputs: Moved<Node>[], pose: (l: Letter, i: number, n: number, ...p: Pose[]) => Pose): Set => {
    const at = word().letters.map((l, i) => (l.o ? -1 : i)).filter((i) => i >= 0);
    const nodes = at.map((i) => letterNode(word().letters[i]!, color));
    const fitAll = () => at.forEach((i, k) => fitLetter(nodes[k]!, word().letters[i]!));
    fitAll();
    refit.push(fitAll);
    const moved = (engine as any).deriveAll(nodes, inputs, (...p: Pose[]) => at.map((i, k) => pose(word().letters[i]!, k, at.length, ...p)));
    return { nodes, at, moved };
  };
  const jolt = (set: Set, word: () => Word, from: () => { x: number }, power: number) => {
    set.moved.forEach((m, k) => {
      const l = word().letters[set.at[k]!]!;
      const far = Math.abs(l.x - from().x) / plan.W;
      m.run(kick, { speed: { y: -power * plan.H * (1.1 - far * 0.7), rotate: (l.x < from().x ? -1 : 1) * 160 * (1 - far) }, stiffness: 210, damping: 13 }, { lane: "jolt", at: engine.time().current + far * 170 });
    });
  };
  const when = (at: number, fn: () => void) => engine.cross(smooth, at / V.end, (d) => d === "forward" && fn());

  // RODA
  const introV = between(0, V.gone + 40);
  const intro = engine.element(new Ghost("intro"), { u: 0 });
  const roda = setLetters(() => words.roda, COLOR.ink, [introV, orb, intro], (l, i, _n, p, o, s) => {
    const v = p.v!;
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.22, seg(v, V.hop - 4, V.hop + 10) * (1 - seg(v, V.gone - 8, V.gone)));
    const fell = seg(v, V.hop + 16 + i * 5, V.hop + 34 + i * 5);
    const buzz = seg(v, V.rev + 10, V.hop) * (1 - seg(v, V.hop, V.hop + 8));
    const up = wake(seg(s.u!, i * 0.14, 0.62 + i * 0.14));
    return { z: 2, perspective: plan.H * 1.4, x: g.x + Math.sin(v * 3.1 + i * 2) * 3 * buzz, y: g.y, rotate: g.rotate + Math.sin(v * 2.3 + i) * 1.2 * buzz, rotateX: up.rotateX! - 92 * fell * fell, opacity: up.opacity! * (fell >= 1 ? 0 : 1) };
  });

  // The list
  const listV = between(V.list - 4, V.coral + 80);
  const rowTime = (r: number) => V.drop + r * V.row;
  LIST.forEach((item, r) => {
    const w = () => words.list[r]!;
    const set = setLetters(w, COLOR.ink, [listV, orb], (l, i, n, p, o) => {
      const v = p.v!;
      const up = wake(seg(v, V.list + r * 5 + i * 1.6, V.list + r * 5 + i * 1.6 + 16));
      const near = clamp(1 - Math.abs(l.y - l.h / 2 - o.y!) / (l.h * 1.1), 0, 1) * (v < V.listEnd ? 1 : 0);
      const c = plan.column[r]!;
      const nudge = near * near * clamp(1 - Math.abs(l.x - c.x) / (plan.W * 0.3), 0, 1);
      const kn = knocked(hit("coral", l.x, v), 1, plan.H, i + r * 3);
      return { z: v >= V.coral ? 14 : 2, perspective: 900, x: kn.x! + Math.sign(l.x - c.x) * nudge * l.h * 0.36, y: kn.y!, rotate: kn.rotate! + Math.sign(l.x - c.x) * nudge * 9, rotateX: up.rotateX!, opacity: up.opacity! };
    });
    when(rowTime(r) + 2, () => jolt(set, w, () => plan.column[r]!, 0.34));
    const tag = make("place", item.place);
    engine.derive(tag, [listV], (p) => { const u = seg(p.v!, rowTime(r) - 4, rowTime(r) + 10) * (1 - seg(p.v!, V.coral, V.coral + 10)); return { z: 3, opacity: u, x: -14 * (1 - out(u)) }; });
    refit.push(() => { const f = w().letters[0]!; tag.style.cssText += `;right:${plan.W - (f.x - f.w / 2) + 18}px;top:${f.y - f.h / 2 - 11}px;display:${plan.phone ? "none" : "block"}`; });
    refit.at(-1)!();
    // What stays in each O once the wheel has been through it.
    let mine = LIST[r]!.text.slice(0, item.o).split("O").length - 1;
    item.in.forEach((name, k) => {
      const holder = new Group();
      const inner = name === "roda" ? theWheel.clone() : name === "ban" ? theTube.clone() : name === "tunggu" ? spinner() : dishes[name]!.clone();
      inner.visible = true; // a copy may be made while the wheel's own is hidden
      holder.add(inner);
      three.scene.add(holder);
      const t0 = rowTime(r) + 13 + Math.abs(k - mine) * 4;
      if (name === "soto" && k === 1) inner.rotation.z = 2.4;
      engine.derive(holder, [listV, gaze], (p, g) => {
        const s = w().slots[k]!, v = p.v!;
        const u = seg(v, t0, t0 + 15);
        const kn = knocked(hit("coral", s.x, v), 1, plan.H, k + r * 5);
        const grow = u <= 0 ? 0.0001 : Math.max(0.0001, 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2);
        return { x: s.x - plan.W / 2 + kn.x!, y: plan.H / 2 - s.y - kn.y!, scale: s.r * grow, rotate: -kn.rotate! - (name === "tunggu" ? Math.floor(v / 3) * 36 : name === "roda" || name === "ban" ? v * 3 : 0), rotateX: g.y! * 30, rotateY: 200 * (1 - out(u)) + g.x! * 40, opacity: u > 0 && v < V.coral + 78 ? 1 : 0 };
      });
    });
  });

  const wakes = (k: "coral" | "night" | "jungle", x: number, v: number, late = 0, len = 15) => {
    const t = reach(k, x) + 7 + late;
    return seg(v, t, t + len);
  };
  const gasV = between(V.coral, V.night + 96);
  const gaspol = setLetters(() => words.gaspol, COLOR.cream, [gasV, orb], (l, i, _n, p, o) => {
    const v = p.v!;
    const up = wake(wakes("coral", l.x, v, i));
    const s = plan.gaspol;
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.2, seg(v, V.coralIn - 26, V.coralIn - 14) * clamp(Math.hypot(o.x! - s.x, o.y! - s.y) / (s.r * 0.8), 0, 1));
    const kn = knocked(hit("night", l.x, v), -1, plan.H, i);
    return { z: v >= V.night ? 24 : 12, perspective: plan.H * 1.4, x: g.x + kn.x!, y: g.y + kn.y!, rotate: g.rotate + kn.rotate!, rotateX: up.rotateX!, opacity: up.opacity! };
  });
  when(V.coralIn, () => jolt(gaspol, () => words.gaspol, () => plan.gaspol, 1.15));

  const nasV = between(V.night, V.jungle + 98);
  const nasgor = setLetters(() => words.nasgor, COLOR.yolk, [nasV, orb], (l, i, _n, p, o) => {
    const v = p.v!;
    const up = wake(wakes("night", l.x, v, i));
    const s = plan.nasgor;
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.2, seg(v, V.nightIn - 20, V.nightIn - 10) * (1 - seg(v, V.table + 20, V.tableIn)) * clamp(Math.hypot(o.x! - s.x, o.y! - s.y) / (s.r * 0.8), 0, 1));
    const kn = knocked(hit("jungle", l.x, v), 1, plan.H, i);
    return { z: v >= V.jungle ? 34 : 22, perspective: plan.H * 1.4, x: g.x + kn.x!, y: g.y + kn.y!, rotate: g.rotate + kn.rotate!, rotateX: up.rotateX!, opacity: up.opacity! };
  });
  when(V.nightIn, () => jolt(nasgor, () => words.nasgor, () => plan.nasgor, 1.0));

  // The place in the word that the wheel leaves empty while it is a plate on the table.
  const hole = make("hole");
  const placeHole = () => { const c = plan.nasgor; hole.style.cssText += `;left:${c.x - c.r}px;top:${c.y - c.r}px;width:${c.r * 2}px;height:${c.r * 2}px`; };
  placeHole();
  refit.push(placeHole);
  engine.derive(hole, [nasV], (p) => {
    const u = seg(p.v!, V.table, V.table + 14), kn = knocked(hit("jungle", plan.nasgor.x, p.v!), 1, plan.H, 4);
    return { ...kn, z: p.v! >= V.jungle ? 34 : 21, scale: u <= 0 ? 0.001 : 0.86 + 0.14 * out(u), opacity: u > 0 ? 1 : 0 };
  });

  const DEEP = 4.4; // screens from the gate to the pool
  const cam = (v: number) => plan.H * DEEP * seg(v, V.fall + 4, V.splash) ** 1.35;
  const junV = between(V.jungle, V.pool + 6);
  const gomblang = setLetters(() => words.gomblang, COLOR.bamboo, [junV, orb], (l, i, _n, p) => {
    const v = p.v!;
    const up = wake(wakes("jungle", l.x, v, 5 + i));
    const hang = Math.sin(seg(v, V.loose, V.fall + 20) * 9 + i) * 3 * seg(v, V.loose, V.loose + 8);
    return { z: 36, perspective: plan.H * 1.4, y: -cam(v), rotate: hang, rotateX: up.rotateX!, opacity: v > V.fall + 130 ? 0 : up.opacity! };
  });
  when(V.jungleIn, () => jolt(gomblang, () => words.gomblang, () => plan.gomblang, 0.5));

  // --- Paper that stands up in the wheel's wake ------------------------------------------------------------------------------
  interface Prop { src: string; x: number; foot: number; h: number; z: number; sway?: number; flip?: boolean; late?: number }
  const RATIO: Record<string, number> = { tanaman: 928 / 428, kelapa: 438 / 598, rumah: 648 / 364, tugu: 268 / 628, awan: 358 / 178, tenda: 1228 / 788, lampu: 1228 / 218, pakis: 548 / 448, "pakis-muda": 548 / 448, pisang: 648 / 668, monstera: 648 / 628, gapura: 1228 / 928, "gapura-tinggi": 828 / 1348, cipratan: 828 / 528 };
  const paper = (k: "coral" | "night" | "jungle", props: () => Prop[], v: Moved<Node>, leave: (v: number, x: number, i: number) => Pose) => {
    props().forEach((_, i) => {
      const node = make("paper", `<img src="/roda/${props()[i]!.src}.webp" alt="" decoding="async">`);
      const place = () => { const q = props()[i]!; const w = q.h * RATIO[q.src]!; node.style.cssText += `;left:${q.x - w / 2}px;top:${q.foot - q.h}px;width:${w}px;height:${q.h}px`; if (q.flip) (node.firstElementChild as HTMLElement).style.transform = "scaleX(-1)"; };
      place();
      refit.push(place);
      engine.derive(node, [v, gaze], (p, g) => {
        const q = props()[i]!;
        const up = wake(wakes(k, q.x, p.v!, q.late ?? 0, 18));
        const bye = leave(p.v!, q.x, i);
        return { z: bye.z ?? q.z, perspective: plan.H * 1.6, x: (bye.x ?? 0) + g.x! * (q.sway ?? 0), y: bye.y ?? 0, rotate: (bye.rotate ?? 0) + g.x! * (q.sway ?? 0) * 0.1, rotateX: up.rotateX!, opacity: up.opacity! * (bye.opacity ?? 1) };
      });
    });
  };
  const sweep = (k: "night" | "jungle", over: number) => (v: number, x: number, i: number): Pose => {
    if (v < V[k]) return {};
    const kn = knocked(hit(k, x, v), k === "night" ? -1 : 1, plan.H, i);
    return { ...kn, z: over };
  };
  paper("coral", () => {
    const { H, phone, ground: g, W } = plan;
    const f = g - H * 0.035;
    return phone
      ? [{ src: "awan", x: W * 0.8, foot: H * 0.09, h: H * 0.06, z: 11 }, { src: "tugu", x: W * 0.12, foot: f, h: H * 0.34, z: 11 }, { src: "rumah", x: W * 0.76, foot: f, h: H * 0.16, z: 11 }, { src: "tanaman", x: W * 0.36, foot: f + 4, h: H * 0.13, z: 13 }, { src: "kelapa", x: W * 0.97, foot: f + 6, h: H * 0.4, z: 13, sway: 14 }]
      : [{ src: "awan", x: W * 0.2, foot: H * 0.13, h: H * 0.13, z: 11, sway: -10 }, { src: "awan", x: W * 0.62, foot: H * 0.1, h: H * 0.09, z: 11, sway: -16, flip: true }, { src: "tugu", x: W * 0.265, foot: f, h: H * 0.58, z: 11 }, { src: "rumah", x: W * 0.11, foot: f, h: H * 0.3, z: 12 }, { src: "tanaman", x: W * 0.46, foot: f + 4, h: H * 0.27, z: 12 }, { src: "rumah", x: W * 0.83, foot: f, h: H * 0.27, z: 12, flip: true }, { src: "kelapa", x: W * 0.62, foot: f + 6, h: H * 0.5, z: 11, sway: 10 }, { src: "kelapa", x: W * 0.985, foot: f + 8, h: H * 0.5, z: 13, sway: 22, flip: true }];
  }, gasV, sweep("night", 23));

  paper("night", () => {
    const { H, W, phone, table: t } = plan;
    return phone
      ? [{ src: "lampu", x: W * 0.62, foot: W * 0.16, h: W * 0.17, z: 21 }, { src: "tenda", x: W * 0.5, foot: H * 0.775, h: H * 0.27, z: 22 }]
      : [{ src: "lampu", x: W * 0.36, foot: W * 0.08, h: W * 0.09, z: 21 }, { src: "lampu", x: W * 0.86, foot: W * 0.08, h: W * 0.09, z: 21, flip: true }, { src: "tenda", x: t.x, foot: H * 0.95, h: H * 0.54, z: 22 }];
  }, nasV, sweep("jungle", 33));

  const lift = (v: number): Pose => ({ y: -cam(v), opacity: v > V.fall + 150 ? 0 : 1 });
  paper("jungle", () => {
    const { H, W, phone } = plan;
    const list: Prop[] = [phone ? { src: "gapura-tinggi", x: W / 2, foot: H * 0.95, h: W * 0.98 / RATIO["gapura-tinggi"]!, z: 35 } : { src: "gapura", x: W / 2, foot: H * 0.95, h: H * 0.93, z: 35 }];
    const plants: Prop[] = phone
      ? [{ src: "pisang", x: W * 0.02, foot: H * 0.72, h: H * 0.4, z: 32, sway: 8 }, { src: "pisang", x: W * 1.0, foot: H * 0.66, h: H * 0.36, z: 32, sway: 8, flip: true }, { src: "monstera", x: W * 0.94, foot: H * 1.02, h: H * 0.3, z: 60, sway: 22 }, { src: "pakis", x: W * 0.1, foot: H * 1.02, h: H * 0.25, z: 60, sway: 20 }, { src: "pakis-muda", x: W * 0.55, foot: H * 1.04, h: H * 0.16, z: 61, sway: 30 }]
      : [{ src: "pisang", x: W * 0.09, foot: H * 0.98, h: H * 0.86, z: 32, sway: 8 }, { src: "pisang", x: W * 0.92, foot: H * 0.96, h: H * 0.8, z: 32, sway: 8, flip: true }, { src: "kelapa", x: W * 0.2, foot: H * 0.95, h: H * 0.8, z: 31, sway: 5 }, { src: "kelapa", x: W * 0.8, foot: H * 0.95, h: H * 0.7, z: 31, sway: 5, flip: true }, { src: "monstera", x: W * 0.9, foot: H * 1.05, h: H * 0.52, z: 60, sway: 26 }, { src: "pakis", x: W * 0.08, foot: H * 1.05, h: H * 0.42, z: 60, sway: 24 }, { src: "pakis-muda", x: W * 0.27, foot: H * 1.06, h: H * 0.28, z: 61, sway: 34 }, { src: "pakis-muda", x: W * 0.72, foot: H * 1.07, h: H * 0.26, z: 61, sway: 36, flip: true }];
    return [...list, ...plants];
  }, junV, lift);

  // --- You, cut out of your own photo ---------------------------------------------------------------------------------------
  const rider = byId.get(10);
  const doll = make("doll", rider ? `<i class="edge"></i><i class="me" style="background-image:url('${rider.url.replace("/upload/", "/upload/c_crop,x_214,y_461,w_452,h_511/f_auto,q_auto/")}')"></i>` : "");
  const dollAt = () => { const h = plan.H * (plan.phone ? 0.37 : 0.56); return { h, w: (h * 452) / 511, x: plan.W * (plan.phone ? 0.37 : 0.455), foot: plan.ground + plan.H * 0.03 }; };
  const placeDoll = () => { const d = dollAt(); doll.style.cssText += `;left:${d.x - d.w / 2}px;top:${d.foot - d.h}px;width:${d.w}px;height:${d.h}px`; };
  placeDoll();
  refit.push(placeDoll);
  const bye = sweep("night", 25);
  engine.derive(doll, [gasV, gaze], (p, g) => {
    const up = wake(seg(p.v!, V.coralIn + 6, V.coralIn + 26));
    const b = bye(p.v!, dollAt().x, 2);
    return { z: b.z ?? 15, perspective: plan.H * 1.6, x: (b.x ?? 0) + g.x! * 18, y: b.y ?? 0, rotate: (b.rotate ?? 0), rotateX: up.rotateX!, rotateY: g.x! * 9, opacity: up.opacity! };
  });

  // --- The table --------------------------------------------------------------------------------------------------------------
  const cloth = make("cloth");
  const placeCloth = () => { const t = plan.table, rx = plan.phone ? plan.W * 0.47 : plan.H * 0.55; cloth.style.cssText += `;left:${t.x - rx}px;top:${t.y + plan.H * 0.03 - rx * 0.4}px;width:${rx * 2}px;height:${rx * 0.88}px`; };
  placeCloth();
  refit.push(placeCloth);
  engine.derive(cloth, [nasV], (p) => {
    const u = seg(p.v!, V.table, V.tableIn);
    const kn = sweep("jungle", 33)(p.v!, plan.table.x, 1);
    return { z: kn.z ?? 24, x: kn.x ?? 0, y: kn.y ?? 0, rotate: kn.rotate ?? 0, scale: u <= 0 ? 0.001 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2, opacity: u > 0 ? 1 : 0 };
  });

  // --- The falls ----------------------------------------------------------------------------------------------------------------
  const fallT = awake(V.fall, V.pool + 10);
  const T = 1400;
  const side = (flip: boolean) => {
    const node = make(`cliff${flip ? " cliff-r" : ""}`);
    engine.derive(node, [junV, gaze], (p, g) => {
      const c = cam(p.v!), k = plan.phone ? 0.5 : 1;
      return { z: 40, x: g.x! * 20, y: c < plan.H ? plan.H - c : -((c - plan.H) % (T * k)), opacity: p.v! > V.fall && p.v! < V.pool + 4 ? 1 : 0 };
    });
  };
  const falls = make("falls", [["air-3", 0.2, 26], ["air-3", 0.8, 31], ["air-2", 0.33, 40], ["air-2", 0.67, 44], ["air-1", 0.5, 62]].map(([s, x]) => `<i style="--x:${x};background-image:url('/roda/${s}.webp')" class="${s}"></i>`).join(""));
  engine.derive(falls, [junV], (p) => ({ z: 38, y: Math.max(0, plan.H - cam(p.v!)), opacity: p.v! > V.fall && p.v! < V.pool + 4 ? 1 : 0 }));
  [...falls.children].forEach((n, i) => engine.derive(n as HTMLElement, [fallT, junV], (t, p) => {
    const tile = 900 * (plan.phone ? 0.6 : 1);
    return { y: ((t.t! * [330, 370, 470, 520, 700][i]! - cam(p.v!) * 0.25 + 1e5 * tile) % tile) - tile };
  }));
  const brow = make("brow");
  engine.derive(brow, [junV], (p) => ({ z: 43, y: plan.H - cam(p.v!), opacity: p.v! > V.fall && p.v! < V.fall + 150 ? 1 : 0 }));
  side(false);
  side(true);

  // Plants on the way down wake as they come by.
  const ledge = [[0.1, 0.7, "pakis-muda"], [0.91, 1.15, "monstera"], [0.06, 1.75, "pisang"], [0.94, 2.3, "pakis"], [0.1, 2.9, "monstera"], [0.92, 3.35, "pakis-muda"], [0.05, 3.8, "pakis"]] as const;
  ledge.forEach(([x, y, src], i) => {
    const node = make("paper", `<img src="/roda/${src}.webp" alt="" decoding="async">`);
    const place = () => { const h = plan.phone ? plan.H * 0.2 : plan.H * 0.4, w = h * RATIO[src]!; node.style.cssText += `;left:${plan.W * x - w / 2}px;top:${plan.H - h}px;width:${w}px;height:${h}px`; };
    place();
    refit.push(place);
    engine.derive(node, [junV, gaze], (p, g) => {
      const top = plan.H * y - cam(p.v!); // how far its foot still is below the screen's
      const u = clamp(-top / (plan.H * 0.3), 0, 1);
      const up = wake(u);
      return { z: 41 + (i % 2) * 20, perspective: 1200, x: g.x! * 30, y: top, rotate: x < 0.5 ? 16 : -16, rotateX: up.rotateX!, opacity: top < -plan.H * 1.6 ? 0 : up.opacity! };
    });
  });

  // --- BYUR! ----------------------------------------------------------------------------------------------------------------------
  const poolV = between(V.splash - 40, V.ringIn + 10);
  const waves = [["back", 58, 0], ["front", 62, 1]] as const;
  waves.forEach(([c, z, k]) => {
    const node = make(`wave wave-${c}`, "<i></i>");
    engine.derive(node, [poolV, fallT], (p, t) => {
      const v = p.v!;
      const y = mix(mix(1.16, 0.62 + k * 0.1, io(seg(v, V.splash - 34, V.splash - 2))), -0.02 - 120 / plan.H, io(seg(v, V.splash + 6 + (1 - k) * 4, V.pool - 2)));
      return { z, y: plan.H * y + Math.sin(t.t! * 2 + k * 2) * 6, x: Math.sin(t.t! * (0.9 + k * 0.3) + k) * 26, opacity: v > V.splash - 36 && v < V.ringIn ? 1 : 0 };
    });
  });
  const crown = make("paper", `<img src="/roda/cipratan.webp" alt="">`);
  const placeCrown = () => { const w = plan.phone ? plan.W * 0.96 : plan.H * 0.95, h = w / RATIO.cipratan!; crown.style.cssText += `;left:${plan.W / 2 - w / 2}px;top:${plan.H * 0.76 - h}px;width:${w}px;height:${h}px`; };
  placeCrown();
  refit.push(placeCrown);
  engine.derive(crown, [poolV], (p) => {
    const u = seg(p.v!, V.splash - 3, V.splash + 12), d = seg(p.v!, V.splash + 14, V.splash + 34);
    return { z: 61, scaleY: u <= 0 ? 0.001 : (1 + 2.6 * (u - 1) ** 3 + 1.6 * (u - 1) ** 2) * (1 - d * 0.7), scaleX: 0.6 + 0.4 * out(u) + d * 0.3, y: d * plan.H * 0.4, opacity: u > 0 && d < 1 ? 1 : 0 };
  });
  const poolT = awake(V.splash, V.ringIn);
  setLetters(() => words.byur, COLOR.foam, [poolV, poolT], (l, i, _n, p, t) => {
    const u = seg(p.v!, V.splash + 1 + i * 2.4, V.splash + 30 + i * 2.4);
    const gone = seg(p.v!, V.ring + i * 2, V.ring + 30 + i * 2);
    const from = plan.H * 0.76 - (l.y - l.h / 2);
    const s = -0.75 + 1.75 * u; // up past its place, then down into it
    const y = u <= 0 ? from : from * (1 - u) - plan.H * 0.34 * (1 - s * s) * (1 - u * u);
    const bob = u * (1 - gone);
    return { z: 64, x: (plan.W / 2 - l.x) * (1 - out(u)), y: y + Math.sin(t.t! * 1.5 + i * 0.9) * plan.H * 0.013 * bob - gone * gone * plan.H * 0.7, rotate: (1 - out(u)) * (i - 2) * 70 + Math.sin(t.t! * 1.1 + i * 1.7) * 3.4 * bob, scale: 0.3 + 0.7 * out(u), opacity: u > 0 && gone < 1 ? 1 : 0 };
  });
  // Rings that go out from where the wheel went under.
  for (let i = 0; i < 5; i++) {
    const ring = make("ripple");
    engine.derive(ring, [poolV, poolT], (p, t) => {
      const u = (t.t! * 0.16 + i / 5) % 1;
      const on = seg(p.v!, V.splash + 24, V.pool + 10) * (1 - seg(p.v!, V.ring, V.ring + 30));
      return { z: 63, x: plan.pool.x - 500, y: plan.pool.y - 500, scale: 0.12 + u * (plan.phone ? 0.75 : 1.5), opacity: on * (1 - u) * 0.75 };
    });
  }
  // Drops: one small throw each, on the canvas.
  const chance = seeded(48);
  when(V.splash, () => {
    if (engine.motionReduced()) return;
    for (let i = 0; i < 150; i++) {
      const a = -Math.PI / 2 + (chance() - 0.5) * 2.1, power = plan.H * (0.7 + chance() * 1.5), r = 3 + chance() ** 2 * (plan.phone ? 11 : 17);
      const drop = engine.element({ name: "drop", r, tone: Math.floor(chance() * 3) } as Drop, { x: plan.W / 2 + (chance() - 0.5) * plan.W * 0.2, y: plan.H * 0.76, scale: 1 });
      drop.remove(throwOut, { vx: Math.cos(a) * power * 0.8, vy: Math.sin(a) * power, ms: 1500, gravity: plan.H * 2.6, fade: false });
    }
  });

  // --- The photos ------------------------------------------------------------------------------------------------------------------
  const cards = photos.map((p, i) => {
    const node = make("card", `<img alt="" decoding="async" draggable="false">`);
    node.dataset.n = String(i);
    return node;
  });
  const shape: number[] = photos.map(() => 0.75);
  const loadCard = (i: number) => {
    const img = cards[i]!.firstElementChild as HTMLImageElement;
    if (img.src) return;
    img.onload = () => { if (img.naturalWidth > img.naturalHeight) cards[i]!.classList.add("wide"); shape[i] = img.naturalWidth / img.naturalHeight; };
    img.src = sized(photos[i]!.url, 520);
  };
  const first = new Set([...SBY, ...NGJ, ...CURUG]);
  photos.forEach((p, i) => first.has(p.id) && loadCard(i));
  setTimeout(() => photos.forEach((_, i) => loadCard(i)), 1800);

  const BASE = 260; // the card's own width in px; poses scale it
  const home = photos.map((p) => ({ sby: SBY.indexOf(p.id), ngj: NGJ.indexOf(p.id), curug: CURUG.indexOf(p.id) }));
  const away = photos.map(() => ({ a: chance() * TAU, r: 0.9 + chance() * 0.5, turn: (chance() - 0.5) * 300 }));
  const hidden: Pose = { x: 0, y: 0, z: 0, scale: 0.001, rotate: 0, rotateX: 0, rotateY: 0, perspective: 1200, opacity: 0 };
  const pose = (x: number, y: number, w: number, more: Pose = {}): Pose => ({ ...hidden, x, y, scale: w / BASE, opacity: 1, ...more });

  const inSurabaya = (k: number, v: number): Pose => {
    // Flung off the tyre, along the way it turns.
    const { W, H, phone, gaspol: s } = plan;
    const u = seg(v, V.coralIn + 16 + k * 12, V.coralIn + 52 + k * 12);
    if (u <= 0) return hidden;
    const to = phone ? [[0.79, 0.525], [0.77, 0.755]][k]! : [[0.735, 0.665], [0.885, 0.625]][k]!;
    const w = phone ? W * 0.33 : H * 0.27;
    const e = out(u);
    const x = mix(s.x, W * to[0]!, e) + Math.sin(Math.PI * e) * W * (k ? 0.08 : -0.16);
    const y = mix(s.y, H * to[1]!, e) - Math.sin(Math.PI * e) * H * 0.26;
    const b = sweep("night", 26)(v, W * to[0]!, k + 3);
    return pose(x + (b.x ?? 0), y + (b.y ?? 0), w * mix(0.25, 1, e), { z: b.z ?? (u < 0.45 ? 11 : 16), rotate: (1 - e) * -420 + [-5, 6][k]! + (b.rotate ?? 0), rotateY: (1 - e) * 120 });
  };
  const inNganjuk = (k: number, v: number): Pose => {
    // Standing on the edge of a turning table.
    const { W, H, phone, table: t } = plan;
    const u = seg(v, V.table + 22 + k * 7, V.table + 52 + k * 7);
    if (u <= 0) return hidden;
    const turn = seg(v, V.tableIn, V.tableEnd - 6);
    // It rests a while with each photo in front.
    const s = turn * 3, step = Math.floor(s) + io(clamp((s - Math.floor(s) - 0.45) / 0.55, 0, 1));
    const a = Math.PI / 2 + 0.62 - ((k - step) / 3) * TAU; // the one in front stands a little to the left, so the plate stays in view
    const rx = phone ? W * 0.34 : H * 0.52, ry = phone ? H * 0.075 : H * 0.12;
    const near = (Math.sin(a) + 1) / 2;
    const w = (phone ? W * 0.42 : H * 0.33) * mix(0.56, 1, near);
    const e = out(u);
    const x = t.x + Math.cos(a) * rx, y = t.y + Math.sin(a) * ry + H * 0.055 - w * 0.36;
    const b = sweep("jungle", 34)(v, t.x, k + 1);
    return pose(mix(t.x, x, e) + (b.x ?? 0), mix(-H * 0.3, y, e) - Math.sin(Math.PI * e) * H * 0.1 + (b.y ?? 0), w, { z: v >= V.jungle ? 34 : near > 0.5 ? 60 + Math.round(near * 9) : 25 + Math.round(near * 9), rotate: (1 - e) * 200 + (b.rotate ?? 0), rotateY: -Math.cos(a) * 34 });
  };
  const inFalls = (k: number, v: number): Pose => {
    const { W, H, phone } = plan;
    const u = (v - (V.fall + 34 + k * 15)) / 92;
    if (u <= 0 || u >= 1) return hidden;
    const lane = phone ? [0.3, 0.72, 0.42, 0.66][k % 4]! : [0.27, 0.72, 0.38, 0.63, 0.2, 0.8][k % 6]!;
    const w = (phone ? W * 0.42 : H * 0.34) * (k % 3 === 0 ? 1.12 : 0.94);
    return pose(W * lane + Math.sin(u * 7 + k * 2.1) * W * (phone ? 0.07 : 0.045), mix(-H * 0.32, H * 1.34, u), w, { z: k % 3 === 0 ? 57 : 44, rotate: Math.sin(u * 6 + k) * 17, rotateX: Math.cos(u * 8 + k) * 30, rotateY: Math.sin(u * 7 + k * 1.3) * 38 });
  };
  const onPool = (k: number, v: number, t: number): Pose => {
    const { W, H, phone, pool: c } = plan;
    const u = seg(v, V.pool - 6 + k * 3.4, V.pool + 18 + k * 3.4);
    if (u <= 0) return hidden;
    const a = (k / 12) * TAU + v * 0.0052 + t * 0.03;
    const x = c.x + Math.cos(a) * (phone ? W * 0.375 : W * 0.35), y = c.y + Math.sin(a) * (phone ? H * 0.265 : H * 0.215);
    const grow = 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
    return pose(x + Math.sin(t * 0.9 + k) * 5, y + Math.cos(t * 1.1 + k * 2) * 6, (phone ? W * 0.215 : H * 0.185) * Math.max(0.001, grow), { z: 65, rotate: Math.sin(t * 0.7 + k * 1.9) * 5 + Math.cos(a) * 9, rotateX: 12 * Math.sin(t * 1.3 + k) });
  };
  const N = photos.length;
  const pitch = 360 / N;
  const lit = { n: -1 };
  engine.deriveAll(cards, [page, poolT, push], (p, t, h) => {
    const v = p.v!;
    const z = v > V.ring ? zoomAt(plan, v) : undefined;
    const turned = v > V.ring ? spinAt(v) + (v > V.near ? pushed(h.x!) : 0) : 0;
    return photos.map((_, i) => {
      const at = home[i]!;
      if (z === undefined) {
        if (at.sby >= 0 && v > V.coralIn && v < V.night + 96) return inSurabaya(at.sby, v);
        if (at.ngj >= 0 && v > V.table && v < V.jungle + 98) return inNganjuk(at.ngj, v);
        if (at.curug >= 0 && v > V.fall) return v < V.pool - 6 + at.curug * 3.4 ? inFalls(at.curug, v) : onPool(at.curug, v, t.t!);
        return hidden;
      }
      // On the wheel of photos.
      const deg = i * pitch + turned;
      const a = ((deg - 90) * Math.PI) / 180;
      const R = RIM * plan.hub.r * z.k;
      const w = CARD * plan.hub.r * z.k;
      const wide = shape[i]! > 1;
      const tx = z.x + Math.cos(a) * R, ty = z.y + Math.sin(a) * R;
      if (z.u > 0.4 && (tx < -w * 1.5 || tx > plan.W + w * 1.5 || ty > plan.H + w * 2)) return hidden;
      const u = io(seg(v, V.ring + (i / N) * 34, V.ring + 40 + (i / N) * 34));
      const face = pose(tx, ty, w * (wide ? 1.06 : 1), { z: 84, rotate: ((deg + 540) % 360) - 180 });
      if (u >= 1) return face;
      const from = at.curug >= 0 ? onPool(at.curug, v, t.t!) : pose(z.x + Math.cos(away[i]!.a) * plan.W * away[i]!.r, z.y + Math.sin(away[i]!.a) * plan.H * away[i]!.r, plan.phone ? 90 : 150, { rotate: away[i]!.turn });
      // In along a spiral, not a straight line.
      const swirl = Math.sin(Math.PI * u) * 0.9, dx = mix(from.x!, tx, u) - z.x, dy = mix(from.y!, ty, u) - z.y;
      return { ...face, x: z.x + dx * Math.cos(swirl) - dy * Math.sin(swirl), y: z.y + dx * Math.sin(swirl) + dy * Math.cos(swirl), scale: mix(from.scale!, face.scale!, u), rotate: mix(from.rotate!, face.rotate!, u) + 180 * swirl * (1 - u), opacity: 1 };
    });
  });

  // --- The last sheet, round like the wheel ------------------------------------------------------------------------------------------
  const disc = make("disc");
  engine.derive(disc, [between(V.ring - 2, V.ringIn + 10)], (p) => {
    const u = io(seg(p.v!, V.ring, V.ring + 46));
    const need = Math.hypot(plan.W, plan.H * 1.3);
    return { z: 72, x: plan.pool.x - 1000, y: plan.pool.y - 1000, scale: Math.max(0.0001, (need / 1000) * u), opacity: u > 0 ? 1 : 0 };
  });
  engine.derive(gl, [page], (p) => ({ z: p.v! > V.ring - 60 ? 80 : p.v! > V.splash + 10 ? 70 : 50 }));

  // --- Words to read ----------------------------------------------------------------------------------------------------------------
  const say = (cls: string, html: string, a: number, b: number, color: string) => {
    const node = make(`say ${cls}`, html);
    node.style.color = color;
    engine.derive(node, [between(a - 2, b + 14)], (p) => {
      const u = out(seg(p.v!, a, a + 12)), d = seg(p.v!, b, b + 10);
      return { z: 90, y: 26 * (1 - u) - 26 * d, opacity: a <= 0 ? 1 - d : u * (1 - d) };
    });
    return node;
  };
  const text = (id: number) => (byId.get(id)?.caption ?? "").replace(/[&<>]/g, "").replace(/\*/g, "");
  say("say-open", `<p>Cerita naik Vario dari Surabaya ke Bandung. ${photos.length} foto, satu roda.</p><p class="hint">Gulir, nanti rodanya jalan.</p>`, -1, V.rev + 20, COLOR.ink);
  say("say-gas", `<b>Surabaya</b><p>${text(10)}</p>`, V.coralIn + 30, V.coralEnd - 6, COLOR.ink);
  NGJ.forEach((id, i) => { const span = (V.tableEnd - 6 - V.tableIn) / 3; const a = V.tableIn + (i - 0.18) * span; say("say-nas", `<b>Nganjuk</b><p>${text(id)}</p>`, a, a + span * (i === 2 ? 0.98 : 0.72), COLOR.cream); });
  say("say-gom", `<b>Purwokerto</b><p>Masuk hutan dulu. Ada yang goyang di papan nama itu.</p>`, V.jungleIn + 6, V.fall - 4, COLOR.cream);
  say("say-byur", `<p>Lho, huruf O-nya mana?<br>Masih di dasar. Tunggu.</p>`, V.pool - 4, V.tube - 8, COLOR.foam);
  const cap2 = say("say-ring", `<b></b><p></p>`, V.nearIn - 6, V.end + 40, COLOR.ink);
  say("say-turn", `<p>Semua foto naik ke satu roda.</p>`, V.ringIn - 6, V.near + 14, COLOR.ink);
  engine.derive(new Ghost("caption"), [page, push], (p, h) => {
    if (p.v! > V.nearIn - 40) {
      const n = (((Math.round(-(spinAt(p.v!) + pushed(h.x!)) / pitch) % N) + N) % N);
      if (n !== lit.n) {
        lit.n = n;
        const q = photos[n]!;
        cap2.firstElementChild!.textContent = q.stop;
        cap2.lastElementChild!.textContent = q.caption.replace(/\*/g, "");
      }
    }
    return { shown: lit.n };
  });

  // --- A hand on the wheel -------------------------------------------------------------------------------------------------------------
  const grip = make("grip");
  engine.derive(grip, [page], (p) => ({ z: p.v! > V.nearIn - 10 ? 88 : 0, y: p.v! > V.nearIn - 10 ? 0 : plan.H * 3 }));
  const stopsNow = () => { const s = spinAt(now), one = (pitch * Math.PI * rimPx()) / 180, off = (-s * Math.PI * rimPx()) / 180; return { x: Array.from({ length: N * 8 }, (_, i) => off + (i - N * 4) * one) }; };
  drag(grip, { grab: () => handOnWheel.grab(), move: (dx: number) => handOnWheel.move(dx, 0), drop: () => handOnWheel.drop(snapTo, { stops: stopsNow(), slowing: 420 }) } as never, { axis: "x" });
  const turnBy = (n: number) => {
    const here = push.pose().x ?? 0, all = stopsNow().x, one = (pitch * Math.PI * rimPx()) / 180;
    const goal = all.reduce((a, b) => (Math.abs(b - (here - n * one)) < Math.abs(a - (here - n * one)) ? b : a));
    push.run(springTo, { to: { x: goal }, stiffness: 120, damping: 16 }, { lane: handOnWheel.lane });
  };
  grip.addEventListener("click", (e) => { const d = (e.clientX - plan.W / 2) / (CARD * plan.hub.r * plan.near * 1.1); if (Math.abs(d) > 0.5) turnBy(Math.round(d)); });
  addEventListener("keydown", (e) => { if (now > V.nearIn && (e.key === "ArrowRight" || e.key === "ArrowLeft")) turnBy(e.key === "ArrowRight" ? 1 : -1); });
  const again = make("again", "Dari Surabaya lagi", "button") as HTMLButtonElement;
  engine.derive(again, [between(V.end - 40, V.end)], (p) => { const u = seg(p.v!, V.end - 34, V.end - 16); return { z: u > 0 ? 95 : 0, opacity: u, y: 30 * (1 - out(u)), scale: 1 }; });
  again.addEventListener("click", () => { scrollTo({ top: 0, behavior: "instant" }); scroll.value.set(0, { jump: true }); });

  // --- Open --------------------------------------------------------------------------------------------------------------------------------
  addEventListener("resize", () => {
    const before = plan;
    if (stage.clientWidth === before.W && Math.abs(probe.clientHeight - before.H) < 2) { size(); engine.draw(); return; }
    lay();
    size();
    refit.forEach((f) => f());
    // Every place is read from the plan, so one nudge of the scroll lays the page out again.
    const s = scroll.value.current;
    scroll.value.set(s + 1e-6, { jump: true });
    scroll.value.set(s, { jump: true });
    engine.draw();
  });
  await three.warm([body]);
  document.documentElement.classList.add("ready");
  intro.run((t) => (t > 1500 ? null : { u: t / 1300 }), {}, { at: engine.time().current + 120 });
  // The wheel rolls in from the left and drops into its place.
  bodyMoved.lane("arrive", { mode: "add" });
  bodyMoved.run((t) => { const u = clamp((t - 420) / 900, 0, 1); return u >= 1 ? null : { x: -(plan.roda.x + plan.roda.r * 2) * (1 - out(u)), y: Math.abs(Math.cos(u * Math.PI * 2.5)) * plan.H * 0.16 * (1 - u) }; }, {}, { lane: "arrive" });
  spun.run((t) => { const u = clamp((t - 420) / 900, 0, 1); return u >= 1 ? null : { rotate: 500 * (1 - out(u)) }; }, {}, { lane: "arrive" });
  const land = () => jolt(roda, () => words.roda, () => plan.roda, 0.8);
  setTimeout(() => !engine.motionReduced() && land(), 1180);
}

ready(start().catch((e) => { console.error(e); document.documentElement.classList.add("ready", "failed"); }));
