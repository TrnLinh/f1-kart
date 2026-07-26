// src/track/scenery/nightcity.js — Singapore: a night race. Dark sky comes
// from the layout colors + theme.light; the city glows via emissive window
// textures. The Ferris wheel doubles as the Singapore Flyer. No clouds.
import * as THREE from "three";
import { scatterBuildings, ferrisWheel } from "./helpers.js";

function windowsMaterial(rand) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 64;
  const g = canvas.getContext("2d");
  g.fillStyle = "#10131c";
  g.fillRect(0, 0, 32, 64);
  for (let y = 2; y < 62; y += 4) {
    for (let x = 2; x < 30; x += 4) {
      if (rand() < 0.4) {
        g.fillStyle = rand() < 0.8 ? "#ffd98a" : "#9fb6ff";
        g.fillRect(x, y, 2, 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  return new THREE.MeshLambertMaterial({
    map: tex,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.75,
  });
}

export function nightcity(ctx) {
  scatterBuildings(ctx, {
    count: 320,
    material: windowsMaterial(ctx.rand),
    hMin: 18,
    hMax: 60,
    wMin: 10,
    wMax: 24,
    offExtra: 8,
    offSpread: 90,
  });
  ferrisWheel(ctx, { rimColor: 0xdfe6f0, gondolaColor: 0x6fe0e8 });

  // Moon, fixed high above the track
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(22, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xf5f0dc, fog: false })
  );
  const s = ctx.samples[0];
  moon.position.set(s.pos.x + 400, 330, s.pos.z - 500);
  ctx.group.add(moon);
}
