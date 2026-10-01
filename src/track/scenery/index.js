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

export function addScenery(layout, trackData, terrain) {
  const ctx = createSceneryContext(layout, trackData, terrain);
  THEMES[layout.theme.name]?.(ctx);
  return {
    group: ctx.group,
    ready: ctx.ready ?? Promise.resolve(),
    dispose() { ctx.disposed = true; },
    update(dt) {
      for (const u of ctx.updaters) u(dt);
    },
  };
}
