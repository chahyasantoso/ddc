/** The wheel's way through the whole story: where it is, how large, how it is turned, and what it is just now. Pure numbers. */
import { clamp, mix } from "gerak/moves";
import { plateOn, turnedAt } from "./table";
import { hop, io, seg, spring, TAU } from "./curves";
import { ROLLS, sheetAt } from "./grounds";
import { assertNever } from "../lib/assertNever";
import type { Plan } from "./plan";
import type { Kind } from "./sections";
import { V } from "./timeline";

export interface Orb {
  x: number;
  y: number;
  r: number;
  roll: number;
  tiltX: number;
  turn: number;
  kind: Kind;
  lift: number;
  floor: number;
  /** How far it leans after the mouse: 0 where it lies on something. */
  loose: number;
  o: number;
}

/** The legs of its way, and where on the scroll each ends. */
const LEGS = [
  { leg: "opening", until: V.gone },
  { leg: "list", until: V.coral },
  { leg: "gaspol", until: V.night - 14 },
  { leg: "nasgor", until: V.market },
  { leg: "wonosobo", until: V.soto + 8 },
  { leg: "soto", until: V.jungle - 4 },
  { leg: "gomblang", until: V.splash + 6 },
  { leg: "byur", until: V.drain },
  { leg: "baso", until: V.basoEnd },
  { leg: "stamp", until: V.codeIn },
  { leg: "ngoding", until: Infinity },
] as const;

export function orbAt(p: Plan, v: number): Orb {
  const { leg } = LEGS.find(({ until }) => v < until) ?? LEGS[LEGS.length - 1]!;
  switch (leg) {
    case "opening":
      return opening(p, v);
    case "list":
      return list(p, v);
    case "gaspol":
      return gaspol(p, v);
    case "nasgor":
      return nasgor(p, v);
    case "wonosobo":
      return wonosobo(p, v);
    case "soto":
      return soto(p, v);
    case "gomblang":
      return gomblang(p, v);
    case "byur":
      return byur(p, v);
    case "baso":
      return baso(p, v);
    case "stamp":
      return stamp(p, v);
    case "ngoding":
      return ngoding(p, v);
    default:
      return assertNever(leg);
  }
}

/** A coin flip of one and a half turns: one thing goes round, and at `edge` degrees, seen from the side, it is the other. */
const flip = (turn: number, edge: number, from: Kind, to: Kind) =>
  turn > edge ? { turn: turn - 540, kind: to } : { turn, kind: from };

const ROLL = (dx: number, r: number) => ((dx / r) * 180) / Math.PI;

/** The radius of the wheel as it rolls, the height of its middle on the road, and an orb that lies still. */
const start = (p: Plan) => {
  const base: Orb = {
    x: 0,
    y: 0,
    r: p.roll,
    roll: 0,
    tiltX: 0,
    turn: 0,
    kind: "roda",
    lift: 0,
    floor: 0,
    loose: 1,
    o: 1,
  };
  return { R: p.roll, g: p.ground - p.roll, base };
};

/** RODA: it spins up in its place, then jumps out over the top. */
function opening(p: Plan, v: number): Orb {
  const { H } = p;
  const { base } = start(p);
  const s = seg(v, V.rev, V.hop + 20);
  const u = seg(v, V.hop, V.gone);
  const shake = s > 0 && u === 0 ? Math.sin(v * 2.9) * 3 * s : 0;
  return {
    ...base,
    x: p.roda.x + shake,
    y: p.roda.y + p.roda.r * 0.16 * Math.sin(Math.PI * seg(v, V.hop - 14, V.hop)) - (H + p.roda.r) * io(u) * 1.0,
    r: p.roda.r,
    roll: 900 * s * s,
    lift: u,
  };
}

