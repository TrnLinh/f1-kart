// src/track/scenery/desert.js — Bahrain: sand, palms near the track oasis-
// style, dune mounds on the horizon, big main grandstand.
import * as THREE from "three";
import { addClouds, scatterPalms, grandstand } from "./helpers.js";

export function desert(ctx) {
  addClouds(ctx, { count: 6, opacity: 0.5 });
  scatterPalms(ctx, 130, 10, 90);
  grandstand(ctx, 4, -1);
  grandstand(ctx, Math.floor(ctx.n * 0.5), 1);

  // Dune mounds: big flattened spheres in the middle distance
  const duneMat = new THREE.MeshLambertMaterial({ color: 0xcdb376 });
  let placedDunes = 0;
  for (let attempt = 0; attempt < 400 && placedDunes < 12; attempt++) {
    const s = ctx.samples[Math.floor(ctx.rand() * ctx.n)];
    const side = ctx.rand() < 0.5 ? -1 : 1;
    const off = s.bound + 120 + ctx.rand() * 260;
    const x = s.pos.x + s.normal.x * off * side;
    const z = s.pos.z + s.normal.z * off * side;
    if (!ctx.isClear(x, z, 60)) continue;
    const r = 40 + ctx.rand() * 60;
    const dune = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), duneMat);
    dune.scale.y = 0.12 + ctx.rand() * 0.08;
    dune.position.set(x, ctx.groundAt(x, z), z);
    ctx.group.add(dune);
    placedDunes++;
  }
}
