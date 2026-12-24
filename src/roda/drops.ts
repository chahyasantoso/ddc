/** A drop of paper water on the canvas. */
export interface Drop { name: string; r: number; tone: number }
const TONE = ["#eafaf6", "#9fe0e0", "#ffffff"];
export function drawDrop(c: CanvasRenderingContext2D, drop: Drop) {
  if (!drop.r) return;
  c.fillStyle = "rgba(4,40,44,.22)";
  c.beginPath();
  c.arc(1.5, drop.r * 0.3 + 1.5, drop.r, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = TONE[drop.tone]!;
  c.beginPath();
  c.arc(0, 0, drop.r, 0, Math.PI * 2);
  c.fill();
}
