import * as THREE from "three";
import { rectanglesOverlap } from "./monaco-city.js";

// All authoring frames use +x along the facade and +z towards the viewer.
export function offset(p, x, z) {
  const c = Math.cos(p.angle), s = Math.sin(p.angle);
  return { x: p.x + c*x + s*z, z: p.z - s*x + c*z, angle: p.angle };
}

export function roadside(sample, side, setback) {
  const d = side * (sample.bound + setback);
  return {
    x: sample.pos.x + sample.normal.x*d,
    z: sample.pos.z + sample.normal.z*d,
    angle: Math.atan2(-sample.normal.x*side, -sample.normal.z*side),
  };
}

// Conservative closed-road capsule test. At a closest point inside a segment,
// the separation vector is perpendicular to it. One endpoint is therefore
// within sqrt(radius² + length²/4) of the rectangle. Test BOTH adjacent spans
// at each endpoint, with their widest actual wall (including active runoffs).
function roadEnvelopes(ctx) {
  const tunnel = ctx.group.userData.monacoTunnel;
  const radius = ctx.samples.map((s,i) => Math.max(s.bound, s.leftBound ?? 0, s.rightBound ?? 0,
    tunnel && i >= tunnel.entry-1 && i <= tunnel.exit+1 ? tunnel.innerWidth/2+3 : 0));
  return ctx.samples.map((s,i) => {
    const prev = (i + ctx.n-1) % ctx.n, next = (i+1) % ctx.n;
    const r = Math.max(radius[prev], radius[i], radius[next]) + .45;
    const l2 = Math.max(s.pos.distanceToSquared(ctx.samples[prev].pos), s.pos.distanceToSquared(ctx.samples[next].pos));
    return { x:s.pos.x, z:s.pos.z, r2:r*r+l2/4 };
  });
}

export function district(ctx) {
  const root = new THREE.Group(), detail = new THREE.Group();
  root.name = `${ctx.layout.id} — street environment`;
  detail.name = "Street environment — fine detail";
  detail.visible = ctx.quality !== "low";
  root.add(detail);
  ctx.group.add(root);
  ctx.qualityGroups.push(detail);

  const road = roadEnvelopes(ctx);
  const reserved = [];
  const polygon = ctx.group.userData.monacoRunoff?.polygon;
  if (polygon) {
    const xs = polygon.map(p => p[0]), zs = polygon.map(p => p[2]);
    const x = (Math.min(...xs)+Math.max(...xs))/2, z = (Math.min(...zs)+Math.max(...zs))/2;
    reserved.push({ x, z, angle:0, w:2*(Math.max(...xs)-x)+4, d:2*(Math.max(...zs)-z)+4 });
  }

  function fits(p, owner) {
    const c = Math.cos(p.angle), s = Math.sin(p.angle);
    const extent = (p.w+p.d)/2 + 1;
    for (const q of reserved) {
      if (q === owner || Math.max(Math.abs(p.x-q.x), Math.abs(p.z-q.z)) > extent+(q.w+q.d)/2) continue;
      if (rectanglesOverlap(p,q,.35)) return false;
    }
    for (const q of road) {
      const x = q.x-p.x, z = q.z-p.z;
      const u = Math.max(0, Math.abs(x*c-z*s)-p.w/2);
      const v = Math.max(0, Math.abs(x*s+z*c)-p.d/2);
      if (u*u+v*v < q.r2) return false;
    }
    return true;
  }

  // One draw per geometry/material/tier, never per fixture or building. No
  // shadow casters, additional render passes, scene lights or animation loop.
  const cube = new THREE.BoxGeometry();
  const stone = new THREE.MeshLambertMaterial();
  const luminous = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(1.55) });
  const batches = [];
  const dummy = new THREE.Object3D();
  function batch(name, geometry = cube, material = stone, high = false) {
    const items = [];
    batches.push({ name, geometry, material, items, high });
    return (p, x,y,z, w,h,d, color, pitch = 0, roll = 0) => {
      const point = offset(p,x,z);
      dummy.position.set(point.x, (p.y ?? 0)+y, point.z);
      dummy.rotation.set(pitch, p.angle, roll, "YXZ");
      dummy.scale.set(w,h,d);
      dummy.updateMatrix();
      items.push({ transform:dummy.matrix.clone(), color });
    };
  }
  function finish() {
    const tint = new THREE.Color();
    for (const { name, geometry, material, items, high } of batches) {
      if (!items.length) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, items.length);
      mesh.name = name;
      mesh.receiveShadow = material === stone;
      items.forEach(({ transform, color }, i) => {
        mesh.setMatrixAt(i, transform);
        mesh.setColorAt(i, tint.set(color));
      });
      (high ? detail : root).add(mesh);
    }
    return root;
  }
  return {
    reserved, fits, batch, finish, root,
    box: batch("Street architecture and trim"),
    fine: batch("Small facade fittings", cube, stone, true),
    light: batch("Illuminated architecture", cube, luminous),
  };
}