/** Down the column of Os, one row at a time. */
function list(p: Plan, v: number): Orb {
  const { H } = p;
  const { R, base } = start(p);
  const n = p.column.length;
  const f = (v - V.drop) / V.row;
  const i = Math.floor(f);
  const r = p.column[0]!.r * 1.02;
  const spot = (k: number) => (k < 0 ? -r * 2 - 40 : k < n ? p.column[k]!.y : H + R * 2);
  const u = clamp(f - i, 0, 1);
  const fall = u < 0.5 ? 0 : ((u - 0.5) / 0.5) ** 2;
  const y = f < -1 ? spot(-1) : mix(spot(Math.min(n, i)), spot(Math.min(n, i + 1)), fall);
  return {
    ...base,
    x: p.column[0]!.x,
    y,
    r,
    roll: f * 150,
    turn: 360 * io(fall) * (i % 2 ? -1 : 1),
    lift: Math.sin(Math.PI * fall),
  };
}

/** It rolls the street in, and jumps up into the word. */
function gaspol(p: Plan, v: number): Orb {
  const { W, H } = p;
  const { R, g, base } = start(p);
  const jump = V.coral + 34;
  const x0 = sheetAt(p, "coral", Math.min(v, jump));
  const roll = ROLL(x0, R);
  if (v < jump) return { ...base, x: x0, y: g, roll, floor: 1 };
  const u = seg(v, jump, V.coralIn);
  if (v < V.coralEnd) {
    const at = hop(u, x0, g, p.gaspol.x, p.gaspol.y, H * 0.07);
    return {
      ...base,
      ...at,
      r: mix(R, p.gaspol.r, io(u)),
      roll: roll + 260 * u + 6 * Math.max(0, v - V.coralIn),
      lift: Math.sin(Math.PI * u),
      floor: 1 - seg(u, 0, 0.2),
    };
  }
  const d = seg(v, V.coralEnd, V.night - 14);
  const at = hop(d, p.gaspol.x, p.gaspol.y, W + R * 1.4, g, H * 0.05);
  return {
    ...base,
    ...at,
    r: mix(p.gaspol.r, R, io(d)),
    roll: roll + 260 + 6 * (V.coralEnd - V.coralIn) + 300 * d,
    lift: Math.sin(Math.PI * d),
    floor: seg(d, 0.85, 1),
  };
}

/** Back from the right with the night, and over into a plate. */
function nasgor(p: Plan, v: number): Orb {
  const { W, H } = p;
  const { R, g, base } = start(p);
  const jump = V.night + 44;
  const x0 = sheetAt(p, "night", Math.min(v, jump));
  if (v < jump) return { ...base, x: x0, y: g, roll: ROLL(x0, R), floor: 1 };
  const u = seg(v, jump, V.nightIn);
  if (v < V.table) {
    // The coin flip: a wheel goes up, a plate comes down.
    const at = hop(u, x0, g, p.nasgor.x, p.nasgor.y, H * 0.1);
    const turn = 540 * io(u);
    return {
      ...base,
      ...at,
      r: mix(R, p.nasgor.r, io(u)),
      roll: mix(ROLL(x0, R), 0, u),
      ...flip(turn, 90, "roda", "nasgor"),
      lift: Math.sin(Math.PI * u),
      floor: 1 - seg(u, 0, 0.15),
    };
  }
  const top = plateOn(p.table, W, H);
  if (v < V.tableEnd) {
    const t = io(seg(v, V.table, V.tableIn));
    return {
      ...base,
      x: mix(p.nasgor.x, top.x, t),
      y: mix(p.nasgor.y, top.y, t) - Math.sin(Math.PI * t) * H * 0.08,
      r: mix(p.nasgor.r, top.r, t),
      roll: turnedAt(p.table, v),
      tiltX: top.tiltX * t,
      loose: 1 - t,
      kind: "nasgor",
      lift: Math.sin(Math.PI * t),
    };
  }
  // Up and out over the top, turned so that it will come down tread first.
  const d = seg(v, V.tableEnd, V.market - 2);
  return {
    ...base,
    x: mix(top.x, W / 2, io(d)),
    y: mix(top.y, -R * 1.3, d * (2 - d)),
    r: mix(top.r, R, io(d)),
    roll: turnedAt(p.table, v),
    tiltX: top.tiltX * (1 - io(seg(d, 0, 0.5))),
    ...flip(450 * io(d), 270, "nasgor", "roda"),
    lift: Math.sin(Math.PI * d * 0.5),
  };
}

