/** Where everything is at each point of the scroll. Pure numbers: no DOM, no Three.js.
 *  `v` counts the scroll in hundredths of a screen height. */
import { backEase, clamp, ease, mix } from "gerak/moves";

export const TAU = Math.PI * 2;
export const seg = (v: number, a: number, b: number) => clamp((v - a) / (b - a), 0, 1);
export const io = ease.cubicInOut;
export const out = ease.cubicOut;
const over = backEase({ amount: 1.9, direction: "out" });

/** The scroll, scene by scene. */
export const V = {
  rev: 24, hop: 78, gone: 112,
  list: 116, drop: 142, row: 26, listEnd: 372,
  // GASPOL, Surabaya: the wheel rolls the ground in from the left.
  coral: 402, coralIn: 478, coralEnd: 640,
  // NASGOR, Nganjuk: and back from the right.
  night: 668, nightIn: 780, table: 806, tableIn: 850, tableEnd: 1030,
  // WONOSOBO: it comes straight at you and rolls a market mat down the page.
  market: 1072, marketIn: 1180, goods: 1206, stand: 1226, beat: 46, marketEnd: 1392,
  // SOTO, Purwokerto: it drops, and the whole backdrop stands up from the shock.
  soto: 1424, sotoIn: 1492, renteng: 1502, tell: 1556, turn: 32, sotoEnd: 1752,
  // GOMBLANG and BYUR!: rolled in from the left, then a long way down.
  jungle: 1804, jungleIn: 1898, loose: 1948, fall: 1972, splash: 2222,
  pool: 2262, tube: 2322, poolEnd: 2424,
  // BASO, Tasikmalaya: the pool drains into the bowl.
  drain: 2424, shut: 2494, basoIn: 2552, bowl: 2560, payung: 2566, pop: 2596, out: 14, serve: 2656, each: 33, basoEnd: 2826,
  // NGODING, Bandung: the wheel stamps the page, and the page turns over tile by tile.
  code: 2862, codeIn: 2924, type: 2912, win: 2954, sit: 2950, show: 3022, slide: 44, codeEnd: 3244,
  // Every photo on one wheel.
  ring: 3258, ringIn: 3328, near: 3378, nearIn: 3458, end: 4088,
} as const;

export const COLOR = {
  yellow: "#ffc21a", ink: "#17150f", coral: "#ff6a3d", cream: "#fff3dc", night: "#07383a", yolk: "#ffd045",
  navy: "#12305c", red: "#c21f30", jungle: "#0a3f2e", bamboo: "#ffd98a", water: "#12a5ab", foam: "#eafaf6",
} as const;

export interface Letter { char: string; x: number; y: number; w: number; h: number; size: number; o: boolean }
export interface Slot { x: number; y: number; r: number; tilt?: number }
export interface Word { letters: Letter[]; slots: Slot[] }
export interface Face { cap: number; drop: number; advance(char: string): number }

const TIGHT = 0.985;
const O_GAP = 1.06; // an O takes its own diameter and a little air
const O_BIG = 1.05; // round things look small next to flat letters

/** Sets each row of `rows` from edge to edge of a box, `tall` at most, stacked from `y` down. x and y are a letter's middle and foot. */
export function setWord(face: Face, rows: string[], x: number, y: number, width: number, tall: number, gap = 0.16): Word {
  const word: Word = { letters: [], slots: [] };
  let top = y;
  for (const row of rows) {
    const unit = [...row].reduce((n, c) => n + (c === "O" ? face.cap * O_BIG * O_GAP : face.advance(c) * TIGHT), 0);
    const size = Math.min(width / unit, tall / face.cap);
    const h = size * face.cap;
    let at = x + (width - unit * size) / 2;
    for (const char of row) {
      const o = char === "O";
      const w = (o ? face.cap * O_BIG * O_GAP : face.advance(char) * TIGHT) * size;
      word.letters.push({ char, x: at + w / 2, y: top + h, w, h, size, o });
      if (o) word.slots.push({ x: at + w / 2, y: top + h / 2, r: (h * O_BIG) / 2 });
      at += w;
    }
    top += h * (1 + gap);
  }
  return word;
}

