import * as THREE from "three";
import { makeNoiseTexture, makeGroundDetailTexture } from "./textures.js";
import { rasterHeightAt, roadGroundHeight } from "./heightfield.js";
import { runoffGroundHeight } from "./runoff.js";

// Keep multi-kilometre triangles away from the camera's near plane. Clipping
// a single quad underneath the car can put the horizon in front of the road
// on flat circuits. The ring overlaps only the outer 12 m of the heightfield.
function backgroundSkirt(width, depth) {
  const geo = new THREE.PlaneGeometry(width + 2*FAR_MARGIN, depth + 2*FAR_MARGIN, 3, 3);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    if (i%4 === 1 || i%4 === 2) pos.setX(i,Math.sign(x)*(width/2-12));
    if (i >= 4 && i < 12) pos.setY(i,Math.sign(y)*(depth/2-12));
  }
  const cells = Array.from(geo.index.array);
  cells.splice(4*6,6); // remove the central cell
  geo.setIndex(cells);
  geo.rotateX(-Math.PI/2);
  return geo;
}

function photographicGround(mat, layout, ready) {
  if (typeof window === "undefined") return ready();
  const urban = ["monaco", "jeddah", "singapore"].includes(layout.id);
  const name = urban ? "concrete" : layout.theme.name === "desert" ? "sand" : "turf";
  const photo = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}race/${name}.webp`, ready, undefined, ready);
  photo.wrapS = photo.wrapT = THREE.RepeatWrapping;
  photo.anisotropy = 8;
  photo.channel = 1;
  // Separate world UVs keep the detail at metre scale while retaining the
  // large-scale colour texture and its subtle mottling.
  mat.bumpMap = photo;
  mat.bumpScale = urban ? .015 : .048;
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
      #include <map_fragment>
      diffuseColor.rgb *= 0.22 + 0.97 * texture2D(bumpMap, vBumpMapUv).r;
    `);
  };
  mat.customProgramCacheKey = () => "race-ground-photo";
}

