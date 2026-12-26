/** NGODING, Bandung. The wheel stamps the page, and it turns over tile by tile into an editor. The photos are the audience. */
import { mix } from "gerak/moves";
import { io, out, seg, spring, turnFor, turnOf, wake } from "../curves";
import { hidden, type PhotoScene, pose } from "../gallery";
import { createPaper, dodge, put } from "../paper";
import type { Plan } from "../plan";
import type { Round } from "../round";
import { SECTIONS } from "../sections";
import { COLOR, cssColor } from "../theme";
import { V } from "../timeline";
import type { World } from "../world";

const section = SECTIONS.bandung;
/** How many photos take turns on the big screen. */
const TURNS = 5;
const TILES = 60;
const KEY = 6; // how long one letter takes to type

function tileAt({ W, tall, phone }: Plan, i: number) {
  const across = phone ? 5 : 10,
    down = phone ? 10 : 6,
    width = W / across,
    height = tall / down,
    column = i % across,
    row = Math.floor(i / across);
  return { x: column * width, y: row * height, width, height, on: i < across * down, odd: (row + column) % 2 === 1 };
}

/** The big screen, which is an editor window: a photo on the right, its caption on the left. */
function screenAt({ W, H, phone }: Plan) {
  const h = H * (phone ? 0.335 : 0.44),
    w = phone ? W * 0.93 : Math.min(W * 0.62, h * 2.5),
    x = (W - w) / 2,
    y = H * (phone ? 0.365 : 0.345);
  const photo = (h * (phone ? 0.68 : 0.8)) / 1.305;
  return { x, y, w, h, photo, cx: x + w - photo / 2 - h * 0.06, cy: y + h * 0.55 };
}

/** The rows of chairs, the farthest first: how many photos sit in one, how wide a photo is, how far apart they are, and where. */
interface Row {
  seats: number;
  w: number;
  gap: number;
  y: number;
}
const rowsOf = ({ W, H, phone }: Plan): Row[] =>
  phone
    ? [
        { seats: 4, w: W * 0.135, gap: W * 0.19, y: H * 0.755 },
        { seats: 4, w: W * 0.15, gap: W * 0.205, y: H * 0.835 },
        { seats: 5, w: W * 0.165, gap: W * 0.19, y: H * 0.92 },
      ]
    : [
        { seats: 7, w: H * 0.125, gap: Math.min(W * 0.128, H * 0.235), y: H * 0.845 },
        { seats: 6, w: H * 0.15, gap: Math.min(W * 0.15, H * 0.275), y: H * 0.94 },
      ];
const MOST_ROWS = 3;

/** Where photo k of n sits. With empty chairs left, those are at the back and at the sides. */
function seatAt(p: Plan, k: number, n: number) {
  let empty = section.most - n,
    before = 0;
  for (const [r, { seats, w, gap, y }] of rowsOf(p).entries()) {
    const free = Math.min(seats, empty),
      place = k - before;
    if (place < seats - free) {
      const chair = place + Math.floor(free / 2);
      return { x: p.W / 2 + (chair - (seats - 1) / 2) * gap, y, w, z: 163 + r * 2 };
    }
    empty -= free;
    before += seats - free;
  }
  throw new Error(`NGODING has no seat ${k}`);
}

/** Those of the photos that go up to the big screen: spread evenly, with the first and the last among them. */
const forScreen = (ids: readonly number[]) => {
  const turns = Math.min(TURNS, ids.length),
    step = turns > 1 ? (ids.length - 1) / (turns - 1) : 0;
  return Array.from({ length: turns }, (_, i) => ids[Math.round(i * step)]!);
};

