// Tracks a car's progress along the sampled centerline with a windowed
// nearest-sample search around the previous index. The window is what makes
// Suzuka's figure-8 unambiguous: two branches can share the same XZ spot, but
// only the one near the previous index is ever considered. Pure math, no
// three.js — works on any {x,y,z} objects.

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
      const i = (this.prev + k + N) % N;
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

    const s = this.samples[best];
    const lateral =
      (position.x - s.pos.x) * s.normal.x + (position.z - s.pos.z) * s.normal.z;

    return {
      index: best,
      dist: s.dist,
      lateral,
      height: s.pos.y,
      tangent: s.tangent,
      normal: s.normal,
      center: s.pos,
    };
  }
}
