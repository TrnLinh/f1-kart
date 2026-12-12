import * as THREE from "three";
import { lusailColours } from "./scenery/edge-paint.js";

const KERB = 1.4;
const COTA_RED = new THREE.Color(0xb63440), COTA_WHITE = new THREE.Color(0xd6d2c5);

// Estimated on the *built* metric splines, not official lap distances. See
// docs/tracks/corner-verges.md for evidence and the single-surface compromise.
// Corner, start/end metres, sign along normal, surface, peak metres from road
// edge (omit to keep the wall), optional station of a tight reverse bend.
const PROFILES = {
  suzuka: [
    ["T2", 565, 785, -1, "gravel", 16],
    ["T8 Degner 1", 2040, 2170, -1, "gravel", 15],
    ["T9 Degner 2", 2200, 2290, -1, "gravel", 13],
    ["T14 Spoon", 3770, 3930, 1, "paved", 13],
  ],
  bahrain: [["T4", 1350, 1550, -1, "gravel", 19]],
  qatar: [
    ["T1", 555, 705, -1, "gravel"],
    ["T2", 840, 960, 1, "gravel"],
    ["T3", 1050, 1180, -1, "gravel"],
    ["T4", 1475, 1565, -1, "gravel"],
    ["T5", 1660, 1775, -1, "gravel"],
    ["T6", 1930, 2075, 1, "gravel"],
    ["T10", 2860, 3060, 1, "gravel"],
    ["T12", 3540, 3650, -1, "gravel"],
    ["T13", 3715, 3835, -1, "gravel"],
    ["T14", 3870, 4090, -1, "gravel"],
    ["T15", 4245, 4385, 1, "gravel"],
    ["T16", 4720, 4890, -1, "gravel"],
  ],
  cota: [
    ["T1", 300, 450, 1, "gravel", 16],
    ["T12", 3430, 3585, 1, "paved", 17],
    ["T19", 4730, 4890, 1, "paved", 15],
  ],
  silverstone: [
    ["T1 Abbey", 215, 385, -1, "paved", 15],
    ["T3 Village", 735, 825, -1, "paved", 12],
    ["T7 Luffield", 1990, 2180, -1, "gravel", 13],
    ["T9 Copse", 2900, 3070, -1, "gravel", 15],
    ["T11 Maggotts", 3540, 3640, -1, "gravel", 13],
    ["T14 Chapel", 4000, 4120, -1, "gravel"],
    ["T15 Stowe entry", 4740, 4820, -1, "paved"],
    ["T15 Stowe exit", 4840, 5060, -1, "gravel", 14],
    ["T16 Vale", 5330, 5405, 1, "gravel", 12],
    ["T17 Club", 5420, 5530, -1, "gravel", 13],
    ["T18 Club", 5590, 5680, -1, "gravel", 12],
  ],
  monza: [
    ["T1–2 Rettifilo", 565, 740, -1, "paved", 15, 656],
    ["T4–5 Roggia", 1780, 1960, 1, "paved", 15, 1872],
    ["T5 exit", 1860, 1930, -1, "paved", 13],
    ["T7 Lesmo 2", 2540, 2680, -1, "gravel", 15],
    ["T8 Ascari", 3590, 3670, 1, "gravel", 14],
  ],
  interlagos: [
    ["T1 Senna S", 250, 380, 1, "paved", 15],
    ["T2 Senna S", 390, 480, -1, "paved", 11],
  ],
  singapore: [["T1–3", 265, 510, 1, "paved", 8]],
  jeddah: [["T1–2", 410, 560, 1, "paved", 6.5]],
};

// Deterministic aggregate with broad, shallow rake marks in the gravel.
// Share one mipmapped tile per material per track, including on headless builds.
function surfaceMaterial(gravel) {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  let seed = 734;
  for (let i = 0; i < size * size; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = seed / 4294967296;
    const v = gravel ? 78 + 163 * grain + 13 * Math.cos(i * Math.PI / 8) : 189 + 66 * grain;
    pixels.set([v, v, v, 255], 4 * i);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    map, vertexColors: true, roughness: 1,
    bumpMap: map, bumpScale: gravel ? 0.055 : 0.012,
  });
}

