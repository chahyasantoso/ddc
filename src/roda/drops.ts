/** What a drop of water or soup looks like on the canvas. */
export const LIQUIDS = {
  water: { tones: ["#eafaf6", "#9fe0e0", "#ffffff"], shade: "rgba(4,40,44,.22)" },
  soup: { tones: ["#ffd96b", "#fff0b8"], shade: "rgba(70,8,30,.22)" },
} as const;
export type Liquid = keyof typeof LIQUIDS;
export interface Drop {
  readonly liquid: Liquid;
  readonly r: number;
  readonly tone: string;
}

export function drawDrop(c: CanvasRenderingContext2D, { liquid, r, tone }: Drop) {
  const dot = (x: number, y: number, color: string) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  dot(1.5, r * 0.3 + 1.5, LIQUIDS[liquid].shade);
  dot(0, 0, tone);
}
