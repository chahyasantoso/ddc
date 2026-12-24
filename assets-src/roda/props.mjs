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
  add("pisang", 620, 640, banana(300, 630, 540, -118, -52, "#0b5a3a", "#137a48") + banana(310, 630, 540, -62, 58, "#0b5a3a", "#137a48") + banana(300, 632, 500, -142, -30, "#137a48", "#3fa04a") + banana(320, 632, 490, -36, 34, "#137a48", "#3fa04a") + banana(308, 634, 560, -92, 14, "#1d8a4a", "#6cbb4a"));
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

// --- Save ---------------------------------------------------------------------------------------------------------
mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const names = Object.keys(props).filter((n) => !only.length || only.includes(n));
const grain = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .55 -.2"/><feComposite in2="SourceAlpha" operator="in" result="n"/><feBlend in="SourceGraphic" in2="n" mode="soft-light" result="b"/><feComposite in="b" in2="SourceAlpha" operator="in"/></filter>`;
const PAD = 14;
const flush = new Set(["tebing", "air-1", "air-2", "air-3", "ombak-1", "ombak-2"]);
const bare = new Set(["ombak-1", "ombak-2"]); // these run on into a plain colour of the page, so they have no grain // these repeat, so they keep their exact size
const html = `<body style="margin:0;background:transparent">${names.map((n) => { const p = props[n], q = flush.has(n) ? 0 : PAD; return `<div id="${n}" style="width:${p.w + q * 2}px;height:${p.h + q * 2}px;overflow:hidden"><svg xmlns="http://www.w3.org/2000/svg" width="${p.w + q * 2}" height="${p.h + q * 2}" viewBox="${-q} ${-q} ${p.w + q * 2} ${p.h + q * 2}"><defs>${grain}</defs><g${bare.has(n) ? "" : ' filter="url(#grain)"'}>${p.inner}</g></svg></div>`; }).join("")}</body>`;
const dir = mkdtempSync(join(tmpdir(), "roda-"));
writeFileSync(join(dir, "p.html"), html);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 1000 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(join(dir, "p.html")).href);
for (const n of names) await page.locator(`#${n}`).screenshot({ path: join(dir, `${n}.png`), omitBackground: true });
await browser.close();
const py = `import sys,glob,os\nfrom PIL import Image\nfor f in glob.glob(sys.argv[1]+'/*.png'):\n    Image.open(f).save(os.path.join(sys.argv[2],os.path.basename(f)[:-4]+'.webp'),quality=84,method=6)`;
execFileSync("python3", ["-c", py, dir, OUT]);
console.log(names.length, "props in", OUT);
