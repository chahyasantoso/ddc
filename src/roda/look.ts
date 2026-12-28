/** A closer look: a tap on a photo takes it up, wherever it is in the story. */
import { TAU } from "./curves";
import type { Gallery } from "./gallery";
import { assertNever } from "../lib/assertNever";
import { RIM } from "./route";
import { V } from "./timeline";
import type { Turn } from "./turn";
import type { World } from "./world";

/** What a tap or a click at some place means. */
type Tap =
  | { readonly kind: "none" }
  /** On the last wheel a card at the side comes to the middle first. */
  | { readonly kind: "turn"; readonly by: number }
  | { readonly kind: "open"; readonly photo: number };

export function createLook(w: World, turn: Turn, gallery: Gallery, middle: () => number) {
  const { stage, plan, story } = w;
  type Album = ReturnType<typeof import("./album/album").createAlbum>;
  let album: Album | undefined;
  let loading: Promise<Album> | undefined;
  const loadAlbum = () =>
    (loading ??= import("./album/album")
      .then(({ createAlbum }) => (album = createAlbum(w, gallery)))
      .catch((e) => {
        loading = undefined;
        throw e;
      }));
  /** How far apart two photos stand on the last wheel, in px. */
  const apart = () => (TAU * RIM * plan.hub.r * plan.near) / story.photos.length;
  const atEnd = () => w.now() > V.nearIn;

  const tapAt = (e: MouseEvent): Tap => {
    if (album?.isOpen || (e.target as HTMLElement).closest(".album, .again")) return { kind: "none" };
    const by = atEnd() ? Math.round((e.clientX - plan.W / 2) / apart()) : 0;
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
        if (album) album.open(tap.photo);
        else
          void loadAlbum()
            .then((a) => a.open(tap.photo))
            .catch((err) => console.error(err));
        return;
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
      if (tap.kind === "open")
        void loadAlbum()
          .then((a) => a.expect(tap.photo))
          .catch((err) => console.error(err));
    },
    { passive: true },
  );
  if (!w.touch) {
    stage.addEventListener(
      "pointermove",
      (e) => {
        if (album?.isOpen || turn.held) return;
        const near = !atEnd() || e.clientY < plan.top + plan.hub.r;
        stage.classList.toggle("over", near && gallery.photoAt(e.clientX, e.clientY) >= 0);
      },
      { passive: true },
    );
  }
  addEventListener("keydown", (e) => {
    if (album?.isOpen || !atEnd()) return;
    if (e.key === "ArrowRight") turn.by(1);
    else if (e.key === "ArrowLeft") turn.by(-1);
    else if (e.key === "Enter" && (e.target === document.body || e.target === document.documentElement)) {
      if (album) album.open(middle());
      else
        void loadAlbum()
          .then((a) => a.open(middle()))
          .catch((err) => console.error(err));
    }
  });
}
