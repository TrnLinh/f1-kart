// src/track/scenery/countryside.js — Silverstone: open green, big stands
import { addClouds, scatterTrees, grandstand } from "./helpers.js";

export function countryside(ctx) {
  addClouds(ctx);
  scatterTrees(ctx, 150, 14, 160, [0x4a9448, 0x63a75b, 0x3d8340]);
  grandstand(ctx, 6, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.18), 1);
  grandstand(ctx, Math.floor(ctx.n * 0.5), -1);
  grandstand(ctx, Math.floor(ctx.n * 0.75), 1);
}
