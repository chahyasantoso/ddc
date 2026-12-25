// Draws the paper props of /roda and saves them as WebP in public/roda.
// Run: node assets-src/roda/props.mjs   (needs playwright with Chromium, and python3 with Pillow)
// Every prop is a few flat sheets of paper; the shadow of each sheet on the one below is baked in.
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = new URL("../../public/roda/", import.meta.url).pathname;

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const between = (a, b) => a + (b - a) * rnd();
const P = (n) => n.toFixed(1);
const sheet = (inner, deep = 3) => `<g style="filter:drop-shadow(0 ${deep}px ${P(deep * 0.7)}px rgba(12,18,14,.34))">${inner}</g>`;
const poly = (pts, fill) => `<path fill="${fill}" d="M${pts.map(([x, y]) => `${P(x)} ${P(y)}`).join("L")}Z"/>`;
/** A closed soft outline through points. */
const blob = (pts, fill) => {
  const n = pts.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const [a, b] = [pts[i], pts[(i + 1) % n]];
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    d += i === 0 ? `M${P(m[0])} ${P(m[1])}` : "";
    const c = pts[(i + 2) % n];
    const m2 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    d += `Q${P(b[0])} ${P(b[1])} ${P(m2[0])} ${P(m2[1])}`;
  }
  return `<path fill="${fill}" d="${d}Z"/>`;
};
/** One pointed leaf from (x, y), `len` long at `deg`, with a lighter half and a cut midrib. */
const leaf = (x, y, len, wide, deg, dark, light, rib) => {
  const d = `M0 0C${P(len * 0.25)} ${P(-wide)} ${P(len * 0.75)} ${P(-wide * 0.8)} ${P(len)} 0`;
  const e = `C${P(len * 0.75)} ${P(wide * 0.8)} ${P(len * 0.25)} ${P(wide)} 0 0Z`;
  return `<g transform="translate(${P(x)} ${P(y)}) rotate(${P(deg)})"><path fill="${dark}" d="${d}${e}"/><path fill="${light}" d="${d}Z"/>${rib ? `<path d="M${P(len * 0.05)} 0L${P(len * 0.94)} 0" stroke="${rib}" stroke-width="${P(Math.max(1.2, wide * 0.07))}" stroke-linecap="round"/>` : ""}</g>`;
};
/** A feathered palm or fern frond that bends under its own weight. */
const frond = (x, y, len, deg, bend, dark, light, { n = 13, wide = 0.42, thin = 0.075 } = {}) => {
  let out = "";
  let [px, py, a] = [x, y, deg];
  const spine = [[px, py]];
  for (let i = 0; i < n; i++) {
    a += bend / n;
    px += Math.cos((a * Math.PI) / 180) * (len / n);
    py += Math.sin((a * Math.PI) / 180) * (len / n);
    spine.push([px, py]);
    const u = (i + 1) / n;
    const l = len * wide * Math.sin(Math.PI * Math.min(1, 0.22 + u * 0.8)) + len * 0.05;
    out += leaf(px, py, l, len * thin, a + 58 - u * 26, dark, dark) + leaf(px, py, l, len * thin, a - 58 + u * 26, light, light);
  }
  return out + `<path d="M${spine.map((p) => p.map(P).join(" ")).join("L")}" fill="none" stroke="${light}" stroke-width="${P(len * 0.022)}" stroke-linecap="round"/>`;
};

const props = {};
const add = (name, w, h, inner) => (props[name] = { w, h, inner });