function createRasterTerrain(trackData, theme, field) {
  const options = trackData.layout.terrainOptions ?? {};
  const tint = options.tint ?? theme.grass;
  const rasterHeight = runoffGroundHeight(rasterHeightAt(field), trackData.runoff);
  const baseHeight = options.transformHeight?.(rasterHeight, trackData) ?? rasterHeight;
  const corridorHeight = roadGroundHeight(trackData.samples, baseHeight, trackData.halfWidth);
  const heightAt = options.fitHeight?.(corridorHeight, trackData, baseHeight) ?? corridorHeight;
  // The road query keeps its original vertical profile. The rendered ground
  // must also remain below the connected escape surface after corridor blending.
  const displayHeight = runoffGroundHeight(heightAt, trackData.runoff);
  const { columns, rows, cellSize, minX, minZ } = field;
  const width = (columns - 1) * cellSize, depth = (rows - 1) * cellSize;
  // Refine the displayed mesh to 5m so hillside triangles cannot span the
  // entire verge. This interpolates the original 10m data, not new surveys.
  const refinement = options.refinement ?? (options.displayCellSize ? Math.max(1, Math.ceil(cellSize / options.displayCellSize)) : 2);
  const geo = new THREE.PlaneGeometry(width, depth, (columns - 1) * refinement, (rows - 1) * refinement);
  geo.rotateX(-Math.PI / 2);
  const position = geo.attributes.position;
  const uv = geo.attributes.uv;
  const detailUv = new Float32Array(position.count * 2);
  const [imageMinX, imageMinZ, imageMaxX, imageMaxZ] =
    trackData.layout.geography.imagery?.bounds ?? [minX, minZ, minX + width, minZ + depth];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i) + minX + width / 2;
    const z = position.getZ(i) + minZ + depth / 2;
    position.setY(i, displayHeight(x, z) - 0.15);
    uv.setXY(i, (x - imageMinX) / (imageMaxX - imageMinX),
      1 - (z - imageMinZ) / (imageMaxZ - imageMinZ));
    detailUv.set([x / (options.detailTileSize ?? 4), z / (options.detailTileSize ?? 4)], i * 2);
  }
  geo.setAttribute("uv1", new THREE.BufferAttribute(detailUv, 2));
  geo.computeVertexNormals();
  const pendingTextures = [];
  const loadTexture = url => {
    let loaded;
    pendingTextures.push(new Promise(resolve => { loaded = resolve; }));
    return new THREE.TextureLoader().load(url, loaded, undefined, loaded);
  };
  const texture = typeof document === "undefined" || !options.imageryUrl ? null :
    loadTexture(options.imageryUrl);
  if (texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
  }
  const mat = new THREE.MeshStandardMaterial({ color: texture ? 0xffffff : tint,
    map: texture, roughness: 1, metalness: 0 });
  if (texture && options.surfaceUrl) {
    const surfaces = loadTexture(options.surfaceUrl);
    surfaces.colorSpace = THREE.SRGBColorSpace;
    surfaces.anisotropy = 8;
    mat.bumpMap = makeGroundDetailTexture();
    mat.bumpScale = 0.045;
    mat.userData.textures = [surfaces];
    mat.onBeforeCompile = shader => {
      shader.uniforms.groundSurfaces = { value: surfaces };
      shader.vertexShader = "varying vec3 vGroundWorld;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace("#include <begin_vertex>",
        "#include <begin_vertex>\nvGroundWorld = (modelMatrix * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = "uniform sampler2D groundSurfaces;\nvarying vec3 vGroundWorld;\n" + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace("#include <map_fragment>", `
        #include <map_fragment>
        vec3 surfaceColor = texture2D(groundSurfaces, vMapUv).rgb;
        float grain = texture2D(bumpMap, vBumpMapUv).r;
        surfaceColor *= 0.7 + 0.45 * grain;
        // Keep the original orthophoto available from an aerial overview.
        // Close to the surface, avoid stretching its baked shadows/roofs.
        float aerial = smoothstep(180.0, 450.0, cameraPosition.y - vGroundWorld.y);
        diffuseColor.rgb = mix(surfaceColor, diffuseColor.rgb, aerial);
      `);
    };
    mat.customProgramCacheKey = () => "geographic-ground-detail-v1";
  } else if (!texture && typeof document !== "undefined") {
    mat.map = makeNoiseTexture({ seed: 11, size: 256, floor: 0.86, blotches: 26 });
    mat.map.repeat.set(width / 24, depth / 24);
    pendingTextures.push(new Promise(resolve => photographicGround(mat, trackData.layout, resolve)));
  }
  const terrain = new THREE.Mesh(geo, mat);
  terrain.name = options.name ?? options.rasterLabel ?? `${trackData.layout.name} — terrain`;
  terrain.position.set(minX + width / 2, 0, minZ + depth / 2);
  terrain.receiveShadow = true;
  const mesh = new THREE.Group();
  mesh.add(terrain);
  // Background below the crop. No invented elevation falloff near the road.
  const farGeo = backgroundSkirt(width, depth);
  const far = new THREE.Mesh(farGeo, new THREE.MeshStandardMaterial({ color: tint, roughness: 1 }));
  far.position.set(minX + width / 2, Math.min(...field.heights) - 10, minZ + depth / 2);
  mesh.add(far);
  return { mesh, heightAt, baseHeight, ready: Promise.all(pendingTextures) };
}

// Ground that follows the track: inverse-distance-weighted blend of nearby
// centerline ground heights (track height minus bridge lift), eased to a
// flat world beyond FADE_END. Keeps grass meeting the road on hills without
// modelling real off-track terrain.
const NEAR = 240; // samples beyond this distance don't influence a point
const FADE_START = 140;
const FADE_END = 240;
const CLAMP_FULL = 7; // corridor clamp at full strength this close to a sample…
const CLAMP_NONE = 13; // …fading smoothly to zero by here
// The heightfield only varies within FADE_END of the track (it is exactly 0
// beyond), so the vertex budget goes to a fine inner plane that just covers
// that band; a flat skirt below it carries the ground to the horizon.
// The inner cell must stay smaller than the 7-13 m clamp corridor, or mesh
// triangles straddle it and interpolate hillside heights across the asphalt.
const CELL = 7; // target inner grid cell size in meters
const MARGIN = 280; // inner plane extends this far beyond the track bbox
const SEG_CAP = 280; // inner vertex-count ceiling (cells stay <=~7 m everywhere)
const METRIC_SEG_CAP = 512;
const FAR_MARGIN = 2600; // flat far plane reaches past the fog (full at 900 m)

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
  const bins = new Map();
  for (let i = 0; i < samples.length; i += 2) {
    const s = samples[i];
    const p = { x: s.pos.x, z: s.pos.z, y: s.pos.y - (s.lift ?? 0) };
    const key = `${Math.floor(p.x / NEAR)},${Math.floor(p.z / NEAR)}`;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(p);
  }
  return (x, z) => {
    let wSum = 0;
    let hSum = 0;
    let wNear = 0;
    let hNear = 0;
    let dMin2 = Infinity;
    const bx = Math.floor(x / NEAR), bz = Math.floor(z / NEAR);
    for (let dxBin = -1; dxBin <= 1; dxBin++) {
      for (let dzBin = -1; dzBin <= 1; dzBin++) {
        for (const s of bins.get(`${bx + dxBin},${bz + dzBin}`) ?? []) {
          const dx = x - s.x, dz = z - s.z;
          const d2 = dx * dx + dz * dz;
          if (d2 > NEAR * NEAR) continue;
          dMin2 = Math.min(dMin2, d2);
          // Squared inverse-distance keeps the local road dominant where
          // neighbouring hillside sections have different elevations.
          const w = 1 / ((d2 + 25) * (d2 + 25));
          wSum += w;
          hSum += w * s.y;
          if (d2 < CLAMP_NONE * CLAMP_NONE) {
            const cw = w * clampFade(Math.sqrt(d2));
            wNear += cw;
            hNear += cw * s.y;
          }
        }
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
  if (trackData.layout?.geography?.terrain)
    return createRasterTerrain(trackData, theme, trackData.layout.geography.terrain);
  const { samples } = trackData;
  const tint = trackData.layout?.terrainOptions?.tint ?? theme.grass;
  const detailed = Boolean(trackData.layout?.surfaceDetail);
  const baseHeight = makeGroundHeight(samples);
  const heightAt = detailed ? roadGroundHeight(samples, baseHeight, trackData.halfWidth) : baseHeight;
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
  const segs = Math.min(SEG_CAP, Math.round(Math.max(w, h) / CELL));
  const displayCell = trackData.layout?.terrainOptions?.displayCellSize ?? CELL;
  const segsX = detailed ? Math.min(METRIC_SEG_CAP, Math.ceil(w / displayCell)) : segs;
  const segsZ = detailed ? Math.min(METRIC_SEG_CAP, Math.ceil(h / displayCell)) : segs;

  // Mottled tint on the near field only; the far plane is past the fog and
  // stays flat color (multiplied slightly darker to match the noise average).
  const grassTex =
    typeof document === "undefined"
      ? null
      : makeNoiseTexture({ seed: 11, size: detailed ? 256 : 128, floor: 0.86, blotches: 26 });
  const GRASS_TILE = detailed ? 24 : 45; // meters per texture repeat
  if (grassTex) grassTex.repeat.set(w / GRASS_TILE, h / GRASS_TILE);
  const GroundMaterial = detailed ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
  const mat = new GroundMaterial({ color: tint, map: grassTex });
  const ready = detailed && grassTex ? new Promise(resolve =>
    photographicGround(mat, trackData.layout, resolve)) : Promise.resolve();
  const farMat = new THREE.MeshLambertMaterial({ color: tint });
  farMat.color.multiplyScalar(0.93);

  const geo = new THREE.PlaneGeometry(w, h, segsX, segsZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  if (detailed) {
    const detailUv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++)
      detailUv.set([(pos.getX(i) + cx) / 4, (pos.getZ(i) + cz) / 4], i * 2);
    geo.setAttribute("uv1", new THREE.BufferAttribute(detailUv, 2));
  }
  // sit slightly below the road so the ribbon never z-fights the ground
  for (let i = 0; i < pos.count; i++)
    pos.setY(i, heightAt(pos.getX(i) + cx, pos.getZ(i) + cz) - 0.08);
  geo.computeVertexNormals();

  const inner = new THREE.Mesh(geo, mat);
  inner.position.set(cx, 0, cz);
  inner.receiveShadow = true;

  // Beyond the fade band the terrain is identically 0.
  const farGeo = backgroundSkirt(w, h);
  const far = new THREE.Mesh(farGeo, farMat);
  far.position.set(cx, -0.15, cz);
  far.receiveShadow = true;

  const mesh = new THREE.Group();
  mesh.add(inner, far);
  return { mesh, heightAt, ready };
}
