// Makes the picture that chat apps show with a link to the site (public/roda/bagikan.jpg), and the site's icon, a wheel.
// No ride photo is in them, because this repository is public.
// Run, while `npm run dev` is on: NODE_PATH=$(npm root -g) node assets-src/roda/share.mjs
// (needs playwright with Chromium, and python3 with Pillow)
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE ?? "http://localhost:4321";
const PUBLIC = new URL("../../public/", import.meta.url).pathname;
/** The size that chat apps ask for. `src/roda/Head.astro` tells it to them. */
const CARD = { width: 1200, height: 630 };
/** What stands along the road, from east to west: how far from the left, and how tall. */
const PROPS = [
  ["tugu", 70, 236],
  ["rumah", 178, 92],
  ["tenda", 356, 150],
  ["gunung", 600, 150],
  ["pisang", 922, 190],
];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: CARD });
await page.goto(`${SITE}/?polos`); // for its typeface, its letters with the wheel in the O, and its colours
await page.addStyleTag({ content: "astro-dev-toolbar { display: none }" });
await page.evaluate(async (props) => {
  const word = document.querySelector("#story h1 .word");
  const card = document.createElement("div");
  word.style.justifyContent = "center";
  card.append(word);
  for (const [name, left, height] of props) {
    const img = new Image();
    img.src = `/roda/${name}.webp`;
    img.style.cssText = `position:absolute;left:${left}px;bottom:78px;height:${height}px;`;
    card.append(img);
  }
  document.body.replaceChildren(card);
  card.style.cssText = `position:relative;height:630px;overflow:hidden;box-sizing:border-box;padding:52px 48px;--edge:48px;--word:var(--ink);
    background:repeating-linear-gradient(90deg,var(--yellow) 0 70px,transparent 70px 130px) 0 calc(100% - 36px)/100% 8px no-repeat,
    linear-gradient(var(--ink) 0 0) 0 100%/100% 84px no-repeat,var(--yellow)`;
  await Promise.all([
    document.fonts.ready,
    ...[...card.querySelectorAll("img")].map((img) => ((img.loading = "eager"), img.decode())),
  ]);
}, PROPS);
await page.screenshot({ path: `${PUBLIC}roda/bagikan.jpg`, type: "jpeg", quality: 86 });
await browser.close();

const icons = `import sys
from PIL import Image, ImageDraw
# a yellow disc under the wheel, so that it shows on a dark tab too
icon=Image.new('RGBA',(768,768)); ImageDraw.Draw(icon).ellipse((0,0,767,767),fill='#ffc21a')
wheel=Image.open(sys.argv[1]+'roda/roda.webp').convert('RGBA').resize((676,676),Image.LANCZOS); icon.alpha_composite(wheel,(46,46))
icon.resize((96,96),Image.LANCZOS).quantize(128).save(sys.argv[1]+'favicon.png')
icon.resize((48,48),Image.LANCZOS).save(sys.argv[1]+'favicon.ico',sizes=[(16,16),(32,32),(48,48)])`;
execFileSync("python3", ["-c", icons, PUBLIC]);
console.log("bagikan.jpg, favicon.png and favicon.ico in", PUBLIC);
