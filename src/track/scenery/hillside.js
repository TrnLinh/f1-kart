// src/track/scenery/hillside.js — Interlagos: vivid green, colorful stacked
// houses climbing the skyline, amphitheater grandstands.
import { addClouds, scatterTrees, scatterBuildings, grandstand } from "./helpers.js";

export function hillside(ctx) {
  addClouds(ctx);
  scatterBuildings(ctx, {
    count: 260,
    palette: [0xe84d3d, 0xf2b431, 0x3fa5d8, 0x53b56a, 0xe77fb3, 0xf0e6d6],
    hMin: 5,
    hMax: 12,
    wMin: 6,
    wMax: 12,
    offExtra: 10,
    offSpread: 120,
  });
  scatterTrees(ctx, 200, 8, 100, [0x3e8f45, 0x54a34c, 0x2f7d3b]);
  grandstand(ctx, 3, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.3), 1);
  grandstand(ctx, Math.floor(ctx.n * 0.6), -1);
}