/** The list of every stop, set so that one O of each word stands in the same column. */
export function setColumn(face: Face, words: { text: string; o: number }[], x: number, y: number, step: number, size: number): Word[] {
  return words.map(({ text, o }, row) => {
    const h = size * face.cap;
    const w = (c: string) => (c === "O" ? face.cap * O_BIG * O_GAP : face.advance(c) * TIGHT) * size;
    let at = x - w("O") / 2 - [...text].slice(0, o).reduce((n, c) => n + w(c), 0);
    const word: Word = { letters: [], slots: [] };
    [...text].forEach((char) => {
      const cw = w(char);
      word.letters.push({ char, x: at + cw / 2, y: y + row * step + h, w: cw, h, size, o: char === "O" });
      if (char === "O") word.slots.push({ x: at + cw / 2, y: y + row * step + h / 2, r: (h * O_BIG) / 2 });
      at += cw;
    });
    return word;
  });
}

export interface Pose { [key: string]: number }

/** Lying flat at 0, standing at 1, a little too far in between: how paper wakes. */
export const wake = (u: number): Pose => ({ rotateX: u <= 0 ? 88 : 88 * (1 - over(u)), opacity: u <= 0 ? 0 : 1 });

/** A letter the wheel has hit: up, over and out below. `dir` is the way the wheel was going. */
export function knocked(u: number, dir: number, H: number, i: number): Pose {
  if (u <= 0) return { x: 0, y: 0, rotate: 0 };
  return { x: dir * u * (H * 0.34 + 40 * ((i * 7) % 5)), y: -H * 0.62 * u + H * 2.1 * u * u, rotate: dir * u * (120 + 46 * ((i * 5) % 4)) };
}

/** How something at (x, y) gives way to a round thing at (px, py) with radius r. `loose` 0 to 1 says how readily. */
export function giveWay(x: number, y: number, px: number, py: number, r: number, reach: number, loose: number) {
  const dx = x - px, dy = y - py;
  const u = clamp(1 - (Math.hypot(dx, dy) - r) / reach, 0, 1);
  const push = u * u * (3 - 2 * u) * loose;
  const side = dx / (Math.abs(dx) + r * 0.6);
  return { x: side * push * reach * 0.8, y: (dy / (Math.abs(dy) + r * 0.6)) * push * reach * 0.7, rotate: side * push * 26 };
}

export const KINDS = ["roda", "nasgor", "ban", "tomat", "soto", "baso", "tunggu"] as const;
export type Kind = (typeof KINDS)[number];
export interface Orb { x: number; y: number; r: number; roll: number; tiltX: number; turn: number; kind: Kind; lift: number; floor: number; o: number }

export interface Plan {
  W: number; H: number; phone: boolean;
  tall: number; // the page's full height, once a phone's address bar is gone
  roda: Slot; gaspol: Slot; nasgor: Slot; gomblang: Slot; baso: Slot; ngoding: Slot;
  wonosobo: Slot[]; // its four Os
  mat: Slot[]; // where those four end up on the market mat
  soto: Slot[]; // its two Os
  bowl: Slot; // where the baso is served, with the photos in a fan around it
  fan: number; // how far out they stand
  column: Slot[]; // the O of each row
  roll: number; ground: number; // the rolling wheel's radius, and where the road is
  table: Slot; pool: Slot;
  hub: Slot; // the wheel in the middle of all photos
  near: number; // how far the last zoom goes
  top: number; // where the photo in front stands after it
}

/** A throw from a to b in one u: x runs evenly, y goes over a top `up` above the higher of the two. */
export const hop = (u: number, ax: number, ay: number, bx: number, by: number, up: number) => {
  const top = Math.min(ay, by) - up;
  const [ra, rb] = [Math.sqrt(ay - top), Math.sqrt(by - top)];
  const s = -ra + (ra + rb) * u;
  return { x: mix(ax, bx, u), y: top + s * s };
};

