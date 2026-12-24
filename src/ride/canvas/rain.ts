/** Rain over the opening: every drop is an element of its own on the 2D canvas, on a time that stops with the scene. */
import { seeded } from "gerak/moves";
import { smooth } from "../curves";
import type { Speck } from "../stage";
import type { World } from "../world";

const TAU = Math.PI * 2;

export function createRain(world: World): void {
  const { stage, score } = world;
  if (stage.calm) return;
  const { engine, size, ride } = stage;
  const until = score.parts[0]!.to + 0.7;
  const time = engine.pausableTime({ running: false });
  const wet = () => ride.current < until + 0.02;
  if (wet()) time.resume();
  engine.cross(ride, until + 0.02, (way) => (way === "back" ? time.resume() : time.pause()));

  const random = seeded(5);
  const box = { width: 1, height: 1 };
  stage.onResize(() => Object.assign(box, { width: size.width, height: size.height }));
  for (let i = 0; i < (size.phone ? 70 : 150); i++) {
    const near = random();
    const long = 16 + near * 46;
    const thick = 0.6 + near * 1.1;
    const across = random();
    const first = random();
    const pace = 1050 - near * 520; // ms from top to bottom
    const drop: Speck = {
      name: "drop",
      draw(c) {
        c.strokeStyle = "#dfe6ff";
        c.lineWidth = thick;
        c.lineCap = "round";
        c.moveTo(0, -long / 2);
        c.lineTo(0, long / 2);
        c.stroke();
      },
    };
    const el = engine.element(drop, { x: -99, y: -99, rotate: 9, opacity: 0.14 + near * 0.34 });
    el.run(
      (ms) => {
        const n = ms / pace + first;
        const fall = n % 1;
        // Each fall starts somewhere else along the top.
        const x = (across + Math.floor(n) * 0.381966) % 1;
        return { x: (x * 1.15 - 0.02) * box.width - fall * box.height * 0.158, y: (fall * 1.12 - 0.06) * box.height };
      },
      {},
      { time },
    );
    el.run((t) => ({ opacity: 1 - smooth(until - 0.7, until, t) }), {}, { lane: "clear", time: ride });
  }

  // Splashes on the road.
  for (let i = 0; i < (size.phone ? 16 : 34); i++) {
    const x = random();
    const y = random() ** 0.7;
    const first = random();
    const pace = 620 + random() * 500;
    const splash: Speck = {
      name: "splash",
      draw(c, pose) {
        const n = pose["ring"] ?? 0;
        c.strokeStyle = "#e8edff";
        c.lineWidth = 1.1;
        c.ellipse(0, 0, 3 + n * 13, (3 + n * 13) * 0.3, 0, 0, TAU);
        c.stroke();
      },
    };
    const el = engine.element(splash, { x: -99, y: -99, ring: 0, opacity: 0 });
    el.run(
      (ms) => {
        const n = ms / pace + first;
        const k = Math.floor(n);
        const part = n % 1;
        return { x: ((x + k * 0.618034) % 1) * box.width, y: box.height * (0.76 + 0.24 * ((y + k * 0.754878) % 1)), ring: part, opacity: (1 - part) * 0.4 };
      },
      {},
      { time },
    );
    el.run((t) => ({ opacity: 1 - smooth(until - 0.7, until - 0.2, t) }), {}, { lane: "clear", time: ride });
  }
}
