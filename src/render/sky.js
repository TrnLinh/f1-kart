import * as THREE from "three";

// Derive a two-stop sky gradient from a theme. Explicit skyTop/skyHorizon
// win; otherwise deepen the base sky toward the zenith and lighten it at
// the horizon so all existing themes work with zero edits.
export function deriveSkyColors(theme) {
  const base = new THREE.Color(theme.sky);
  const hsl = {};
  base.getHSL(hsl);
  const top =
    theme.skyTop != null
      ? new THREE.Color(theme.skyTop)
      : new THREE.Color().setHSL(
          hsl.h,
          Math.min(1, hsl.s * 1.15),
          Math.max(0.02, hsl.l * 0.72)
        );
  const horizon =
    theme.skyHorizon != null
      ? new THREE.Color(theme.skyHorizon)
      : new THREE.Color().setHSL(
          hsl.h,
          hsl.s * 0.7,
          Math.min(0.97, hsl.l * 1.18 + 0.05)
        );
  return { top, horizon };
}

const DOME_RADIUS = 1800; // inside the camera far plane (3000)

export function skyFor(id) {
  if (["singapore", "qatar", "jeddah"].includes(id)) return "night";
  if (id === "bahrain") return "dusk";
  if (["spa", "silverstone", "suzuka"].includes(id)) return "cloud";
  return "clear";
}

// The photo has no scenery below the horizon. Build a smaller, complete
// reflection probe for the car, with a dark track and a bright pit-wall band.
export function raceEnvironment(sky, preset) {
  const probe = document.createElement("canvas");
  probe.width = 512;
  probe.height = 256;
  const ctx = probe.getContext("2d");
  ctx.fillStyle = "#242731";
  ctx.fillRect(0, 0, 512, 256);
  ctx.save();
  ctx.translate(512, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(sky.image, 0, 0, 512, 128);
  ctx.restore();
  ctx.fillStyle = "#474950";
  ctx.fillRect(0, 128, 512, 19);
  if (preset === "night" || preset === "dusk") {
    ctx.fillStyle = "#daeaff";
    for (let i = 0; i < 512; i += 64) ctx.fillRect(i, 76, 47, 9);
  }
  const map = new THREE.CanvasTexture(probe);
  map.colorSpace = THREE.SRGBColorSpace;
  map.mapping = THREE.EquirectangularReflectionMapping;
  return map;
}

// Keep the gradient while the local panorama decodes and on asset failure.
export function createSkyDome(theme, preset, onLoad) {
  const { top, horizon } = deriveSkyColors(theme);
  const geo = new THREE.SphereGeometry(DOME_RADIUS, 64, 40);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) / DOME_RADIUS) * 1.4, 0, 1);
    const s = t * t * (3 - 2 * t); // smoothstep horizon band
    c.copy(horizon).lerp(top, s);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const dome = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  dome.rotation.y = -1;
  if (preset) {
    const texture = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}race/${preset}.webp`, map => {
      map.colorSpace = THREE.SRGBColorSpace;
      map.repeat.y = 2;
      map.offset.y = -1;
      dome.material.map = map;
      dome.material.vertexColors = false;
      if (preset === "night") dome.material.color.setRGB(.28, .5, 1);
      if (preset === "clear") dome.material.color.setRGB(.76, .91, 1.16);
      dome.material.needsUpdate = true;
      onLoad?.(map);
    });
    dome.material.userData.textures = [texture];
  }
  return dome;
}
