/** Words in the display face, painted white on a texture the 3D scenes tint. */
import { CanvasTexture, NoColorSpace } from "three";

export function word(text: string, stretch = "normal"): { texture: CanvasTexture; aspect: number } {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const set = () => {
    g.font = "900 400px 'Anybody Variable'";
    g.fontStretch = stretch as CanvasFontStretch;
    g.textAlign = "center";
    g.fillStyle = "#fff";
  };
  set();
  const box = g.measureText(text);
  const top = Math.ceil(box.actualBoundingBoxAscent);
  c.width = Math.ceil(box.actualBoundingBoxLeft + box.actualBoundingBoxRight) + 24;
  c.height = top + Math.ceil(box.actualBoundingBoxDescent) + 24;
  set();
  g.fillText(text, 12 + box.actualBoundingBoxLeft, top + 12);
  const texture = new CanvasTexture(c);
  texture.colorSpace = NoColorSpace;
  texture.anisotropy = 8;
  return { texture, aspect: c.width / c.height };
}