/** Down the page with the market. In the word it is a basket of tomatoes. */
function wonosobo(p: Plan, v: number): Orb {
  const { W, H } = p;
  const { R, g, base } = start(p);
  const jump = V.market + ROLLS.market.long;
  const y0 = sheetAt(p, "market", Math.min(v, jump));
  if (v < jump) return { ...base, x: W / 2, y: y0, roll: -ROLL(y0, R), turn: -90, lift: 0.12 };
  if (v < V.marketEnd) {
    if (v >= V.marketIn) return { ...base, ...goodAt(p, v, 1), kind: "tomat" };
    const s = p.wonosobo[1]!,
      u = seg(v, jump, V.marketIn);
    return {
      ...base,
      ...hop(u, W / 2, y0, s.x, s.y, H * 0.08),
      r: mix(R, s.r, io(u)),
      ...flip(mix(-90, 540, io(u)), 90, "roda", "tomat"),
      lift: Math.sin(Math.PI * u),
    };
  }
  // Off the mat, over the top as a wheel again, and down like a stone.
  const s = p.mat[1]!,
    top = V.marketEnd + 20;
  const u = seg(v, V.marketEnd, top),
    f = seg(v, top, V.soto);
  if (v < top)
    return {
      ...base,
      x: mix(s.x, W / 2, io(u)),
      y: mix(s.y, -R * 1.4, u * (2 - u)),
      r: mix(s.r, R, u),
      tiltX: s.tilt! * (1 - u),
      ...flip(540 * io(u), 270, "tomat", "roda"),
      lift: u,
    };
  const bounce = seg(v, V.soto, V.soto + 8);
  return {
    ...base,
    x: W / 2,
    y: mix(-R * 1.4, g, f * f) - Math.sin(Math.PI * bounce) * H * 0.03,
    roll: 40 * f,
    floor: f,
    lift: 1 - f,
  };
}

/** The shock of its landing stands the stall up. In the word it is a bowl of soto. */
function soto(p: Plan, v: number): Orb {
  const { W, H } = p;
  const { R, g, base } = start(p);
  const s = p.soto[0]!;
  if (v < V.sotoEnd) {
    const u = seg(v, V.soto + 18, V.sotoIn);
    return {
      ...base,
      ...hop(u, W / 2, g, s.x, s.y, H * 0.07),
      r: mix(R, s.r, io(u)),
      roll: mix(40, 0, u) + 26 * seg(v, V.sotoIn, V.sotoEnd),
      ...flip(540 * io(u), 90, "roda", "soto"),
      lift: Math.sin(Math.PI * u),
      floor: 1 - seg(u, 0, 0.15),
    };
  }
  const d = seg(v, V.sotoEnd, V.jungle - 6);
  return {
    ...base,
    ...hop(d, s.x, s.y, -R * 1.5, g, H * 0.12),
    r: mix(s.r, R, io(d)),
    roll: 26 - 200 * d,
    ...flip(540 * io(d), 270, "soto", "roda"),
    lift: Math.sin(Math.PI * d),
  };
}

/** On the sign, off the sign, and down the falls. */
function gomblang(p: Plan, v: number): Orb {
  const { W, H } = p;
  const { R, g, base } = start(p);
  const jump = V.jungle + (p.gomblang.x < W * 0.4 ? 26 : 34);
  const x0 = sheetAt(p, "jungle", Math.min(v, jump));
  if (v < jump) return { ...base, x: x0, y: g, roll: ROLL(x0, R), floor: 1 };
  const u = seg(v, jump, V.jungleIn);
  const s = p.gomblang;
  if (v < V.loose) {
    const at = hop(u, x0, g, s.x, s.y, H * 0.06);
    return {
      ...base,
      ...at,
      r: mix(R, s.r, io(u)),
      roll: ROLL(x0, R) + 300 * u,
      lift: Math.sin(Math.PI * u),
      floor: 1 - seg(u, 0, 0.15),
    };
  }
  // It comes loose from the sign, hangs, and falls down the falls.
  const l = seg(v, V.loose, V.fall);
  const f = seg(v, V.fall, V.fall + 70);
  const rFall = p.phone ? W * 0.15 : H * 0.13;
  const swing = Math.sin(l * Math.PI * 3) * (1 - l * 0.4) * 10;
  const dive = seg(v, V.splash - 26, V.splash + 4);
  const x = mix(s.x + swing, W / 2, io(f)) + Math.sin((v - V.fall) * 0.05) * W * 0.05 * f * (1 - dive);
  const y = mix(s.y + l * l * 16, H * 0.36, io(f)) + H * 0.72 * dive * dive;
  return {
    ...base,
    x,
    y,
    r: mix(s.r, rFall, io(f)),
    roll: ROLL(x0, R) + 300 + swing * 1.6 + 900 * seg(v, V.fall, V.splash) ** 1.4,
    tiltX: 34 * f * (1 - dive),
    turn: 720 * io(seg(v, V.fall + 40, V.splash - 20)),
    lift: 1,
  };
}