export function ngoding(w: World, { orb }: Round): PhotoScene {
  const { engine, plan, words, story } = w,
    act = w.act(V.code - 6, V.ring + 52),
    paper = createPaper(w, act);
  const clock = w.between(V.code - 2, V.ringIn + 6),
    ids = story.shownIn("bandung"),
    onScreen = forScreen(ids),
    long = turnFor(onScreen.length, TURNS, V.slide);
  /** Whose turn on the big screen it is, and how much. */
  const showing = (v: number, k: number) =>
    (v < V.show ? 0 : turnOf(v, k, onScreen.length, V.show, long, 16)) * (1 - seg(v, V.codeEnd - 4, V.codeEnd + 6));

  // --- The page turns over --------------------------------------------------------------------------------------------------
  const tiles = Array.from({ length: TILES }, () => act.make("tile"));
  const ground = cssColor(section.ground.color);
  w.fit(() =>
    tiles.forEach((node, i) => {
      const t = tileAt(plan, i);
      put(node, { left: t.x - 0.5, top: t.y - 0.5, width: t.width + 1, height: t.height + 1, "--ground": ground });
      node.classList.toggle("odd", t.odd);
    }),
  );
  engine.deriveAll(tiles, [clock], (p) =>
    tiles.map((_, i) => {
      const t = tileAt(plan, i),
        far = Math.hypot(t.x + (t.width - plan.W) / 2, t.y + (t.height - plan.H) / 2) / Math.hypot(plan.W, plan.H);
      const from = V.code + far * 46,
        u = t.on ? seg(p.v!, from, from + 15) : 0,
        back = 90 * (1 - spring(u, 1.3));
      return { z: 160, perspective: 900, rotateX: t.odd ? back : 0, rotateY: t.odd ? 0 : back, opacity: u > 0 ? 1 : 0 };
    }),
  );

  // --- The word is typed ------------------------------------------------------------------------------------------------------
  paper.letters(
    () => words.ngoding,
    COLOR[section.wordColor],
    [clock, orb],
    (l, i, _n, p, o) => {
      // `i` leaves out the O, which is the wheel's own key.
      const v = p.v!,
        typed = V.type + (i < 2 ? i : i + 1) * KEY,
        e = out(seg(v, typed, typed + 5));
      const g = dodge(plan.H, l, o, plan.ngoding, v < V.ring ? 1 : 0, 0.14);
      return {
        z: 161,
        x: g.x!,
        y: g.y! - 0.1 * l.h * (1 - e),
        rotate: g.rotate!,
        scale: 0.7 + 0.3 * e,
        opacity: v > typed ? 1 : 0,
      };
    },
  );
  const blink = w.awake(V.code, V.ringIn);
  engine.derive(act.make("caret"), [clock, blink], (p, t) => {
    const all = words.ngoding.letters,
      n = Math.min(all.length, Math.floor((p.v! - V.type) / KEY) + 1),
      done = n >= all.length;
    const l = all[Math.max(0, n - 1)]!,
      x = n <= 0 ? l.x - l.w / 2 : l.x + l.w / 2,
      lit = !done || (t.t! * 1.7) % 1 < 0.55;
    return {
      z: 161,
      x: Math.min(x + l.h * 0.06, plan.W - l.h * 0.2),
      y: l.y - l.h,
      scaleX: l.h * 0.0016,
      scaleY: l.h / 100,
      opacity: p.v! > V.type - 14 && p.v! < V.ring + 20 && lit ? 1 : 0,
    };
  });

  // --- The big screen -----------------------------------------------------------------------------------------------------------
  const screen = act.make(
    "layar",
    `<header><i></i><i></i><i></i></header>${onScreen.map(() => `<div class="kode"><b></b><p></p></div>`).join("")}<div class="muat"></div>`,
  );
  w.fit(() => {
    const s = screenAt(plan);
    put(screen, { left: s.x, top: s.y, width: s.w, height: s.h, "--cw": s.photo, "--pad": s.h * 0.06 });
  });
  engine.derive(screen, [clock], (p) => {
    const up = wake(seg(p.v!, V.win, V.win + 20));
    return { z: 162, perspective: plan.H * 1.6, rotateX: up.rotateX!, opacity: onScreen.length ? up.opacity! : 0 };
  });
  screen.querySelectorAll<HTMLElement>(".kode").forEach((node, k) => {
    node.querySelector("b")!.textContent = `bandung/foto-${k + 1}.jpg`;
    node.querySelector("p")!.textContent = story.caption(onScreen[k]!);
    engine.derive(node, [clock], (p) => {
      const a = seg(showing(p.v!, k), 0.55, 1);
      return { y: 14 * (1 - a), opacity: a };
    });
  });

  // --- The audience ---------------------------------------------------------------------------------------------------------------
  for (let r = 0; r < MOST_ROWS; r++) {
    const chairs = act.make("kursi");
    w.fit(() => {
      const row = rowsOf(plan)[r];
      if (!row) return put(chairs, { display: "none" });
      const { seats, w: wide, gap, y } = row,
        tall = gap * 0.96 * (260 / 240);
      put(chairs, {
        display: "block",
        left: plan.W / 2 - gap * 8 - (seats % 2 ? gap / 2 : 0),
        width: gap * 17,
        top: y + wide * 0.06,
        height: plan.tall,
        "background-size": `${gap}px ${tall}px`,
        "--tall": tall,
      });
    });
    engine.derive(chairs, [clock], (p) => {
      const u = seg(p.v!, V.sit - 20 + r * 6, V.sit + 4 + r * 6),
        gone = seg(p.v!, V.codeEnd - 6 + (2 - r) * 2, V.ring - 2);
      return { z: 164 + r * 2, y: plan.H * (0.4 * (1 - out(u)) + 0.45 * gone * gone), opacity: u > 0 ? 1 : 0 };
    });
  }

  return {
    ids,
    from: V.sit,
    to: V.ring,
    ground: section.ground,
    print: {
      kind: "paper",
      act,
      width: (k) => (onScreen.includes(ids[k]!) ? screenAt(plan).photo : Math.max(...rowsOf(plan).map((r) => r.w))),
    },
    /** Down into its chair, and up to the big screen when it is on. */
    at(k, { v }) {
      const seat = seatAt(plan, k, ids.length),
        from = V.sit + k * 3.4,
        u = seg(v, from, from + 26);
      if (u <= 0) return hidden;
      const drop = 1 - spring(u, 1.2),
        y = seat.y - plan.H * 1.05 * drop,
        tilt = ((k * 7) % 5) - 2;
      const turn = onScreen.indexOf(ids[k]!),
        a = turn < 0 ? 0 : showing(v, turn);
      if (a <= 0) return pose(seat.x, y, seat.w, { z: seat.z, rotate: drop * 60 + tilt });
      const s = screenAt(plan),
        e = io(a),
        flies = Math.sin(Math.PI * e);
      return pose(mix(seat.x, s.cx, e), mix(y, s.cy, e) - flies * plan.H * 0.1, mix(seat.w, s.photo, e), {
        z: 168,
        rotate: flies * -16 + (1 - e) * tilt,
        rotateY: flies * 50,
      });
    },
  };
}
