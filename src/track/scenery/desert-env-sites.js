import * as THREE from "three";
import { wallDistance } from "../sections.js";
import { footprintClear } from "./qatar-foundations.js";

// Both detail modules describe their buildings in the same horizontal frame.
// Single out the *instances* of the existing masts and palms too: a batch's
// world bounding box would reserve half the circuit.
function existingSites(group) {
  const sites = [];
  const matrix = new THREE.Matrix4();
  for (const obj of group.children) {
    const f = obj.userData.footprint;
    if (f) sites.push({ ...f, tangent: new THREE.Vector3(...f.tangent), normal: new THREE.Vector3(...f.normal) });
    if (obj.name.startsWith("Bahrain — estimated low desert ridge")) {
      sites.push({ x: obj.position.x, z: obj.position.z, radius: obj.scale.x });
    }
  }
  for (const [x, z, scale] of group.userData.palms ?? []) sites.push({ x, z, radius: 4.5 * scale });
  for (const [x, , z] of group.userData.lightingMasts ?? []) sites.push({ x, z, radius: 1.6 });
  group.traverse(obj => {
    if (!obj.isInstancedMesh) return;
    const radius = obj.name.startsWith("Lusail light-pole:") ? 3.6 :
      obj.name.startsWith("Lusail palm-trunk:") ? 3.1 : 0;
    if (!radius) return;
    for (let i = 0; i < obj.count; i++) {
      obj.getMatrixAt(i, matrix);
      sites.push({ x: matrix.elements[12], z: matrix.elements[14], radius });
    }
  });
  return sites;
}

// Separating axes for rectangles, including roof overhangs. Circular
// reservations are conservatively enclosed in the candidate's local axes.
function overlaps(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z;
  const project = (s, axis) => s.radius ??
    (Math.abs(s.tangent.dot(axis)) * s.halfLength + Math.abs(s.normal.dot(axis)) * s.halfDepth);
  const separate = axis => Math.abs(dx * axis.x + dz * axis.z) > project(a, axis) + project(b, axis) + 1;
  return !(separate(a.tangent) || separate(a.normal) || (!b.radius && (separate(b.tangent) || separate(b.normal))));
}

export function desertSites(ctx) {
  const occupied = existingSites(ctx.group), sites = [];
  // Reuse the complete segment/capsule test, but on the larger of both
  // walls, nominal corridor and decorative pit apron. Never edit a sample.
  const road = { samples: ctx.samples.map(s => ({
    pos: s.pos, bound: Math.max(s.bound, wallDistance(s, -1), wallDistance(s, 1),
      s.pitSide ? s.halfWidth + 14 : 0),
  })) };

  function reserve(name, station, side, offset, halfLength, halfDepth) {
    const s = ctx.samples[Math.round(station / ctx.samples[1].dist) % ctx.n];
    // Local +z is always away from the road. Reverse both axes on the left
    // to preserve winding and avoid negative scales on instanced meshes.
    const normal = s.normal.clone().multiplyScalar(side);
    const tangent = s.tangent.clone().multiplyScalar(side);
    const x = s.pos.x + normal.x * offset, z = s.pos.z + normal.z * offset;
    const f = { name, station, x, z, tangent, normal, halfLength, halfDepth };
    if (occupied.some(other => overlaps(f, other)) ||
        !footprintClear(road, x, z, tangent, normal, halfLength, halfDepth, 3)) return null;
    f.y = ctx.groundAt(x, z);
    occupied.push(f);
    sites.push(f);
    return f;
  }
  return { sites, reserve };
}