// --- Surabaya -----------------------------------------------------------------------------------------------------
{
  const [d, m, l] = ["#0f5a35", "#1c7a45", "#46a356"];
  let back = "", mid = "", front = "";
  const top = [];
  for (let i = 0; i <= 22; i++) top.push([i * 40 + 10, 52 + 7 * Math.sin(i * 1.7)]);
  back = poly([[6, 400], ...top, [894, 400]], d);
  for (let i = 0; i < 560; i++) {
    const x = between(10, 880), y = i < 90 ? between(28, 58) : between(44, 392), s = between(24, 40);
    const c = rnd();
    (c < 0.5 ? (z) => (mid += z) : (z) => (front += z))(leaf(x, y, s, s * 0.46, between(25, 155), c < 0.5 ? "#146a3d" : m, c < 0.5 ? m : l));
  }
  add("tanaman", 900, 400, sheet(back, 4) + sheet(mid, 1.5) + sheet(front, 1.5));
}
{
  let trunk = `<path fill="#a9683a" d="M150 560C146 420 168 300 196 196L214 200C196 306 184 420 192 560Z"/>`;
  for (let i = 0; i < 13; i++) trunk += `<path d="M${P(152 + i * 3.1)} ${P(536 - i * 26)}q18 8 ${P(36 - i)} 0" stroke="#7f4826" stroke-width="3.4" fill="none"/>`;
  let b = "", f = "";
  for (const [a, bend, len] of [[-170, -62, 190], [-128, -70, 176], [-52, 66, 176], [-8, 62, 190]]) b += sheet(frond(204, 198, len, a, bend, "#0f5a35", "#1c7a45"), 2);
  for (const [a, bend, len] of [[-152, -78, 196], [-98, -34, 164], [-76, 48, 170], [-28, 74, 196]]) f += sheet(frond(204, 196, len, a, bend, "#1c7a45", "#46a356"), 3);
  const nuts = [[190, 214], [212, 220], [202, 232]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="13" fill="#d98a2b"/>`).join("");
  add("kelapa", 410, 570, sheet(b, 2) + sheet(trunk, 4) + sheet(nuts, 2) + f);
}
{
  const house = (x, w, h, wall, roof, roof2, door) => {
    const y = 330 - h;
    let tiles = "";
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9; i++) tiles += `<path d="M${P(x - 14 + r * 9 + (i * (w + 28 - r * 18)) / 9)} ${P(y - 12 - r * 17)}q${P((w + 28 - r * 18) / 18)} 10 ${P((w + 28 - r * 18) / 9)} 0" stroke="${roof2}" stroke-width="4" fill="none"/>`;
    return sheet(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${wall}"/>`, 3)
      + sheet(`<rect x="${x + w * 0.12}" y="${330 - h * 0.62}" width="${w * 0.24}" height="${h * 0.62}" fill="${door}"/>`, 1.5)
      + sheet(`<rect x="${x + w * 0.5}" y="${330 - h * 0.6}" width="${w * 0.36}" height="${h * 0.3}" fill="#fff3d9"/>`, 1.5)
      + `<path d="M${x + w * 0.68} ${330 - h * 0.6}v${h * 0.3}M${x + w * 0.5} ${330 - h * 0.45}h${w * 0.36}" stroke="${door}" stroke-width="4"/>`
      + sheet(poly([[x - 18, y], [x + 24, y - 78], [x + w - 24, y - 78], [x + w + 18, y]], roof) + tiles, 4);
  };
  add("rumah", 620, 336, house(330, 200, 176, "#ffe0a3", "#8f2f24", "#6e1f18", "#1f7f8c") + house(34, 230, 150, "#f6f0e2", "#c4482f", "#9c3222", "#224a63") + house(230, 150, 118, "#8fd0c4", "#7a2c3a", "#5b1c29", "#f2b632"));
}
{
  let t = sheet(poly([[86, 560], [104, 60], [120, 22], [136, 60], [154, 560]], "#fff3d9"), 4) + sheet(poly([[120, 560], [120, 22], [136, 60], [154, 560]], "#ecd7ad"), 0);
  for (let i = 0; i < 11; i++) t += `<path d="M${P(105 - i * 1.6)} ${P(96 + i * 38)}L${P(135 + i * 1.6)} ${P(96 + i * 38)}" stroke="#c9a769" stroke-width="3"/>`;
  t += sheet(`<path fill="#f7e4bb" d="M52 566V528H188V566Z"/>`, 3) + sheet(`<path fill="#e6c98d" d="M20 596V562H220V596Z"/>`, 3);
  add("tugu", 240, 600, t);
}
{
  const c = (dx, dy, s) => blob([[20, 96], [40, 60], [84, 62], [110, 22], [168, 14], [206, 44], [250, 40], [288, 70], [292, 100], [160, 106]].map(([x, y]) => [x * s + dx, y * s + dy]), s === 1 ? "#fffaf0" : "#ffe3c2");
  add("awan", 330, 150, sheet(c(20, 26, 0.86), 2) + sheet(c(0, 26, 1), 5));
}
// --- Nganjuk ------------------------------------------------------------------------------------------------------
{
  let s = "", val = "";
  const n = 14, w = 1200 / n;
  const cols = ["#e4362b", "#fff3dc", "#1b62c9", "#fff3dc"];
  for (let i = 0; i < n; i++) {
    const c = cols[i % 4];
    s += `<path fill="${c}" d="M${P(120 + i * ((960) / n))} 10L${P(120 + (i + 1) * (960 / n))} 10L${P((i + 1) * w)} 190L${P(i * w)} 190Z"/>`;
    val += `<path fill="${c}" d="M${P(i * w)} 184H${P((i + 1) * w)}V232A${P(w / 2)} 34 0 0 1 ${P(i * w)} 232Z"/>`;
  }
  const post = (x) => sheet(`<rect x="${x}" y="150" width="26" height="620" fill="#c98a3a"/><rect x="${x}" y="150" width="9" height="620" fill="#e6b061"/>`, 4);
  add("tenda", 1200, 760, post(70) + post(1104) + sheet(s, 5) + sheet(val, 6) + `<path d="M0 187H1200" stroke="rgba(10,20,20,.22)" stroke-width="6"/>`);
}
{
  let g = `<path d="M0 26Q300 122 600 34T1200 30" fill="none" stroke="#04201f" stroke-width="5"/>`;
  const y = (x) => (x < 600 ? 26 + (x / 600) * 8 + 90 * Math.sin((Math.PI * x) / 600) * 0.52 : 34 - 46 * Math.sin((Math.PI * (x - 600)) / 600) * -0.0 - 42 * Math.sin((Math.PI * (x - 600)) / 600));
  for (let i = 0; i < 13; i++) {
    const x = 46 + i * 92, yy = y(x) + 4;
    g += `<circle cx="${x}" cy="${P(yy + 34)}" r="46" fill="#ffd45a" opacity=".16"/><rect x="${x - 7}" y="${P(yy)}" width="14" height="16" fill="#04201f"/>` + sheet(`<circle cx="${x}" cy="${P(yy + 32)}" r="17" fill="${["#ffd45a", "#ff8a5c", "#8fe3c8"][i % 3]}"/>`, 2) + `<circle cx="${x - 5}" cy="${P(yy + 26)}" r="5" fill="#fffbe9"/>`;
  }
  add("lampu", 1200, 190, g);
}
// --- The jungle ---------------------------------------------------------------------------------------------------
const fern = (name, dark, light, n, seedAt) => {
  seed = seedAt;
  let o = "";
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) - 0.5;
    const order = Math.abs(u);
    o = sheet(frond(260, 408, between(250, 330) * (1 - order * 0.12), -90 + u * 150, u * 96, dark, light, { n: 17, wide: 0.3, thin: 0.045 }), 3) + o;
  }
  add(name, 520, 420, o);
};
fern("pakis", "#0c6b3b", "#2f9a4c", 7, 11);
fern("pakis-muda", "#3c9a3a", "#8ccb3f", 6, 23);
{
  seed = 5;
  const banana = (x, y, len, deg, bend, dark, light) => {
    let up = [], dn = [], spine = [], [px, py, a] = [x, y, deg];
    const n = 26;
    for (let i = 0; i <= n; i++) {
      const u = i / n, w = len * 0.15 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + u * 0.97)), 0.55) * (i % 5 === 3 ? 0.62 : 1);
      const r = (a * Math.PI) / 180;
      up.push([px + Math.sin(r) * w, py - Math.cos(r) * w]);
      dn.push([px - Math.sin(r) * w, py + Math.cos(r) * w]);
      spine.push([px, py]);
      a += bend / n; px += Math.cos(r) * (len / n); py += Math.sin(r) * (len / n);
    }
    let v = "";
    for (let i = 3; i < n - 1; i += 1) v += `<path d="M${spine[i].map(P).join(" ")}L${up[Math.min(n, i + 1)].map(P).join(" ")}M${spine[i].map(P).join(" ")}L${dn[Math.min(n, i + 1)].map(P).join(" ")}" stroke="rgba(255,255,220,.17)" stroke-width="2"/>`;
    return sheet(poly([...up, ...dn.reverse()], dark) + poly([...up, ...spine.slice().reverse()], light) + v + `<path d="M${spine.map((p) => p.map(P).join(" ")).join("L")}" fill="none" stroke="#d6e88a" stroke-width="6" stroke-linecap="round"/>`, 4);
  };
  add("pisang", 1080, 660, `<g transform="translate(236 20)">${banana(300, 630, 540, -118, -52, "#0b5a3a", "#137a48") + banana(310, 630, 540, -62, 58, "#0b5a3a", "#137a48") + banana(300, 632, 500, -142, -30, "#137a48", "#3fa04a") + banana(320, 632, 490, -36, 34, "#137a48", "#3fa04a") + banana(308, 634, 560, -92, 14, "#1d8a4a", "#6cbb4a")}</g>`);
}
{
  // Monstera leaves on long stems.
  const mon = (x, y, s, deg, dark, light) => {
    let half = "M0 0C-8 -24 -46 -30 -70 -6";
    const cut = [[-96, 26], [-108, 62], [-104, 100], [-84, 136], [-48, 168]];
    let prev = [-70, -6];
    for (const c of cut) { half += `Q${P((prev[0] + c[0]) / 2 - 22)} ${P((prev[1] + c[1]) / 2)} ${c[0]} ${c[1]}`; half += `L${P(c[0] * 0.42)} ${P(c[1] * 0.78)}L${P(c[0] * 0.97)} ${P(c[1] + 9)}`; prev = [c[0], c[1] + 9]; }
    half += "Q-24 190 0 204Z";
    const holes = [[-26, 44, 5, 12], [-30, 76, 5, 13], [-26, 108, 4, 11]].map(([hx, hy, a, b]) => `<ellipse cx="${hx}" cy="${hy}" rx="${a}" ry="${b}" transform="rotate(28 ${hx} ${hy})" fill="#073a26"/>`).join("");
    return `<g transform="translate(${x} ${y}) rotate(${deg}) scale(${s})">${sheet(`<path fill="${dark}" d="${half}"/>${holes}<g transform="scale(-1 1)"><path fill="${light}" d="${half}"/>${holes}</g><path d="M0 0V198" stroke="#cfe58a" stroke-width="3.6"/>`, 4)}</g>`;
  };
  const stem = (d) => `<path d="${d}" fill="none" stroke="#2f7d3c" stroke-width="9" stroke-linecap="round"/>`;
  add("monstera", 620, 600, sheet(stem("M300 600C290 480 220 420 160 330") + stem("M310 600C320 470 400 400 470 300") + stem("M306 600C300 480 310 330 316 190"), 2) + mon(180, 340, 1.12, 38, "#0d6a40", "#1c8a4c") + mon(452, 306, 1.12, -40, "#0d6a40", "#1c8a4c") + mon(316, 66, 1.36, 4, "#17804a", "#46a852"));
}
{
  // The far edge of the forest: two rows of treetops, nearly the colour of the dark behind them.
  const row = (top, base, wide, fill, light) => {
    let o = "";
    for (let x = -40; x < 1440; x += wide * between(0.55, 0.8)) {
      const r = wide * between(0.42, 0.62), y = top + between(-34, 34);
      const crown = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2, d = r * between(0.84, 1.12); return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.86]; });
      o += `<path d="M${P(x)} ${P(y)}V520" stroke="${fill}" stroke-width="${P(wide * 0.09)}"/>` + sheet(blob(crown, fill) + `<g transform="translate(${P(x - r * 0.18)} ${P(y - r * 0.24)}) scale(.62)">${blob(crown.map(([a, b]) => [a - x, b - y]), light)}</g>`, 2);
    }
    return o + `<path fill="${fill}" d="M-20 ${base}Q350 ${base - 40} 700 ${base}T1420 ${base - 10}V540H-20Z"/>`;
  };
  add("rimba", 1400, 520, row(120, 330, 170, "#0c4833", "#0e5239") + row(250, 400, 130, "#0f5a3c", "#126744"));
}
{
  // The bamboo gate. Its boards are the letters, which the page hangs on it.
  const pole = (x1, y1, x2, y2, w, c = ["#d9a441", "#f0c766", "#a87424"]) => {
    const len = Math.hypot(x2 - x1, y2 - y1), a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
    let k = "";
    for (let i = 1; i < len / 74; i++) k += `<path d="M${i * 74} ${-w / 2 - 2}V${w / 2 + 2}" stroke="${c[2]}" stroke-width="5"/><path d="M${i * 74 + 6} ${-w / 2}V${w / 2}" stroke="#ffe3a0" stroke-width="2.4"/>`;
    return sheet(`<g transform="translate(${x1} ${y1}) rotate(${P(a)})"><rect x="0" y="${-w / 2}" width="${P(len)}" height="${w}" rx="3" fill="${c[0]}"/><rect x="0" y="${-w / 2}" width="${P(len)}" height="${P(w * 0.38)}" rx="3" fill="${c[1]}"/>${k}</g>`, 4);
  };
  const tie = (x, y) => sheet(`<rect x="${x - 19}" y="${y - 14}" width="38" height="28" rx="4" fill="#4a2d17"/><path d="M${x - 19} ${y - 5}h38M${x - 19} ${y + 4}h38" stroke="#7d532d" stroke-width="3"/>`, 2);
  // The same gate for a phone: narrower, on longer posts.
  add("gapura-tinggi", 800, 1320, pole(70, 1320, 70, 190, 34) + pole(122, 1320, 122, 230, 28) + pole(730, 1320, 730, 190, 34) + pole(678, 1320, 678, 230, 28) + pole(16, 300, 784, 300, 30) + pole(36, 344, 430, 28, 32) + pole(764, 344, 370, 28, 32) + pole(400, 300, 400, 60, 20) + tie(70, 300) + tie(730, 300) + tie(122, 300) + tie(678, 300) + tie(400, 58));
  add("gapura", 1200, 900, pole(96, 900, 96, 250, 34) + pole(150, 900, 150, 290, 28) + pole(1104, 900, 1104, 250, 34) + pole(1050, 900, 1050, 290, 28) + pole(30, 372, 1170, 372, 30) + pole(60, 420, 640, 30, 32) + pole(1140, 420, 560, 30, 32) + pole(330, 372, 330, 236, 20) + pole(870, 372, 870, 236, 20) + pole(600, 372, 600, 66, 20) + tie(96, 372) + tie(1104, 372) + tie(150, 372) + tie(1050, 372) + tie(600, 62) + tie(330, 242) + tie(870, 242));
}
{
  // Two cliffs that tile from top to bottom.
  const cliff = (name, sd) => {
    seed = sd;
    const H = 1400, W = 560;
    const edge = (base, amp, step) => {
      const a = [];
      for (let y = 0; y < H; y += step) a.push([base + between(-amp, amp), y]);
      return a;
    };
    const line = (e, step) => {
      let d = `M0 0L${P(e[0][0])} 0`;
      e.forEach(([x, y], i) => { const nx = e[(i + 1) % e.length][0]; d += `L${P(x)} ${P(y + step * 0.72)}L${P(nx)} ${P(Math.min(H, y + step))}`; });
      return d + `L0 ${H}Z`;
    };
    const wrap = (inner) => inner + `<g transform="translate(0 ${H})">${inner}</g><g transform="translate(0 ${-H})">${inner}</g>`;
    let o = "";
    for (const [b, amp, st, c] of [[430, 34, 100, "#0b3d33"], [352, 36, 140, "#0f4d3a"], [262, 40, 175, "#14603f"], [160, 34, 140, "#1a7446"]]) {
      const e = edge(b, amp, st);
      let ledge = "";
      e.forEach(([x, y], i) => { if (i % 2) for (let k = 0; k < 5; k++) ledge += leaf(x - 10 - k * 9, y + st * 0.74, between(34, 62), between(8, 13), between(20, 115), "#2f8f47", rnd() < 0.4 ? "#9bd04a" : "#4fae4c"); });
      o += sheet(`<path fill="${c}" d="${line(e, st)}"/>`, 7) + sheet(wrap(ledge), 3);
    }
    add(name, W, H, `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" overflow="hidden">${o}</svg>`);
  };
  cliff("tebing", 31);
}
{
  // Falling water: strips of paper that tile from top to bottom.
  const strip = (name, w, base, cuts, sd) => {
    seed = sd;
    const H = 900;
    let edge = `M${P(w * 0.08)} 0`;
    const n = 9;
    for (let i = 0; i < n; i++) edge += `q${P(-w * 0.1)} ${H / n / 2} 0 ${H / n}`;
    edge += `L${P(w * 0.92)} ${H}`;
    for (let i = 0; i < n; i++) edge += `q${P(w * 0.1)} ${-H / n / 2} 0 ${-H / n}`;
    let c = "";
    for (let i = 0; i < 9; i++) {
      const x = between(w * 0.16, w * 0.84), y = between(0, H), l = between(90, 260), t = between(5, w * 0.075);
      const one = (dy) => `<rect x="${P(x)}" y="${P(y + dy)}" width="${P(t)}" height="${P(l)}" rx="${P(t / 2)}" fill="${cuts[i % cuts.length]}"/>`;
      c += one(0) + one(-H);
    }
    add(name, w, H, `<svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" overflow="hidden"><path fill="${base}" d="${edge}Z"/>${c}</svg>`);
  };
  strip("air-1", 260, "#eafaf6", ["#bfeae6", "#8bd8da", "#ffffff"], 3);
  strip("air-2", 200, "#9fe0e0", ["#d8f5f1", "#5cc3cb", "#ffffff"], 9);
  strip("air-3", 170, "#3fb3bf", ["#9fe0e0", "#2a97a8", "#d8f5f1"], 14);
}
{
  const wave = (name, fill, crest, h) => {
    let d = "M0 60", c = "M0 60";
    for (let i = 0; i < 12; i++) { const s = "q50 -56 100 0"; d += s; c += s; }
    add(name, 1200, h, sheet(`<path fill="${fill}" d="${d}V${h}H0Z"/>`, 0) + `<path d="${c}" fill="none" stroke="${crest}" stroke-width="13"/><path d="${c}" transform="translate(0 30)" fill="none" stroke="${crest}" stroke-opacity=".3" stroke-width="6"/>`);
  };
  wave("ombak-1", "#0f8f9d", "#bff0ea", 110);
  wave("ombak-2", "#14a9ad", "#eafaf6", 110);
}
{
  // The crown of water that stands up where the wheel goes in.
  const drop = (x, y, l, w, a, c) => `<g transform="translate(${x} ${y}) rotate(${a})"><path fill="${c}" d="M${-w} 0C${-w} ${-l * 0.5} ${-w * 0.2} ${-l * 0.72} 0 ${-l}C${w * 0.2} ${-l * 0.72} ${w} ${-l * 0.5} ${w} 0Z"/></g>`;
  let b = "", f = "";
  for (let i = -4; i <= 4; i++) b += drop(400 + i * 62, 470, 330 - Math.abs(i) * 34, 52, i * 14, "#7fd6d8");
  for (let i = -3; i <= 3; i++) f += drop(400 + i * 74, 480, 260 - Math.abs(i) * 28, 58, i * 17, "#eafaf6");
  let dots = "";
  for (const [x, y, r] of [[120, 160, 20], [210, 70, 14], [590, 60, 18], [690, 170, 22], [60, 280, 12], [752, 290, 13], [400, 36, 16]]) dots += `<circle cx="${x}" cy="${y}" r="${r}" fill="#eafaf6"/>`;
  add("cipratan", 800, 500, sheet(b, 4) + sheet(f, 5) + sheet(dots, 3));
}

