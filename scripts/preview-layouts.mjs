// Renders each layout's centerline to scratch/layout-<id>.svg for visual
// inspection: start dot (green), direction arrow, bridge section in orange.
import { writeFileSync } from "node:fs";
import { TRACKS } from "../src/track/layouts.js";

for (const track of TRACKS) {
  const pts = track.points;
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[2]);
  const pad = 40;
  const minX = Math.min(...xs) - pad;
  const maxX = Math.max(...xs) + pad;
  const minZ = Math.min(...zs) - pad;
  const maxZ = Math.max(...zs) + pad;
  const w = maxX - minX;
  const h = maxZ - minZ;
  const s = 800 / Math.max(w, h);

  const X = (x) => ((x - minX) * s).toFixed(1);
  const Z = (z) => ((z - minZ) * s).toFixed(1);

  let flat = "";
  let bridge = "";
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    const cmd = `${i === 0 ? "M" : "L"}${X(p[0])},${Z(p[2])} `;
    flat += cmd;
    if ((track.lift?.[i % pts.length] ?? 0) > 0.3)
      bridge += `${bridge === "" ? "M" : "L"}${X(p[0])},${Z(p[2])} `;
  }

  const p0 = pts[0];
  const p3 = pts[3];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(w * s).toFixed(0)}" height="${(h * s).toFixed(0)}" style="background:#123">
  <path d="${flat}Z" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>
  ${bridge ? `<path d="${bridge}" fill="none" stroke="#ff8c00" stroke-width="6"/>` : ""}
  <circle cx="${X(p0[0])}" cy="${Z(p0[2])}" r="8" fill="#3f6"/>
  <line x1="${X(p0[0])}" y1="${Z(p0[2])}" x2="${X(p3[0])}" y2="${Z(p3[2])}" stroke="#3f6" stroke-width="6"/>
  <text x="12" y="28" fill="#fff" font-size="24" font-family="sans-serif">${track.name} — ${track.id}</text>
</svg>`;
  writeFileSync(`scratch/layout-${track.id}.svg`, svg);
  console.log(`scratch/layout-${track.id}.svg`);
}