/** The grounds the wheel rolls in, the way it goes, and how long it takes. */
export type Ground = "coral" | "night" | "market" | "jungle";
export const ROLLS: Record<Ground, { way: "right" | "left" | "down"; long: number }> = {
  coral: { way: "right", long: 52 }, night: { way: "left", long: 56 }, market: { way: "down", long: 52 }, jungle: { way: "right", long: 58 },
};
/** Where the wheel, and with it the edge of the new sheet of paper, is while a sheet rolls in: an x, or a y for the one that comes down. */
export const sheetAt = (p: Plan, k: Ground, v: number): number => {
  const { way, long } = ROLLS[k];
  const u = seg(v, V[k], V[k] + long);
  if (way === "down") return -p.roll * 1.2 + (p.tall + p.roll * 2.4) * u;
  const full = p.W + p.roll * 2.4;
  return way === "right" ? -p.roll * 1.2 + full * u : p.W + p.roll * 1.2 - full * u;
};

/** A coin flip of one and a half turns: one thing goes round, and at `edge` degrees, seen from the side, it is the other. */
const flip = (turn: number, edge: number, from: Kind, to: Kind) => (turn > edge ? { turn: turn - 540, kind: to } : { turn, kind: from });

const ROLL = (dx: number, r: number) => ((dx / r) * 180) / Math.PI;

