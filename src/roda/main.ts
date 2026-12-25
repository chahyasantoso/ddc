/** RODA: one wheel rolls from Surabaya to Bandung and is the O of every word on the way. Moved by gerak. */
import { createEngine, type Element as Moved, type Engine } from "gerak";
import {
  createCanvasWriter, createDomWriter, createFrameClock, createFrameRecorder, drag, isDomNode, obeyReducedMotion, pauseWhenHidden, ready,
  routeWriters, scrollValue, showFrames,
} from "gerak/dom";
import { clamp, createHand, kick, mix, seeded, snapTo, springTo, throwOut } from "gerak/moves";
import { createThreeWriter } from "gerak/three";
import { CircleGeometry, Group, Mesh, MeshBasicMaterial, Object3D } from "three";
import { sized } from "../ride/text";
import { CARD_KEYS, photoCards } from "./cards";
import { type Drop, drawDrop } from "./drops";
import { type Glimpse, WIDTHS } from "./pictures";
import { createStage } from "./stage";
import {
  CARD, COLOR, giveWay, goodAt, type Ground, hop, io, KINDS, knocked, type Letter, orbAt, out, type Plan, type Pose, RIM, ROLLS, seg,
  setColumn, setWord, sheetAt, type Slot, spinAt, TAU, turnOf, V, wake, waterAt, type Word, zoomAt,
} from "./score";
import { type Cut, dish, spinner, tube, wheel } from "./things";
import { createViewer } from "./viewer";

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
  soto: { photo: 21, of: [810, 1080], at: [405, 651, 402, 396, 0], shape: "plate", back: 0xc8202f, glow: 1.5 },
  baso: { photo: 43, of: [810, 1080], at: [423, 675, 372, 290, 3], shape: "bowl", back: 0xf4f6f4, glow: 1.1 },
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
const SBY = [9, 10], NGJ = [11, 12, 13], WSB = [16, 14, 15], PWT = [17, 18, 19, 20, 21, 22], TSM = [40, 41, 42, 43, 39];
const BDG = [44, 45, 46, 47, 48, 49, 50, 53, 52, 54, 55, 56, 57], LAYAR = [44, 47, 48, 54, 57]; // the second ones take turns on the big screen
/** The page's level of the wheel. Paper and photos with a lower one lie behind it. */
const WHEEL_LEVEL = 100;
const CURUG = [24, 25, 31, 27, 32, 33, 26, 34, 35, 36, 37, 38];
/** The photos of each section by id, in the order in which they show. */
const SECTIONS = { sby: SBY, ngj: NGJ, wsb: WSB, pwt: PWT, curug: CURUG, tsm: TSM, bdg: BDG };
type Section = keyof typeof SECTIONS;

// --- Making nodes ----------------------------------------------------------------------------------------------------
/** A stretch of the scroll and all that shows only there. Outside it the browser lets go of every drawing in it: a phone has room
 *  for a scene or two, not for the whole ride. */
