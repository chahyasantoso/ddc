/** The paper that scenes are made of: rolled sheets, letters, props that stand up, holes and captions. */
import { clamp, kick } from "gerak/moves";
import type { Act } from "./acts";
import { giveWay, out, type Pose, seg, wake } from "./curves";
import { type Ground, ROLLS, sheetOff } from "./grounds";
import { brushed } from "./hold";
import type { Letter, Slot, Word } from "./lettering";
import { V } from "./timeline";
import type { Mover } from "./movers";
import type { World } from "./world";

/** How large each prop's picture is, width over height. */
const RATIO = {
  tanaman: 928 / 428,
  kelapa: 438 / 598,
  rumah: 648 / 364,
  tugu: 268 / 628,
  awan: 358 / 178,
  tenda: 1228 / 788,
  lampu: 1228 / 218,
  pakis: 548 / 448,
  "pakis-muda": 548 / 448,
  pisang: 1108 / 688,
  monstera: 648 / 628,
  rimba: 1428 / 548,
  gapura: 1228 / 928,
  "gapura-tinggi": 828 / 1348,
  cipratan: 828 / 528,
  gunung: 1228 / 548,
  parasol: 548 / 748,
  kaleng: 388 / 508,
  botol: 248 / 368,
  uap: 348 / 488,
} as const;
export type Picture = keyof typeof RATIO;
export const heightFor = (src: Picture, width: number) => width / RATIO[src];

/** A flat thing that stands on the page. */
export interface Prop {
  src: Picture;
  /** Its middle, its foot and its height, in px. */
  x: number;
  foot: number;
  h: number;
  /** The level it stands at. */
  z: number;
  /** How far it goes with the pointer, in px. */
  sway?: number;
  flip?: boolean;
  /** How much later than its neighbours it wakes. */
  late?: number;
  /** So close to the eye that it is out of the light. */
  dim?: boolean;
}

/** Too large, or too far off, to give way to a photo in the visitor's hand. */
const FIRM: ReadonlySet<Picture> = new Set(["gunung", "rimba", "gapura", "gapura-tinggi", "tenda", "lampu"]);

/** A node's place and size. Numbers are px. */
type Box = Record<string, number | string>;
export function put(node: HTMLElement, box: Box) {
  for (const [name, value] of Object.entries(box))
    node.style.setProperty(name, typeof value === "number" ? `${value}px` : value);
}
/** The box round a middle and a radius. */
export const roundBox = ({ x, y, r }: Slot): Box => ({ left: x - r, top: y - r, width: r * 2, height: r * 2 });

/** The way a word was set, for the letters that are on paper: `i` counts them without the Os. */
interface Letters {
  jolt(from: { x: number }, power: number): void;
}

/** A letter gives way to the wheel, but not when the wheel is in its own O. `loose` 0 to 1 says how readily. */
export function dodge(H: number, l: Letter, wheel: Pose, slot: Slot, loose: number, wide = 0.2): Pose {
  const home = clamp(Math.hypot(wheel.x! - slot.x, wheel.y! - slot.y) / (slot.r * 0.8), 0, 1);
  return { ...giveWay(l.x, l.y - l.h / 2, wheel.x!, wheel.y!, wheel.r!, H * wide, loose * home) };
}
/** Two offsets at once. */
export const plus = (a: Pose, b: Pose): Pose => ({
  x: a.x! + (b.x ?? 0),
  y: a.y! + (b.y ?? 0),
  rotate: a.rotate! + (b.rotate ?? 0),
});

const LIP = { right: "", left: "lip-l", down: "lip-d" } as const;

