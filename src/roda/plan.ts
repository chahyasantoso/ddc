/** Every place on the page, for one window: where the words stand, and what the wheel does between them. Pure numbers. */
import { type Table, createTable } from "./table";
import { type Face, letterWidth, setColumn, setWord, type Slot, type Word } from "./lettering";
import { heightFor } from "./props";
import { cardOnRim } from "./route";
import { type Look, SECTIONS, STOPS, TITLE, wordOf } from "./sections";

export interface Plan {
  W: number;
  H: number;
  phone: boolean;
  tall: number; // the page's full height, once a phone's address bar is gone
  roda: Slot;
  gaspol: Slot;
  nasgor: Slot;
  gomblang: Slot;
  baso: Slot;
  ngoding: Slot;
  wonosobo: Slot[]; // its four Os
  mat: Slot[]; // where those four end up on the market mat
  soto: Slot[]; // its two Os
  bowl: Slot; // where the baso is served, with the photos in a fan around it
  fan: number; // how far out they stand
  column: Slot[]; // the O of each row
  roll: number;
  ground: number; // the rolling wheel's radius, and where the road is
  table: Table; // the turning table of NASGOR
  pool: Slot;
  hub: Slot; // the wheel in the middle of all photos
  card: number; // how wide a photo is on the last wheel, in hub radii
  near: number; // how far the last zoom goes
  top: number; // where the photo in front stands after it
}

export interface Words {
  roda: Word;
  gaspol: Word;
  nasgor: Word;
  gomblang: Word;
  byur: Word;
  wonosobo: Word;
  soto: Word;
  baso: Word;
  ngoding: Word;
  list: Word[];
}

/** How many photos there are, and how many of them stand on the turning table. */
interface Photos {
  readonly all: number;
  readonly onTable: number;
}

/** Below this width for each px of height the page is laid out for a phone. */
export const isPhone = (W: number, H: number) => W / H < 0.9;

/** `H` is the height with a phone's address bar showing, `tall` the height without it. */
export function createPlan(
  face: Face,
  W: number,
  H: number,
  tall: number,
  photos: Photos,
): { plan: Plan; words: Words } {
  const phone = isPhone(W, H);
  const m = phone ? W * 0.045 : W * 0.03;
  /** A phone shows a word in its rows, a wide window as one. */
  const rowsOf = (look: Look) => (phone ? look.rows : [wordOf(look)]);
  const row = (look: Look, y: number, tall: number) => setWord(face, rowsOf(look), m, H * y, W - 2 * m, H * tall);
  /** Beside the photos a word has no room to stand in one row. */
  const inHalves = (look: Look) => {
    const word = wordOf(look),
      half = word.length / 2;
    return [word.slice(0, half), word.slice(half)];
  };
  const roda = row(TITLE, phone ? 0.2 : 0.16, phone ? 0.26 : 0.54);
  const gaspol = row(SECTIONS.surabaya, phone ? 0.09 : 0.1, phone ? 0.17 : 0.36);
  const nasgor = row(SECTIONS.nganjuk, phone ? 0.09 : 0.1, phone ? 0.17 : 0.36);
  const gateTall = heightFor(SECTIONS.gomblang.props.tallGate, W * 0.98); // on a phone the word hangs from the gate's crossbar
  const gomblang = phone
    ? setWord(face, rowsOf(SECTIONS.gomblang), W * 0.19, H * 0.95 - gateTall * 0.745, W * 0.62, H * 0.12)
    : setWord(face, rowsOf(SECTIONS.gomblang), W * 0.5 - H * 0.55, H * 0.45, H * 1.1, H * 0.2);
  const byur = setWord(face, ["BYUR!"], m, H * (phone ? 0.1 : 0.075), W - 2 * m, H * (phone ? 0.3 : 0.25));
  const wonosobo = row(SECTIONS.wonosobo, phone ? 0.09 : 0.1, phone ? 0.125 : 0.27);
  const soto = phone
    ? row(SECTIONS.purwokerto, 0.1, 0.15)
    : setWord(face, inHalves(SECTIONS.purwokerto), m, H * 0.09, W * 0.44 - m, H * 0.25);
  const baso = phone
    ? row(SECTIONS.tasikmalaya, 0.095, 0.15)
    : setWord(face, rowsOf(SECTIONS.tasikmalaya), W * 0.05, H * 0.59, W * 0.67, H * 0.32);
  const ngoding = row(SECTIONS.bandung, phone ? 0.09 : 0.08, phone ? 0.115 : 0.23);
  const { cap } = face;
  // The list: the widest left and right sides decide its size.
  const stops = STOPS.map((stop) => ({ text: wordOf(stop), o: stop.column }));
  const width = (t: string) => [...t].reduce((n, c) => n + letterWidth(face, c), 0);
  const left = Math.max(...stops.map((l) => width(l.text.slice(0, l.o)))),
    right = Math.max(...stops.map((l) => width(l.text.slice(l.o + 1))));
  const size = Math.min(
    (W - 2 * m) / (left + right + cap * 1.12),
    ((H * (phone ? 0.68 : 0.86)) / stops.length / cap) * 0.84,
  );
  const step = phone ? Math.min(size * cap * 2.05, H * 0.11) : (H * 0.88) / stops.length;
  const cx = (W - (right - left) * size) / 2;
  const list = setColumn(face, stops, cx, (H - step * (stops.length - 1) - size * cap) / 2, step, size);
  const words: Words = { roda, gaspol, nasgor, gomblang, byur, wonosobo, soto, baso, ngoding, list };
  const spots = (xs: number[], y: number, r: number, tilt: number): Slot[] => xs.map((x) => ({ x: W * x, y, r, tilt }));
  const o = baso.slots[0]!;
  const hub = phone ? W * 0.345 : H * 0.345;
  const card = phone ? W * 0.56 : Math.min(H * 0.36, W * 0.24);
  const onRim = cardOnRim(photos.all);
  const plan: Plan = {
    W,
    H,
    phone,
    tall,
    roda: roda.slots[0]!,
    gaspol: gaspol.slots[0]!,
    nasgor: nasgor.slots[0]!,
    gomblang: gomblang.slots[0]!,
    baso: o,
    ngoding: ngoding.slots[0]!,
    wonosobo: wonosobo.slots,
    soto: soto.slots,
    mat: phone
      ? spots([0.12, 0.37, 0.63, 0.88], H * 0.722, W * 0.078, 52)
      : spots([0.375, 0.56, 0.745, 0.93], H * 0.905, H * 0.088, 52),
    bowl: phone ? { x: W / 2, y: H * 0.57, r: W * 0.19, tilt: 46 } : { ...o, r: o.r * 1.14, tilt: 16 },
    fan: H * (phone ? 0.232 : 0.46),
    column: list.map((w, i) => w.slots[stops[i]!.text.slice(0, stops[i]!.o).split("O").length - 1]!),
    roll: phone ? W * 0.34 : H * 0.29,
    ground: H * (phone ? 0.93 : 0.92),
    table: createTable(W, H, phone, photos.onTable),
    pool: { x: W / 2, y: H * (phone ? 0.6 : 0.635), r: phone ? W * 0.2 : H * 0.145 },
    hub: { x: W / 2, y: H * 0.5, r: hub },
    card: onRim,
    near: card / (onRim * hub),
    top: H * (phone ? 0.335 : 0.345),
  };
  return { plan, words };
}
