// src/track/scenery/index.js
// Themed trackside scenery. Each theme module composes shared helpers;
// unknown theme names get an empty (but valid) scenery group.
import { createSceneryContext } from "./helpers.js";
import { addPitApron } from "../grid.js";
import { parkland } from "./parkland.js";
import { countryside } from "./countryside.js";
import { riviera } from "./riviera.js";
import { funfair } from "./funfair.js";
import { ardennes } from "./ardennes.js";
import { desert } from "./desert.js";
import { nightcity } from "./nightcity.js";
import { hillside } from "./hillside.js";
import { addParkBanks, addWoodland } from "./park-environments.js";
import { addGrandPrixEnvironments } from "./grand-prix-environments.js";
import { addStreetEnvironments } from "./street-environments.js";
import { addDesertEnvironments } from "./desert-environments.js";
import { addEdgePaint } from "./edge-paint.js";
import { grandstandCrowds } from "./gp-env-raceday.js";

const THEMES = { parkland, countryside, riviera, funfair, ardennes, desert, nightcity, hillside };

export function addScenery(layout, trackData, terrain, quality = "high") {
  addPitApron(trackData, terrain);
  const ctx = createSceneryContext(layout, trackData, terrain);
  ctx.quality = quality;
  ctx.qualityGroups = [];
  ctx.assets = [];
  ctx.crowd = grandstandCrowds(ctx, ctx.group);
  ctx.seatRow = (stand,length,z,y,rotation = 0) => {
    const p = { ...stand.position, angle:stand.rotation.y+rotation };
    const sections = Math.ceil(length/20);
    for (let i=0;i<sections;i++) {
      const x = length*(i/sections-.5);
      ctx.crowd.row(p,x+.8,x+length/sections-.8,z,y);
    }
  };
  addEdgePaint(ctx);
  addParkBanks(ctx);
  (layout.detailScenery ?? THEMES[layout.theme.name])?.(ctx);
  ctx.crowd.finish();
  addWoodland(ctx);
  addGrandPrixEnvironments(ctx);
  addStreetEnvironments(ctx);
  addDesertEnvironments(ctx);
  const setQuality = value => {
    ctx.quality = value;
    for (const group of ctx.qualityGroups) group.visible = value === "high";
  };
  setQuality(quality);
  return {
    group: ctx.group,
    ready: Promise.all([ctx.ready, ...ctx.assets]),
    setQuality,
    dispose() { ctx.disposed = true; },
    update(dt) {
      for (const u of ctx.updaters) u(dt);
    },
  };
}
