/** The sample page: three tables with small photos, in the colours of their scenes. A tap opens one in the gallery. */
import { createEngine } from "gerak";
import {
  createCanvasWriter,
  createDomWriter,
  createFrameClock,
  isDomNode,
  obeyReducedMotion,
  routeWriters,
} from "gerak/dom";
import { SECTIONS } from "../sections";
import { readStory, sceneCopy } from "../story";
import type { COLOR } from "../theme";
import { createAlbum, type Look, type Shot } from "./album";
import { FLIGHTS, type Streak } from "./flights";
import { drawInAir, type Sheet } from "./sheet";

type Color = keyof typeof COLOR;
interface Table {
  readonly section: keyof typeof SECTIONS;
  readonly title: string;
  readonly ground: Color;
  readonly word: Color;
}
const TABLES: readonly Table[] = [
  { section: "purwokerto", title: "Purwokerto", ground: "lime", word: "red" },
  { section: "surabaya", title: "Surabaya", ground: "coral", word: "cream" },
  { section: "gomblang", title: "Curug Gomblang", ground: "water", word: "foam" },
  { section: "tasikmalaya", title: "Tasikmalaya", ground: "pink", word: "cream" },
];
/** How the small photos are turned, in degrees. */
const TURNS = [-5, 4, -3, 6, -6, 3];

const story = readStory(document.querySelector("#data")!.textContent!);
const air = Object.assign(document.createElement("canvas"), { className: "air" });
const engine = createEngine({
  clock: createFrameClock(),
  writer: routeWriters(
    (n: HTMLElement | Sheet | Streak): n is HTMLElement => isDomNode(n),
    createDomWriter() as never,
    createCanvasWriter<Sheet | Streak>({ canvas: air, draw: drawInAir }) as never,
  ) as never,
});
obeyReducedMotion(engine);
const album = createAlbum({ engine, parent: document.body, air });
const how = document.querySelector<HTMLFormElement>("#how")!;
const look = (): Look => {
  const chosen = new FormData(how);
  return { flight: FLIGHTS.find((f) => f === chosen.get("flight")) ?? "plane", slow: chosen.has("slow") ? 3 : 1 };
};

for (const { section, title, ground, word } of TABLES) {
  const table = document.createElement("section"),
    row = document.createElement("div");
  table.style.cssText = `--ground:var(--${ground});--word:var(--${word})`;
  table.appendChild(document.createElement("h2")).textContent = title;
  table.appendChild(row);
  const shots = SECTIONS[section].flatMap((id, i): Shot[] => {
    const photo = story.photo(id);
    if (!photo) return [];
    const button = Object.assign(document.createElement("button"), { type: "button", className: "small" }),
      small = Object.assign(new Image(), { src: sceneCopy(photo), alt: photo.caption, draggable: false }),
      rotate = TURNS[i % TURNS.length]!;
    button.style.rotate = `${rotate}deg`;
    button.appendChild(small);
    small.addEventListener("load", () => button.classList.toggle("wide", small.naturalWidth > small.naturalHeight));
    row.appendChild(button);
    return [
      {
        url: photo.url,
        caption: photo.caption,
        title,
        small,
        place() {
          const box = button.getBoundingClientRect();
          return { x: box.x + box.width / 2, y: box.y + box.height / 2, w: button.offsetWidth, rotate };
        },
        lift: (up) => {
          button.style.visibility = up ? "hidden" : "";
        },
      },
    ];
  });
  [...row.children].forEach((button, i) =>
    button.addEventListener("click", () => {
      if (!shots[i]!.small.naturalWidth) return; // its picture is not there yet
      album.root.style.cssText = table.style.cssText;
      album.open(shots, i, look());
    }),
  );
  document.querySelector("#tables")!.appendChild(table);
}
album.resize();
addEventListener("resize", album.resize);
