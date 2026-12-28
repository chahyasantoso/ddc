/** Acts: the stretches of the scroll, and what shows only in each. Outside its act the browser lets go of a node's drawing. A phone has
 *  room for a scene or two, not for the whole ride. Images wait until an act warms ahead of `from`. */
import type { createDomWriter } from "gerak/dom";
import { assertNever } from "../lib/assertNever";

export interface Act {
  readonly from: number;
  /** Makes a node on the stage. `html` is the page's own markup, never text from the database. */
  make<K extends keyof HTMLElementTagNameMap = "div">(cls: string, html?: string, tag?: K): HTMLElementTagNameMap[K];
  /** Takes in a node that is on the stage already. */
  hold(node: HTMLElement): void;
  /** Runs once when the act first warms, or immediately if it already has. */
  onWarm(fn: () => void): void;
}

type State = "cold" | "warm" | "on";

const WARM_AHEAD = 340; // screens * 100 before `from` when images start downloading
const WARM_BEHIND = 40; // screens * 100 after `to` kept warm while scrolling past

interface Stretch {
  readonly from: number;
  readonly to: number;
  readonly nodes: HTMLElement[];
  readonly listeners: (() => void)[];
  state: State;
  warmed: boolean;
}

function hydrate(node: HTMLElement) {
  node.dataset.warm = "";
  if (node instanceof HTMLImageElement && node.dataset.src) {
    node.src = node.dataset.src;
    delete node.dataset.src;
  }
  if (node.dataset.bg) {
    node.style.backgroundImage = node.dataset.bg;
    delete node.dataset.bg;
  }
  node.querySelectorAll<HTMLImageElement>("img[data-src]").forEach((img) => {
    img.src = img.dataset.src!;
    delete img.dataset.src;
  });
  node.querySelectorAll<HTMLElement>("[data-bg]").forEach((el) => {
    el.style.backgroundImage = el.dataset.bg!;
    delete el.dataset.bg;
  });
}

export function createActs(stage: HTMLElement, writer: ReturnType<typeof createDomWriter>) {
  const stretches: Stretch[] = [];
  let at = 0;
  const stateAt = ({ from, to }: Pick<Stretch, "from" | "to">): State => {
    if (at >= from && at <= to) return "on";
    if (at >= from - WARM_AHEAD && at <= to + WARM_BEHIND) return "warm";
    return "cold";
  };
  const draw = (node: HTMLElement, state: State) => {
    switch (state) {
      case "on":
        return writer.drawing(node, "auto");
      case "warm":
      case "cold":
        return writer.drawing(node, "none");
      default:
        return assertNever(state);
    }
  };
  const warm = (stretch: Stretch) => {
    if (stretch.warmed) return;
    stretch.warmed = true;
    stretch.nodes.forEach(hydrate);
    stretch.listeners.splice(0).forEach((fn) => fn());
  };
  return {
    act(from: number, to: number): Act {
      const initial = stateAt({ from, to });
      const stretch: Stretch = { from, to, nodes: [], listeners: [], state: initial, warmed: initial !== "cold" };
      stretches.push(stretch);
      const hold = (node: HTMLElement) => {
        stretch.nodes.push(node);
        if (stretch.warmed) hydrate(node);
        draw(node, stretch.state);
      };
      return {
        from,
        hold,
        onWarm(fn) {
          if (stretch.warmed) fn();
          else stretch.listeners.push(fn);
        },
        make(cls, html = "", tag) {
          const name: string = tag ?? "div";
          const node = document.createElement(name);
          node.className = cls;
          node.innerHTML = html;
          stage.appendChild(node);
          hold(node);
          return node as never;
        },
      };
    },
    /** Shows the acts that the scroll is in at `v`, warms approaching ones, and lets go of the others' drawings. */
    settle(v: number) {
      at = v;
      for (const stretch of stretches) {
        const state = stateAt(stretch);
        if (state !== "cold" && !stretch.warmed) warm(stretch);
        if (state === stretch.state) continue;
        stretch.state = state;
        stretch.nodes.forEach((node) => draw(node, state));
      }
    },
  };
}
