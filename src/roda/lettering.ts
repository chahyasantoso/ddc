/** Sets words so that every O leaves an exact round place for the wheel. Pure numbers. */
export interface Letter {
  char: string;
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  o: boolean;
}
export interface Slot {
  x: number;
  y: number;
  r: number;
  tilt?: number; // how far it leans back, in degrees: at 90 it lies flat, seen from above
}
export interface Word {
  letters: Letter[];
  slots: Slot[];
}
export interface Face {
  cap: number;
  drop: number;
  advance(char: string): number;
}

const TIGHT = 0.985;
const O_GAP = 1.06; // an O takes its own diameter and a little air
const O_BIG = 1.05; // round things look small next to flat letters

/** How wide a letter stands in a word, for a font size of 1. */
export const letterWidth = (face: Face, char: string) =>
  char === "O" ? face.cap * O_BIG * O_GAP : face.advance(char) * TIGHT;

/** Sets each row of `rows` from edge to edge of a box, `tall` at most, stacked from `y` down. x and y are a letter's middle and foot. */
export function setWord(
  face: Face,
  rows: readonly string[],
  x: number,
  y: number,
  width: number,
  tall: number,
  gap = 0.16,
): Word {
  const word: Word = { letters: [], slots: [] };
  let top = y;
  for (const row of rows) {
    const unit = [...row].reduce((n, c) => n + letterWidth(face, c), 0);
    const size = Math.min(width / unit, tall / face.cap);
    const h = size * face.cap;
    let at = x + (width - unit * size) / 2;
    for (const char of row) {
      const o = char === "O";
      const w = letterWidth(face, char) * size;
      word.letters.push({ char, x: at + w / 2, y: top + h, w, h, size, o });
      if (o) word.slots.push({ x: at + w / 2, y: top + h / 2, r: (h * O_BIG) / 2 });
      at += w;
    }
    top += h * (1 + gap);
  }
  return word;
}

/** The list of every stop, set so that one O of each word stands in the same column. */
export function setColumn(
  face: Face,
  words: readonly { text: string; o: number }[],
  x: number,
  y: number,
  step: number,
  size: number,
): Word[] {
  return words.map(({ text, o }, row) => {
    const h = size * face.cap;
    const w = (c: string) => letterWidth(face, c) * size;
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
