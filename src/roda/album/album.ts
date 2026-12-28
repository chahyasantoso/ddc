/** The photo gallery: a pile of prints on a table in the colour of the scene. The wind takes a photo off the page, swirls it round and
 *  lays it on top, and takes it back the same way. */
import "../../styles/roda-album.css";
import type { Element as Moved, Move } from "gerak";
import { drag } from "gerak/dom";
import { clamp, createHand, easeTo, type Hand, springTo } from "gerak/moves";
import { EDGE } from "../cards";
import { io, type Pose, seg } from "../curves";
import type { Gallery } from "../gallery";
import { assertNever } from "../../lib/assertNever";
import { copyFor, createAhead, drawGlimpse } from "../pictures";
import { COLOR, type Ground } from "../theme";
import type { World } from "../world";
import { blownAlong, type Fly, fly, HOME, OUT, type Place, streaks, type Trip } from "./flight";
import { drawAirborne, type Sheet } from "./sheet";

/** The photos that next and previous go through, and which of them lies on top. */
interface Open {
  readonly row: readonly number[];
  readonly at: number;
}
type State =
  | { readonly kind: "away" }
  /** On its way from the page. `since` is when it left, on the engine's clock. */
  | ({ readonly kind: "arriving"; readonly timer: number; readonly since: number; readonly flown: Flown } & Open)
  | ({ readonly kind: "held" } & Open)
  /** One photo goes and the next one comes. */
  | ({ readonly kind: "passing"; readonly timer: number } & Open)
  | { readonly kind: "leaving"; readonly timer: number };
/** The sheet and the lines of the wind while they are in the air. */
type Flown = readonly Moved<any>[];