export function orbAt(p: Plan, v: number): Orb {
  const { W, H, roll: R } = p;
  const g = p.ground - R;
  const base: Orb = { x: 0, y: 0, r: R, roll: 0, tiltX: 0, turn: 0, kind: "roda", lift: 0, floor: 0, o: 1 };

  if (v < V.gone) {
    // RODA: it spins up in its place, then jumps out over the top.
    const s = seg(v, V.rev, V.hop + 20);
    const u = seg(v, V.hop, V.gone);
    const shake = s > 0 && u === 0 ? Math.sin(v * 2.9) * 3 * s : 0;
    return { ...base, x: p.roda.x + shake, y: p.roda.y + p.roda.r * 0.16 * Math.sin(Math.PI * seg(v, V.hop - 14, V.hop)) - (H + p.roda.r) * io(u) * 1.0, r: p.roda.r, roll: 900 * s * s, lift: u };
  }
  if (v < V.coral) {
    // Down the column of Os, one row at a time.
    const n = p.column.length;
    const f = (v - V.drop) / V.row;
    const i = Math.floor(f);
    const r = p.column[0]!.r * 1.02;
    const spot = (k: number) => (k < 0 ? -r * 2 - 40 : k < n ? p.column[k]!.y : H + R * 2);
    const u = clamp(f - i, 0, 1);
    const fall = u < 0.5 ? 0 : ((u - 0.5) / 0.5) ** 2;
    const y = f < -1 ? spot(-1) : mix(spot(Math.min(n, i)), spot(Math.min(n, i + 1)), fall);
    return { ...base, x: p.column[0]!.x, y, r, roll: f * 150, turn: 360 * io(fall) * (i % 2 ? -1 : 1), lift: Math.sin(Math.PI * fall) };
  }
  if (v < V.night - 14) {
    const jump = V.coral + 34;
    const x0 = sheetAt(p, "coral", Math.min(v, jump));
    const roll = ROLL(x0, R);
    if (v < jump) return { ...base, x: x0, y: g, roll, floor: 1 };
    const u = seg(v, jump, V.coralIn);
    if (v < V.coralEnd) {
      const at = hop(u, x0, g, p.gaspol.x, p.gaspol.y, H * 0.07);
      return { ...base, ...at, r: mix(R, p.gaspol.r, io(u)), roll: roll + 260 * u + 6 * Math.max(0, v - V.coralIn), lift: Math.sin(Math.PI * u), floor: 1 - seg(u, 0, 0.2) };
    }
    const d = seg(v, V.coralEnd, V.night - 14);
    const at = hop(d, p.gaspol.x, p.gaspol.y, W + R * 1.4, g, H * 0.05);
    return { ...base, ...at, r: mix(p.gaspol.r, R, io(d)), roll: roll + 260 + 6 * (V.coralEnd - V.coralIn) + 300 * d, lift: Math.sin(Math.PI * d), floor: seg(d, 0.85, 1) };
  }
  if (v < V.market) {
    const jump = V.night + 44;
    const x0 = sheetAt(p, "night", Math.min(v, jump));
    if (v < jump) return { ...base, x: x0, y: g, roll: ROLL(x0, R), floor: 1 };
    const u = seg(v, jump, V.nightIn);
    if (v < V.table) {
      // The coin flip: a wheel goes up, a plate comes down.
      const at = hop(u, x0, g, p.nasgor.x, p.nasgor.y, H * 0.1);
      const turn = 540 * io(u);
      return { ...base, ...at, r: mix(R, p.nasgor.r, io(u)), roll: mix(ROLL(x0, R), 0, u), ...flip(turn, 90, "roda", "nasgor"), lift: Math.sin(Math.PI * u), floor: 1 - seg(u, 0, 0.15) };
    }
    if (v < V.tableEnd) {
      const t = io(seg(v, V.table, V.tableIn));
      return { ...base, x: mix(p.nasgor.x, p.table.x, t), y: mix(p.nasgor.y, p.table.y, t) - Math.sin(Math.PI * t) * H * 0.08, r: mix(p.nasgor.r, p.table.r, t), roll: 70 * seg(v, V.tableIn - 20, V.tableEnd), tiltX: -56 * t, kind: "nasgor", lift: Math.sin(Math.PI * t) };
    }
    // Up and out over the top, turned so that it will come down tread first.
    const d = seg(v, V.tableEnd, V.market - 2);
    return { ...base, x: mix(p.table.x, W / 2, io(d)), y: mix(p.table.y, -R * 1.3, d * (2 - d)), r: mix(p.table.r, R, io(d)), roll: 70, tiltX: -56 * (1 - io(seg(d, 0, 0.5))), ...flip(450 * io(d), 270, "nasgor", "roda"), lift: Math.sin(Math.PI * d * 0.5) };
  }
  if (v < V.soto + 8) {
    const jump = V.market + ROLLS.market.long;
    const y0 = sheetAt(p, "market", Math.min(v, jump));
    if (v < jump) return { ...base, x: W / 2, y: y0, roll: -ROLL(y0, R), turn: -90, lift: 0.12 };
    if (v < V.marketEnd) {
      if (v >= V.marketIn) return { ...base, ...goodAt(p, v, 1), kind: "tomat" };
      const s = p.wonosobo[1]!, u = seg(v, jump, V.marketIn);
      return { ...base, ...hop(u, W / 2, y0, s.x, s.y, H * 0.08), r: mix(R, s.r, io(u)), ...flip(mix(-90, 540, io(u)), 90, "roda", "tomat"), lift: Math.sin(Math.PI * u) };
    }
    // Off the mat, over the top as a wheel again, and down like a stone.
    const s = p.mat[1]!, top = V.marketEnd + 20;
    const u = seg(v, V.marketEnd, top), f = seg(v, top, V.soto);
    if (v < top) return { ...base, x: mix(s.x, W / 2, io(u)), y: mix(s.y, -R * 1.4, u * (2 - u)), r: mix(s.r, R, u), tiltX: s.tilt! * (1 - u), ...flip(540 * io(u), 270, "tomat", "roda"), lift: u };
    const bounce = seg(v, V.soto, V.soto + 8);
    return { ...base, x: W / 2, y: mix(-R * 1.4, g, f * f) - Math.sin(Math.PI * bounce) * H * 0.03, roll: 40 * f, floor: f, lift: 1 - f };
  }
  if (v < V.jungle - 4) {
    const s = p.soto[0]!;
    if (v < V.sotoEnd) {
      const u = seg(v, V.soto + 18, V.sotoIn);
      return { ...base, ...hop(u, W / 2, g, s.x, s.y, H * 0.07), r: mix(R, s.r, io(u)), roll: mix(40, 0, u) + 26 * seg(v, V.sotoIn, V.sotoEnd), ...flip(540 * io(u), 90, "roda", "soto"), lift: Math.sin(Math.PI * u), floor: 1 - seg(u, 0, 0.15) };
    }
    const d = seg(v, V.sotoEnd, V.jungle - 6);
    return { ...base, ...hop(d, s.x, s.y, -R * 1.5, g, H * 0.12), r: mix(s.r, R, io(d)), roll: 26 - 200 * d, ...flip(540 * io(d), 270, "soto", "roda"), lift: Math.sin(Math.PI * d) };
  }
  if (v < V.splash + 6) {
    const jump = V.jungle + (p.gomblang.x < W * 0.4 ? 26 : 34);
    const x0 = sheetAt(p, "jungle", Math.min(v, jump));
    if (v < jump) return { ...base, x: x0, y: g, roll: ROLL(x0, R), floor: 1 };
    const u = seg(v, jump, V.jungleIn);
    const s = p.gomblang;
    if (v < V.loose) {
      const at = hop(u, x0, g, s.x, s.y, H * 0.06);
      return { ...base, ...at, r: mix(R, s.r, io(u)), roll: ROLL(x0, R) + 300 * u, lift: Math.sin(Math.PI * u), floor: 1 - seg(u, 0, 0.15) };
    }
    // It comes loose from the sign, hangs, and falls down the falls.
    const l = seg(v, V.loose, V.fall);
    const f = seg(v, V.fall, V.fall + 70);
    const rFall = p.phone ? W * 0.15 : H * 0.13;
    const swing = Math.sin(l * Math.PI * 3) * (1 - l * 0.4) * 10;
    const dive = seg(v, V.splash - 26, V.splash + 4);
    const x = mix(s.x + swing, W / 2, io(f)) + Math.sin((v - V.fall) * 0.05) * W * 0.05 * f * (1 - dive);
    const y = mix(s.y + l * l * 16, H * 0.36, io(f)) + (H * 0.72) * dive * dive;
    return { ...base, x, y, r: mix(s.r, rFall, io(f)), roll: ROLL(x0, R) + 300 + swing * 1.6 + 900 * seg(v, V.fall, V.splash) ** 1.4, tiltX: 34 * f * (1 - dive), turn: 720 * io(seg(v, V.fall + 40, V.splash - 20)), lift: 1 };
  }
  if (v < V.drain) {
    // The one word with no O: it is still at the bottom. Then it comes up as an inner tube.
    const u = seg(v, V.tube, V.tube + 26);
    const bob = Math.sin((v - V.tube) * 0.16) * 0.05 * (1 - seg(v, V.tube, V.tube + 70));
    return { ...base, x: p.pool.x, y: p.pool.y, r: p.pool.r * Math.max(0.001, over(u) + bob), roll: (v - V.tube) * 0.9, tiltX: -20 * (1 - u), kind: "ban", lift: 0.12 + 0.5 * (1 - u), o: u > 0 ? 1 : 0 };
  }
  if (v < V.basoEnd) {
    // The plug is out. The tube spins, the water closes in on it, and it turns over into the bowl.
    const s = p.baso, d = seg(v, V.drain, V.shut), roll = (V.drain - V.tube) * 0.9 + 620 * d * d;
    if (v < V.shut - 4) return { ...base, x: p.pool.x, y: p.pool.y, r: p.pool.r, roll, kind: "ban", lift: 0.12 };
    const u = seg(v, V.shut - 4, V.basoIn);
    if (v < V.bowl) return { ...base, ...hop(u, p.pool.x, p.pool.y, s.x, s.y, H * 0.1), r: mix(p.pool.r, s.r, io(u)), roll: mix(roll, 720, io(u)), ...flip(540 * io(u), 90, "ban", "baso"), lift: 0.12 + Math.sin(Math.PI * u) * 0.88 };
    const b = seg(v, V.bowl, V.bowl + 30), e = io(b);
    // Each photo that comes out gives it a little kick.
    const kicked = Math.max(0, 1 - Math.abs(((v - V.pop) % V.out) - 3) / 4) * (v > V.pop && v < V.pop + V.out * 5 ? 1 : 0);
    return { ...base, ...hop(b, s.x, s.y, p.bowl.x, p.bowl.y, b > 0 && b < 1 ? H * 0.06 : 0), r: mix(s.r, p.bowl.r, e) * (1 + kicked * 0.06), roll: 720 + 24 * seg(v, V.pop, V.basoEnd), tiltX: p.bowl.tilt! * e, kind: "baso", lift: 0.1 + Math.sin(Math.PI * b) * 0.7 };
  }
  if (v < V.codeIn) {
    // Up towards you, over into a wheel, and stamped flat on the page.
    const b = p.bowl, mid = H * 0.5, r = Math.min(H * 0.2, W * 0.3);
    const u = seg(v, V.basoEnd, V.code - 12), f = seg(v, V.code - 12, V.code);
    const big = mix(b.r, r * 2.5, io(u));
    if (v < V.code) return { ...base, x: mix(b.x, W / 2, io(u)), y: mix(b.y, mid, io(u)), r: mix(big, r, f * f), roll: 24 * (1 - u), tiltX: b.tilt! * (1 - u), ...flip(540 * io(u), 270, "baso", "roda"), lift: u * (1 - f * f) };
    const s = p.ngoding, h = seg(v, V.code + 20, V.codeIn);
    const spun = 900 * seg(v, V.code, V.codeIn) ** 2;
    return { ...base, ...hop(h, W / 2, mid, s.x, s.y, H * 0.05), r: mix(r, s.r, io(h)), roll: mix(spun, 0, h), ...flip(540 * io(h), 90, "roda", "tunggu"), lift: Math.sin(Math.PI * h) };
  }
  const s = p.ngoding;
  if (v < V.ring) return { ...base, x: s.x, y: s.y, r: s.r, kind: "tunggu", lift: 0.05 };
  const t = io(seg(v, V.ring, V.ringIn));
  const z = zoomAt(p, v);
  return { ...base, x: mix(s.x, z.x, t), y: mix(s.y, z.y, t), r: mix(s.r, p.hub.r * z.k * (1 - 0.035 * z.u), t), roll: 100 + spinAt(v), ...flip(540 * t, 90, "tunggu", "roda"), lift: 0.1 + 0.4 * Math.sin(Math.PI * t) };
}

