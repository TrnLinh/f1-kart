// Tracks a car's progress along the sampled centerline with a windowed
// nearest-sample search around the previous index. The window is what makes
// Suzuka's figure-8 unambiguous: two branches can share the same XZ spot, but
// only the one near the previous index is ever considered. Pure math, no
// three.js — works on any {x,y,z} objects.
import { wallDistance, vergeType } from "./track/sections.js";

const WINDOW = 30;

export class TrackLocator {
  constructor(samples, length) {
    this.samples = samples;
    this.length = length;
    this.prev = 0;
  }

  reset(index = 0) {
    this.prev = index;
  }

  update(position) {
    const N = this.samples.length;
    let best = this.prev;
    let bestD2 = Infinity;
    for (let k = -WINDOW; k <= WINDOW; k++) {
      const i = ((this.prev + k) % N + N) % N;
      const p = this.samples[i].pos;
      const dx = position.x - p.x;
      const dz = position.z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = i;
      }
    }
    this.prev = best;

    // Project onto the adjacent road segments rather than snapping height
    // and distance to a 3m sample. Keep the windowed search for crossovers.
    let segment = best, fraction = 0, distance2 = Infinity;
    for (const i of [(best - 1 + N) % N, best]) {
      const a = this.samples[i].pos, b = this.samples[(i + 1) % N].pos;
      const dx = b.x - a.x, dz = b.z - a.z;
      const denominator = dx * dx + dz * dz;
      const t = denominator ? Math.max(0, Math.min(1,
        ((position.x - a.x) * dx + (position.z - a.z) * dz) / denominator)) : 0;
      const d2 = (position.x - a.x - dx * t) ** 2 + (position.z - a.z - dz * t) ** 2;
      if (d2 < distance2) { distance2 = d2; segment = i; fraction = t; }
    }
    const s = this.samples[segment], next = this.samples[(segment + 1) % N];
    const mix = (a, b) => a + (b - a) * fraction;
    const center = { x: mix(s.pos.x, next.pos.x), y: mix(s.pos.y, next.pos.y), z: mix(s.pos.z, next.pos.z) };
    const tx = mix(s.tangent.x, next.tangent.x), tz = mix(s.tangent.z, next.tangent.z);
    const magnitude = Math.hypot(tx, tz) || 1;
    const tangent = { x: tx / magnitude, y: 0, z: tz / magnitude };
    const normal = { x: -tangent.z, y: 0, z: tangent.x };
    const lateral =
      (position.x - center.x) * normal.x + (position.z - center.z) * normal.z;

    return {
      index: best,
      dist: mix(s.dist, segment === N - 1 ? this.length : next.dist) % this.length,
      lateral,
      halfWidth: mix(s.halfWidth ?? 0, next.halfWidth ?? 0),
      bound: mix(wallDistance(s, lateral) ?? 0, wallDistance(next, lateral) ?? 0),
      verge: vergeType(s, lateral) === vergeType(next, lateral) ? vergeType(s, lateral) : undefined,
      height: center.y,
      grade: mix(s.grade ?? 0, next.grade ?? 0),
      tangent,
      normal,
      center,
    };
  }
}
