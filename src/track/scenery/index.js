// src/track/scenery/index.js
// Themed trackside scenery. Each theme module composes shared helpers;
// unknown theme names get an empty (but valid) scenery group.
import { createSceneryContext } from "./helpers.js";
import { parkland } from "./parkland.js";
import { countryside } from "./countryside.js";
import { riviera } from "./riviera.js";
import { funfair } from "./funfair.js";
import { ardennes } from "./ardennes.js";
import { desert } from "./desert.js";
import { nightcity } from "./nightcity.js";
import { hillside } from "./hillside.js";

const THEMES = { parkland, countryside, riviera, funfair, ardennes, desert, nightcity, hillside };

export function addScenery(layout, trackData, terrain, quality = "high") {
  const ctx = createSceneryContext(layout, trackData, terrain);
  ctx.quality = quality;
  ctx.qualityGroups = [];
  (layout.detailScenery ?? THEMES[layout.theme.name])?.(ctx);
  const setQuality = value => {
    ctx.quality = value;
    for (const group of ctx.qualityGroups) group.visible = value === "high";
  };
  setQuality(quality);
  return {
    group: ctx.group,
    ready: ctx.ready ?? Promise.resolve(),
    setQuality,
    dispose() { ctx.disposed = true; },
    update(dt) {
      for (const u of ctx.updaters) u(dt);
    },
  };
}
