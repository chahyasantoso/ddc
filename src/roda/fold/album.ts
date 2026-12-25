/** The photo gallery as a pile of prints on the table of its scene. A photo folds, flies in and opens, or goes back the same way. */
import type { Element as Moved, Engine, Move } from "gerak";
import { drag } from "gerak/dom";
import { createHand, easeTo, type Hand, springTo } from "gerak/moves";
import { EDGE } from "../cards";
import type { Pose } from "../curves";
import { assertNever } from "../never";
import { copyFor } from "../pictures";
import { company, type Flight, type Fly, fly, flyHome, flyOut, type Place, shapeFor, type Trip } from "./flights";
import type { Sheet } from "./sheet";

/** A photo that the gallery can show. */
export interface Shot {
  readonly url: string;
  readonly caption: string;
  readonly title: string;
  /** The copy of it that the page has already. */
  readonly small: HTMLImageElement;
  /** Where it lies on the page now. */
  place(): Place;
  /** Takes it off the page, or puts it back. */
  lift(up: boolean): void;
}
export interface Look {
  readonly flight: Flight;
  /** How many times longer than usual a flight takes. */
  readonly slow: number;
}
interface Options {
  engine: Engine<any>;
  parent: HTMLElement;
  /** The canvas that flying sheets are drawn on. */
  air: HTMLCanvasElement;
}

interface Open {
  readonly shots: readonly Shot[];
  readonly at: number;
}
type State =
  | { readonly kind: "away" }
  | ({ readonly kind: "arriving"; readonly timer: number } & Open)
  | ({ readonly kind: "held" } & Open)
  /** One photo goes and the next one comes. */
  | ({ readonly kind: "passing"; readonly timer: number } & Open)
  | { readonly kind: "leaving"; readonly timer: number };

/** One print of the pile. The three of them take turns. */
interface Print {
  readonly node: HTMLElement;
  readonly moved: Moved<any>;
  readonly hand: Hand;
}

/** How the prints lie: the one on top, and what shows of the two below it. `x` and `y` are shares of the window's shorter side. */
const LIES = [
  { x: 0, y: 0, rotate: -1.4, scale: 1 },
  { x: 0.035, y: 0.012, rotate: 3.8, scale: 0.97 },
  { x: -0.04, y: 0.022, rotate: -5.6, scale: 0.95 },
] as const;
const PASSES = 230;
/** The height that the buttons take at the bottom of a wide window, in px. */
const BUTTONS = 82;
/** How the round sticker lies, in degrees. */
const BON = -14;
const SOFT = { stiffness: 170, damping: 17 };
const POP = { stiffness: 260, damping: 13 };

/** The keys as they are, at once. What should start from there has to run a frame later. */
const be: Move<Pose> = (t, _start, pose) => (t >= 1 ? null : { ...pose });
const FRAME = 17;

const MARKUP = `<div class="ground"><i class="tyre"></i></div>
  <div class="slip" aria-live="polite"><b></b><p></p></div>
  <div class="bon" aria-hidden="true"><svg viewBox="-50 -50 100 100"><defs><path id="bon-way" d="M0 34A34 34 0 1 1 .01 34"/></defs>
  <text><textPath href="#bon-way" textLength="206"></textPath></text></svg><span></span></div>
  <button class="shut" aria-label="Tutup"></button><button class="prev" aria-label="Foto sebelumnya"></button><button class="next" aria-label="Foto berikutnya"></button>`;