/** Under water, and up again as an inner tube. */
function byur(p: Plan, v: number): Orb {
  const { base } = start(p);
  // The one word with no O: it is still at the bottom. Then it comes up as an inner tube.
  const u = seg(v, V.tube, V.tube + 26);
  const bob = Math.sin((v - V.tube) * 0.16) * 0.05 * (1 - seg(v, V.tube, V.tube + 70));
  return {
    ...base,
    x: p.pool.x,
    y: p.pool.y,
    r: p.pool.r * Math.max(0.001, spring(u, 1.9) + bob),
    roll: (v - V.tube) * 0.9,
    tiltX: -20 * (1 - u),
    kind: "ban",
    lift: 0.12 + 0.5 * (1 - u),
    o: u > 0 ? 1 : 0,
  };
}

/** The water closes in on the tube, and it turns over into the bowl. */
function baso(p: Plan, v: number): Orb {
  const { H } = p;
  const { base } = start(p);
  // The plug is out. The tube spins, the water closes in on it, and it turns over into the bowl.
  const s = p.baso,
    d = seg(v, V.drain, V.shut),
    roll = (V.drain - V.tube) * 0.9 + 620 * d * d;
  if (v < V.shut - 4) return { ...base, x: p.pool.x, y: p.pool.y, r: p.pool.r, roll, kind: "ban", lift: 0.12 };
  const u = seg(v, V.shut - 4, V.basoIn);
  if (v < V.bowl)
    return {
      ...base,
      ...hop(u, p.pool.x, p.pool.y, s.x, s.y, H * 0.1),
      r: mix(p.pool.r, s.r, io(u)),
      roll: mix(roll, 720, io(u)),
      ...flip(540 * io(u), 90, "ban", "baso"),
      lift: 0.12 + Math.sin(Math.PI * u) * 0.88,
    };
  const b = seg(v, V.bowl, V.bowl + 30),
    e = io(b);
  // Each photo that comes out gives it a little kick.
  const kicked =
    Math.max(0, 1 - Math.abs(((v - V.pop) % V.out) - 3) / 4) * (v > V.pop && v < V.pop + V.out * 5 ? 1 : 0);
  return {
    ...base,
    ...hop(b, s.x, s.y, p.bowl.x, p.bowl.y, b > 0 && b < 1 ? H * 0.06 : 0),
    r: mix(s.r, p.bowl.r, e) * (1 + kicked * 0.06),
    roll: 720 + 24 * seg(v, V.pop, V.basoEnd),
    tiltX: p.bowl.tilt! * e,
    kind: "baso",
    lift: 0.1 + Math.sin(Math.PI * b) * 0.7,
  };
}

