// src/track/scenery/ardennes.js — Spa: dark conifer forest pressing in on
// the track, overcast light baked into the layout's sky/fog colors.
import { addClouds, scatterTrees, grandstand } from "./helpers.js";

export function ardennes(ctx) {
  addClouds(ctx, { count: 18, opacity: 0.96 });
  scatterTrees(ctx, 650, 4, 130, [0x2c5f33, 0x35703a, 0x28552e, 0x3f7d42]);
  grandstand(ctx, Math.floor(ctx.n * 0.02), 1); // La Source
  grandstand(ctx, Math.floor(ctx.n * 0.4), -1);
}