export function createAlbum({ engine, parent, air }: Options) {
  const root = Object.assign(document.createElement("div"), {
    className: "album",
    innerHTML: MARKUP,
    tabIndex: -1,
    hidden: true,
  });
  Object.entries({ role: "dialog", "aria-modal": "true", "aria-label": "Foto" }).forEach(([k, v]) =>
    root.setAttribute(k, v),
  );
  root.appendChild(air);
  parent.appendChild(root);
  const find = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const [groundNode, tyreNode, slipNode, bonNode] = [
    find<HTMLElement>(".ground"),
    find<HTMLElement>(".tyre"),
    find<HTMLElement>(".slip"),
    find<HTMLElement>(".bon"),
  ];
  const ground: Moved<any> = engine.element(groundNode, { hr: 0 }),
    tyre: Moved<any> = engine.element(tyreNode, { rotate: 0 }),
    slip: Moved<any> = engine.element(slipNode, { y: 0, rotate: 0 }),
    bon: Moved<any> = engine.element(bonNode, { scale: 0.001, rotate: BON });
  const buttons: Moved<any>[] = [...root.querySelectorAll("button")].map((b) => engine.element(b, { scale: 0.001 }));

  const prints = LIES.map((): Print => {
    const node = Object.assign(document.createElement("figure"), {
      className: "print",
      innerHTML: `<i class="tape"></i>`,
    });
    root.insertBefore(node, slipNode);
    const moved: Moved<any> = engine.element(node, { x: 0, y: 0, scale: 1, rotate: 0, opacity: 0 });
    return { node, moved, hand: createHand(engine, moved, { axis: "x" }) };
  });
  /** The prints from the top of the pile down. */
  let pile = [...prints];
  let look: Look = { flight: "plane", slow: 1 };
  let state: State = { kind: "away" };
  let focusBefore: HTMLElement | null = null,
    bonTurn = BON;

  const opened = (): Open | undefined => {
    switch (state.kind) {
      case "arriving":
      case "held":
      case "passing":
        return state;
      case "away":
      case "leaving":
        return undefined;
      default:
        return assertNever(state);
    }
  };
  /** Goes to the next state, and calls off what the last one still had to do. */
  const become = (next: State) => {
    if ("timer" in state) clearTimeout(state.timer);
    state = next;
  };
  const after = (ms: number, fn: () => void) => window.setTimeout(fn, engine.motionReduced() ? 0 : ms);
  const later = (ms: number) => ({ at: engine.time().current + ms });

  // --- Places -----------------------------------------------------------------------------------------------------------
  const isWide = ({ small }: Shot) => small.naturalWidth > small.naturalHeight;
  /** Height for a width of 1, with the white edge. */
  const highOf = (shot: Shot) => 2 * EDGE + (1 - 2 * EDGE) * (isWide(shot) ? 0.75 : 4 / 3);
  const room = () => {
    const W = parent.clientWidth,
      H = innerHeight,
      phone = W / H < 0.9;
    return { W, H, phone, short: Math.min(W, H), x: phone ? W / 2 : W * 0.37, y: phone ? H * 0.355 : H * 0.5 };
  };
  const fit = (shot: Shot) => {
    const { W, H, phone, x, y } = room(),
      high = highOf(shot);
    const w = phone ? Math.min(W * 0.84, (H * 0.5) / high) : Math.min(W * 0.5, (H * 0.8) / high, 900);
    return { x, y, w, h: w * high };
  };
  const lying = (n: number): Pose => {
    const { short } = room(),
      { x, y, rotate, scale } = LIES[n]!;
    return { x: x * short, y: y * short, rotate, scale };
  };

  // --- Prints -------------------------------------------------------------------------------------------------------------
  const count = ({ shots }: Open) => Math.min(shots.length, LIES.length);
  const nth = ({ shots, at }: Open, n: number) => shots[(at + n + shots.length) % shots.length]!;
  /** Puts a photo on a print: the copy that the page has shows at once, and the sharp one over it when it is there. */
  const fill = ({ node }: Print, shot: Shot) => {
    const { x, y, w, h } = fit(shot);
    node.style.cssText += `;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;--edge:${w * EDGE}px`;
    node.querySelectorAll("img").forEach((image) => image.remove());
    const image = (src: string) => Object.assign(new Image(), { src, alt: "", draggable: false });
    const early = image(shot.small.currentSrc || shot.small.src),
      sharp = image(copyFor(shot.url, w, devicePixelRatio || 1));
    node.insertBefore(early, node.firstChild);
    sharp.decode().then(
      () => early.parentNode && node.insertBefore(sharp, early.nextSibling),
      () => {},
    ); // without it the small copy stays
  };
  const write = (open: Open) => {
    const { title, caption } = nth(open, 0);
    find(".slip b").textContent = title;
    find(".slip p").textContent = caption;
    find(".bon textPath").textContent = `${title} • DDC 2026 •`;
    find(".bon span").textContent = `${open.at + 1}/${open.shots.length}`;
    bonNode.classList.toggle("long", open.shots.length > 9);
    const { x, y, w, h } = fit(nth(open, 0)),
      { W, H, phone, short } = room();
    slipNode.style.width = `${phone ? W * 0.88 : Math.min(W * 0.32, W - x - w / 2 - W * 0.075)}px`;
    // Beside the photo it stands in the middle of the room over the buttons.
    slipNode.style.left = `${phone ? W * 0.06 : x + w / 2 + W * 0.045}px`;
    slipNode.style.top = `${phone ? y + h / 2 + H * 0.028 : Math.max(10, (H - BUTTONS - slipNode.offsetHeight) / 2)}px`;
    // On a phone the two buttons sit on the lower corners of the photo, clear of the words.
    root.style.setProperty("--row", phone ? `${H - (y + h / 2) - 16}px` : "");
    const size = Math.min(124, short * 0.23);
    bonNode.style.cssText += `;left:${Math.min(x + w / 2 - size * 0.62, W - size - 6)}px;top:${y - h / 2 - size * 0.36}px;--size:${size}px`;
  };
  /** Lays the prints over each other in their order. */
  const stack = () => pile.forEach(({ node }, n) => (node.style.zIndex = `${pile.length - n}`));
  /** Only the print on top is taped down. */
  const tape = (on: boolean) => pile.forEach(({ node }, n) => node.classList.toggle("taped", on && n === 0));

  // --- The flight ---------------------------------------------------------------------------------------------------------
  const sheetOf = (shot: Shot): Sheet => {
    const { w } = fit(shot),
      high = highOf(shot),
      wide = Math.round(Math.min(w * Math.min(devicePixelRatio || 1, 2), 1100));
    const picture = Object.assign(document.createElement("canvas"), { width: wide, height: Math.round(wide * high) });
    const c = picture.getContext("2d")!,
      edge = wide * EDGE,
      [iw, ih] = [picture.width - 2 * edge, picture.height - 2 * edge];
    c.fillStyle = getComputedStyle(root).getPropertyValue("--paper");
    c.fillRect(0, 0, picture.width, picture.height);
    const { small } = shot,
      k = Math.max(iw / small.naturalWidth, ih / small.naturalHeight),
      [sw, sh] = [iw / k, ih / k];
    c.drawImage(small, (small.naturalWidth - sw) / 2, (small.naturalHeight - sh) / 2, sw, sh, edge, edge, iw, ih);
    return { kind: "sheet", name: "sheet", picture, shape: shapeFor(look.flight, high) };
  };
  const tripOf = (shot: Shot): Trip => {
    const { x, y, w } = fit(shot),
      { W, H } = room();
    return {
      flight: look.flight,
      from: shot.place(),
      to: { x, y, w, rotate: LIES[0].rotate },
      wide: isWide(shot),
      W,
      H,
    };
  };
  /** Sends the photo off as a sheet of paper, and what goes along with it. */
  const launch = (shot: Shot, trip: Trip, how: Fly) => {
    if (engine.motionReduced()) return;
    engine.element(sheetOf(shot), {}).remove(fly, how);
    company(trip).forEach((one) => engine.element(one, {}).remove(fly, { ...how, at: one.at }));
  };
  /** How large the ground's circle has to be to cover the window from a place. */
  const reach = ({ x, y }: Place) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 20;

  const open = (next: Open) => {
    switch (state.kind) {
      case "away":
        break;
      case "arriving":
      case "held":
      case "passing":
      case "leaving":
        return;
      default:
        return assertNever(state);
    }
    const shot = nth(next, 0),
      trip = tripOf(shot),
      out = flyOut(trip, look.slow);
    focusBefore = document.activeElement as HTMLElement | null;
    root.hidden = false;
    document.documentElement.classList.add("looking");
    pile = [...prints];
    pile.forEach((print, n) => {
      print.moved.release(print.hand.lane, { ms: 0 });
      print.moved.run(be, { ...lying(0), opacity: 0, scale: n ? 0.96 : 1 });
      if (n < count(next)) fill(print, nth(next, n));
    });
    stack();
    tape(false);
    write(next);
    slip.run(be, { y: innerHeight * 0.85, rotate: 9 });
    bon.run(be, { scale: 0.001, rotate: BON - 106 });
    buttons.forEach((b) => b.run(be, { scale: 0.001 }));
    ground.run(be, { hx: trip.from.x, hy: trip.from.y, hr: 0 });
    ground.run(easeTo, { to: { hr: reach(trip.from) }, ms: 520 * look.slow });
    tyre.run(easeTo, { to: { rotate: (tyre.pose().rotate ?? 0) + 120 }, ms: out.ms });
    shot.lift(true);
    launch(shot, trip, out);
    become({ kind: "arriving", ...next, timer: after(out.ms - 20, () => land(next)) });
    root.focus({ preventScroll: true });
  };
  /** The photo lies open. The others slide out from under it, and everything else is put on the table. */
  const land = (now: Open) => {
    become({ kind: "held", ...now });
    pile.slice(0, count(now)).forEach(({ moved }, n) => {
      moved.run(be, { ...lying(0), opacity: 1 });
      if (n) moved.run(springTo, { to: lying(n), ...SOFT }, later(20 + n * 70));
    });
    tape(true);
    slip.run(springTo, { to: { y: 0, rotate: 1.1 }, ...SOFT }, later(60));
    bonTurn = BON;
    bon.run(springTo, { to: { scale: 1, rotate: BON }, ...POP }, later(220));
    buttons.forEach((b, i) => b.run(springTo, { to: { scale: 1 }, ...POP }, later(260 + i * 50)));
  };
  const close = () => {
    const last = opened();
    if (!last) return;
    const shot = nth(last, 0),
      trip = tripOf(shot),
      home = flyHome(trip, look.slow);
    last.shots.forEach((s) => s.lift(s === shot));
    document.documentElement.classList.remove("looking");
    tape(false);
    pile.forEach(({ moved, hand }) => {
      moved.release(hand.lane, { ms: 0 });
      moved.run(be, { opacity: 0 });
    });
    slip.run(easeTo, { to: { y: innerHeight * 0.85, rotate: 9 }, ms: 260 });
    [bon, ...buttons].forEach((b) => b.run(easeTo, { to: { scale: 0.001 }, ms: 160 }));
    ground.run(be, { hx: trip.from.x, hy: trip.from.y, hr: reach(trip.from) });
    ground.run(easeTo, { to: { hr: 0 }, ms: home.ms * 0.8 }, later(home.ms * 0.2));
    launch(shot, trip, home);
    become({
      kind: "leaving",
      timer: after(home.ms, () => {
        become({ kind: "away" });
        shot.lift(false);
        root.hidden = true;
      }),
    });
    focusBefore?.focus?.({ preventScroll: true });
  };

  /** The print on top goes aside and under the pile, or the one at the bottom comes back onto it. */
  const step = (way: 1 | -1) => {
    const last = opened();
    if (!last || last.shots.length < 2 || state.kind !== "held") return;
    const next = { shots: last.shots, at: (last.at + way + last.shots.length) % last.shots.length },
      n = count(next),
      aside = { x: -way * room().W * 0.95, rotate: -way * 16 };
    tape(false);
    tyre.run(springTo, { to: { rotate: (tyre.pose().rotate ?? 0) - way * 48 }, ...SOFT });
    bonTurn -= 360 * way;
    bon.run(springTo, { to: { rotate: bonTurn }, ...SOFT });
    /** Print n of the pile goes where it belongs. */
    const settle = (n: number) => pile[n]!.moved.run(springTo, { to: lying(n), ...SOFT }, later(FRAME));
    const finish = () => {
      become({ kind: "held", ...next });
      tape(true);
    };
    const others = Array.from({ length: n - 1 }, (_, i) => i);
    switch (way) {
      case 1: {
        const gone = pile[0]!;
        pile = [...pile.slice(1, n), gone, ...pile.slice(n)];
        gone.moved.run(easeTo, { to: aside, ms: PASSES }, { lane: gone.hand.lane });
        others.forEach(settle);
        write(next);
        const timer = after(PASSES + 10, () => {
          fill(gone, nth(next, n - 1));
          stack();
          gone.moved.release(gone.hand.lane, { ms: 0 });
          gone.moved.run(be, { ...lying(0), scale: 0.94 });
          settle(n - 1);
          finish();
        });
        return become({ kind: "passing", ...next, timer });
      }
      case -1: {
        const back = pile[n - 1]!;
        pile = [back, ...pile.slice(0, n - 1), ...pile.slice(n)];
        fill(back, nth(next, 0));
        stack();
        write(next);
        back.moved.run(be, { ...lying(0), ...aside, x: -aside.x, rotate: -aside.rotate });
        settle(0);
        others.forEach((i) => settle(i + 1));
        return become({ kind: "passing", ...next, timer: after(PASSES + 120, finish) });
      }
      default:
        return assertNever(way);
    }
  };

  // --- Hands --------------------------------------------------------------------------------------------------------------
  /** A swipe anywhere takes the print on top. */
  let taken: Print | undefined;
  drag(
    root,
    {
      grab() {
        if (state.kind !== "held") return;
        taken = pile[0];
        taken?.hand.grab();
      },
      move: (dx) => taken?.hand.move(dx, 0),
      drop() {
        if (!taken) return;
        const { hand, moved } = taken,
          goes = (moved.pose().x ?? 0) + hand.speed.x * 0.12,
          far = room().W * 0.16;
        taken = undefined;
        if (goes < -far) {
          hand.drop(be, {});
          step(1);
          return;
        }
        hand.drop();
        if (goes > far) step(-1);
      },
    },
    { axis: "x" },
  );
  prints.forEach(({ node }) => node.addEventListener("click", close));
  [groundNode, slipNode, find(".shut")].forEach((node) => node.addEventListener("click", close));
  find(".prev").addEventListener("click", () => step(-1));
  find(".next").addEventListener("click", () => step(1));
  const keys: Record<string, () => void> = {
    Escape: close,
    ArrowRight: () => step(1),
    ArrowLeft: () => step(-1),
  };
  addEventListener("keydown", (e) => {
    if (opened()) keys[e.key]?.();
  });

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    air.width = parent.clientWidth * dpr;
    air.height = innerHeight * dpr;
    const now = opened();
    if (!now) return;
    pile.slice(0, count(now)).forEach((print, n) => fill(print, nth(now, n)));
    write(now);
  };
  return {
    root,
    open: (shots: readonly Shot[], at: number, how: Look) => {
      look = how;
      open({ shots, at });
    },
    resize,
  };
}