/** The wheel of all photos: how far it has turned, in degrees, and how near the camera is. */
export const spinAt = (v: number) => -30 * seg(v, V.ring, V.near) - 337 * seg(v, V.nearIn, V.end - 40);
export function zoomAt(p: Plan, v: number) {
  const u = io(seg(v, V.near, V.nearIn));
  const k = p.near ** u;
  return { k, u, x: p.hub.x, y: mix(p.hub.y, p.top + RIM * p.hub.r * k, u) };
}
/** The photos stand on the wheel this many hub radii from its middle, and this wide. */
export const RIM = 1.19;
export const CARD = (TAU * RIM) / 48 / 1.1;

// --- The market ------------------------------------------------------------------------------------------------------
/** What lay in the four Os of WONOSOBO: first in the word, then out on the mat with the other goods. */
export function goodAt(p: Plan, v: number, k: number) {
  const a = p.wonosobo[k]!, b = p.mat[k]!;
  const u = seg(v, V.goods + k * 6, V.goods + 26 + k * 6), e = io(u);
  return { ...hop(u, a.x, a.y, b.x, b.y, p.H * 0.05), r: mix(a.r, b.r, e), tiltX: b.tilt! * e, roll: 300 * e * (k % 2 ? 1 : -1), lift: 0.06 + Math.sin(Math.PI * u) * 0.8 };
}
/** Which of n things in a row has its turn, and how much, when each turn lasts `long` from `from` on. */
export const turnOf = (v: number, k: number, n: number, from: number, long: number, blend = 12) =>
  io(k === 0 ? 1 : seg(v, from + k * long - blend / 2, from + k * long + blend / 2)) * (1 - io(k === n - 1 ? 0 : seg(v, from + (k + 1) * long - blend / 2, from + (k + 1) * long + blend / 2)));

// --- The pool drains ---------------------------------------------------------------------------------------------------
/** The radius of the water that is left. */
export const waterAt = (p: Plan, v: number) => {
  const all = Math.hypot(p.W, p.tall) * 0.72, ring = p.pool.r * 0.72;
  return mix(mix(all, ring, io(seg(v, V.drain + 14, V.shut - 8))), 0, seg(v, V.shut - 8, V.shut + 2));
};
