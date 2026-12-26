/** Every place on the page, for one window: where the words stand, and what the wheel does between them. Pure numbers. */
import { type Table, createTable } from "./table";
import { type Face, letterWidth, setColumn, setWord, type Slot, type Word } from "./lettering";
import { CARD } from "./route";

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

/** The list of stops: the word, which of its letters stands in the column of Os, and what stays in its Os. */
export const STOPS = [
  { section: "surabaya", text: "GASPOL", o: 4, place: "Surabaya", in: ["roda"] },
  { section: "nganjuk", text: "NASGOR", o: 4, place: "Nganjuk", in: ["nasgor"] },
  { section: "wonosobo", text: "WONOSOBO", o: 3, place: "Wonosobo", in: ["kol", "tomat", "rawit", "cabai"] },
  { section: "purwokerto", text: "SOTO", o: 1, place: "Purwokerto", in: ["soto", "soto"] },
  { section: "gomblang", text: "GOMBLANG", o: 1, place: "Curug Gomblang", in: ["ban"] },
  { section: "tasikmalaya", text: "BASO", o: 3, place: "Tasikmalaya", in: ["baso"] },
  { section: "bandung", text: "NGODING", o: 2, place: "Bandung", in: ["tunggu"] },
] as const;

/** Below this width for each px of height the page is laid out for a phone. */
export const isPhone = (W: number, H: number) => W / H < 0.9;

/** `H` is the height with a phone's address bar showing, `tall` the height without it. */
export function createPlan(face: Face, W: number, H: number, tall: number): { plan: Plan; words: Words } {
  const phone = isPhone(W, H);
  const m = phone ? W * 0.045 : W * 0.03;
  const row = (rows: string[], wide: string, y: number, tall: number, inset = 0) =>
    setWord(face, phone ? rows : [wide], m + inset, H * y, W - 2 * (m + inset), H * tall);
  const roda = phone
    ? setWord(face, ["RO", "DA"], m, H * 0.2, W - 2 * m, H * 0.26)
    : setWord(face, ["RODA"], m, H * 0.16, W - 2 * m, H * 0.54);
  const gaspol = row(["GAS", "POL"], "GASPOL", phone ? 0.09 : 0.1, phone ? 0.17 : 0.36);
  const nasgor = row(["NAS", "GOR"], "NASGOR", phone ? 0.09 : 0.1, phone ? 0.17 : 0.36);
  const gateTall = W * 0.98 * (1348 / 828); // on a phone the word hangs from the gate's crossbar
  const gomblang = phone
    ? setWord(face, ["GOM", "BLANG"], W * 0.19, H * 0.95 - gateTall * 0.745, W * 0.62, H * 0.12)
    : setWord(face, ["GOMBLANG"], W * 0.5 - H * 0.55, H * 0.45, H * 1.1, H * 0.2);
  const byur = setWord(face, ["BYUR!"], m, H * (phone ? 0.1 : 0.075), W - 2 * m, H * (phone ? 0.3 : 0.25));
  const wonosobo = row(["WONO", "SOBO"], "WONOSOBO", phone ? 0.09 : 0.1, phone ? 0.125 : 0.27);
  const soto = phone
    ? setWord(face, ["SOTO"], m, H * 0.1, W - 2 * m, H * 0.15)
    : setWord(face, ["SO", "TO"], m, H * 0.09, W * 0.44 - m, H * 0.25);
  const baso = phone
    ? setWord(face, ["BASO"], m, H * 0.095, W - 2 * m, H * 0.15)
    : setWord(face, ["BASO"], W * 0.05, H * 0.59, W * 0.67, H * 0.32);
  const ngoding = row(["NGO", "DING"], "NGODING", phone ? 0.09 : 0.08, phone ? 0.115 : 0.23);
  const { cap } = face;
  // The list: the widest left and right sides decide its size.
  const width = (t: string) => [...t].reduce((n, c) => n + letterWidth(face, c), 0);
  const left = Math.max(...STOPS.map((l) => width(l.text.slice(0, l.o)))),
    right = Math.max(...STOPS.map((l) => width(l.text.slice(l.o + 1))));
  const size = Math.min(
    (W - 2 * m) / (left + right + cap * 1.12),
    ((H * (phone ? 0.68 : 0.86)) / STOPS.length / cap) * 0.84,
  );
  const step = phone ? Math.min(size * cap * 2.05, H * 0.11) : (H * 0.88) / STOPS.length;
  const cx = (W - (right - left) * size) / 2;
  const list = setColumn(face, STOPS, cx, (H - step * (STOPS.length - 1) - size * cap) / 2, step, size);
  const words: Words = { roda, gaspol, nasgor, gomblang, byur, wonosobo, soto, baso, ngoding, list };
  const spots = (xs: number[], y: number, r: number, tilt: number): Slot[] => xs.map((x) => ({ x: W * x, y, r, tilt }));
  const o = baso.slots[0]!;
  const hub = phone ? W * 0.345 : H * 0.345;
  const card = phone ? W * 0.56 : Math.min(H * 0.36, W * 0.24);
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
    column: list.map((w, i) => w.slots[STOPS[i]!.text.slice(0, STOPS[i]!.o).split("O").length - 1]!),
    roll: phone ? W * 0.34 : H * 0.29,
    ground: H * (phone ? 0.93 : 0.92),
    table: createTable(W, H, phone),
    pool: { x: W / 2, y: H * (phone ? 0.6 : 0.635), r: phone ? W * 0.2 : H * 0.145 },
    hub: { x: W / 2, y: H * 0.5, r: hub },
    near: card / (CARD * hub),
    top: H * (phone ? 0.335 : 0.345),
  };
  return { plan, words };
}
