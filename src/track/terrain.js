import * as THREE from "three";

// Ground that follows the track: inverse-distance-weighted blend of nearby
// centerline ground heights (track height minus bridge lift), eased to a
// flat world beyond FADE_END. Keeps grass meeting the road on hills without
// modelling real off-track terrain.
const NEAR = 240; // samples beyond this distance don't influence a point
const FADE_START = 140;
const FADE_END = 240;
const CLAMP_FULL = 7; // corridor clamp at full strength this close to a sample…
const CLAMP_NONE = 13; // …fading smoothly to zero by here
const CELL = 14; // target grid cell size in meters
const MARGIN = 1000; // heightfield extends this far beyond the track bbox

// 1 → 0 smoothstep fade of the corridor clamp between CLAMP_FULL and
// CLAMP_NONE. Used both per sample (so the corridor window opens/closes
// continuously as samples enter it) and on the blend strength (so the clamp
// releases continuously with distance) — a hard cutoff on either produces a
// visible cliff in the ground.
function clampFade(d) {
  const u = Math.min(1, Math.max(0, (d - CLAMP_FULL) / (CLAMP_NONE - CLAMP_FULL)));
  return 1 - u * u * (3 - 2 * u);
}

export function makeGroundHeight(samples) {
  const src = [];
  for (let i = 0; i < samples.length; i += 2) {
    const s = samples[i];
    src.push({ x: s.pos.x, z: s.pos.z, y: s.pos.y - (s.lift ?? 0) });
  }
  return (x, z) => {
    let wSum = 0;
    let hSum = 0;
    let wNear = 0;
    let hNear = 0;
    let dMin2 = Infinity;
    for (const s of src) {
      const dx = x - s.x;
      const dz = z - s.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < dMin2) dMin2 = d2;
      if (d2 > NEAR * NEAR) continue;
      // Squared inverse-distance keeps the local section dominant so real
      // hillside sections 30-60 m away can't pull the ground above the road.
      const w = 1 / ((d2 + 25) * (d2 + 25));
      wSum += w;
      hSum += w * s.y;
      if (d2 < CLAMP_NONE * CLAMP_NONE) {
        const cw = w * clampFade(Math.sqrt(d2));
        wNear += cw;
        hNear += cw * s.y;
      }
    }
    if (wSum === 0) return 0;
    const d = Math.sqrt(dMin2);
    let h = hSum / wSum;
    // On and right beside the road, pin the ground to the local centerline
    // height so grass never rises through the asphalt (e.g. Monaco's stacked
    // switchbacks, where another section runs ~14 m away and ~7 m higher).
    // wNear > 0 ⟺ d < CLAMP_NONE ⟺ clampFade(d) > 0, so the corridor window
    // and the blend fade-out coincide and the clamp releases continuously.
    if (wNear > 0) h += (hNear / wNear - h) * clampFade(d);
    const t = Math.min(1, Math.max(0, (d - FADE_START) / (FADE_END - FADE_START)));
    const fade = 1 - t * t * (3 - 2 * t); // smoothstep down to flat
    return h * fade;
  };
}

export function createTerrain(trackData, theme) {
  const { samples } = trackData;
  const heightAt = makeGroundHeight(samples);
  const xs = samples.map((s) => s.pos.x);
  const zs = samples.map((s) => s.pos.z);
  const minX = Math.min(...xs) - MARGIN;
  const maxX = Math.max(...xs) + MARGIN;
  const minZ = Math.min(...zs) - MARGIN;
  const maxZ = Math.max(...zs) + MARGIN;
  const w = maxX - minX;
  const h = maxZ - minZ;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const segs = Math.min(200, Math.round(Math.max(w, h) / CELL));

  const geo = new THREE.PlaneGeometry(w, h, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  // sit slightly below the road so the ribbon never z-fights the ground
  for (let i = 0; i < pos.count; i++)
    pos.setY(i, heightAt(pos.getX(i) + cx, pos.getZ(i) + cz) - 0.08);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ color: theme.grass })
  );
  mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = true;
  return { mesh, heightAt };
}
