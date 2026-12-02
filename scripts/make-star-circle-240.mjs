#!/usr/bin/env node
// Builds /workspace/star-circle-240.svg — the equal-area (240) star + circle
// figure with every coordinate kept to four decimal places as specified.
//
// The coordinate table below is the authoritative spec (clockwise from the
// top tip). The script additionally drives the repository's own d3-shape
// symbol geometry (src/symbol/star.js, src/symbol/circle.js) at size = 240
// through a recording context and asserts that its full-precision output
// rounds to exactly the same four-decimal coordinates.

import {writeFileSync} from "node:fs";
import {dirname, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import star from "../src/symbol/star.js";
import circle from "../src/symbol/circle.js";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const OUT_SVG = resolve(root, "star-circle-240.svg");
const SIZE = 240;

// --- Authoritative four-decimal vertex table (clockwise from top tip) ---
const points = [
  ["0.0000", "-14.6217"], // 0  T1 top tip
  ["3.2828", "-4.5184"],  // 1  V1 first concave
  ["13.9061", "-4.5184"], // 2  T2 right tip
  ["5.3117", "1.7259"],   // 3  V2
  ["8.5944", "11.8292"],  // 4  T3 lower-right tip
  ["0.0000", "5.5850"],   // 5  V3 bottom concave
  ["-8.5944", "11.8292"], // 6  T4 lower-left tip
  ["-5.3117", "1.7259"],  // 7  V4
  ["-13.9061", "-4.5184"],// 8  T5 left tip
  ["-3.2828", "-4.5184"], // 9  V5
];
const CIRCLE_R = "8.7404";
const HLINE_Y = "-4.5184";
const MARKER_X = "0.0000";
const MARKER_Y = "-8.7404";
const TIP_LABEL = "-14.6217";

const n = (s) => Number(s);
const fmt4 = (v) => {
  const s = v.toFixed(4);
  return s === "-0.0000" ? "0.0000" : s;
};

// --- Recording path context (same interface as d3-path) ---
class Recorder {
  constructor() { this.pts = []; this.r = null; }
  moveTo(x, y) { this.pts.push([x, y]); }
  lineTo(x, y) { this.pts.push([x, y]); }
  closePath() {}
  arc(_cx, _cy, r) { this.r = r; }
}

const starRec = new Recorder();
star.draw(starRec, SIZE);
const circleRec = new Recorder();
circle.draw(circleRec, SIZE);

// --- Cross-check: library geometry must round to the spec table ---
let mismatches = 0;
starRec.pts.forEach(([x, y], i) => {
  const got = [fmt4(x), fmt4(y)];
  const want = points[i];
  if (got[0] !== want[0] || got[1] !== want[1]) {
    mismatches++;
    console.log(`MISMATCH vertex ${i}: spec ${want.join(",")} vs d3 ${got.join(",")} (raw ${x},${y})`);
  }
});
const libCircleR = fmt4(circleRec.r);
if (libCircleR !== CIRCLE_R) {
  mismatches++;
  console.log(`MISMATCH circle r: spec ${CIRCLE_R} vs d3 ${libCircleR} (raw ${circleRec.r})`);
}
console.log(mismatches === 0
  ? `[check] d3-shape star/circle at size=${SIZE} reproduce all 11 four-decimal values exactly.`
  : `[check] FAILED with ${mismatches} mismatch(es).`);

// --- Geometry report on the four-decimal artwork values ---
const P = points.map(([x, y]) => [n(x), n(y)]);
const shoelace = (pts) =>
  Math.abs(pts.reduce((acc, [x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    return acc + x * y2 - x2 * y;
  }, 0)) / 2;

console.log("\nvertex              radius    angle(deg, y-down)");
P.forEach(([x, y], i) => {
  const r = Math.hypot(x, y);
  const a = (Math.atan2(y, x) * 180) / Math.PI;
  console.log(
    `${String(i).padStart(2)} ${points[i].join(",").padEnd(18)} ` +
    `${r.toFixed(4).padStart(9)}  ${a.toFixed(2).padStart(8)}`
  );
});

const starArea4 = shoelace(P);
const starAreaLib = shoelace(starRec.pts);
const circleArea4 = Math.PI * n(CIRCLE_R) ** 2;
const circleAreaLib = Math.PI * circleRec.r ** 2;
console.log(`\narea star  (4-dp table)      = ${starArea4.toFixed(6)}`);
console.log(`area star  (d3 full precision)= ${starAreaLib.toFixed(6)}`);
console.log(`area circle (r=${CIRCLE_R})        = ${circleArea4.toFixed(6)}`);
console.log(`area circle (d3 r full)       = ${circleAreaLib.toFixed(6)}`);

const Rtip = n("14.6217"), Rval = n("5.5850"), Rc = n(CIRCLE_R);
console.log("\nkey differences (as specified):");
console.log(`tip radius - circle radius      = ${(Rtip - Rc).toFixed(4)} (spec 5.8813)`);
console.log(`circle radius - valley radius   = ${(Rc - Rval).toFixed(4)} (spec 3.1554)`);
console.log(`right tip x - circle right      = ${(n("13.9061") - Rc).toFixed(4)} (spec 5.1657)`);
console.log(`tip span - circle diameter      = ${(2 * n("13.9061") - 2 * Rc).toFixed(4)} (spec 10.3314)`);
console.log(`lower tip y - circle bottom     = ${(n("11.8292") - Rc).toFixed(4)} (spec 3.0888)`);
const circleHalfAtHL = Math.sqrt(Rc ** 2 - n(HLINE_Y) ** 2);
console.log(`circle half-width at y=${HLINE_Y} = ${circleHalfAtHL.toFixed(4)} (must stay < 13.9061)`);

if (mismatches !== 0) process.exit(1);

// --- Layout: coordinate units -> SVG pixels ---
const S = 14;                 // px per coordinate unit
const W = 520, H = 470;
const OX = W / 2;             // origin (0,0) screen x
const yMin = Math.min(...P.map(([, y]) => y));
const yMax = Math.max(...P.map(([, y]) => y));
const OY = (H - S * (yMin + yMax)) / 2; // vertically center the star bbox
const px = (x) => OX + S * x;
const py = (y) => OY + S * y;

const tipLabelX = px(0) + 18;
const tipLabelY = py(n("-14.6217"));
const oyStr = OY.toFixed(4).replace(/\.?0+$/, ""); // keep it clean
const d =
  points.map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x},${y}`).join(" ") +
  " Z";

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"
     font-family="Inter, 'Helvetica Neue', Arial, 'DejaVu Sans', 'Noto Sans', sans-serif"
     text-rendering="optimizeLegibility" shape-rendering="geometricPrecision">
  <rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>
  <g transform="translate(${OX},${oyStr}) scale(${S})">
    <!-- Stroke widths are expressed in coordinate units (px / ${S}), so they
         render at the intended pixel width in every SVG renderer. -->
    <!-- 1. equal-area circle: stroke only, center (0,0), r = 8.7404 -->
    <circle cx="0.0000" cy="0.0000" r="${CIRCLE_R}" fill="none"
            stroke="#16181d" stroke-width="${(1.8 / S).toFixed(4)}"/>
    <!-- 2. star seal: solid fill, ten four-decimal vertices, closed at top tip -->
    <path d="${d}"
          fill="#d23b2f" stroke="#9c2418" stroke-width="${(1.5 / S).toFixed(4)}"
          stroke-linejoin="miter" stroke-miterlimit="6"/>
    <!-- 3. thin marker line on y = -4.5184 through all four aligned corners -->
    <line x1="-13.9061" y1="${HLINE_Y}" x2="13.9061" y2="${HLINE_Y}"
          stroke="#1f2937" stroke-width="${(1.3 / S).toFixed(4)}"/>
    <!-- 4. hollow marker at the circle's top point (0.0000,-8.7404) -->
    <circle cx="${MARKER_X}" cy="${MARKER_Y}" r="0.42"
            fill="#ffffff" stroke="#16181d" stroke-width="${(1.7 / S).toFixed(4)}"/>
  </g>
  <!-- annotation beside the top tip -->
  <text x="${tipLabelX.toFixed(2)}" y="${tipLabelY.toFixed(2)}"
        font-size="19" font-weight="500" fill="#16181d"
        dominant-baseline="central">${TIP_LABEL}</text>
</svg>
`;

writeFileSync(OUT_SVG, svg, "utf8");
console.log(`\n[write] ${OUT_SVG}`);
console.log(`[layout] scale=${S} origin=(${OX},${oyStr}) label=(${tipLabelX.toFixed(2)},${tipLabelY.toFixed(2)})`);
console.log("[path d] " + d);
