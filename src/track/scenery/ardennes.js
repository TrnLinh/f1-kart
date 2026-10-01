// src/track/scenery/ardennes.js — Spa: dark conifer forest pressing in on
// the track, overcast light baked into the layout's sky/fog colors.
import { addClouds, scatterTrees, grandstand } from "./helpers.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { addSpaForest, addSpaClouds } from "./spa-forest.js";

function mappedLandmarks(ctx) {
  ctx.ready = new GLTFLoader().loadAsync(new URL("../data/spa-landmarks-detail-v2.glb", import.meta.url).href)
    .then(({ scene }) => {
      scene.name = "Spa — mapped landmark buildings";
      scene.userData.spaLandmarks = true;
      scene.traverse((object) => {
        if (!object.isMesh) return;
        if (ctx.disposed) {
          object.geometry.dispose();
          for (const material of Array.isArray(object.material) ? object.material : [object.material])
            material.dispose();
        } else {
          object.castShadow = true;
          object.receiveShadow = true;
          if (object.name.includes("glazing")) {
            object.material.polygonOffset = true;
            object.material.polygonOffsetFactor = -2;
            object.material.polygonOffsetUnits = -2;
          }
        }
      });
      if (!ctx.disposed) ctx.group.add(scene);
    }).catch((error) => console.error("Spa landmark asset could not be loaded", error));
}

export function ardennes(ctx) {
  if (ctx.layout.geography) {
    addSpaClouds(ctx);
    addSpaForest(ctx);
    mappedLandmarks(ctx);
    return;
  }
  addClouds(ctx, { count: 18, opacity: 0.96 });
  scatterTrees(ctx, 850, 4, 130, [0x2c5f33, 0x35703a, 0x28552e, 0x3f7d42]);
  grandstand(ctx, Math.floor(ctx.n * 0.02), 1); // La Source
  grandstand(ctx, Math.floor(ctx.n * 0.4), -1);
}
