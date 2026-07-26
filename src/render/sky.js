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

// Back-side sphere with the gradient baked into vertex colors. Using a
// built-in material (not ShaderMaterial) keeps tone mapping consistent
// between the direct render path and the composer's OutputPass.
export function createSkyDome(theme) {
  const { top, horizon } = deriveSkyColors(theme);
  const geo = new THREE.SphereGeometry(DOME_RADIUS, 24, 15);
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
  dome.renderOrder = -1; // draw first, everything else paints over it
  return dome;
}