/** One print of the pile. The three of them take turns. */
interface Print {
  readonly node: HTMLElement;
  readonly early: HTMLCanvasElement;
  readonly moved: Moved<any>;
  readonly hand: Hand;
  photo: number;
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

export function createAlbum(w: World, gallery: Gallery) {
  w.setAirborne(drawAirborne);
  const {
    engine,
    plan,
    air,
    stage,
    story: { photos },
  } = w;
  const root = Object.assign(document.createElement("div"), {
    className: "album",
    innerHTML: MARKUP,
    tabIndex: -1,
    hidden: true,
  });
  Object.entries({ role: "dialog", "aria-modal": "true", "aria-label": "Foto" }).forEach(([k, v]) =>
    root.setAttribute(k, v),
  );
  air.className = "air";
  root.appendChild(air);
  stage.appendChild(root);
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
    const node = Object.assign(document.createElement("figure"), { className: "print" }),
      early = document.createElement("canvas");
    node.appendChild(early);
    root.insertBefore(node, slipNode);
    const moved: Moved<any> = engine.element(node, { x: 0, y: 0, scale: 1, rotate: 0, opacity: 0 });
    return { node, early, moved, hand: createHand(engine, moved, { axis: "x" }), photo: -1 };
  });
  /** The prints from the top of the pile down. */
  let pile = [...prints];
  let state: State = { kind: "away" };
  let focusBefore: HTMLElement | null = null,
    openedAt = 0,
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
    switch (state.kind) {
      case "arriving":
        clearTimeout(state.timer);
        state.flown.forEach((one) => one.remove({ now: true }));
        break;
      case "passing":
      case "leaving":
        clearTimeout(state.timer);
        break;
      case "away":
      case "held":
        break;
      default:
        assertNever(state);
    }
    state = next;
  };
  const after = (ms: number, fn: () => void) => window.setTimeout(fn, engine.motionReduced() ? 0 : ms);
  const now = () => engine.time().current;
  const later = (ms: number) => ({ at: now() + ms });

  // --- Places -----------------------------------------------------------------------------------------------------------
  /** Height for a width of 1, with the white edge. */
  const highOf = (photo: number) => 2 * EDGE + (1 - 2 * EDGE) / gallery.shape(photo);
  const short = () => Math.min(plan.W, plan.H);
  /** Where a photo lies on top of the pile, and its size. */
  const fit = (photo: number) => {
    const { W, H, phone } = plan,
      high = highOf(photo);
    const wide = phone ? Math.min(W * 0.84, (H * 0.5) / high) : Math.min(W * 0.5, (H * 0.8) / high, 900);
    return { x: phone ? W / 2 : W * 0.37, y: phone ? H * 0.355 : H * 0.5, w: wide, h: wide * high };
  };
  const lying = (n: number): Pose => {
    const { x, y, rotate, scale } = LIES[n]!;
    return { x: x * short(), y: y * short(), rotate, scale };
  };
  /** Where a photo is in its scene. One that shows nowhere comes from below the page. */
  const placeOf = (photo: number): Place => {
    const q = gallery.whereIs(photo),
      { W, tall } = plan;
    if (!q) return { x: W / 2, y: tall * 1.2, w: fit(photo).w * 0.5, rotate: 0, tiltX: 0, turnY: 0 };
    return {
      // On the last wheel it may be far out at the side.
      x: clamp(q.x!, -W * 0.4, W * 1.4),
      y: clamp(q.y!, -tall * 0.3, tall * 1.3),
      w: q.scale!,
      rotate: q.rotate!,
      tiltX: clamp(-q.rotateX!, -60, 60),
      turnY: clamp(q.rotateY!, -70, 70),
    };
  };

  // --- Prints -------------------------------------------------------------------------------------------------------------
  const count = ({ row }: Open) => Math.min(row.length, LIES.length);
  const nth = ({ row, at }: Open, n: number) => row[(at + n + row.length) % row.length]!;
  const large = createAhead((i) => copyFor(photos[i]!.url, fit(i).w, devicePixelRatio || 1));
  /** Puts a photo on a print: what the page has of it shows at once, and the sharp picture over that when it is there. */
  const fill = (print: Print, photo: number) => {
    const { node, early } = print,
      { x, y, w, h } = fit(photo),
      picture = large.get(photo);
    print.photo = photo;
    node.style.cssText += `;left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;--edge:${w * EDGE}px`;
    node.querySelector("img")?.remove();
    drawGlimpse(early, gallery.glimpse(photo));
    Object.assign(picture, { alt: photos[photo]!.caption, draggable: false });
    picture.decode().then(
      () => {
        if (print.photo === photo) node.appendChild(picture);
      },
      () => {},
    ); // without it the glimpse stays
  };
  /** The pile and the photos on either side of it are kept. */
  const loadAround = (open: Open) =>
    large.keep([...new Set([-1, 0, 1, 2, 3].slice(0, open.row.length).map((n) => nth(open, n)))]);
  const empty = () => {
    prints.forEach((print) => {
      print.photo = -1;
      print.node.querySelector("img")?.remove();
      Object.assign(print.early, { width: 0, height: 0 });
    });
    Object.assign(air, { width: 0, height: 0 });
    large.keep([]);
  };
  const write = (open: Open) => {
    const { stop, caption } = photos[nth(open, 0)]!;
    find(".slip b").textContent = stop;
    find(".slip p").textContent = caption;
    find(".bon textPath").textContent = `${stop} • DDC 2026 •`;
    find(".bon span").textContent = `${open.at + 1}/${open.row.length}`;
    bonNode.classList.toggle("long", open.row.length > 9);
    const { x, y, w, h } = fit(nth(open, 0)),
      { W, H, phone } = plan;
    slipNode.style.width = `${phone ? W * 0.88 : Math.min(W * 0.32, W - x - w / 2 - W * 0.075)}px`;
    // Beside the photo it stands in the middle of the room over the buttons.
    slipNode.style.left = `${phone ? W * 0.06 : x + w / 2 + W * 0.045}px`;
    slipNode.style.top = `${phone ? y + h / 2 + H * 0.028 : Math.max(10, (H - BUTTONS - slipNode.offsetHeight) / 2)}px`;
    // On a phone the two buttons sit on the lower corners of the photo, clear of the words.
    root.style.setProperty("--row", `${phone ? y + h / 2 + 16 : H - Math.max(H * 0.024, 14)}px`);
    const size = Math.min(124, short() * 0.23);
    bonNode.style.cssText += `;left:${Math.min(x + w / 2 - size * 0.62, W - size - 6)}px;top:${y - h / 2 - size * 0.36}px;--size:${size}px`;
  };
  /** Lays the prints over each other in their order. */
  const stack = () => pile.forEach(({ node }, n) => (node.style.zIndex = `${pile.length - n}`));

  // --- The flight ---------------------------------------------------------------------------------------------------------
  const sheetOf = (photo: number): Sheet => {
    const high = highOf(photo),
      wide = Math.round(Math.min(fit(photo).w * Math.min(devicePixelRatio || 1, 2), 1100));
    const picture = Object.assign(document.createElement("canvas"), { width: wide, height: Math.round(wide * high) });
    const c = picture.getContext("2d")!,
      edge = wide * EDGE,
      [iw, ih] = [picture.width - 2 * edge, picture.height - 2 * edge];
    c.fillStyle = COLOR.paper;
    c.fillRect(0, 0, picture.width, picture.height);
    const { image, x, y, w, h } = gallery.glimpse(photo);
    c.drawImage(image, x, y, w, h, edge, edge, iw, ih);
    const sharp = large.get(photo);
    sharp.decode().then(
      () => c.drawImage(sharp, edge, edge, iw, ih),
      () => {},
    );
    return { kind: "sheet", name: "sheet", picture };
  };
  const tripOf = (photo: number): Trip => {
    const { x, y, w } = fit(photo);
    return {
      from: placeOf(photo),
      to: { x, y, w, rotate: LIES[0].rotate, tiltX: 0, turnY: 0 },
      W: plan.W,
      H: plan.H,
    };
  };
  /** Sends the photo off as a sheet of paper, with the lines of the wind. */
  const launch = (photo: number, trip: Trip, how: Omit<Fly, "at">): Flown => {
    if (engine.motionReduced()) return [];
    const way = blownAlong(trip);
    /** The scroll may move the scene while the photo is in the air. The nearer to its place, the more it goes along. */
    const at = (u: number): Pose => {
      const q = way(u),
        near = 1 - io(seg(u, 0, 0.5));
      if (!near || !gallery.whereIs(photo)) return q;
      const place = placeOf(photo);
      return { ...q, x: q.x! + (place.x - trip.from.x) * near, y: q.y! + (place.y - trip.from.y) * near };
    };
    return [{ node: sheetOf(photo), at }, ...streaks(trip).map(({ streak, at }) => ({ node: streak, at }))].map(
      ({ node, at }) => {
        const one: Moved<any> = engine.element(node, {});
        one.remove(fly, { ...how, at });
        return one;
      },
    );
  };
  /** How large the ground's circle has to be to cover the window from a place. */
  const reach = ({ x, y }: Place) => Math.hypot(Math.max(x, plan.W - x), Math.max(y, plan.tall - y)) + 20;
  const sizeAir = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    Object.assign(air, { width: plan.W * dpr, height: plan.tall * dpr });
  };

  const open = (next: Open, { color, print }: Ground) => {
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
    const photo = nth(next, 0),
      trip = tripOf(photo);
    openedAt = scrollY;
    focusBefore = document.activeElement as HTMLElement | null;
    root.style.setProperty("--ground", COLOR[color]);
    root.classList.toggle("dark", print === "light");
    root.hidden = false;
    document.documentElement.classList.add("looking");
    sizeAir();
    pile = [...prints];
    pile.forEach((one, n) => {
      one.moved.release(one.hand.lane, { ms: 0 });
      one.moved.run(be, { ...lying(0), opacity: 0, scale: n ? 0.96 : 1 });
      if (n < count(next)) fill(one, nth(next, n));
    });
    stack();
    write(next);
    slip.run(be, { y: plan.tall * 1.1, rotate: 9 });
    bon.run(be, { scale: 0.001, rotate: BON - 106 });
    buttons.forEach((b) => b.run(be, { scale: 0.001 }));
    ground.run(be, { hx: trip.from.x, hy: trip.from.y, hr: 0 });
    ground.run(easeTo, { to: { hr: reach(trip.from) }, ms: 520 });
    tyre.run(easeTo, { to: { rotate: (tyre.pose().rotate ?? 0) + 120 }, ms: OUT });
    gallery.lift(photo);
    become({
      kind: "arriving",
      ...next,
      since: now(),
      flown: launch(photo, trip, { from: 0, to: 1, ms: OUT }),
      timer: after(OUT - 20, () => land(next)),
    });
    root.focus({ preventScroll: true });
  };
  /** The photo lies open. The others slide out from under it, and everything else is put on the table. */
  const land = (open: Open) => {
    become({ kind: "held", ...open });
    loadAround(open);
    pile.slice(0, count(open)).forEach(({ moved }, n) => {
      moved.run(be, { ...lying(0), opacity: 1 });
      if (n) moved.run(springTo, { to: lying(n), ...SOFT }, later(20 + n * 70));
    });
    slip.run(springTo, { to: { y: 0, rotate: 1.1 }, ...SOFT }, later(60));
    bonTurn = BON;
    bon.run(springTo, { to: { scale: 1, rotate: BON }, ...POP }, later(220));
    buttons.forEach((b, i) => b.run(springTo, { to: { scale: 1 }, ...POP }, later(260 + i * 50)));
  };
  /** How much of the way from the page the photo has behind it. */
  const flownShare = () => (state.kind === "arriving" ? clamp((now() - state.since) / OUT, 0, 1) : 1);
  const close = () => {
    const last = opened();
    if (!last) return;
    const photo = nth(last, 0),
      trip = tripOf(photo),
      from = flownShare(),
      ms = HOME * Math.max(from, 0.2);
    gallery.lift(photo);
    document.documentElement.classList.remove("looking");
    pile.forEach(({ moved, hand }) => {
      moved.release(hand.lane, { ms: 0 });
      moved.run(be, { opacity: 0 });
    });
    slip.run(easeTo, { to: { y: plan.tall * 1.1, rotate: 9 }, ms: 260 });
    [bon, ...buttons].forEach((b) => b.run(easeTo, { to: { scale: 0.001 }, ms: 160 }));
    ground.run(be, { hx: trip.from.x, hy: trip.from.y, hr: reach(trip.from) });
    ground.run(easeTo, { to: { hr: 0 }, ms: ms * 0.8 }, later(ms * 0.2));
    launch(photo, trip, { from, to: 0, ms });
    become({
      kind: "leaving",
      timer: after(ms, () => {
        become({ kind: "away" });
        gallery.lift(-1);
        root.hidden = true;
        empty();
      }),
    });
    focusBefore?.focus?.({ preventScroll: true });
  };

  /** The print on top goes aside and under the pile, or the one at the bottom comes back onto it. */
  const step = (way: 1 | -1) => {
    const last = opened();
    if (!last || last.row.length < 2 || state.kind !== "held") return;
    const next = { row: last.row, at: (last.at + way + last.row.length) % last.row.length },
      n = count(next),
      aside = { x: -way * plan.W * 0.95, rotate: -way * 16 };
    tyre.run(springTo, { to: { rotate: (tyre.pose().rotate ?? 0) - way * 48 }, ...SOFT });
    bonTurn -= 360 * way;
    bon.run(springTo, { to: { rotate: bonTurn }, ...SOFT });
    /** Print n of the pile goes where it belongs. */
    const settle = (n: number) => pile[n]!.moved.run(springTo, { to: lying(n), ...SOFT }, later(FRAME));
    const finish = () => {
      become({ kind: "held", ...next });
      loadAround(next);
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
          far = plan.W * 0.16;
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
  const keepFocus = (e: KeyboardEvent) => {
    const all = [...root.querySelectorAll("button")],
      n = all.indexOf(document.activeElement as HTMLButtonElement);
    all[n < 0 ? 0 : (n + (e.shiftKey ? -1 : 1) + all.length) % all.length]!.focus();
    e.preventDefault();
  };
  const keys: Record<string, (e: KeyboardEvent) => void> = {
    Escape: close,
    ArrowRight: () => step(1),
    ArrowLeft: () => step(-1),
    Tab: keepFocus,
  };
  addEventListener("keydown", (e) => {
    if (opened()) keys[e.key]?.(e);
  });
  // Scrolling on is a way to close it, but a finger that only shakes is not.
  addEventListener(
    "scroll",
    () => {
      if (Math.abs(scrollY - openedAt) > 60) close();
    },
    { passive: true },
  );
  w.fit(() => {
    const open = opened();
    if (!open) return;
    sizeAir();
    pile.slice(0, count(open)).forEach((print, n) => fill(print, nth(open, n)));
    write(open);
  });

  return {
    /** Takes photo i up from the scene it is in. */
    open(photo: number) {
      const among = gallery.among(photo);
      if (among) open({ row: among.row, at: among.row.indexOf(photo) }, among.ground);
    },
    /** Photo i will probably be taken up in a moment. */
    expect(photo: number) {
      if (state.kind === "away") large.keep([photo]);
    },
    get isOpen() {
      return opened() !== undefined;
    },
  };
}