export function addCornerVerges(group, layout, samples) {
  const materials = {};
  for (const [corner, from, to, side, surface, width, pinch] of PROFILES[layout.id] ?? []) {
    const run = samples.filter(s => s.dist >= from && s.dist <= to);
    // Never join two parts of a profile across an elevated deck.
    if (run.length < 2 || run.some(s => s.lift > 0)) continue;
    const edge = side < 0 ? "left" : "right";
    const start = run[0].dist, end = run.at(-1).dist;
    const taper = Math.min(42, (end - start) / 3);
    const gravel = surface === "gravel";
    const stone = layout.id === "bahrain" ? 0xe0c396 : corner === "T18 Club" ? 0xe6dfc9 : 0xcbbda4;
    const base = new THREE.Color(gravel ? stone : 0x777878);
    const paint = layout.id === "qatar" ? lusailColours((start+end)/2).map(c => new THREE.Color(c)) : null;
    const positions = [], colors = [], uvs = [], indices = [];

    for (const s of run) {
      const { pos, normal, dist } = s;
      const half = s.halfWidth ?? layout.roadWidth / 2;
      let bound = s.bound;
      if (width !== undefined) {
        const fade = THREE.MathUtils.smoothstep(Math.min(dist - start, end - dist), 0, taper);
        bound = THREE.MathUtils.lerp(bound, half + width, fade);
        // Monza's inside radius falls below even the stock 16 m offset.
        // Ease the channel in and out so adjacent normals never cross.
        if (pinch) bound = Math.min(bound, THREE.MathUtils.lerp(11.5, half + width,
          THREE.MathUtils.smoothstep(Math.abs(dist - pinch), 2, 39)));
        if (bound !== s.bound) s[edge + "Bound"] = bound;
      }
      s[edge + "Surface"] = surface;

      const span = bound - half;
      // The inner rail meets the road exactly, beneath any raised kerb.
      const rails = [[0, 0.65], [KERB, 0.85]];
      if (paint) {
        // A 2 m strip behind the kerb leads into tinted aggregate.
        rails.push([KERB + 2, 1], [KERB + 2.1, 1, paint[0]], [8, 1, paint[0]],
          [8.1, 1, paint[1]], [15, 1, paint[1]], [15.1, 1, paint[2]], [span, .8, paint[2]]);
      } else if (layout.id === "cota" && !gravel) {
        // Echo the trackside apron colours on the outer part of the paving.
        rails.push([span - 4, 1], [span - 3.9, 1, COTA_WHITE], [span - 2.5, 1, COTA_WHITE],
          [span - 2.4, 1, COTA_RED], [span, 0.83, COTA_RED]);
      } else {
        rails.push([span * 0.6, 1], [span, 0.78]);
      }
      for (const [j, [offset, shade, color = base]] of rails.entries()) {
        const x = pos.x + normal.x * side * (half + offset);
        const z = pos.z + normal.z * side * (half + offset);
        const light = shade * (1 + 0.06 * Math.sin(dist * 0.13 + j * 2));
        const i = positions.length / 3, prev = i - rails.length;
        positions.push(x, pos.y, z);
        colors.push(color.r * light, color.g * light, color.b * light);
        uvs.push(x / 4, z / 4); // world scale, even on a flared exit
        if (prev < 0 || !j) continue;
        if (side > 0) indices.push(prev - 1, prev, i - 1, prev, i, i - 1);
        else indices.push(prev - 1, i - 1, prev, prev, i - 1, i);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, materials[surface] ??= surfaceMaterial(gravel));
    mesh.name = `${layout.id} ${corner} ${surface} runoff`;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
