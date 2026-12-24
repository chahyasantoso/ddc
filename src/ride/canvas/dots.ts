/** Photos built from dots on the 2D canvas: they fly in, become the picture, and turn into the next one. */
import type { Pose } from "gerak";
import { ease, seeded } from "gerak/moves";
import { clamp01, lerp } from "../curves";
import { DOTS } from "../probe";
import type { RunPart } from "../score";
import type { Mover, Speck } from "../stage";
import type { World } from "../world";

const TAU = Math.PI * 2;

/** Where an upright photo lies on the stage, in px. The words get what is left of it, or what is below it. */
export function frameOf(width: number, height: number): { x: number; y: number; width: number; height: number } {
  if (width > height) {
    const tall = Math.min(height * 0.74, width * 0.56);
    return { x: width * 0.64, y: height * 0.46, width: tall * 0.75, height: tall };
  }
  const wide = Math.min(width * 0.8, height * 0.5 * 0.75);
  return { x: width / 2, y: Math.max(76, height * 0.09) + wide / 0.75 / 2, width: wide, height: wide / 0.75 };
}

/** One dot of the picture, holding its colour in every photo of the run. */
class Dot implements Speck {
  readonly name = "dot";
  private ink = "";
  private tone = -1;
  constructor(private readonly tones: Uint8ClampedArray) {}
  draw(c: CanvasRenderingContext2D, pose: Pose): void {
    const tone = pose["tone"]!;
    if (tone !== this.tone) {
      this.tone = tone;
      const last = this.tones.length / 3 - 1;
      const i = Math.min(last, Math.floor(tone));
      const j = Math.min(last, i + 1);
      const u = tone - i;
      const at = (k: number) => Math.round(lerp(this.tones[i * 3 + k]!, this.tones[j * 3 + k]!, u));
      this.ink = `rgb(${at(0)},${at(1)},${at(2)})`;
    }
    c.fillStyle = this.ink;
    c.arc(0, 0, pose["r"]!, 0, TAU);
    c.fill();
  }
}

export function createDots(world: World): void {
  const { stage, score } = world;
  const { engine, size, ride } = stage;
  if (stage.calm) return;
  const box = { x: 0, y: 0, width: 1, height: 1 };
  const full = { width: 1, height: 1 };
  stage.onResize(() => {
    full.width = size.width;
    full.height = document.documentElement.clientHeight || size.height;
    Object.assign(box, frameOf(full.width, full.height));
  });

  for (const run of score.parts) if (run.kind === "run" && run.mode === "dots") stageRun(run);

  function stageRun(run: RunPart): void {
    let made: Mover[] = [];
    const from = run.from - 0.45;
    const until = run.to + 0.45;
    const make = () => {
      if (made.length > 0) return;
      const random = seeded(run.beats[0]!.shot.id + 3);
      const { across, down } = DOTS;
      const beats = run.beats;
      const first = beats[0]!.at;
      const last = beats.at(-1)!.until;
      for (let row = 0; row < down; row++)
        for (let col = 0; col < across; col++) {
          // Phones draw every other dot, a little larger.
          if (size.phone && (row + col) % 2) continue;
          const at = (row * across + col) * 4;
          const tones = new Uint8ClampedArray(beats.length * 3);
          const swell: number[] = [];
          beats.forEach(({ shot }, i) => {
            const [r, g, b] = [shot.dots[at]!, shot.dots[at + 1]!, shot.dots[at + 2]!];
            tones.set([r, g, b], i * 3);
            swell.push(0.36 + 0.34 * Math.sqrt((r * 0.3 + g * 0.59 + b * 0.11) / 255));
          });
          const u = (col + 0.5) / across - 0.5;
          const v = (row + 0.5) / down - 0.5;
          const [r1, r2, r3, r4] = [random(), random(), random(), random()];
          const late = (1 - (v + 0.5)) * 0.24 + Math.hypot(u, v) * 0.2 + r1 * 0.12;
          const big = size.phone ? 1.36 : 1;
          // They come from below like spray and leave to the left, the way the ride goes.
          const inX = (r2 - 0.5) * 1.5 + 0.1;
          const inY = 0.75 + r3 * 0.5;
          const outX = -0.75 - r2 * 0.7;
          const outY = (r3 - 0.5) * 1.3;
          const spin = r4 * TAU;
          const el = engine.element(new Dot(tones), { x: -99, y: -99, r: 0, tone: 0, opacity: 0 });
          el.run(
            (t) => {
              const come = ease.cubicOut(clamp01((t - (first - 0.95 + late * 0.75)) / 0.55));
              const go = ease.cubicIn(clamp01((t - (last + 0.12 + late * 0.45)) / 0.5));
              // Which photo it shows, and the wave that turns one into the next.
              let tone = 0;
              let wave = 0;
              for (let i = 1; i < beats.length; i++) {
                const a = beats[i - 1]!.until + 0.1;
                const b = beats[i]!.at - 0.08;
                const w = clamp01((t - a - (b - a) * 0.55 * late * 1.6) / ((b - a) * 0.45));
                tone += w * w * (3 - 2 * w);
                wave += Math.sin(Math.PI * w);
              }
              const k = Math.min(beats.length - 1, Math.floor(tone));
              const grown = lerp(swell[k]!, swell[Math.min(beats.length - 1, k + 1)]!, tone - k);
              const homeX = box.x + u * box.width + Math.cos(spin) * wave * box.width * 0.07;
              const homeY = box.y + v * box.height + Math.sin(spin) * wave * box.width * 0.07 - wave * box.height * 0.03;
              const sway = Math.sin(come * Math.PI) * full.width * 0.1 * (r4 - 0.5);
              const x = lerp(lerp(box.x + inX * full.width, homeX, come) + sway, box.x + outX * full.width, go);
              const y = lerp(lerp(box.y + inY * full.height, homeY, come), box.y + outY * full.height, go);
              // Behind the sharp photo they need not be drawn.
              let hidden = false;
              for (const b of beats) if (t > b.at + 0.02 && t < b.until - 0.02) hidden = true;
              const r = (box.width / across) * grown * big * (1 + wave * 0.35);
              return { x, y, r, tone, opacity: hidden || come === 0 || go === 1 ? 0 : 1 };
            },
            {},
            { time: ride },
          );
          made.push(el);
        }
    };
    const drop = () => {
      for (const el of made) el.remove({ now: true });
      made = [];
    };
    const inside = (t: number) => t > from && t < until;
    let was = false;
    engine.watch(ride, (t) => {
      const now = inside(t);
      if (now === was) return;
      was = now;
      if (now) {
        make();
        engine.draw();
      } else drop();
    });
  }
}