export function createPaper(w: World, act: Act) {
  const { engine, plan, face, gaze, fit, hold } = w;

  /** The ground of a scene, rolled in by the wheel. `inner` is what is printed on it. */
  const sheet = (k: Ground, z: number, inner = "") => {
    const { way, long } = ROLLS[k],
      v = w.between(V[k] - 1, V[k] + long + 14);
    const node = act.make(`sheet ${k}`, `<div class="still">${inner}</div><i class="lip ${LIP[way]}"></i>`);
    engine.derive(node, [v], (p) => ({ ...sheetOff(plan, k, p.v!), z, opacity: p.v! >= V[k] ? 1 : 0 }));
    // The print stays where it is while the sheet's edge goes over the page.
    engine.derive(node.firstElementChild as HTMLElement, [v], (p) =>
      Object.fromEntries(Object.entries(sheetOff(plan, k, p.v!)).map(([key, n]) => [key, -n])),
    );
  };

  /** A word in paper letters. The Os are left out: the wheel is one, and dishes are the others. */
  const letters = (
    word: () => Word,
    color: string,
    inputs: Mover[],
    pose: (l: Letter, i: number, n: number, ...p: Pose[]) => Pose,
  ): Letters => {
    const at = word().letters.flatMap((l, i) => (l.o ? [] : [i]));
    const nodes = at.map((i) => {
      const node = act.make("letter", "", "span");
      node.appendChild(Object.assign(document.createElement("span"), { textContent: word().letters[i]!.char }));
      node.style.color = color;
      return node;
    });
    fit(() =>
      nodes.forEach((node, k) => {
        const l = word().letters[at[k]!]!;
        put(node, {
          left: l.x - l.w / 2,
          top: l.y - l.h,
          width: l.w,
          height: l.h,
          "font-size": l.size,
          "line-height": l.h,
          "--drop": l.h / 2 - face.drop * l.size,
        });
      }),
    );
    const moved = engine.deriveAll(nodes, [...inputs, ...hold.presses], (...all) => {
      const p = all.slice(0, inputs.length),
        presses = all.slice(inputs.length);
      return at.map((i, k) => {
        const l = word().letters[i]!,
          q = pose(l, k, at.length, ...p),
          x = q.x ?? 0,
          y = q.y ?? 0;
        return {
          ...q,
          ...plus({ x, y, rotate: q.rotate ?? 0 }, brushed(presses, l.x + x, l.y + y - l.h / 2, plan.H * 0.2)),
        };
      });
    });
    return {
      /** The wheel lands at `from`, and the letters hop, the nearest ones first. */
      jolt(from, power) {
        moved.forEach((m, k) => {
          const l = word().letters[at[k]!]!,
            far = Math.abs(l.x - from.x) / plan.W;
          m.run(
            kick,
            {
              speed: { y: -power * plan.H * (1.1 - far * 0.7), rotate: (l.x < from.x ? -1 : 1) * 160 * (1 - far) },
              stiffness: 210,
              damping: 13,
            },
            { lane: "jolt", at: engine.time().current + far * 170 },
          );
        });
      },
    };
  };

  /** Props that stand up when `stands` goes from 0 to 1, and go as `leaves` says. `list` gives as many for every window. */
  const props = <P extends Prop>(
    list: () => P[],
    clock: Mover,
    stands: (v: number, q: P) => number,
    leaves: (v: number, q: P, i: number) => Pose,
  ) => {
    list().forEach((first, i) => {
      const node = act.make(
        first.dim ? "paper dim" : "paper",
        `<img src="/roda/${first.src}.webp" alt="" decoding="sync">`,
      );
      if (first.flip) (node.firstElementChild as HTMLElement).style.transform = "scaleX(-1)";
      fit(() => {
        const q = list()[i]!,
          wide = q.h * RATIO[q.src];
        put(node, { left: q.x - wide / 2, top: q.foot - q.h, width: wide, height: q.h });
      });
      engine.derive(node, [clock, gaze, ...hold.presses], (p, g, ...presses) => {
        const q = list()[i]!,
          up = wake(stands(p.v!, q)),
          bye = leaves(p.v!, q, i),
          sway = g.x! * (q.sway ?? 0);
        const lean = FIRM.has(q.src)
          ? 0
          : brushed(presses, q.x + (bye.x ?? 0), q.foot + (bye.y ?? 0) - q.h / 2, plan.H * 0.26).rotate;
        return {
          z: bye.z ?? q.z,
          perspective: plan.H * 1.6,
          x: (bye.x ?? 0) + sway,
          y: bye.y ?? 0,
          rotate: (bye.rotate ?? 0) + sway * 0.1 + lean,
          rotateX: up.rotateX! + (bye.rotateX ?? 0),
          opacity: up.opacity! * (bye.opacity ?? 1),
        };
      });
    });
  };

  /** The place in a word that its round thing leaves empty while it is out on the page. */
  const hole = (cls: string, slot: () => Slot, clock: Mover, from: number, leaves: (v: number, c: Slot) => Pose) => {
    const node = act.make(`hole ${cls}`);
    fit(() => put(node, roundBox(slot())));
    engine.derive(node, [clock], (p) => {
      const u = seg(p.v!, from, from + 14);
      return {
        z: 21,
        scale: u <= 0 ? 0.001 : 0.86 + 0.14 * out(u),
        ...(u > 0 ? { opacity: 1, ...leaves(p.v!, slot()) } : { opacity: 0 }),
      };
    });
  };

  return { sheet, letters, props, hole };
}

export interface Words {
  title?: string;
  text: string;
  hint?: string;
}
/** A caption that comes in at `from` and goes at `to`. Its words are set as text, so nothing in the database can be markup. */
export function say(w: World, cls: string, { title, text, hint }: Words, from: number, to: number, color: string) {
  const node = w.act(from - 4, to + 18).make(`say ${cls}`);
  const line = (tag: "b" | "p", words: string, name = "") =>
    node.appendChild(Object.assign(document.createElement(tag), { textContent: words, className: name }));
  if (title !== undefined) line("b", title);
  line("p", text);
  if (hint !== undefined) line("p", hint, "hint");
  node.style.color = color;
  w.engine.derive(node, [w.between(from - 2, to + 14)], (p) => {
    const u = out(seg(p.v!, from, from + 12)),
      d = seg(p.v!, to, to + 10);
    return { z: 190, y: 26 * (1 - u) - 26 * d, opacity: from <= 0 ? 1 - d : u * (1 - d) };
  });
  return node;
}
