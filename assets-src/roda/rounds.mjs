// Takes a still of each round thing that is not cut from a photo, for the Os of the plain story, and saves it as WebP in public/roda.
// Run, while `npm run dev` is on: NODE_PATH=$(npm root -g) node assets-src/roda/rounds.mjs
// (needs playwright with Chromium, and python3 with Pillow)
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const SITE = process.env.SITE ?? "http://localhost:4321";
const OUT = new URL("../../public/roda/", import.meta.url).pathname;
/** The file's name, and what makes the thing in `src/roda/things.ts`. */
const THINGS = { roda: "wheel", ban: "tube", tunggu: "spinner" };
const SIZE = 560;

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.goto(`${SITE}/?polos`); // the plain story: nothing else is drawing, and it has the typeface
const dir = mkdtempSync(join(tmpdir(), "roda-"));
for (const [name, make] of Object.entries(THINGS)) {
  const picture = await page.evaluate(
    async ({ make, size }) => {
      await document.fonts.load('400 40px "Bowlby One"', "GERAK");
      const [{ createStage }, things] = await Promise.all([
        import("/src/roda/stage.ts"),
        import("/src/roda/things.ts"),
      ]);
      const canvas = document.createElement("canvas"),
        stage = createStage(canvas);
      stage.scene.add(make === "spinner" ? things.spinner(0xffffff, 0x5a6bff) : things[make]());
      stage.scene.children.at(-1).scale.setScalar(size / 2.04);
      stage.resize(size, size, size, 2);
      stage.render();
      return canvas.toDataURL("image/png");
    },
    { make, size: SIZE },
  );
  writeFileSync(join(dir, `${name}.png`), Buffer.from(picture.split(",")[1], "base64"));
}
await browser.close();
const shrink = `import sys,glob,os
from PIL import Image
for f in glob.glob(sys.argv[1]+'/*.png'):
    im=Image.open(f); im=im.crop(im.getbbox())
    side=max(im.size); square=Image.new('RGBA',(side,side)); square.paste(im,((side-im.width)//2,(side-im.height)//2))
    size=int(sys.argv[3]); square.resize((size,size),Image.LANCZOS).save(os.path.join(sys.argv[2],os.path.basename(f)[:-4]+'.webp'),quality=82,method=6)`;
execFileSync("python3", ["-c", shrink, dir, OUT, String(SIZE)]);
console.log(Object.keys(THINGS).length, "round things in", OUT);
