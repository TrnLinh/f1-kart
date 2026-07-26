// src/track/scenery/parkland.js — Monza: royal park
import { addClouds, scatterTrees, grandstand } from "./helpers.js";

export function parkland(ctx) {
  addClouds(ctx);
  scatterTrees(ctx, 600, 6, 90, [0x3f8f3d, 0x4da24a, 0x2f7a34, 0x5cb054]);
  grandstand(ctx, 4, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.02), 1);
  grandstand(ctx, Math.floor(ctx.n * 0.55), 1);
}
