/** A closer look: a tap on a photo takes it up, wherever it is in the story. */
import type { Gallery } from "./gallery";
import { assertNever } from "./never";
import { CARD } from "./route";
import { V } from "./timeline";
import type { Turn } from "./turn";
import { createViewer } from "./viewer";
import type { World } from "./world";

/** What a tap or a click at some place means. */
type Tap =
  | { readonly kind: "none" }
  /** On the last wheel a card at the side comes to the middle first. */
  | { readonly kind: "turn"; readonly by: number }
  | { readonly kind: "open"; readonly photo: number };

export function createLook(w: World, turn: Turn, gallery: Gallery, middle: () => number) {
  const {
    stage,
    plan,
    engine,
    story: { photos },
  } = w;
  const viewer = createViewer({
    engine,
    parent: stage,
    photos,
    shape: gallery.shape,
    glimpse: gallery.glimpse,
    from: gallery.whereIs,
    lift: gallery.lift,
  });
  const atEnd = () => w.now() > V.nearIn;
  const open = (i: number) => viewer.open(i, gallery.among(i));

  const tapAt = (e: MouseEvent): Tap => {
    if (viewer.isOpen || (e.target as HTMLElement).closest(".viewer, .again")) return { kind: "none" };
    const by = atEnd() ? Math.round((e.clientX - plan.W / 2) / (CARD * plan.hub.r * plan.near * 1.1)) : 0;
    if (by) return { kind: "turn", by };
    const photo = gallery.photoAt(e.clientX, e.clientY);
    return photo < 0 ? { kind: "none" } : { kind: "open", photo };
  };
  stage.addEventListener("click", (e) => {
    const tap = tapAt(e);
    switch (tap.kind) {
      case "turn":
        return turn.by(tap.by);
      case "open":
        return open(tap.photo);
      case "none":
        return;
      default:
        return assertNever(tap);
    }
  });
  // The large picture is on its way from the moment a finger comes down.
  stage.addEventListener(
    "pointerdown",
    (e) => {
      const tap = tapAt(e);
      if (tap.kind === "open") viewer.expect(tap.photo);
    },
    { passive: true },
  );
  if (!w.touch) {
    stage.addEventListener(
      "pointermove",
      (e) => {
        if (viewer.isOpen || turn.held) return;
        const near = !atEnd() || e.clientY < plan.top + plan.hub.r;
        stage.classList.toggle("over", near && gallery.photoAt(e.clientX, e.clientY) >= 0);
      },
      { passive: true },
    );
  }
  addEventListener("keydown", (e) => {
    if (viewer.isOpen || !atEnd()) return;
    if (e.key === "ArrowRight") turn.by(1);
    else if (e.key === "ArrowLeft") turn.by(-1);
    else if (e.key === "Enter" && (e.target === document.body || e.target === document.documentElement)) open(middle());
  });
  w.fit(() => viewer.refit());
}
