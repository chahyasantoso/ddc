/** Acts: the stretches of the scroll, and what shows only in each. Outside its act the browser lets go of a node's drawing. A phone has
 *  room for a scene or two, not for the whole ride. */
import type { createDomWriter } from "gerak/dom";
import { assertNever } from "../lib/assertNever";

export interface Act {
  readonly from: number;
  /** Makes a node on the stage. `html` is the page's own markup, never text from the database. */
  make<K extends keyof HTMLElementTagNameMap = "div">(cls: string, html?: string, tag?: K): HTMLElementTagNameMap[K];
  /** Takes in a node that is on the stage already. */
  hold(node: HTMLElement): void;
}

type Shown = "on" | "off";
interface Stretch {
  readonly from: number;
  readonly to: number;
  readonly nodes: HTMLElement[];
  shown: Shown;
}

export function createActs(stage: HTMLElement, writer: ReturnType<typeof createDomWriter>) {
  const stretches: Stretch[] = [];
  let at = 0;
  const shownAt = ({ from, to }: Pick<Stretch, "from" | "to">): Shown => (at >= from && at <= to ? "on" : "off");
  const draw = (node: HTMLElement, shown: Shown) => {
    switch (shown) {
      case "on":
        return writer.drawing(node, "auto");
      case "off":
        return writer.drawing(node, "none");
      default:
        return assertNever(shown);
    }
  };
  return {
    act(from: number, to: number): Act {
      const stretch: Stretch = { from, to, nodes: [], shown: shownAt({ from, to }) };
      stretches.push(stretch);
      const hold = (node: HTMLElement) => {
        stretch.nodes.push(node);
        draw(node, stretch.shown);
      };
      return {
        from,
        hold,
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
    /** Shows the acts that the scroll is in at `v`, and lets go of the others. */
    settle(v: number) {
      at = v;
      for (const stretch of stretches) {
        const shown = shownAt(stretch);
        if (shown === stretch.shown) continue;
        stretch.shown = shown;
        stretch.nodes.forEach((node) => draw(node, shown));
      }
    },
  };
}
