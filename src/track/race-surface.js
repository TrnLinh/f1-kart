import * as THREE from "three";
import { skyFor } from "../render/sky.js";
import { KERB_WIDTH } from "./sections.js";

// These are linear, greyscale reflectance multipliers, not sRGB colour maps.
export function surfacePhoto(name) {
  if (typeof window === "undefined") return null;
  const map = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}race/${name}.webp`);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;
  return map;
}

export function racingSurface(layout, samples, length, tile) {
  const positions = [], colors = [], uvs = [], indices = [];
  const n = samples.length;
  const night = skyFor(layout.id) === "night";
  const albedo = new THREE.Color(night ? 0x797d83 : 0x68696b);
  const pools = Math.round(length / (layout.id === "singapore" ? 27 : 54));
  // Approximate the rubbered-in line: turn in toward the apex, run out
  // toward the opposite edge before and after. Smooth noisy trace headings.
  const bend = samples.map((s, i) => {
    const before = samples[(i+n-8)%n].tangent, after = samples[(i+8)%n].tangent;
    return (after.dot(s.normal) - before.dot(s.normal));
  });
  const line = samples.map((s, i) => {
    let offset = 0;
    for (let k = -24; k <= 24; k++) {
      const weight = Math.cos(k * Math.PI / 24);
      offset += weight * bend[(i+n+k)%n];
    }
    return Math.tanh(offset * .098) * (s.halfWidth - 2.1);
  });

  const columns = 24;
  for (let i = 0; i <= n; i++) {
    const s = samples[i%n];
    const phase = i/n * Math.PI * 2;
    const light = night ? 1.09 + .23*Math.cos(phase*pools) : 1;
    const wear = .28 + .2*Math.min(1, s.curvature*60);
    for (let j = 0; j <= columns; j++) {
      const offset = (2*j/columns - 1) * s.halfWidth;
      const p = s.pos.clone().addScaledVector(s.normal, offset);
      const dx = offset - line[i%n];
      const rubber = Math.exp(-dx*dx*.31);
      const wheel = Math.exp(-((Math.abs(dx)-.79)**2)*6);
      const streak = .03*Math.sin(offset*15+Math.sin(phase*70)) + .028*Math.cos(phase*65);
      const value = light*(1 + streak - wear*(rubber*.63 + wheel*.48));
      positions.push(p.x, p.y, p.z);
      colors.push(albedo.r*value, albedo.g*value, albedo.b*value);
      uvs.push(offset/3.3, i/n*length/tile);
      if (j && i) {
        const k = i*(columns+1)+j, a = k-columns-2;
        indices.push(a, a+1, k-1, a+1, k, k-1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const map = surfacePhoto("tarmac");
  const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, map, bumpMap: map, bumpScale: .012, roughness: .81,
  }));
  road.name = "Rubbered asphalt";
  road.receiveShadow = true;
  return road;
}

// One draw call for both sides, with raised, ribbed sections and worn paint.
export function racingKerbs(layout, samples) {
  const positions = [], colors = [], uvs = [], indices = [];
  const paint = (layout.kerbColors ?? [0xd5352e, 0xe8e6dc]).map(c => new THREE.Color(c));
  const n = samples.length;
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (samples[i].curvature > .0075) {
      for (let k = -6; k <= 6; k++) mask[(i+k+n)%n] = 1;
    }
  }
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue;
    for (const side of [-1, 1]) {
      const start = positions.length/3;
      for (const [j, s] of [samples[i], samples[(i+1)%n]].entries()) {
        for (const [k, [width, height, shade]] of [[0, .012, .92], [.22, .042, 1],
          [1.14, .064, .92], [KERB_WIDTH, .008, .64]].entries()) {
          const p = s.pos.clone().addScaledVector(s.normal, side*(s.halfWidth+width));
          const c = paint[i%2];
          positions.push(p.x, p.y+height, p.z);
          colors.push(c.r*shade, c.g*shade, c.b*shade);
          uvs.push(width/2, (i+j)*1.5);
          if (j && k) {
            const a = start+k-1;
            if (side > 0) indices.push(a, a+1, a+4, a+1, a+5, a+4);
            else indices.push(a, a+4, a+1, a+1, a+4, a+5);
          }
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, map: surfacePhoto("concrete"), roughness: .8,
  }));
  mesh.name = "Profiled kerbs";
  mesh.receiveShadow = true;
  return mesh;
}