interface Act { from: number; to: number; nodes: HTMLElement[]; on: boolean }
const acts: Act[] = [];
let act: Act;
const during = (from: number, to: number): Act => { acts.push(act = { from, to, nodes: [], on: true }); return act; };
const make = (cls: string, html = "", tag = "div") => {
  const node = document.createElement(tag);
  node.className = cls;
  node.innerHTML = html;
  stage.appendChild(node);
  act.nodes.push(node);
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
  let words!: { roda: Word; gaspol: Word; nasgor: Word; gomblang: Word; byur: Word; wonosobo: Word; soto: Word; baso: Word; ngoding: Word; list: Word[] };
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
    const wonosobo = row(["WONO", "SOBO"], "WONOSOBO", phone ? 0.09 : 0.1, phone ? 0.125 : 0.27);
    const soto = phone ? setWord(face, ["SOTO"], m, H * 0.1, W - 2 * m, H * 0.15) : setWord(face, ["SO", "TO"], m, H * 0.09, W * 0.44 - m, H * 0.25);
    const baso = phone ? setWord(face, ["BASO"], m, H * 0.095, W - 2 * m, H * 0.15) : setWord(face, ["BASO"], W * 0.05, H * 0.59, W * 0.67, H * 0.32);
    const ngoding = row(["NGO", "DING"], "NGODING", phone ? 0.09 : 0.08, phone ? 0.115 : 0.23);
    // The list: the widest left and right sides decide its size.
    const width = (t: string) => [...t].reduce((n, c) => n + (c === "O" ? cap * 1.113 : face.advance(c) * 0.985), 0);
    const left = Math.max(...LIST.map((l) => width(l.text.slice(0, l.o)))), right = Math.max(...LIST.map((l) => width(l.text.slice(l.o + 1))));
    const size = Math.min((W - 2 * m) / (left + right + cap * 1.12), ((H * (phone ? 0.68 : 0.86)) / LIST.length / cap) * 0.84);
    const step = phone ? Math.min(size * cap * 2.05, H * 0.11) : (H * 0.88) / LIST.length;
    const cx = (W - (right - left) * size) / 2;
    const list = setColumn(face, LIST, cx, (H - step * (LIST.length - 1) - size * cap) / 2, step, size);
    words = { roda, gaspol, nasgor, gomblang, byur, wonosobo, soto, baso, ngoding, list };
    const spots = (xs: number[], y: number, r: number, tilt: number): Slot[] => xs.map((x) => ({ x: W * x, y, r, tilt }));
    const o = baso.slots[0]!;
    const hub = phone ? W * 0.345 : H * 0.345;
    const card = phone ? W * 0.56 : Math.min(H * 0.36, W * 0.24);
    plan = {
      W, H, phone, tall: stage.clientHeight, roda: roda.slots[0]!, gaspol: gaspol.slots[0]!, nasgor: nasgor.slots[0]!, gomblang: gomblang.slots[0]!, baso: o, ngoding: ngoding.slots[0]!,
      wonosobo: wonosobo.slots, soto: soto.slots,
      mat: phone ? spots([0.12, 0.37, 0.63, 0.88], H * 0.722, W * 0.078, -52) : spots([0.375, 0.56, 0.745, 0.93], H * 0.905, H * 0.088, -52),
      bowl: phone ? { x: W / 2, y: H * 0.57, r: W * 0.19, tilt: -46 } : { ...o, r: o.r * 1.14, tilt: -16 }, fan: H * (phone ? 0.232 : 0.46),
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
  // A scene goes on for a while under the sheet that covers it, so each act ends a little after the next one's sheet is in place.
  const ACT = {
    roda: during(-1, V.gone + 60), list: during(V.list - 8, V.coral + 84), gaspol: during(V.coral - 4, V.night + 100), nasgor: during(V.night - 4, V.market + 100),
    wonosobo: during(V.market - 4, V.soto + 34), soto: during(V.soto - 6, V.jungle + 100), jungle: during(V.jungle - 4, V.pool + 12), pool: during(V.splash - 44, V.shut + 10),
    baso: during(V.drain - 4, V.code + 66), ngoding: during(V.code - 6, V.ring + 52), wheel: during(V.near - 60, V.end + 1),
  };
  during(V.splash - 10, V.serve + 60).nodes.push(wet);
  const three = createStage(gl);
  const looking = new URLSearchParams(location.search).has("frames");
  let now = 0;
  const recorder = looking ? createFrameRecorder(createFrameClock(), { part: () => String(Math.floor(now / 100) * 100) }) : undefined;
  const dom = createDomWriter();
  const drops = createCanvasWriter<Drop>({ canvas: wet, draw: drawDrop });
  const solid = createThreeWriter({
    render: three.render, view: { camera: three.camera, canvas: gl },
    custom: {
      ...CARD_KEYS,
      kind: (o, k) => { o.children[0]!.children.forEach((c, i) => (c.visible = i === k)); },
      dark: (o, a) => three.darken(o, a),
      // A card behind the wheel is drawn before it, one in front after it.
      level: (o, z) => { CARD_KEYS.level(o, z); three.put(o, z > WHEEL_LEVEL ? "front" : "behind"); },
    },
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
  let built = false; // until every scene has its nodes
  const settle = (v: number) => built && acts.forEach((a) => {
    const on = v >= a.from && v <= a.to;
    if (on === a.on) return;
    a.on = on;
    a.nodes.forEach((node) => dom.drawing(node, on ? "auto" : "none"));
  });
  engine.watch(smooth, (n) => {
    now = n * V.end;
    settle(now);
    mark.classList.toggle("pale", (now > V.night + 50 && now < V.market + 6) || (now > V.jungle + 14 && now < V.ring + 26));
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
  const body = new Group();
  const spin = new Group();
  const theWheel = wheel();
  const theTube = tube();
  const theSpinner = spinner(0xffffff, 0x5a6bff);
  const kinds: Record<(typeof KINDS)[number], Object3D> = { roda: theWheel, nasgor: dishes.nasgor!.clone(), ban: theTube, tomat: dishes.tomat!.clone(), soto: dishes.soto!.clone(), baso: dishes.baso!.clone(), tunggu: theSpinner };
  spin.add(...KINDS.map((k) => kinds[k]));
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
  const loading = awake(V.codeIn - 30, V.ring + 40); // the spinner turns by itself, in steps
  const spun = engine.derive(spin, [orb, push, page, loading], (o, h, p, t) => ({ rotate: -o.roll! - (p.v! > V.near ? pushed(h.x!) : 0) - (KINDS[o.kind!] === "tunggu" ? Math.floor(t.t! * 11) * 36 : 0) }));
  engine.derive(shade, [orb], (o) => {
    const l = o.lift!, f = o.floor!, r = o.r!, tall = Math.cos((o.tiltX! * Math.PI) / 180), wide = Math.max(0.24, Math.abs(Math.cos((o.turn! * Math.PI) / 180)));
    return { x: o.x! - plan.W / 2 + r * 0.05 * (1 - f) + l * r * 0.2, y: plan.H / 2 - o.y! - r * mix(0.1 + l * 0.5, 0.97, f), scaleX: r * mix((1.17 + l * 0.2) * wide, 1.0, f), scaleY: r * mix((1.17 + l * 0.2) * tall, 0.13, f), dark: o.o! * mix(0.42, 0.18, clamp(l, 0, 1)) * (r > plan.H * 0.8 ? 0 : 1) * (KINDS[o.kind!] === "tunggu" ? 0.3 : 1) };
  });

  // --- Sheets of paper: the grounds ----------------------------------------------------------------------------------------
  const LIP = { right: "", left: "lip-l", down: "lip-d" };
  const sheet = (k: Ground, z: number, inner: string) => {
    const { way, long } = ROLLS[k];
    const node = make(`sheet ${k}`, `<div class="still">${inner}</div><i class="lip ${LIP[way]}"></i>`);
    const still = node.firstElementChild as HTMLElement;
    const v = between(V[k] - 1, V[k] + long + 14);
    // How far off its place the sheet is. Its rolled edge ends up just outside the page.
    const off = (at: number) => (way === "left" ? Math.max(0, sheetAt(plan, k, at) + 40) : Math.min(0, sheetAt(plan, k, at) - (way === "down" ? plan.tall : plan.W) - 40));
    const go = (d: number): Pose => (way === "down" ? { y: d } : { x: d });
    engine.derive(node, [v], (p) => ({ ...go(off(p.v!)), z, opacity: p.v! >= V[k] ? 1 : 0 }));
    engine.derive(still, [v], (p) => go(-off(p.v!)));
    return node;
  };
  act = ACT.gaspol;
  sheet("coral", 10, `<div class="road"></div>`);
  act = ACT.nasgor;
  sheet("night", 20, `<div class="pave"></div>`);
  act = ACT.wonosobo;
  sheet("market", 30, `<div class="street"></div><div class="mat"></div>`);
  act = ACT.jungle;
  sheet("jungle", 50, "");

  /** When the wheel in front of sheet `k` reaches a place, and how far what it hits there has flown since. */
  const reach = (k: Ground, x: number, y: number) => {
    const { way, long } = ROLLS[k], r = plan.roll * 1.2;
    const gone = way === "down" ? (y + r) / (plan.tall + 2 * r) : (way === "left" ? plan.W + r - x : x + r) / (plan.W + 2 * r);
    return V[k] + gone * long;
  };
  const hit = (k: Ground, x: number, y: number, v: number) => {
    const t = reach(k, x, y) - ((plan.roll * 0.7) / plan.W) * 40;
    return seg(v, t, t + 27);
  };
  /** Thrown by the wheel of sheet `k`: on along its way, or out to both sides when it comes down the page. */
  const thrown = (k: Ground, x: number, y: number, v: number, i: number): Pose => {
    const { way } = ROLLS[k];
    return knocked(v >= V[k] ? hit(k, x, y, v) : 0, way === "right" ? 1 : way === "left" ? -1 : x < plan.W / 2 ? -1 : 1, plan.H, i);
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
  act = ACT.roda;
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
  act = ACT.list;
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
      const kn = thrown("coral", l.x, l.y, v, i + r * 3);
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
        const kn = thrown("coral", s.x, s.y, v, k + r * 5);
        const grow = u <= 0 ? 0.0001 : Math.max(0.0001, 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2);
        return { x: s.x - plan.W / 2 + kn.x!, y: plan.H / 2 - s.y - kn.y!, scale: s.r * grow, rotate: -kn.rotate! - (name === "tunggu" ? Math.floor(v / 3) * 36 : name === "roda" || name === "ban" ? v * 3 : 0), rotateX: g.y! * 30, rotateY: 200 * (1 - out(u)) + g.x! * 40, opacity: u > 0 && v < V.coral + 78 ? 1 : 0 };
      });
    });
  });

  const wakes = (k: Ground | "soto", x: number, y: number, v: number, late = 0, len = 15) => {
    // Most paper wakes in the wheel's wake. In SOTO it is the shock of the landing that goes out from the wheel.
    const t = (k === "soto" ? V.soto + 12 + (Math.hypot(x - plan.W / 2, (y - plan.H) * 0.6) / plan.W) * 34 : reach(k, x, y) + 7) + late;
    return seg(v, t, t + len);
  };
  act = ACT.gaspol;
  const gasV = between(V.coral, V.night + 96);
  const gaspol = setLetters(() => words.gaspol, COLOR.cream, [gasV, orb], (l, i, _n, p, o) => {
    const v = p.v!;
    const up = wake(wakes("coral", l.x, l.y, v, i));
    const s = plan.gaspol;
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.2, seg(v, V.coralIn - 26, V.coralIn - 14) * clamp(Math.hypot(o.x! - s.x, o.y! - s.y) / (s.r * 0.8), 0, 1));
    const kn = thrown("night", l.x, l.y, v, i);
    return { z: v >= V.night ? 24 : 12, perspective: plan.H * 1.4, x: g.x + kn.x!, y: g.y + kn.y!, rotate: g.rotate + kn.rotate!, rotateX: up.rotateX!, opacity: up.opacity! };
  });
  when(V.coralIn, () => jolt(gaspol, () => words.gaspol, () => plan.gaspol, 1.15));

  act = ACT.nasgor;
  const nasV = between(V.night, V.market + 90);
  const nasgor = setLetters(() => words.nasgor, COLOR.yolk, [nasV, orb], (l, i, _n, p, o) => {
    const v = p.v!;
    const up = wake(wakes("night", l.x, l.y, v, i));
    const s = plan.nasgor;
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.2, seg(v, V.nightIn - 20, V.nightIn - 10) * (1 - seg(v, V.table + 20, V.tableIn)) * clamp(Math.hypot(o.x! - s.x, o.y! - s.y) / (s.r * 0.8), 0, 1));
    const kn = thrown("market", l.x, l.y, v, i);
    return { z: v >= V.market ? 34 : 22, perspective: plan.H * 1.4, x: g.x + kn.x!, y: g.y + kn.y!, rotate: g.rotate + kn.rotate!, rotateX: up.rotateX!, opacity: up.opacity! };
  });
  when(V.nightIn, () => jolt(nasgor, () => words.nasgor, () => plan.nasgor, 1.0));

  // --- Paper that stands up in the wheel's wake ------------------------------------------------------------------------------
  interface Prop {
    src: string; x: number; foot: number; h: number; z: number; sway?: number; flip?: boolean; late?: number;
    /** How far it goes for each px the camera goes down: below 1 it is far off, above 1 it is close by. */
    depth?: number;
    /** How far it slides out to its own side when the jungle opens, as a share of the page's width. */
    aside?: number;
    /** So close to the eye that it is out of the light. */
    dim?: boolean;
  }
  const RATIO: Record<string, number> = { tanaman: 928 / 428, kelapa: 438 / 598, rumah: 648 / 364, tugu: 268 / 628, awan: 358 / 178, tenda: 1228 / 788, lampu: 1228 / 218, pakis: 548 / 448, "pakis-muda": 548 / 448, pisang: 1108 / 688, monstera: 648 / 628, gapura: 1228 / 928, rimba: 1428 / 548, "gapura-tinggi": 828 / 1348, cipratan: 828 / 528, gunung: 1228 / 548, parasol: 548 / 748, kaleng: 388 / 508, botol: 248 / 368, uap: 348 / 488 };
  const paper = (k: Ground | "soto", props: () => Prop[], v: Moved<Node>, leave: (v: number, q: Prop, i: number) => Pose) => {
    props().forEach((_, i) => {
      const node = make(props()[i]!.dim ? "paper dim" : "paper", `<img src="/roda/${props()[i]!.src}.webp" alt="" decoding="sync">`);
      const place = () => { const q = props()[i]!; const w = q.h * RATIO[q.src]!; node.style.cssText += `;left:${q.x - w / 2}px;top:${q.foot - q.h}px;width:${w}px;height:${q.h}px`; if (q.flip) (node.firstElementChild as HTMLElement).style.transform = "scaleX(-1)"; };
      place();
      refit.push(place);
      engine.derive(node, [v, gaze], (p, g) => {
        const q = props()[i]!;
        const up = wake(wakes(k, q.x, q.foot, p.v!, q.late ?? 0, 18));
        const bye = leave(p.v!, q, i);
        return { z: bye.z ?? q.z, perspective: plan.H * 1.6, x: (bye.x ?? 0) + g.x! * (q.sway ?? 0), y: bye.y ?? 0, rotate: (bye.rotate ?? 0) + g.x! * (q.sway ?? 0) * 0.1, rotateX: up.rotateX!, opacity: up.opacity! * (bye.opacity ?? 1) };
      });
    });
  };
  const sweep = (k: Ground, over: number) => (v: number, x: number, i: number, y = plan.H * 0.7): Pose => (v < V[k] ? {} : { ...thrown(k, x, y, v, i), z: over });
  /** The same for a prop. */
  const swept = (k: Ground, over: number) => (v: number, q: Prop, i: number) => sweep(k, over)(v, q.x, i);
  /** The place in a word that its round thing leaves empty while it is out on the page. */
  const hole = (cls: string, slot: () => Slot, v: Moved<Node>, from: number, leave: (v: number, c: Slot) => Pose) => {
    const node = make(`hole ${cls}`);
    const place = () => { const c = slot(); node.style.cssText += `;left:${c.x - c.r}px;top:${c.y - c.r}px;width:${c.r * 2}px;height:${c.r * 2}px`; };
    place();
    refit.push(place);
    engine.derive(node, [v], (p) => {
      const u = seg(p.v!, from, from + 14);
      return { z: 21, scale: u <= 0 ? 0.001 : 0.86 + 0.14 * out(u), ...(u > 0 ? { opacity: 1, ...leave(p.v!, slot()) } : { opacity: 0 }) };
    });
  };
  hole("in-night", () => plan.nasgor, nasV, V.table, (v, c) => (v < V.market ? {} : { ...thrown("market", c.x, c.y, v, 4), z: 34 }));

  /** A dish of its own, with its shadow, for the Os that the wheel itself is not in. */
  const serve = (name: string, inputs: Moved<Node>[], at: (...p: Pose[]) => Pose) => {
    const holder = new Group(), inner = dishes[name]!.clone(), dark = three.shadow();
    inner.visible = true;
    holder.add(inner);
    three.scene.add(dark, holder);
    const is = engine.derive(new Ghost(name), inputs, (...p: Pose[]) => ({ x: 0, y: 0, r: 1, roll: 0, tiltX: 0, turn: 0, lift: 0.05, o: 1, ...at(...p) }));
    engine.derive(holder, [is, gaze], (o, g) => ({ x: o.x! - plan.W / 2, y: plan.H / 2 - o.y!, z: o.r! * 0.18, scale: Math.max(0.0001, o.r!), rotateX: -o.tiltX! + g.y! * 26, rotateY: o.turn! + g.x! * 34, opacity: o.o! }));
    engine.derive(inner, [is], (o) => ({ rotate: -o.roll! }));
    engine.derive(dark, [is], (o) => {
      const r = o.r!, l = o.lift!, low = Math.cos((o.tiltX! * Math.PI) / 180);
      return { x: o.x! - plan.W / 2 + l * r * 0.2, y: plan.H / 2 - o.y! - r * (0.1 + l * 0.5), scaleX: Math.max(0.0001, r * (1.17 + l * 0.2)), scaleY: Math.max(0.0001, r * (1.17 + l * 0.2) * low), dark: o.o! * mix(0.42, 0.18, clamp(l, 0, 1)) };
    });
  };

  // --- WONOSOBO: a market mat, and what lies on it ----------------------------------------------------------------------------
  act = ACT.wonosobo;
  const mktV = between(V.market, V.soto + 30);
  /** Paper that falls back flat from the shock when the wheel lands for SOTO. */
  const fallen = (v: number) => 88 * seg(v, V.soto, V.soto + 13) ** 2;
  const wonosobo = setLetters(() => words.wonosobo, COLOR.navy, [mktV, orb], (l, i, _n, p, o) => {
    const v = p.v!, s = plan.wonosobo[1]!;
    const up = wake(wakes("market", l.x, l.y, v, i * 1.4));
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.2, seg(v, V.marketIn - 22, V.marketIn - 12) * (1 - seg(v, V.goods, V.goods + 14)) * clamp(Math.hypot(o.x! - s.x, o.y! - s.y) / (s.r * 0.8), 0, 1));
    return { z: 32, perspective: plan.H * 1.4, x: g.x, y: g.y, rotate: g.rotate, rotateX: up.rotateX! + fallen(v), opacity: v > V.soto + 13 ? 0 : up.opacity! };
  });
  when(V.marketIn, () => jolt(wonosobo, () => words.wonosobo, () => plan.wonosobo[1]!, 0.8));
  ["kol", "tomat", "rawit", "cabai"].forEach((name, k) => {
    hole("in-market", () => plan.wonosobo[k]!, mktV, V.goods + k * 6, (v) => ({ z: 31, opacity: v > V.soto + 8 ? 0 : 1 }));
    if (k === 1) return; // that one is the wheel
    serve(name, [mktV], (p) => {
      const v = p.v!, s = plan.wonosobo[k]!;
      const u = wakes("market", s.x, s.y, v, 4 + k * 2, 16);
      const grow = u <= 0 ? 0 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
      const g = goodAt(plan, v, k), f = seg(v, V.soto, V.soto + 26);
      return { ...g, r: g.r * grow, turn: 200 * (1 - out(u)), y: g.y - Math.sin(Math.PI * Math.min(1, f * 1.6)) * plan.H * 0.12 + f * f * plan.H * 0.7, roll: g.roll + f * 160, o: u > 0 && f < 1 ? 1 : 0 };
    });
  });
  paper("market", () => {
    const { H, W, phone } = plan;
    return phone
      ? [{ src: "gunung", x: W * 0.5, foot: H * 0.55, h: H * 0.235, z: 31, sway: -8 }, { src: "parasol", x: W * 0.12, foot: H * 0.69, h: H * 0.32, z: 32, sway: 6 }, { src: "parasol", x: W * 0.93, foot: H * 0.66, h: H * 0.27, z: 32, sway: 6 }]
      : [{ src: "gunung", x: W * 0.66, foot: H * 0.665, h: H * 0.46, z: 31, sway: -12 }, { src: "parasol", x: W * 0.385, foot: H * 0.84, h: H * 0.46, z: 33, sway: 8 }, { src: "parasol", x: W * 0.965, foot: H * 0.84, h: H * 0.46, z: 33, sway: 12 }];
  }, mktV, (v) => ({ rotateX: fallen(v), opacity: v > V.soto + 13 ? 0 : 1 }));

  // --- SOTO: the wheel lands, and the whole backdrop stands up from it ------------------------------------------------------------
  act = ACT.soto;
  const sotV = between(V.soto - 2, V.jungle + 90);
  const backdrop = make("sheet soto", `<div class="still"><div class="counter"></div></div>`);
  engine.derive(backdrop, [sotV], (p) => {
    const up = wake(seg(p.v!, V.soto, V.soto + 24));
    return { z: 40, perspective: plan.H * 1.6, rotateX: up.rotateX!, opacity: up.opacity! };
  });
  const soto = setLetters(() => words.soto, COLOR.red, [sotV, orb], (l, i, _n, p, o) => {
    const v = p.v!, s = plan.soto[0]!;
    const up = wake(wakes("soto", l.x, l.y, v, i));
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.18, seg(v, V.sotoIn - 22, V.sotoIn - 12) * (1 - seg(v, V.sotoIn + 10, V.sotoIn + 20)) * clamp(Math.hypot(o.x! - s.x, o.y! - s.y) / (s.r * 0.8), 0, 1));
    const kn = thrown("jungle", l.x, l.y, v, i);
    return { z: v >= V.jungle ? 54 : 43, perspective: plan.H * 1.4, x: g.x + kn.x!, y: g.y + kn.y!, rotate: g.rotate + kn.rotate!, rotateX: up.rotateX!, opacity: up.opacity! };
  });
  when(V.sotoIn, () => jolt(soto, () => words.soto, () => plan.soto[0]!, 0.8));
  // The second O: another plate slides out from under the first.
  serve("soto", [sotV], (p) => {
    const v = p.v!, [a, b] = plan.soto as [Slot, Slot];
    const u = seg(v, V.sotoIn + 2, V.sotoIn + 26), d = seg(v, V.sotoEnd + 4, V.jungle);
    const at = d > 0 ? hop(d, b.x, b.y, -plan.roll * 1.5, plan.ground - plan.roll, plan.H * 0.16) : hop(u, a.x, a.y, b.x, b.y, plan.phone ? plan.H * 0.03 : 0);
    return { ...at, r: b.r, roll: 140 * io(u) + 26 * seg(v, V.sotoIn, V.sotoEnd) - 200 * d, turn: 360 * io(d), lift: 0.05 + Math.sin(Math.PI * u) * 0.5 + Math.sin(Math.PI * d) * 0.6, o: u > 0 && d < 1 ? 1 : 0 };
  });
  paper("soto", () => {
    const { H, W, phone } = plan;
    return phone
      ? [{ src: "kaleng", x: W * 0.86, foot: H * 0.95, h: H * 0.09, z: 45, late: 8 }, { src: "botol", x: W * 0.71, foot: H * 0.95, h: H * 0.07, z: 45, late: 5 }]
      : [{ src: "kaleng", x: W * 0.465, foot: H * 0.935, h: H * 0.23, z: 45, sway: 8, late: 4 }, { src: "botol", x: W * 0.395, foot: H * 0.94, h: H * 0.18, z: 46, sway: 12, late: 2 }];
  }, sotV, swept("jungle", 54));
  // Steam over both plates.
  const steamT = awake(V.sotoIn, V.jungle);
  [0, 1, 2, 3].forEach((k) => {
    const node = make("paper", `<img src="/roda/uap.webp" alt="">`);
    const place = () => { const c = plan.soto[k % 2]!, h = c.r * (plan.phone ? 1.5 : 1.25), w = h * RATIO.uap!; node.style.cssText += `;left:${c.x - w / 2}px;top:${c.y - c.r * 0.7 - h}px;width:${w}px;height:${h}px`; };
    place();
    refit.push(place);
    engine.derive(node, [sotV, steamT], (p, t) => {
      const u = (t.t! * 0.24 + (k < 2 ? 0 : 0.5) + (k % 2) * 0.23) % 1, r = plan.soto[k % 2]!.r;
      const on = seg(p.v!, V.sotoIn + 8 + (k % 2) * 18, V.sotoIn + 34 + (k % 2) * 18) * (1 - seg(p.v!, V.sotoEnd - 8, V.sotoEnd + 6));
      return { z: 44, y: (0.5 - u) * r * 0.9, scaleX: 0.7 + u * 0.4, scaleY: 0.5 + 0.5 * out(Math.min(1, u * 2)), rotate: Math.sin(u * 5 + k) * 7, opacity: on * Math.sin(Math.PI * u) ** 0.8 * 0.92 };
    });
  });
  // The bamboo the photos hang from, like sachets in a warung.
  /** Where strip i hangs, and how big its photos are. */
  const strip = (i: number) => {
    const { W, H, phone } = plan;
    const w = phone ? W * 0.285 : H * 0.28;
    return { w, h: w * 1.305, x: phone ? W * [0.18, 0.5, 0.82][i]! : W * 0.565 + i * Math.max(w * 1.09, W * 0.155), top: H * (phone ? 0.262 : 0.075) };
  };
  const rod = make("rod");
  const placeRod = () => { const a = strip(0), b = strip(2), o = a.w * 0.6; rod.style.cssText += `;left:${a.x - o}px;top:${a.top - 14}px;width:${b.x - a.x + o * 2}px`; };
  placeRod();
  refit.push(placeRod);
  engine.derive(rod, [sotV], (p) => {
    const v = p.v!, u = seg(v, V.renteng - 22, V.renteng), b = thrown("jungle", strip(1).x, strip(1).top, v, 2);
    return { z: v >= V.jungle ? 54 : 47, x: b.x!, y: -plan.H * 0.4 * (1 - out(u)) + b.y!, rotate: (1 - out(u)) * 8 + b.rotate! * 0.4, opacity: u > 0 ? 1 : 0 };
  });

  const DEEP = 4.4; // screens from the gate to the pool
  const GATE = 0.78; // how far off the gate stands, with the word on it
  const cam = (v: number) => plan.H * DEEP * seg(v, V.fall + 4, V.splash) ** 1.35;
  act = ACT.jungle;
  const junV = between(V.jungle, V.pool + 6);
  const gomblang = setLetters(() => words.gomblang, COLOR.bamboo, [junV, orb], (l, i, _n, p) => {
    const v = p.v!;
    const up = wake(wakes("jungle", l.x, l.y, v, 5 + i));
    const hang = Math.sin(seg(v, V.loose, V.fall + 20) * 9 + i) * 3 * seg(v, V.loose, V.loose + 8);
    return { z: 56, perspective: plan.H * 1.4, y: -cam(v) * GATE, rotate: hang, rotateX: up.rotateX!, opacity: v > V.fall + 130 ? 0 : up.opacity! };
  });
  when(V.jungleIn, () => jolt(gomblang, () => words.gomblang, () => plan.gomblang, 0.5));

  act = ACT.gaspol;
  paper("coral", () => {
    const { H, phone, ground: g, W } = plan;
    const f = g - H * 0.035;
    return phone
      ? [{ src: "awan", x: W * 0.8, foot: H * 0.09, h: H * 0.06, z: 11 }, { src: "tugu", x: W * 0.12, foot: f, h: H * 0.34, z: 11 }, { src: "rumah", x: W * 0.76, foot: f, h: H * 0.16, z: 11 }, { src: "tanaman", x: W * 0.36, foot: f + 4, h: H * 0.13, z: 13 }, { src: "kelapa", x: W * 0.97, foot: f + 6, h: H * 0.4, z: 13, sway: 14 }]
      : [{ src: "awan", x: W * 0.2, foot: H * 0.13, h: H * 0.13, z: 11, sway: -10 }, { src: "awan", x: W * 0.62, foot: H * 0.1, h: H * 0.09, z: 11, sway: -16, flip: true }, { src: "tugu", x: W * 0.265, foot: f, h: H * 0.58, z: 11 }, { src: "rumah", x: W * 0.11, foot: f, h: H * 0.3, z: 12 }, { src: "tanaman", x: W * 0.46, foot: f + 4, h: H * 0.27, z: 12 }, { src: "rumah", x: W * 0.83, foot: f, h: H * 0.27, z: 12, flip: true }, { src: "kelapa", x: W * 0.62, foot: f + 6, h: H * 0.5, z: 11, sway: 10 }, { src: "kelapa", x: W * 0.985, foot: f + 8, h: H * 0.5, z: 13, sway: 22, flip: true }];
  }, gasV, swept("night", 23));

  act = ACT.nasgor;
  paper("night", () => {
    const { H, W, phone, table: t } = plan;
    return phone
      ? [{ src: "lampu", x: W * 0.62, foot: W * 0.16, h: W * 0.17, z: 21 }, { src: "tenda", x: W * 0.5, foot: H * 0.775, h: H * 0.27, z: 22 }]
      : [{ src: "lampu", x: W * 0.36, foot: W * 0.08, h: W * 0.09, z: 21 }, { src: "lampu", x: W * 0.86, foot: W * 0.08, h: W * 0.09, z: 21, flip: true }, { src: "tenda", x: t.x, foot: H * 0.95, h: H * 0.54, z: 22 }];
  }, nasV, swept("market", 33));

  /** The camera goes down past the plants. The near ones rush by and slide apart, the far ones hardly stir. */
  const parted = (v: number, q: Prop): Pose => ({
    x: Math.sign(q.x - plan.W / 2) * (q.aside ?? 0) * plan.W * io(seg(v, V.fall - 10, V.fall + 66)),
    y: -cam(v) * (q.depth ?? 1),
    opacity: v > V.fall + 150 ? 0 : 1,
  });
  act = ACT.jungle;
  paper("jungle", () => {
    const { H, W, phone } = plan;
    return phone
      ? [
        { src: "rimba", x: W / 2, foot: H * 1.02, h: H * 0.46, z: 51, depth: 0.25 },
        { src: "gapura-tinggi", x: W / 2, foot: H * 0.95, h: W * 0.98 / RATIO["gapura-tinggi"]!, z: 55, depth: GATE },
        { src: "pisang", x: W * 0.02, foot: H * 0.72, h: H * 0.4, z: 52, sway: 8, depth: 0.5, aside: 0.12 },
        { src: "pisang", x: W * 1.0, foot: H * 0.66, h: H * 0.36, z: 52, sway: 8, flip: true, depth: 0.5, aside: 0.12 },
        { src: "monstera", x: W * 0.94, foot: H * 1.02, h: H * 0.3, z: 120, sway: 22, depth: 1.25, aside: 0.5 },
        { src: "pakis", x: W * 0.1, foot: H * 1.02, h: H * 0.25, z: 120, sway: 20, depth: 1.3, aside: 0.55 },
        { src: "pakis-muda", x: W * 0.55, foot: H * 1.04, h: H * 0.16, z: 121, sway: 30, depth: 1.5, aside: 0.7 },
        { src: "pisang", x: W * 0.2, foot: H * 2.0, h: H * 0.56, z: 122, sway: 40, depth: 2.3, aside: 0.62, dim: true },
        { src: "monstera", x: W * 0.86, foot: H * 2.25, h: H * 0.5, z: 122, sway: 40, depth: 2.3, aside: 0.5, dim: true },
      ]
      : [
        { src: "rimba", x: W / 2, foot: H * 0.98, h: Math.max(H * 0.72, W * 0.42), z: 51, depth: 0.25 },
        { src: "gapura", x: W / 2, foot: H * 0.95, h: H * 0.93, z: 55, depth: GATE },
        { src: "pisang", x: W * 0.09, foot: H * 0.98, h: H * 0.86, z: 52, sway: 8, depth: 0.55, aside: 0.1 },
        { src: "pisang", x: W * 0.92, foot: H * 0.96, h: H * 0.8, z: 52, sway: 8, flip: true, depth: 0.55, aside: 0.1 },
        { src: "kelapa", x: W * 0.2, foot: H * 0.95, h: H * 0.8, z: 51, sway: 5, depth: 0.4, aside: 0.05 },
        { src: "kelapa", x: W * 0.8, foot: H * 0.95, h: H * 0.7, z: 51, sway: 5, flip: true, depth: 0.4, aside: 0.05 },
        { src: "monstera", x: W * 0.9, foot: H * 1.05, h: H * 0.52, z: 120, sway: 26, depth: 1.25, aside: 0.3 },
        { src: "pakis", x: W * 0.08, foot: H * 1.05, h: H * 0.42, z: 120, sway: 24, depth: 1.3, aside: 0.3 },
        { src: "pakis-muda", x: W * 0.27, foot: H * 1.06, h: H * 0.28, z: 121, sway: 34, depth: 1.5, aside: 0.45 },
        { src: "pakis-muda", x: W * 0.72, foot: H * 1.07, h: H * 0.26, z: 121, sway: 36, flip: true, depth: 1.5, aside: 0.45 },
        { src: "pisang", x: W * 0.22, foot: H * 2.1, h: H * 0.98, z: 122, sway: 60, depth: 2.3, aside: 0.42, dim: true },
        { src: "monstera", x: W * 0.84, foot: H * 2.3, h: H * 0.95, z: 122, sway: 60, depth: 2.3, aside: 0.36, dim: true },
      ];
  }, junV, parted);

  // --- You, cut out of your own photo ---------------------------------------------------------------------------------------
  act = ACT.gaspol;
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
  act = ACT.nasgor;
  const cloth = make("cloth");
  const placeCloth = () => { const t = plan.table, rx = plan.phone ? plan.W * 0.47 : plan.H * 0.55; cloth.style.cssText += `;left:${t.x - rx}px;top:${t.y + plan.H * 0.03 - rx * 0.4}px;width:${rx * 2}px;height:${rx * 0.88}px`; };
  placeCloth();
  refit.push(placeCloth);
  engine.derive(cloth, [nasV], (p) => {
    const u = seg(p.v!, V.table, V.tableIn);
    const kn = sweep("market", 33)(p.v!, plan.table.x, 1);
    return { z: kn.z ?? 24, x: kn.x ?? 0, y: kn.y ?? 0, rotate: kn.rotate ?? 0, scale: u <= 0 ? 0.001 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2, opacity: u > 0 ? 1 : 0 };
  });

  // --- The falls ----------------------------------------------------------------------------------------------------------------
  act = ACT.jungle;
  const fallT = awake(V.fall, V.pool + 10);
  const T = 1400;
  const side = (flip: boolean) => {
    const node = make(`cliff${flip ? " cliff-r" : ""}`);
    engine.derive(node, [junV, gaze], (p, g) => {
      const c = cam(p.v!), k = plan.phone ? 0.5 : 1;
      return { z: 60, x: g.x! * 20, y: c < plan.H ? plan.H - c : -((c - plan.H) % (T * k)), opacity: p.v! > V.fall && p.v! < V.pool + 4 ? 1 : 0 };
    });
  };
  const falls = make("falls", [["air-3", 0.2, 26], ["air-3", 0.8, 31], ["air-2", 0.33, 40], ["air-2", 0.67, 44], ["air-1", 0.5, 62]].map(([s, x]) => `<i style="--hx:${x};background-image:url('/roda/${s}.webp')" class="${s}"></i>`).join(""));
  engine.derive(falls, [junV], (p) => ({ z: 58, y: Math.max(0, plan.H - cam(p.v!)), opacity: p.v! > V.fall && p.v! < V.pool + 4 ? 1 : 0 }));
  [...falls.children].forEach((n, i) => engine.derive(n as HTMLElement, [fallT, junV], (t, p) => {
    const tile = 900 * (plan.phone ? 0.6 : 1);
    return { y: ((t.t! * [330, 370, 470, 520, 700][i]! - cam(p.v!) * 0.25 + 1e5 * tile) % tile) - tile };
  }));
  const brow = make("brow");
  engine.derive(brow, [junV], (p) => ({ z: 63, y: plan.H - cam(p.v!), opacity: p.v! > V.fall && p.v! < V.fall + 150 ? 1 : 0 }));
  side(false);
  side(true);

  // Plants on the way down wake as they come by.
  const ledge = [[0.1, 0.7, "pakis-muda"], [0.91, 1.15, "monstera"], [0.06, 1.75, "pisang"], [0.94, 2.3, "pakis"], [0.1, 2.9, "monstera"], [0.92, 3.35, "pakis-muda"], [0.05, 3.8, "pakis"]] as const;
  ledge.forEach(([x, y, src], i) => {
    const node = make("paper", `<img src="/roda/${src}.webp" alt="" decoding="sync">`);
    const place = () => { const h = plan.phone ? plan.H * 0.2 : plan.H * 0.4, w = h * RATIO[src]!; node.style.cssText += `;left:${plan.W * x - w / 2}px;top:${plan.H - h}px;width:${w}px;height:${h}px`; };
    place();
    refit.push(place);
    engine.derive(node, [junV, gaze], (p, g) => {
      const near = i % 2; // every other one grows on this side of the falls, and goes by faster
      const top = (plan.H * y - cam(p.v!)) * (near ? 1.45 : 1); // how far its foot still is below the screen's
      const u = clamp(-top / (plan.H * 0.3), 0, 1);
      const up = wake(u);
      return { z: 61 + near * 60, perspective: 1200, x: g.x! * (near ? 44 : 20) + near * (x < 0.5 ? -1 : 1) * plan.W * 0.14 * clamp(-top / plan.H - 0.45, 0, 1), y: top, rotate: x < 0.5 ? 16 : -16, rotateX: up.rotateX!, opacity: top < -plan.H * 1.6 ? 0 : up.opacity! };
    });
  });

  // --- BYUR! ----------------------------------------------------------------------------------------------------------------------
  act = ACT.pool;
  const poolV = between(V.splash - 40, V.shut + 6);
  const waves = [["back", 118, 0], ["front", 122, 1]] as const;
  waves.forEach(([c, z, k]) => {
    const node = make(`wave wave-${c}`, "<i></i>");
    engine.derive(node, [poolV, fallT], (p, t) => {
      const v = p.v!;
      const y = mix(mix(1.16, 0.62 + k * 0.1, io(seg(v, V.splash - 34, V.splash - 2))), -0.02 - 120 / plan.H, io(seg(v, V.splash + 6 + (1 - k) * 4, V.pool - 2)));
      return { z, y: plan.H * y + Math.sin(t.t! * 2 + k * 2) * 6, x: Math.sin(t.t! * (0.9 + k * 0.3) + k) * 26, opacity: v > V.splash - 36 && v < V.shut + 4 ? 1 : 0 };
    });
  });
  const crown = make("paper", `<img src="/roda/cipratan.webp" alt="">`);
  const placeCrown = () => { const w = plan.phone ? plan.W * 0.96 : plan.H * 0.95, h = w / RATIO.cipratan!; crown.style.cssText += `;left:${plan.W / 2 - w / 2}px;top:${plan.H * 0.76 - h}px;width:${w}px;height:${h}px`; };
  placeCrown();
  refit.push(placeCrown);
  engine.derive(crown, [poolV], (p) => {
    const u = seg(p.v!, V.splash - 3, V.splash + 12), d = seg(p.v!, V.splash + 14, V.splash + 34);
    return { z: 121, scaleY: u <= 0 ? 0.001 : (1 + 2.6 * (u - 1) ** 3 + 1.6 * (u - 1) ** 2) * (1 - d * 0.7), scaleX: 0.6 + 0.4 * out(u) + d * 0.3, y: d * plan.H * 0.4, opacity: u > 0 && d < 1 ? 1 : 0 };
  });
  const poolT = awake(V.splash, V.shut + 6);
  /** Down the drain: round the hole, and in. */
  const drained = (v: number, x: number, y: number, late: number) => {
    const u = io(seg(v, V.drain + late, V.drain + 46 + late)), c = plan.pool;
    const a = Math.atan2(y - c.y, x - c.x) + u * u * 5.2, d = Math.hypot(x - c.x, y - c.y) * (1 - u);
    return { u, x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, turn: u * u * 300, k: 1 - 0.82 * u };
  };
  setLetters(() => words.byur, COLOR.foam, [poolV, poolT], (l, i, _n, p, t) => {
    const u = seg(p.v!, V.splash + 1 + i * 2.4, V.splash + 30 + i * 2.4);
    const from = plan.H * 0.76 - (l.y - l.h / 2);
    const s = -0.75 + 1.75 * u; // up past its place, then down into it
    const y = u <= 0 ? from : from * (1 - u) - plan.H * 0.34 * (1 - s * s) * (1 - u * u);
    const down = drained(p.v!, l.x, l.y - l.h / 2, i * 2);
    const bob = u * (1 - down.u);
    return { z: 124, x: (plan.W / 2 - l.x) * (1 - out(u)) + down.x - l.x, y: y + Math.sin(t.t! * 1.5 + i * 0.9) * plan.H * 0.013 * bob + down.y - (l.y - l.h / 2), rotate: (1 - out(u)) * (i - 2) * 70 + Math.sin(t.t! * 1.1 + i * 1.7) * 3.4 * bob + down.turn, scale: (0.3 + 0.7 * out(u)) * down.k, opacity: u > 0 && down.u < 1 ? 1 : 0 };
  });
  // Rings that go out from where the wheel went under.
  for (let i = 0; i < 5; i++) {
    const ring = make("ripple");
    engine.derive(ring, [poolV, poolT], (p, t) => {
      const u = (t.t! * 0.16 + i / 5) % 1;
      const on = seg(p.v!, V.splash + 24, V.pool + 10) * (1 - seg(p.v!, V.drain, V.drain + 30));
      return { z: 123, x: plan.pool.x - 500, y: plan.pool.y - 500, scale: 0.12 + u * (plan.phone ? 0.75 : 1.5), opacity: on * (1 - u) * 0.75 };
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

  // --- BASO: the last of the water closes in on the tube, and the tube is a bowl ----------------------------------------------------
  act = ACT.baso;
  const basV = between(V.drain, V.code + 60);
  const iris = make("iris");
  engine.derive(iris, [basV], (p) => ({ z: 140, hx: plan.pool.x, hy: plan.pool.y, hr: waterAt(plan, p.v!), opacity: p.v! > V.drain + 12 ? 1 : 0 }));
  /** Paper wakes where the water has just gone. */
  const dry = (x: number, y: number, v: number, late = 0) => Math.max(clamp((Math.hypot(x - plan.pool.x, y - plan.pool.y) - waterAt(plan, v)) / (plan.H * 0.3) - late * 0.1, 0, 1) * (v > V.drain + 14 ? 1 : 0), seg(v, V.shut + late * 3, V.shut + 16 + late * 3));
  const baso = setLetters(() => words.baso, COLOR.cream, [basV, orb], (l, i, _n, p, o) => {
    const v = p.v!, s = plan.baso;
    const up = wake(dry(l.x, l.y, v, i));
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.18, seg(v, V.basoIn - 22, V.basoIn - 12) * clamp(Math.hypot(o.x! - s.x, o.y! - s.y) / (s.r * 0.8), 0, 1) * (1 - seg(v, V.bowl, V.bowl + 10)));
    return { z: 143, perspective: plan.H * 1.4, x: g.x, y: g.y, rotate: g.rotate, rotateX: up.rotateX!, opacity: up.opacity! };
  });
  when(V.basoIn, () => jolt(baso, () => words.baso, () => plan.baso, 0.9));
  hole("in-baso", () => (plan.phone ? plan.baso : { ...plan.baso, r: 0 }), basV, V.bowl, () => ({ z: 142 }));
  // Payung geulis, the painted paper umbrella of Tasikmalaya. The bowl lands and it springs open behind it.
  const brolly = (at: () => { x: number; y: number; r: number }, late: number, way: number) => {
    const node = make("payung", `<img src="/roda/payung.webp" alt="" decoding="sync">`);
    const place = () => { const c = at(); node.style.cssText += `;left:${c.x - c.r}px;top:${c.y - c.r}px;width:${c.r * 2}px;height:${c.r * 2}px`; };
    place();
    refit.push(place);
    engine.derive(node, [basV, gaze], (p, g) => {
      const u = seg(p.v!, V.payung + late, V.payung + 34 + late);
      const open = u <= 0 ? 0.001 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
      return { z: 141, x: g.x! * -14, scale: Math.max(0.001, open), rotate: way * (-150 * (1 - out(u)) + 40 * seg(p.v!, V.payung, V.basoEnd)), opacity: u > 0 ? 1 : 0 };
    });
  };
  brolly(() => ({ x: plan.W * (plan.phone ? 0.98 : 0.985), y: plan.H * (plan.phone ? 0.72 : 0.1), r: plan.H * (plan.phone ? 0.06 : 0.15) }), 12, -1);
  brolly(() => ({ x: plan.W * (plan.phone ? 0.03 : 0.345), y: plan.H * (plan.phone ? 0.7 : 0.06), r: plan.H * (plan.phone ? 0.045 : 0.11) }), 18, 1);
  brolly(() => ({ x: plan.bowl.x, y: plan.bowl.y, r: plan.fan * (plan.phone ? 0.86 : 0.93) }), 0, 1);
  // A little soup with every photo that jumps out.
  TSM.forEach((_, k) => when(V.pop + k * V.out + 2, () => {
    if (engine.motionReduced()) return;
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI / 2 + (chance() - 0.5) * 1.5, power = plan.H * (0.4 + chance() * 0.6);
      const drop = engine.element({ name: "soup", r: 2.5 + chance() ** 2 * (plan.phone ? 5 : 8), tone: 3 + Math.floor(chance() * 2) } as Drop, { x: plan.bowl.x + (chance() - 0.5) * plan.bowl.r, y: plan.bowl.y - plan.bowl.r * 0.2, scale: 1 });
      drop.remove(throwOut, { vx: Math.cos(a) * power, vy: Math.sin(a) * power, ms: 900, gravity: plan.H * 2.4, fade: false });
    }
  }));

  // --- NGODING: the wheel stamps the page, and it turns over tile by tile -----------------------------------------------------------
  act = ACT.ngoding;
  const codV = between(V.code - 2, V.ringIn + 6);
  const grid = () => (plan.phone ? { nx: 5, ny: 10 } : { nx: 10, ny: 6 });
  const tiles = Array.from({ length: 60 }, () => make("tile"));
  const tileAt = (i: number) => { const { nx, ny } = grid(), w = plan.W / nx, h = plan.tall / ny; return { x: (i % nx) * w, y: Math.floor(i / nx) * h, w, h, on: i < nx * ny, odd: (Math.floor(i / nx) + (i % nx)) % 2 }; };
  const placeTiles = () => tiles.forEach((node, i) => { const t = tileAt(i); node.style.cssText += `;left:${t.x - 0.5}px;top:${t.y - 0.5}px;width:${t.w + 1}px;height:${t.h + 1}px`; node.classList.toggle("odd", !!t.odd); });
  placeTiles();
  refit.push(placeTiles);
  /** The shock goes out from the middle. */
  const stamped = (x: number, y: number, v: number, late = 0, len = 15) => { const t = V.code + (Math.hypot(x - plan.W / 2, y - plan.H / 2) / Math.hypot(plan.W, plan.H)) * 46 + late; return seg(v, t, t + len); };
  (engine as any).deriveAll(tiles, [codV], (p: Pose) => tiles.map((_, i) => {
    const t = tileAt(i), u = t.on ? stamped(t.x + t.w / 2, t.y + t.h / 2, p.v!) : 0;
    const back = u <= 0 ? 90 : 90 * (1 - (1 + 2.3 * (u - 1) ** 3 + 1.3 * (u - 1) ** 2));
    return { z: 160, perspective: 900, rotateX: t.odd ? back : 0, rotateY: t.odd ? 0 : back, opacity: u > 0 ? 1 : 0 };
  }));
  const typedAt = (i: number) => V.type + i * 6;
  setLetters(() => words.ngoding, COLOR.cream, [codV, orb], (l, i, _n, p, o) => {
    // `i` leaves out the O, which is the wheel's own key.
    const v = p.v!, u = seg(v, typedAt(i < 2 ? i : i + 1), typedAt(i < 2 ? i : i + 1) + 5), s = plan.ngoding;
    const g = giveWay(l.x, l.y - l.h / 2, o.x!, o.y!, o.r!, plan.H * 0.14, clamp(Math.hypot(o.x! - s.x, o.y! - s.y) / (s.r * 0.8), 0, 1) * (v < V.ring ? 1 : 0));
    return { z: 161, x: g.x, y: g.y - 0.1 * l.h * (1 - out(u)), rotate: g.rotate, scale: 0.7 + 0.3 * out(u), opacity: u > 0 ? 1 : 0 };
  });
  const caret = make("caret");
  const codT = awake(V.code, V.ringIn);
  engine.derive(caret, [codV, codT], (p, t) => {
    const all = words.ngoding.letters, n = Math.min(all.length, Math.floor((p.v! - V.type) / 6) + 1), done = n >= all.length;
    const l = all[Math.max(0, n - 1)]!, x = n <= 0 ? l.x - l.w / 2 : l.x + l.w / 2;
    const room = Math.min(x + l.h * 0.06, plan.W - l.h * 0.2);
    return { z: 161, x: room, y: l.y - l.h, scaleX: l.h * 0.0016, scaleY: l.h / 100, opacity: p.v! > V.type - 14 && p.v! < V.ring + 20 && (!done || (t.t! * 1.7) % 1 < 0.55) ? 1 : 0 };
  });
  // The big screen, which is an editor window: a photo on the right, its caption on the left.
  const screenAt = () => {
    const { W, H, phone } = plan;
    const h = H * (phone ? 0.335 : 0.44), w = phone ? W * 0.93 : Math.min(W * 0.62, h * 2.5), x = (W - w) / 2, y = H * (phone ? 0.365 : 0.345);
    const cw = (h * (phone ? 0.68 : 0.8)) / 1.305;
    return { x, y, w, h, cw, cx: x + w - cw / 2 - h * 0.06, cy: y + h * 0.55 };
  };
  const layar = make("layar", `<header><i></i><i></i><i></i></header>${LAYAR.map((id, k) => `<div class="kode"><b>bandung/foto-${k + 1}.jpg</b><p></p></div>`).join("")}<div class="muat"></div>`);
  const placeLayar = () => { const s = screenAt(); layar.style.cssText += `;left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;--cw:${s.cw}px;--pad:${s.h * 0.06}px`; };
  placeLayar();
  refit.push(placeLayar);
  engine.derive(layar, [codV], (p) => { const up = wake(seg(p.v!, V.win, V.win + 20)); return { z: 162, perspective: plan.H * 1.6, rotateX: up.rotateX!, opacity: up.opacity! }; });
  const showing = (v: number, k: number) => (v < V.show ? 0 : turnOf(v, k, LAYAR.length, V.show, V.slide, 16)) * (1 - seg(v, V.codeEnd - 4, V.codeEnd + 6));
  layar.querySelectorAll<HTMLElement>(".kode").forEach((node, k) => {
    node.lastElementChild!.textContent = (byId.get(LAYAR[k]!)?.caption ?? "").replace(/\*/g, "");
    engine.derive(node, [codV], (p) => { const a = seg(showing(p.v!, k), 0.55, 1); return { y: 14 * (1 - a), opacity: a }; });
  });
  // The audience: rows of chairs from behind, with the photos sitting in them.
  const ROWS = { wide: [7, 6], phone: [4, 4, 5] };
  const rowOf = (r: number) => {
    const { W, H, phone } = plan, n = (phone ? ROWS.phone : ROWS.wide)[r] ?? 0;
    const w = phone ? W * [0.135, 0.15, 0.165][r]! : H * [0.125, 0.15][Math.min(r, 1)]!, gap = phone ? W * [0.19, 0.205, 0.19][r]! : Math.min(W * [0.128, 0.15][Math.min(r, 1)]!, H * [0.235, 0.275][Math.min(r, 1)]!);
    return { n, w, gap, y: H * (phone ? [0.755, 0.835, 0.92][r]! : [0.845, 0.94][Math.min(r, 1)]!) };
  };
  const seatAt = (k: number) => {
    let r = 0, i = k;
    for (const n of plan.phone ? ROWS.phone : ROWS.wide) { if (i < n) break; i -= n; r++; }
    const q = rowOf(r);
    return { x: plan.W / 2 + (i - (q.n - 1) / 2) * q.gap, y: q.y, w: q.w, z: 163 + r * 2 };
  };
  [0, 1, 2].forEach((r) => {
    const node = make("kursi");
    const place = () => { const q = rowOf(r), h = q.gap * 0.96 * (260 / 240); node.style.cssText += `;display:${q.n ? "block" : "none"};left:${plan.W / 2 - q.gap * 8 - (q.n % 2 ? q.gap / 2 : 0)}px;width:${q.gap * 17}px;top:${q.y + q.w * 0.06}px;height:${plan.tall}px;background-size:${q.gap}px ${h}px;--tall:${h}px`; };
    place();
    refit.push(place);
    engine.derive(node, [codV], (p) => { const u = seg(p.v!, V.sit - 20 + r * 6, V.sit + 4 + r * 6), gone = seg(p.v!, V.codeEnd - 6 + (2 - r) * 2, V.ring - 2); return { z: 164 + r * 2, y: plan.H * (0.4 * (1 - out(u)) + 0.45 * gone * gone), opacity: u > 0 && r < (plan.phone ? 3 : 2) ? 1 : 0 }; });
  });

  // --- The photos ------------------------------------------------------------------------------------------------------------------
  // In the paper scenes a photo is a flat print that stands among the paper. On the falls, in the pool and on the last wheel it is a
  // card with a body, drawn beside the wheel in 3D. There it bends in the wind, and all 48 weigh less than as many flat ones.
  const perSection = <T>(of: (ids: readonly number[]) => T) => Object.fromEntries(Object.entries(SECTIONS).map(([k, ids]) => [k, of(ids)])) as Record<Section, T>;
  /** Which photo of each section photo i is, or -1. */
  const home = photos.map((p) => perSection((ids) => ids.indexOf(p.id)));
  const members = perSection((ids) => ids.map((id) => photos.findIndex((p) => p.id === id)).filter((i) => i >= 0));
  const everyone = photos.map((_, i) => i);
  const away = photos.map(() => ({ a: chance() * TAU, r: 0.9 + chance() * 0.5, turn: (chance() - 0.5) * 300 }));
  const small = Math.min(screen.width, screen.height) < 600;
  const solidCards = photoCards({
    renderer: three.renderer, count: photos.length, url: (i, w) => sized(photos[i]!.url, w),
    sharp: small ? { width: WIDTHS[1], most: 13 } : { width: WIDTHS[2], most: 16 }, arrived: () => { shapes.set(shapes.current + 1); engine.draw(); },
  });
  /** Counts the pictures that came in: their shapes are known only then. */
  const shapes = engine.value(0);
  const shaped = engine.element(new Ghost("shapes"), { n: 0 });
  shaped.run((n) => ({ n }), {}, { time: shapes });
  const shape = solidCards.shape;
  solidCards.cards.forEach((o) => three.put(o, "front"));
  /** The photos that will show large in a moment, so that their sharp pictures come ahead of them. */
  const soon = (): readonly number[] => {
    if (now > V.near - 30) return [0, 1, -1, 2, -2, 3].map((d) => (lit.n + d + N) % N);
    if (now > V.jungle && now < V.shut) return members.curug;
    return now > V.night && now < V.market ? members.ngj : [];
  };
  three.beforeEach(() => solidCards.tend(Math.min(devicePixelRatio || 1, 2), soon()));
  void solidCards.fill(everyone);

  // The flat prints: how wide each gets at most in its scene, so that none is drawn larger than it shows.
  const flatOf = photos.flatMap((_, i) => { const h = home[i]!; const of = h.sby >= 0 ? ACT.gaspol : h.wsb >= 0 ? ACT.wonosobo : h.pwt >= 0 ? ACT.soto : h.tsm >= 0 ? ACT.baso : h.bdg >= 0 ? ACT.ngoding : undefined; return of ? [{ i, of }] : []; });
  const widest = (i: number) => {
    const { W, H, phone } = plan, h = home[i]!;
    if (h.bdg >= 0) return LAYAR.includes(photos[i]!.id) ? screenAt().cw : rowOf(phone ? 2 : 1).w;
    return h.sby >= 0 ? (phone ? W * 0.33 : H * 0.27) : h.wsb >= 0 ? (phone ? W * 0.43 : H * 0.325) : h.pwt >= 0 ? strip(0).w * (phone ? 1.5 : 1.13) : phone ? W * 0.4 : H * 0.27;
  };
  const base: number[] = photos.map(() => 260);
  const flat = flatOf.map(({ i, of }) => {
    act = of;
    const node = make("card", `<img alt="" draggable="false" decoding="sync">`);
    const place = () => { base[i] = Math.round(widest(i)); node.style.setProperty("--w", `${base[i]}px`); };
    place();
    refit.push(place);
    return node;
  });
  const loadFlat = (k: number) => {
    const img = flat[k]!.firstElementChild as HTMLImageElement, i = flatOf[k]!.i;
    if (img.src) return;
    img.onload = () => { flat[k]!.classList.toggle("wide", img.naturalWidth > img.naturalHeight); void img.decode().catch(() => {}); };
    img.onerror = () => { img.removeAttribute("src"); setTimeout(() => loadFlat(k), 4000); };
    img.src = sized(photos[i]!.url, small ? WIDTHS[1] : WIDTHS[2]);
  };
  const early: Act[] = [ACT.gaspol, ACT.wonosobo];
  flatOf.forEach(({ of }, k) => early.includes(of) && loadFlat(k));
  setTimeout(() => flatOf.forEach((_, k) => loadFlat(k)), 1800);

  const hidden: Pose = { x: 0, y: 0, z: 0, scale: 0.001, rotate: 0, rotateX: 0, rotateY: 0, perspective: 1200, opacity: 0, bend: 0, axis: 0 };
  /** A photo's place on the page: its middle, how wide it is in px, and for a card with a body how far it bends. */
  const pose = (x: number, y: number, w: number, more: Pose = {}): Pose => ({ ...hidden, x, y, scale: w, opacity: 1, ...more });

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
  const inNganjuk = (k: number, v: number, wind: number): Pose => {
    // Standing on the edge of a turning table, and curved with it: bulging out in front, hollow at the back.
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
    const b = sweep("market", 34)(v, x, k + 1, y);
    return pose(mix(t.x, x, e) + (b.x ?? 0), mix(-H * 0.3, y, e) - Math.sin(Math.PI * e) * H * 0.1 + (b.y ?? 0), w, { z: v >= V.market ? 34 : near > 0.5 ? 110 + Math.round(near * 9) : 25 + Math.round(near * 9), rotate: (1 - e) * 200 + (b.rotate ?? 0), rotateX: 20 * e, rotateY: -Math.cos(a) * 38, bend: Math.sin(a) * 1.5 * e + (1 - e) * 1.6 + wind * 0.6, axis: 0.22 * Math.cos(a) + (1 - e) * 0.9 });
  };
  const onMat = (k: number, v: number): Pose => {
    // Laid out on the mat like the goods beside it. Each stands up when it is its turn.
    const { W, H, phone } = plan;
    const x0 = W * (phone ? [0.2, 0.5, 0.8] : [0.47, 0.655, 0.84])[k]!, foot = H * (phone ? 0.7 : 0.885);
    if (v < reach("market", x0, foot) + 4) return hidden;
    const u = seg(v, V.stand + k * V.beat, V.stand + 20 + k * V.beat), a = turnOf(v, k, 3, V.stand, V.beat, 20) * seg(v, V.stand, V.stand + 14);
    const w = (phone ? W * mix(0.27, 0.43, a) : H * mix(0.25, 0.325, a));
    const lean = 81 * (1 - (u <= 0 ? 0 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2)) + fallen(v), tall = w * 1.305 * Math.cos((Math.min(89, Math.abs(lean)) * Math.PI) / 180);
    return pose(mix(x0, mix(x0, W / 2, phone ? 0.4 : 0), a), foot + a * H * 0.012 - tall / 2, w, { z: 35 + Math.round(a * 4), rotateX: lean, rotate: [-3, 2.5, -2][k]!, perspective: H * 1.6, opacity: v > V.soto + 13 ? 0 : 1 });
  };
  const inWarung = (k: number, v: number, t: number): Pose => {
    // Two photos to a strip, folded up over each other. The strip drops open and swings.
    const { W, H, phone } = plan;
    const i = Math.floor(k / 2), low = k % 2, s = strip(i);
    const back = (u: number) => (u <= 0 ? 0 : 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2);
    const u1 = seg(v, V.renteng + i * 7, V.renteng + 22 + i * 7), u2 = seg(v, V.renteng + 15 + i * 7, V.renteng + 40 + i * 7);
    if (u1 <= 0) return hidden;
    const a1 = -88 * (1 - back(u1)), a2 = -178 * (1 - back(u2)), rad = Math.PI / 180;
    const down = low ? s.h * Math.cos(a1 * rad) + 5 + (s.h / 2) * Math.cos(a2 * rad) : (s.h / 2) * Math.cos(a1 * rad);
    const swing = Math.sin(t * 1.25 + i * 1.3) * 1.5 + 7 * Math.sin(seg(v, V.renteng + i * 7, V.tell) * 9) * (1 - seg(v, V.renteng + i * 7, V.tell));
    const x = s.x - Math.sin(swing * rad) * down, y = s.top + Math.cos(swing * rad) * down;
    const a = turnOf(v, k, PWT.length, V.tell, V.turn, 14) * seg(v, V.tell - 12, V.tell + 6) * (1 - seg(v, V.sotoEnd - 6, V.sotoEnd + 8));
    const b = sweep("jungle", 54)(v, s.x, k, y);
    return pose(mix(x, W / 2, phone ? a * 0.34 : 0) + (b.x ?? 0), y + (phone ? a * H * 0.02 * (low ? -1 : 1) : 0) + (b.y ?? 0), s.w * (1 + a * (phone ? 0.5 : 0.13)), { z: b.z ?? (a > 0.02 ? 50 - 1 : low ? 47 : 48), rotateX: low ? a2 : a1, rotate: swing * (1 - a * 0.6) + (b.rotate ?? 0), perspective: H * 1.4, opacity: low && u2 <= 0 ? 0 : 1 });
  };
  const inFan = (k: number, v: number): Pose => {
    // Out of the soup like baso, and into a fan around the bowl.
    const { W, H, phone, bowl: c } = plan, n = TSM.length;
    const u = seg(v, V.pop + k * V.out, V.pop + 28 + k * V.out);
    if (u <= 0) return hidden;
    const deg = mix(phone ? -126 : -153, phone ? -54 : -23, k / (n - 1)), rad = (deg * Math.PI) / 180;
    const a = turnOf(v, k, n, V.serve, V.each, 14) * seg(v, V.serve - 10, V.serve + 6);
    const far = plan.fan * (1 + (phone ? 0.05 : 0.03) * a), x = c.x + Math.cos(rad) * far, y = c.y + Math.sin(rad) * far;
    const at = hop(u, c.x, c.y - c.r * 0.1, x, y, H * 0.1), e = out(u);
    const w = (phone ? W * mix(0.27, 0.4, a) : H * mix(0.215, 0.27, a)) * mix(0.16, 1, e);
    return pose(at.x, at.y, w, { z: 151 + k + (a > 0.5 ? 4 : 0), rotate: (deg + 90) * (phone ? 0.55 : 0.36) * (1 - a * 0.55) + (1 - e) * (k % 2 ? 300 : -300) });
  };
  const inRows = (k: number, v: number): Pose => {
    // Down into its chair, and up to the big screen when it is on.
    const q = seatAt(k), u = seg(v, V.sit + k * 3.4, V.sit + 26 + k * 3.4);
    if (u <= 0) return hidden;
    const drop = 1 - (1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2);
    const y = q.y - plan.H * 1.05 * drop;
    const on = LAYAR.indexOf(BDG[k]!), a = on < 0 ? 0 : showing(v, on);
    if (a <= 0) return pose(q.x, y, q.w, { z: q.z, rotate: drop * 60 + ((k * 7) % 5) - 2 });
    const s = screenAt(), e = io(a);
    return pose(mix(q.x, s.cx, e), mix(y, s.cy, e) - Math.sin(Math.PI * e) * plan.H * 0.1, mix(q.w, s.cw, e), { z: 168, rotate: Math.sin(Math.PI * e) * -16 + (1 - e) * (((k * 7) % 5) - 2), rotateY: Math.sin(Math.PI * e) * 50 });
  };
  const inFalls = (k: number, v: number, wind: number): Pose => {
    const { W, H, phone } = plan;
    const u = (v - (V.fall + 34 + k * 15)) / 92;
    if (u <= 0 || u >= 1) return hidden;
    const lane = phone ? [0.3, 0.72, 0.42, 0.66][k % 4]! : [0.27, 0.72, 0.38, 0.63, 0.2, 0.8][k % 6]!;
    const w = (phone ? W * 0.42 : H * 0.34) * (k % 3 === 0 ? 1.12 : 0.94);
    return pose(W * lane + Math.sin(u * 7 + k * 2.1) * W * (phone ? 0.07 : 0.045), mix(-H * 0.32, H * 1.34, u), w, { z: k % 3 === 0 ? 117 : 64, rotate: Math.sin(u * 6 + k) * 17, rotateX: Math.cos(u * 8 + k) * 30, rotateY: Math.sin(u * 7 + k * 1.3) * 38, bend: Math.sin(u * 11 + k * 1.7) * 0.75 + (k % 2 ? 0.35 : -0.35) + wind * 0.7, axis: 0.5 + k * 0.7 + u * 1.6 });
  };
  const onPool = (k: number, v: number, t: number): Pose => {
    const { W, H, phone, pool: c } = plan;
    const u = seg(v, V.pool - 6 + k * 3.4, V.pool + 18 + k * 3.4);
    if (u <= 0) return hidden;
    const a = (k / 12) * TAU + v * 0.0052 + t * 0.03;
    const x = c.x + Math.cos(a) * (phone ? W * 0.375 : W * 0.35), y = c.y + Math.sin(a) * (phone ? H * 0.265 : H * 0.215);
    const grow = 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2;
    return pose(x + Math.sin(t * 0.9 + k) * 5, y + Math.cos(t * 1.1 + k * 2) * 6, (phone ? W * 0.215 : H * 0.185) * Math.max(0.001, grow), { z: 125, rotate: Math.sin(t * 0.7 + k * 1.9) * 5 + Math.cos(a) * 9, rotateX: 12 * Math.sin(t * 1.3 + k), bend: 0.42 * Math.sin(t * 1.15 + k * 1.4), axis: k * 0.9 + t * 0.12 });
  };
  const inDrain = (k: number, v: number, t: number): Pose => {
    const q = onPool(k, v, t), d = drained(v, q.x!, q.y!, k * 1.2);
    // The drain is under the tube, so what goes down it goes under the tube too.
    return d.u >= 1 ? hidden : { ...q, z: d.u > 0 ? WHEEL_LEVEL - 1 : q.z!, x: d.x, y: d.y, scale: q.scale! * d.k, rotate: q.rotate! + d.turn, bend: mix(q.bend!, 2.4, d.u) };
  };
  const N = photos.length;
  const pitch = 360 / N;
  const lit = { n: -1 };
  const warungT = awake(V.renteng, V.jungle + 60);
  // The wind: how far the scroll runs ahead of a slow follower, and how hard a hand pulls the last wheel. It bends the cards.
  const late = engine.element(new Ghost("late"), { v: 0 });
  late.run((n) => ({ v: n * V.end }), {}, { time: engine.smooth(scroll.value, { stiffness: 46, damping: 11 }) });
  const tug = engine.value(0);
  const wind = engine.element(new Ghost("wind"), { a: 0 });
  wind.run((a) => ({ a }), {}, { time: engine.smooth(tug, { stiffness: 150, damping: 11 }) });
  /** The photo that is held up to be looked at. Its place in the scene is empty meanwhile. */
  const lifted = engine.value(-1);
  const up = engine.element(new Ghost("up"), { n: -1 });
  up.run((n) => ({ n }), {}, { time: lifted });

  /** Where photo i is in its paper scene. */
  const flatAt = (i: number, v: number, sw: number): Pose => {
    const at = home[i]!;
    if (at.sby >= 0 && v > V.coralIn && v < V.night + 96) return inSurabaya(at.sby, v);
    if (at.wsb >= 0 && v > V.market && v < V.soto + 14) return onMat(at.wsb, v);
    if (at.pwt >= 0 && v > V.renteng && v < V.jungle + 98) return inWarung(at.pwt, v, sw);
    if (at.tsm >= 0 && v > V.pop && v < V.code + 50) return inFan(at.tsm, v);
    if (at.bdg >= 0 && v > V.sit && v <= V.ring) return inRows(at.bdg, v);
    return hidden;
  };
  /** Where photo i is as a card with a body. */
  const solidAt = (i: number, v: number, t: number, hand: number, gust: number): Pose => {
    const at = home[i]!;
    if (at.ngj >= 0 && v > V.table && v < V.market + 90) return inNganjuk(at.ngj, v, gust);
    if (v <= V.ring) return at.curug < 0 || v <= V.fall || v >= V.shut ? hidden : v < V.pool - 6 + at.curug * 3.4 ? inFalls(at.curug, v, gust) : inDrain(at.curug, v, t);
    // On the wheel of photos.
    const z = zoomAt(plan, v), deg = ((((i * pitch + spinAt(v) + (v > V.near ? pushed(hand) : 0)) % 360) + 540) % 360) - 180;
    const a = ((deg - 90) * Math.PI) / 180, R = RIM * plan.hub.r * z.k, w = CARD * plan.hub.r * z.k;
    const tx = z.x + Math.cos(a) * R, ty = z.y + Math.sin(a) * R;
    if (z.u > 0.4 && (tx < -w * 1.5 || tx > plan.W + w * 1.5 || ty > plan.H + w * 2)) return hidden;
    const u = io(seg(v, V.ring + (i / N) * 34, V.ring + 40 + (i / N) * 34));
    // Near by they stand round the viewer like a drum: each a little turned away from the one in the middle, and curved with it.
    const face = pose(tx, ty, w * (shape[i]! > 1 ? 1.06 : 1), { z: 184, rotate: deg, rotateY: clamp(deg / pitch, -3, 3) * 17 * z.u, bend: mix(0.3, 1.05, z.u) + gust * 0.75 * z.u });
    if (u >= 1) return face;
    const from = at.bdg >= 0 ? inRows(at.bdg, v) : pose(z.x + Math.cos(away[i]!.a) * plan.W * away[i]!.r, z.y + Math.sin(away[i]!.a) * plan.H * away[i]!.r, plan.phone ? 90 : 150, { rotate: away[i]!.turn });
    // In along a spiral, not a straight line, and curled up by the speed.
    const swirl = Math.sin(Math.PI * u) * 0.9, dx = mix(from.x!, tx, u) - z.x, dy = mix(from.y!, ty, u) - z.y;
    return { ...face, x: z.x + dx * Math.cos(swirl) - dy * Math.sin(swirl), y: z.y + dx * Math.sin(swirl) + dy * Math.cos(swirl), scale: mix(from.scale!, face.scale!, u), rotate: mix(from.rotate!, face.rotate!, u) + 180 * swirl * (1 - u), rotateX: Math.sin(Math.PI * u) * 34, bend: face.bend! * u + Math.sin(Math.PI * u) * 1.5, axis: Math.sin(Math.PI * u) * 0.8 };
  };
  const gustOf = (v: number, slow: number) => clamp((v - slow) / 46, -1, 1);
  engine.deriveAll(flat, [page, warungT, up], (p, sw, l) => flatOf.map(({ i }) => { const q = l.n === i ? hidden : flatAt(i, p.v!, sw.t!); const { bend: _b, axis: _a, ...rest } = q; return { ...rest, scale: q.scale! / (q.opacity ? base[i]! : 1) }; }));
  engine.deriveAll(solidCards.cards, [page, poolT, push, late, wind, up, shaped], (p, t, h, s, g, l) => photos.map((_, i) => {
    const q = l.n === i ? hidden : solidAt(i, p.v!, t.t!, h.x!, gustOf(p.v!, s.v!) + g.a!);
    return { x: q.x! - plan.W / 2, y: plan.H / 2 - q.y!, scale: q.scale!, rotate: -q.rotate!, rotateX: -q.rotateX!, rotateY: q.rotateY!, bend: q.bend!, axis: q.axis!, shown: q.opacity!, level: q.z!, large: p.v! < V.ring || p.v! > V.near ? 1 : 0 };
  }));

  // --- The last sheet, round like the wheel -----------------------------------------------------------------------------------------
  // It is drawn behind the wheel in 3D: as paper it would be the largest drawing of the whole page.
  const disc = new Mesh(new CircleGeometry(1, 180), new MeshBasicMaterial({ color: COLOR.yellow, toneMapped: false, depthTest: false, depthWrite: false }));
  disc.renderOrder = -1;
  three.put(disc, "behind");
  engine.derive(disc, [between(V.ring - 2, V.ringIn + 10)], (p) => {
    const u = io(seg(p.v!, V.ring, V.ring + 46));
    return { x: plan.ngoding.x - plan.W / 2, y: plan.H / 2 - plan.ngoding.y, scale: Math.max(0.0001, Math.hypot(plan.W, plan.tall * 1.05) * u), shown: u > 0 && p.v! < V.ringIn ? 1 : 0 };
  });
  engine.derive(gl, [page], (p) => ({ z: p.v! > V.ring - 14 ? 180 : p.v! > V.basoEnd ? 170 : p.v! > V.drain ? 150 : p.v! > V.splash + 10 ? 130 : WHEEL_LEVEL }));

  // --- Words to read ----------------------------------------------------------------------------------------------------------------
  const say = (cls: string, html: string, a: number, b: number, color: string) => {
    during(a - 4, b + 18);
    const node = make(`say ${cls}`, html);
    node.style.color = color;
    engine.derive(node, [between(a - 2, b + 14)], (p) => {
      const u = out(seg(p.v!, a, a + 12)), d = seg(p.v!, b, b + 10);
      return { z: 190, y: 26 * (1 - u) - 26 * d, opacity: a <= 0 ? 1 - d : u * (1 - d) };
    });
    return node;
  };
  const text = (id: number) => (byId.get(id)?.caption ?? "").replace(/[&<>]/g, "").replace(/\*/g, "");
  say("say-open", `<p>Cerita naik Vario dari Surabaya ke Bandung. ${photos.length} foto, satu roda.</p><p class="hint">Gulir, nanti rodanya jalan.</p>`, -1, V.rev + 20, COLOR.ink);
  say("say-gas", `<b>Surabaya</b><p>${text(10)}</p><p class="hint">${touch ? "Ketuk" : "Klik"} foto buat zoom.</p>`, V.coralIn + 30, V.coralEnd - 6, COLOR.ink);
  NGJ.forEach((id, i) => { const span = (V.tableEnd - 6 - V.tableIn) / 3; const a = V.tableIn + (i - 0.18) * span; say("say-nas", `<b>Nganjuk</b><p>${text(id)}</p>`, a, a + span * (i === 2 ? 0.98 : 0.72), COLOR.cream); });
  say("say-gom", `<b>Purwokerto</b><p>Masuk hutan dulu. Ada yang goyang di papan nama itu.</p>`, V.jungleIn + 6, V.fall - 4, COLOR.cream);
  WSB.forEach((id, i) => say("say-wsb", `<b>Wonosobo</b><p>${text(id)}</p>`, V.stand + 8 + i * V.beat, i === 2 ? V.marketEnd + 12 : V.stand - 4 + (i + 1) * V.beat, COLOR.navy));
  PWT.forEach((id, i) => say("say-pwt", `<b>${i ? "Purwokerto" : "Banjarnegara"}</b><p>${text(id)}</p>`, V.tell + 2 + i * V.turn, V.tell - 8 + (i + 1) * V.turn, COLOR.ink));
  TSM.forEach((id, i) => say("say-tsm", `<b>Tasikmalaya</b><p>${text(id)}</p>`, V.serve + i * V.each, V.serve - 10 + (i + 1) * V.each, COLOR.cream));
  say("say-byur", `<p>Lho, huruf O-nya mana?<br>Masih di dasar. Tunggu.</p>`, V.pool - 4, V.tube - 8, COLOR.foam);
  const cap2 = say("say-ring", `<b></b><p></p>`, V.nearIn - 6, V.end + 40, COLOR.ink);
  say("say-turn", `<p>Semua foto naik ke satu roda.</p>`, V.ringIn - 6, V.near + 14, COLOR.ink);
  engine.derive(new Ghost("caption"), [page, push], (p, h) => {
    if (p.v! > V.near - 30) {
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
  act = ACT.wheel;
  const grip = make("grip");
  engine.derive(grip, [page], (p) => ({ z: p.v! > V.nearIn - 10 ? 188 : 0, y: p.v! > V.nearIn - 10 ? 0 : plan.H * 3 }));
  const stopsNow = () => { const s = spinAt(now), one = (pitch * Math.PI * rimPx()) / 180, off = (-s * Math.PI * rimPx()) / 180; return { x: Array.from({ length: N * 8 }, (_, i) => off + (i - N * 4) * one) }; };
  let pulled = 0;
  drag(grip, {
    grab: () => { pulled = 0; handOnWheel.grab(); },
    move: (dx: number) => { tug.set(clamp((pulled - dx) / 26, -1.2, 1.2)); pulled = dx; handOnWheel.move(dx, 0); },
    drop: () => { tug.set(0); handOnWheel.drop(snapTo, { stops: stopsNow(), slowing: 420 }); },
  } as never, { axis: "x" });
  const turnBy = (n: number) => {
    const here = push.pose().x ?? 0, all = stopsNow().x, one = (pitch * Math.PI * rimPx()) / 180;
    const goal = all.reduce((a, b) => (Math.abs(b - (here - n * one)) < Math.abs(a - (here - n * one)) ? b : a));
    push.run(springTo, { to: { x: goal }, stiffness: 120, damping: 16 }, { lane: handOnWheel.lane });
    tug.set(Math.sign(n) * 0.8);
    setTimeout(() => tug.set(0), 150);
  };
  // --- A closer look ---------------------------------------------------------------------------------------------------------------
  /** Where photo i shows now, whichever way it is drawn. */
  const whereIs = (i: number): Pose | undefined => {
    const v = page.pose().v!, q = flatAt(i, v, warungT.pose().t!);
    const at = q.opacity ? q : solidAt(i, v, poolT.pose().t!, push.pose().x!, 0);
    return at.opacity ? at : undefined;
  };
  /** The photo under a point, the topmost one if there are more. */
  const photoAt = (x: number, y: number) => {
    let best = -1, high = -1;
    photos.forEach((_, i) => {
      const q = whereIs(i);
      if (!q || q.scale! < 40) return;
      const a = (-q.rotate! * Math.PI) / 180, dx = x - q.x!, dy = y - q.y!, tall = shape[i]! > 1 ? 0.771 : 1.305;
      const u = (dx * Math.cos(a) - dy * Math.sin(a)) / (q.scale! * Math.abs(Math.cos((q.rotateY! * Math.PI) / 180)) + 8), w = (dx * Math.sin(a) + dy * Math.cos(a)) / (q.scale! * tall * Math.abs(Math.cos((q.rotateX! * Math.PI) / 180)) + 8);
      if (Math.abs(u) < 0.5 && Math.abs(w) < 0.5 && q.z! >= high) { best = i; high = q.z!; }
    });
    return best;
  };
  /** The best picture of photo i that is loaded already. */
  const glimpse = (i: number): Glimpse => {
    const image = flat[flatOf.findIndex((f) => f.i === i)]?.querySelector("img");
    return image?.complete && image.naturalWidth ? { image, x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight } : solidCards.glimpse(i);
  };
  /** The photos that share the page with photo i now: those of its section, and on the last wheel all of them. */
  const among = (i: number) => (now > V.ring ? everyone : Object.values(members).find((m) => m.includes(i)) ?? everyone);
  const viewer = createViewer({
    engine: engine as never, parent: stage, photos: photos.map((p) => ({ ...p, caption: p.caption.replace(/\*/g, "") })), shape: (i) => shape[i]!,
    glimpse, from: whereIs, lift: (i) => lifted.set(i),
  });
  const look = (i: number) => viewer.open(i, among(i));
  refit.push(() => viewer.refit());
  stage.addEventListener("click", (e) => {
    if (viewer.isOpen || (e.target as HTMLElement).closest(".viewer, .again")) return;
    // On the last wheel a card at the side comes to the middle first.
    const side = now > V.nearIn ? Math.round((e.clientX - plan.W / 2) / (CARD * plan.hub.r * plan.near * 1.1)) : 0;
    if (side) return turnBy(side);
    const i = photoAt(e.clientX, e.clientY);
    if (i >= 0) look(i);
  });
  // The large picture is on its way from the moment a finger comes down.
  stage.addEventListener("pointerdown", (e) => { const i = photoAt(e.clientX, e.clientY); if (i >= 0) viewer.expect(i); }, { passive: true });
  if (!touch) stage.addEventListener("pointermove", (e) => { if (!viewer.isOpen && !handOnWheel.held) stage.classList.toggle("over", (now > V.nearIn ? e.clientY < plan.top + plan.hub.r : true) && photoAt(e.clientX, e.clientY) >= 0); }, { passive: true });
  addEventListener("keydown", (e) => { if (!viewer.isOpen && now > V.nearIn && e.key === "Enter" && (e.target === document.body || e.target === document.documentElement)) look(lit.n); });
  addEventListener("keydown", (e) => { if (!viewer.isOpen && now > V.nearIn && (e.key === "ArrowRight" || e.key === "ArrowLeft")) turnBy(e.key === "ArrowRight" ? 1 : -1); });
  const again = make("again", "Dari Surabaya lagi", "button") as HTMLButtonElement;
  engine.derive(again, [between(V.end - 40, V.end)], (p) => { const u = seg(p.v!, V.end - 34, V.end - 16); return { z: u > 0 ? 195 : 0, opacity: u, y: 30 * (1 - out(u)), scale: 1 }; });
  again.addEventListener("click", () => { scrollTo({ top: 0, behavior: "instant" }); scroll.value.set(0, { jump: true }); });

  // --- Open --------------------------------------------------------------------------------------------------------------------------------
  // The browser moves the scroll by itself when the window turns, before anyone hears of it. So keep the last place at the old size.
  const far = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const sameSize = () => stage.clientWidth === plan.W && Math.abs(probe.clientHeight - plan.H) < 2;
  let place = scrollY / far();
  addEventListener("scroll", () => { if (sameSize()) place = clamp(scrollY / far(), 0, 1); }, { passive: true });
  addEventListener("resize", () => {
    if (sameSize()) { size(); engine.draw(); return; }
    lay();
    size();
    refit.forEach((f) => f());
    // Every place is read from the plan, so one nudge of the scroll lays the page out again.
    scroll.value.set(place + 1e-6, { jump: true });
    scroll.value.set(place, { jump: true });
    scrollTo({ top: place * far(), behavior: "instant" });
    engine.draw();
  });
  built = true;
  settle(now);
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