// --- Wonosobo -----------------------------------------------------------------------------------------------------
{
  // Two volcanoes over terraced fields, with mist between the sheets.
  const cone = (x, w, h, base, fill, light, snow /* the crater */) => {
    const top = base - h, r = w * 0.055;
    const d = `M${P(x - w / 2)} ${base}Q${P(x - w * 0.17)} ${P(base - h * 0.42)} ${P(x - r)} ${P(top + 8)}Q${P(x - r * 0.4)} ${P(top + 20)} ${x} ${P(top + 10)}Q${P(x + r * 0.5)} ${P(top)} ${P(x + r)} ${P(top + 6)}Q${P(x + w * 0.17)} ${P(base - h * 0.42)} ${P(x + w / 2)} ${base}Z`;
    let ribs = "";
    for (let i = -3; i <= 3; i++) ribs += `<path d="M${P(x + i * r * 0.3)} ${P(top + 26)}Q${P(x + i * w * 0.045)} ${P(base - h * 0.5)} ${P(x + i * w * 0.13)} ${base}" fill="none" stroke="${light}" stroke-width="7" stroke-linecap="round" stroke-opacity=".55"/>`;
    return sheet(`<path fill="${fill}" d="${d}"/>${ribs}<path fill="${snow}" fill-opacity=".9" d="M${P(x - r)} ${P(top + 8)}Q${P(x - r * 0.4)} ${P(top + 20)} ${x} ${P(top + 10)}Q${P(x + r * 0.5)} ${P(top)} ${P(x + r)} ${P(top + 6)}Q${P(x + r * 0.4)} ${P(top + 30)} ${x} ${P(top + 28)}Q${P(x - r * 0.6)} ${P(top + 30)} ${P(x - r)} ${P(top + 8)}Z"/>`, 6);
  };
  const mist = (y, x, w) => sheet(`<rect x="${x}" y="${y}" width="${w}" height="30" rx="15" fill="#f4fbff"/><rect x="${x + w * 0.2}" y="${y + 22}" width="${w * 0.72}" height="24" rx="12" fill="#f4fbff"/>`, 3);
  // The fields run on from left to right along the whole page.
  let fields = "";
  const cols = ["#3e9c56", "#6cbc4f", "#2f8650", "#a9d45a"];
  for (let r = 0; r < 4; r++) {
    let d = `M0 ${26 + r * 30}`;
    for (let i = 0; i < 6; i++) d += `q100 ${(i + r) % 2 ? 26 : -26} 200 0`;
    fields += sheet(`<path fill="${cols[r]}" d="${d}V150H0Z"/>`, 3);
  }
  add("sawah", 1200, 150, fields);
  add("gunung", 1200, 520, cone(800, 760, 440, 520, "#6b93c9", "#8fb4de", "#3b5f99") + mist(300, 560, 300) + cone(370, 720, 470, 520, "#3f69a8", "#6189c2", "#27457a") + mist(350, 60, 250) + mist(392, 700, 340));
}
{
  // The parasol over a market stall.
  let top = "", val = "";
  const n = 8, cols = ["#ff5a36", "#fff3dc"];
  for (let i = 0; i < n; i++) {
    const a = 20 + (i * 480) / n, b = 20 + ((i + 1) * 480) / n;
    const q = (x) => 260 + (x - 260) * 0.62;
    top += `<path fill="${cols[i % 2]}" d="M260 16Q${P(q(a))} 70 ${P(a)} 190H${P(b)}Q${P(q(b))} 70 260 16Z"/>`;
    val += `<path fill="${cols[i % 2]}" d="M${P(a)} 184H${P(b)}V206A30 26 0 0 1 ${P(a)} 206Z"/>`;
  }
  add("parasol", 520, 720, sheet(`<rect x="250" y="120" width="20" height="600" fill="#c98a3a"/><rect x="250" y="120" width="7" height="600" fill="#e6b061"/>`, 4) + sheet(top, 5) + sheet(val, 4) + sheet(`<circle cx="260" cy="16" r="12" fill="#c98a3a"/>`, 2));
}
// --- Purwokerto: a warung ---------------------------------------------------------------------------------------------
{
  // The big tin of krupuk with its glass front.
  let chips = "";
  seed = 77;
  for (let i = 0; i < 26; i++) {
    const x = between(96, 264), y = between(170, 372), r = between(24, 34);
    chips += sheet(`<circle cx="${P(x)}" cy="${P(y)}" r="${P(r)}" fill="${rnd() < 0.5 ? "#fff3dc" : "#ffe0a3"}"/><path d="M${P(x - r * 0.55)} ${P(y)}q${P(r * 0.3)} ${P(-r * 0.6)} ${P(r * 0.6)} 0t${P(r * 0.55)} 0M${P(x - r * 0.4)} ${P(y + r * 0.42)}q${P(r * 0.4)} ${P(-r * 0.4)} ${P(r * 0.8)} 0" fill="none" stroke="#e8b85c" stroke-width="4"/>`, 1.5);
  }
  add("kaleng", 360, 480,
    sheet(`<rect x="110" y="8" width="140" height="44" rx="10" fill="#1b62c9"/>`, 3) + sheet(`<rect x="36" y="38" width="288" height="50" rx="12" fill="#2f7fe6"/>`, 4)
    + sheet(`<rect x="20" y="76" width="320" height="396" rx="14" fill="#1b62c9"/>`, 4) + `<rect x="62" y="136" width="236" height="262" rx="10" fill="#0d3f8c"/><clipPath id="glass"><rect x="62" y="136" width="236" height="262" rx="10"/></clipPath><g clip-path="url(#glass)">${chips}</g>`
    + `<path d="M84 150L120 150L84 226Z" fill="#fff" opacity=".45"/><rect x="62" y="136" width="236" height="262" rx="10" fill="none" stroke="#ffd045" stroke-width="9"/><text x="180" y="116" text-anchor="middle" font-family="Bowlby One" font-size="30" fill="#ffd045">KRUPUK</text><rect x="20" y="420" width="320" height="16" fill="#ffd045"/>`);
}
{
  const bottle = (x, body, cap, label, word) => sheet(`<path fill="${body}" d="M${x} 330V150Q${x} 112 ${x + 26} 92V44H${x + 54}V92Q${x + 80} 112 ${x + 80} 150V330Z"/><path fill="#fff" opacity=".22" d="M${x + 10} 320V152Q${x + 10} 124 ${x + 30} 100V320Z"/>`, 4) + sheet(`<rect x="${x + 20}" y="14" width="40" height="38" rx="6" fill="${cap}"/>`, 2) + sheet(`<rect x="${x - 2}" y="186" width="84" height="84" fill="${label}"/>`, 2) + `<text x="${x + 40}" y="236" text-anchor="middle" font-family="Bowlby One" font-size="${word.length > 5 ? 16 : 19}" fill="${body}">${word}</text>`;
  add("botol", 220, 340, bottle(16, "#3b1d14", "#c21f30", "#ffd045", "KECAP") + bottle(118, "#c8321f", "#1c7a45", "#fff3dc", "SAMBAL"));
}
{
  // Steam: three ribbons of thin paper.
  const curl = (x, y, s, o) => `<path d="M${x} ${y}c${-60 * s} ${-70 * s} ${70 * s} ${-110 * s} ${10 * s} ${-190 * s}s${50 * s} ${-120 * s} ${-14 * s} ${-190 * s}" fill="none" stroke="#fffdf2" stroke-opacity="${o}" stroke-width="${26 * s}" stroke-linecap="round"/>`;
  add("uap", 320, 460, curl(74, 430, 0.8, 0.9) + curl(238, 420, 0.74, 0.9) + curl(156, 446, 1.04, 1));
}
// --- Tasikmalaya: payung geulis, the painted paper umbrella, seen from above --------------------------------------------
{
  const n = 16, R = 480, c = 500;
  const at = (a, r) => [c + Math.cos(a) * r, c + Math.sin(a) * r];
  const T = Math.PI * 2;
  let fan = "", ribs = "", trim = "", flowers = "", dots = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * T, b = ((i + 1) / n) * T, m = (a + b) / 2;
    const [ax, ay] = at(a, R), [bx, by] = at(b, R), [mx, my] = at(m, R * 0.955);
    fan += `<path fill="${i % 2 ? "#ffc21a" : "#ff9d2e"}" d="M${c} ${c}L${P(ax)} ${P(ay)}Q${P(mx)} ${P(my)} ${P(bx)} ${P(by)}Z"/>`;
    const [cx, cy] = at(a, R * 0.86), [dx, dy] = at(b, R * 0.86), [ex, ey] = at(m, R * 0.82);
    trim += `<path fill="none" stroke="#c21f4d" stroke-width="15" d="M${P(cx)} ${P(cy)}Q${P(ex)} ${P(ey)} ${P(dx)} ${P(dy)}"/>`;
    const [fx, fy] = at(m, R * 0.62), deg = (m * 180) / Math.PI;
    if (i % 2 === 0) {
      let pet = "";
      for (let k = 0; k < 6; k++) pet += `<ellipse cx="0" cy="-26" rx="15" ry="26" transform="rotate(${k * 60})" fill="${k % 2 ? "#fff3dc" : "#ffffff"}"/>`;
      flowers += `<g transform="translate(${P(fx)} ${P(fy)}) rotate(${P(deg)})">` + sheet(leaf(-20, 30, 62, 15, 120, "#1c7a45", "#46a356") + leaf(-20, -30, 62, 15, -120, "#1c7a45", "#46a356"), 1.5) + sheet(`${pet}<circle r="13" fill="#c21f4d"/>`, 2) + `</g>`;
    } else {
      const [gx, gy] = at(m, R * 0.58);
      flowers += sheet(`<circle cx="${P(gx)}" cy="${P(gy)}" r="17" fill="#c21f4d"/><circle cx="${P(gx)}" cy="${P(gy)}" r="7" fill="#ffd9a0"/>`, 1.5);
    }
    ribs += `<path d="M${c} ${c}L${P(ax)} ${P(ay)}" stroke="#8a4a1a" stroke-opacity=".55" stroke-width="5"/>`;
    dots += `<circle cx="${P(ax)}" cy="${P(ay)}" r="10" fill="#8a2a1a"/>`;
  }
  add("payung", 1000, 1000, sheet(fan, 8) + ribs + sheet(trim, 1) + flowers + sheet(`<circle cx="${c}" cy="${c}" r="${R * 0.27}" fill="#c21f4d"/>`, 3) + sheet(`<circle cx="${c}" cy="${c}" r="${R * 0.2}" fill="#fff3dc"/>`, 2) + dots);
}
// --- Bandung ------------------------------------------------------------------------------------------------------
{
  // The backs of the conference chairs. This one repeats from left to right.
  add("kursi", 240, 260, sheet(`<path fill="#0b0f3d" d="M96 150H144V262H96Z"/>`, 3) + sheet(`<path fill="#141a5c" d="M28 262V64Q28 14 78 14H162Q212 14 212 64V262Z"/><path fill="#1d2578" d="M46 262V72Q46 34 84 34H156Q194 34 194 72V262Z"/>`, 5) + `<path d="M64 96H176" stroke="#2c37a8" stroke-width="6" stroke-linecap="round" stroke-dasharray="2 14"/>`);
}