/** Up towards you, over into a wheel, and stamped flat on the page. */
function stamp(p: Plan, v: number): Orb {
  const { W, H } = p;
  const { base } = start(p);
  const b = p.bowl,
    mid = H * 0.5,
    r = Math.min(H * 0.2, W * 0.3);
  const u = seg(v, V.basoEnd, V.code - 12),
    f = seg(v, V.code - 12, V.code);
  const big = mix(b.r, r * 2.5, io(u));
  if (v < V.code)
    return {
      ...base,
      x: mix(b.x, W / 2, io(u)),
      y: mix(b.y, mid, io(u)),
      r: mix(big, r, f * f),
      roll: 24 * (1 - u),
      tiltX: b.tilt! * (1 - u),
      ...flip(540 * io(u), 270, "baso", "roda"),
      lift: u * (1 - f * f),
    };
  const s = p.ngoding,
    h = seg(v, V.code + 20, V.codeIn);
  const spun = 900 * seg(v, V.code, V.codeIn) ** 2;
  return {
    ...base,
    ...hop(h, W / 2, mid, s.x, s.y, H * 0.05),
    r: mix(r, s.r, io(h)),
    roll: mix(spun, 0, h),
    ...flip(540 * io(h), 90, "roda", "tunggu"),
    lift: Math.sin(Math.PI * h),
  };
}

/** The spinner in the word, and then the hub of all photos. */
function ngoding(p: Plan, v: number): Orb {
  const { base } = start(p);
  const s = p.ngoding;
  if (v < V.ring) return { ...base, x: s.x, y: s.y, r: s.r, kind: "tunggu", lift: 0.05 };
  const t = io(seg(v, V.ring, V.ringIn));
  const z = zoomAt(p, v);
  return {
    ...base,
    x: mix(s.x, z.x, t),
    y: mix(s.y, z.y, t),
    r: mix(s.r, p.hub.r * z.k * (1 - 0.035 * z.u), t),
    roll: 100 + spinAt(v),
    ...flip(540 * t, 90, "tunggu", "roda"),
    lift: 0.1 + 0.4 * Math.sin(Math.PI * t),
  };
}

/** The wheel of all photos: how far it has turned, in degrees, and how near the camera is. */
export const spinAt = (v: number) => -30 * seg(v, V.ring, V.near) - 337 * seg(v, V.nearIn, V.end - 40);
export function zoomAt(p: Plan, v: number) {
  const u = io(seg(v, V.near, V.nearIn));
  const k = p.near ** u;
  return { k, u, x: p.hub.x, y: mix(p.hub.y, p.top + RIM * p.hub.r * k, u) };
}
/** The photos stand on the wheel this many hub radii from its middle. */
export const RIM = 1.19;
/** How wide each of `count` photos is on the rim, in hub radii, with a gap between them. Fewer than 48 don't grow. */
export const cardOnRim = (count: number) => (TAU * RIM) / Math.max(48, count) / 1.1;

// --- The market ------------------------------------------------------------------------------------------------------
/** What lay in the four Os of WONOSOBO: first in the word, then out on the mat with the other goods. */
export function goodAt(p: Plan, v: number, k: number) {
  const a = p.wonosobo[k]!,
    b = p.mat[k]!;
  const u = seg(v, V.goods + k * 6, V.goods + 26 + k * 6),
    e = io(u);
  return {
    ...hop(u, a.x, a.y, b.x, b.y, p.H * 0.05),
    r: mix(a.r, b.r, e),
    tiltX: b.tilt! * e,
    roll: 300 * e * (k % 2 ? 1 : -1),
    lift: 0.06 + Math.sin(Math.PI * u) * 0.8,
  };
}
// --- The pool drains ---------------------------------------------------------------------------------------------------
/** The radius of the water that is left. */
export const waterAt = (p: Plan, v: number) => {
  const all = Math.hypot(p.W, p.tall) * 0.72,
    ring = p.pool.r * 0.72;
  return mix(mix(all, ring, io(seg(v, V.drain + 14, V.shut - 8))), 0, seg(v, V.shut - 8, V.shut + 2));
};
/** Down the drain: round the hole, and in. */
export function drained(p: Plan, v: number, x: number, y: number, late: number) {
  const u = io(seg(v, V.drain + late, V.drain + 46 + late)),
    c = p.pool;
  const a = Math.atan2(y - c.y, x - c.x) + u * u * 5.2,
    d = Math.hypot(x - c.x, y - c.y) * (1 - u);
  return { u, x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, turn: u * u * 300, k: 1 - 0.82 * u };
}
