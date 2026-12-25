/** Drops of water and soup: one small throw each, drawn on the canvas. */
import { mix, throwOut } from "gerak/moves";
import type { World } from "./world";

const LIQUIDS = {
  water: { tones: ["#eafaf6", "#9fe0e0", "#ffffff"], shade: "rgba(4,40,44,.22)" },
  soup: { tones: ["#ffd96b", "#fff0b8"], shade: "rgba(70,8,30,.22)" },
} as const;
type Liquid = keyof typeof LIQUIDS;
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

interface Splash {
  liquid: Liquid;
  count: number;
  /** Where the drops come up, and over how wide a place. */
  x: number;
  y: number;
  wide: number;
  /** The smallest and largest drop, in px. */
  r: readonly [number, number];
  /** How far they fan out, in radians, and the slowest and fastest throw in px a second. */
  fan: number;
  power: readonly [number, number];
  /** How much of the throw goes sideways. */
  spread: number;
  ms: number;
  gravity: number;
}

/** Throws drops up out of a place. Nothing happens for someone who asked for less motion. */
export function splash({ engine }: World, chance: () => number, s: Splash) {
  if (engine.motionReduced()) return;
  const { tones } = LIQUIDS[s.liquid];
  for (let i = 0; i < s.count; i++) {
    const angle = -Math.PI / 2 + (chance() - 0.5) * s.fan,
      power = mix(...s.power, chance());
    const drop: Drop = {
      liquid: s.liquid,
      r: mix(...s.r, chance() ** 2),
      tone: tones[Math.floor(chance() * tones.length)]!,
    };
    engine.element(drop, { x: s.x + (chance() - 0.5) * s.wide, y: s.y, scale: 1 }).remove(throwOut, {
      vx: Math.cos(angle) * power * s.spread,
      vy: Math.sin(angle) * power,
      ms: s.ms,
      gravity: s.gravity,
      fade: false,
    });
  }
}