// --- Save ---------------------------------------------------------------------------------------------------------
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const names = Object.keys(props).filter((n) => !only.length || only.includes(n));
const grain = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .55 -.2"/><feComposite in2="SourceAlpha" operator="in" result="n"/><feBlend in="SourceGraphic" in2="n" mode="soft-light" result="b"/><feComposite in="b" in2="SourceAlpha" operator="in"/></filter>`;
const PAD = 14;
const flush = new Set(["tebing", "air-1", "air-2", "air-3", "ombak-1", "ombak-2", "kursi", "sawah"]); // these repeat, so they keep their exact size
const bare = new Set(["ombak-1", "ombak-2", "kursi", "uap", "sawah", "rimba"]); // these have no grain
const bowlby = new URL("../../node_modules/@fontsource/bowlby-one/files/bowlby-one-latin-400-normal.woff2", import.meta.url).href;
const html = `<style>@font-face{font-family:"Bowlby One";src:url(${bowlby})}</style><body style="margin:0;background:transparent">${names.map((n) => { const p = props[n], q = flush.has(n) ? 0 : PAD; return `<div id="${n}" style="width:${p.w + q * 2}px;height:${p.h + q * 2}px;overflow:hidden"><svg xmlns="http://www.w3.org/2000/svg" width="${p.w + q * 2}" height="${p.h + q * 2}" viewBox="${-q} ${-q} ${p.w + q * 2} ${p.h + q * 2}"><defs>${grain}</defs><g${bare.has(n) ? "" : ' filter="url(#grain)"'}>${p.inner}</g></svg></div>`; }).join("")}</body>`;
const dir = mkdtempSync(join(tmpdir(), "roda-"));
writeFileSync(join(dir, "p.html"), html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 1000 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(dir, "p.html")).href);
await page.evaluate(() => document.fonts.ready);
for (const n of names) await page.locator(`#${n}`).screenshot({ path: join(dir, `${n}.png`), omitBackground: true });
await browser.close();
const py = `import sys,glob,os\nfrom PIL import Image\nfor f in glob.glob(sys.argv[1]+'/*.png'):\n    Image.open(f).save(os.path.join(sys.argv[2],os.path.basename(f)[:-4]+'.webp'),quality=84,method=6)`;
execFileSync("python3", ["-c", py, dir, OUT]);
console.log(names.length, "props in", OUT);
