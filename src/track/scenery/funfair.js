// src/track/scenery/funfair.js — Suzuka: trees + the iconic Ferris wheel
import { addClouds, scatterTrees, grandstand, ferrisWheel } from "./helpers.js";

export function funfair(ctx) {
  addClouds(ctx);
  scatterTrees(ctx, 260, 8, 110, [0x468c49, 0x57a251, 0x3a7d40]);
  grandstand(ctx, 5, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.45), 1);
  ferrisWheel(ctx);
}
