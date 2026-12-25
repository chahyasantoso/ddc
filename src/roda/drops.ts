/** A drop of paper water, or of soup, on the canvas. */
export interface Drop { name: string; r: number; tone: number }
const TONE = ["#eafaf6", "#9fe0e0", "#ffffff", "#ffd96b", "#fff0b8"];
export function drawDrop(c: CanvasRenderingContext2D, drop: Drop) {
  if (!drop.r) return;
  c.fillStyle = drop.tone > 2 ? "rgba(70,8,30,.22)" : "rgba(4,40,44,.22)";
  c.beginPath();
  c.arc(1.5, drop.r * 0.3 + 1.5, drop.r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = TONE[drop.tone]!;
  c.beginPath();
  c.arc(0, 0, drop.r, 0, Math.PI * 2);
  c.fill();
}
