// src/track/scenery/riviera.js — Monaco: pastel blocks crowding the streets
import { addClouds, scatterTrees, scatterBuildings } from "./helpers.js";

export function riviera(ctx) {
  addClouds(ctx);
  scatterBuildings(ctx, {
    count: 420,
    palette: [0xf2e3c9, 0xe8c9b8, 0xf5d9a8, 0xd9c5e0, 0xf0e6d6, 0xe5b7a5, 0xcfd8e8],
    hMin: 8,
    hMax: 30,
  });
  scatterTrees(ctx, 60, 5, 40, [0x4e9c56, 0x5fae62]);
}
