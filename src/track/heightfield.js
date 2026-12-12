// A projected, row-major raster: x increases east, z increases south.
// Values are already relative to the same vertical origin as the road.
export function rasterHeightAt(field) {
  const { columns, rows, cellSize, minX, minZ, heights } = field;
  if (columns < 2 || rows < 2 || !(cellSize > 0) || heights.length !== columns * rows ||
      !heights.every(Number.isFinite)) throw new Error("Invalid terrain heightfield");
  return (x, z) => {
    const col = Math.min(columns - 1, Math.max(0, (x - minX) / cellSize));
    const row = Math.min(rows - 1, Math.max(0, (z - minZ) / cellSize));
    const c = Math.min(columns - 2, Math.floor(col));
    const r = Math.min(rows - 2, Math.floor(row));
    const u = col - c, v = row - r;
    const a = heights[r * columns + c] * (1 - u) + heights[r * columns + c + 1] * u;
    const b = heights[(r + 1) * columns + c] * (1 - u) + heights[(r + 1) * columns + c + 1] * u;
    return a * (1 - v) + b * v;
  };
}

// Blend the raster into the road corridor to keep a coarse terrain mesh
// beneath the smooth ribbon. The distant hills retain the measured heights.
export function roadGroundHeight(samples, baseHeight, halfWidth) {
  const cell = 32;
  const bins = new Map();
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i].pos;
    const key = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(i);
  }
  // Smooth the corridor out to the *local* verge instead of cutting a trench
  // across the entire infield at the widest gravel trap's radius.
  const radii = samples.map(s => Math.max(halfWidth, s.halfWidth ?? 0,
    s.leftSurface ? s.leftBound ?? s.bound : 0,
    s.rightSurface ? s.rightBound ?? s.bound : 0) + 6);
  const end = Math.max(...radii) + 12;
  const reach = Math.ceil(end / cell) + 1;
  return (x, z) => {
    const base = baseHeight(x, z);
    let nearest2 = end * end, roadY = base, full = halfWidth + 6;
    const bx = Math.floor(x / cell), bz = Math.floor(z / cell);
    for (let dx = -reach; dx <= reach; dx++) {
      for (let dz = -reach; dz <= reach; dz++) {
        for (const i of bins.get(`${bx + dx},${bz + dz}`) ?? []) {
          const a = samples[i].pos, b = samples[(i + 1) % samples.length].pos;
          const vx = b.x - a.x, vz = b.z - a.z;
          const denominator = vx * vx + vz * vz;
          const t = denominator === 0 ? 0 : Math.max(0, Math.min(1,
            ((x - a.x) * vx + (z - a.z) * vz) / denominator));
          const distance2 = (x - a.x - vx * t) ** 2 + (z - a.z - vz * t) ** 2;
          if (distance2 < nearest2) {
            nearest2 = distance2;
            const ay = samples[i].groundY ?? a.y - (samples[i].lift ?? 0);
            const next = samples[(i + 1) % samples.length];
            const by = next.groundY ?? b.y - (next.lift ?? 0);
            roadY = ay + (by - ay) * t;
            full = radii[i] + (radii[(i + 1) % samples.length] - radii[i]) * t;
          }
        }
      }
    }
    const t = Math.max(0, Math.min(1, (Math.sqrt(nearest2) - full) / 12));
    return roadY + (base - roadY) * t * t * (3 - 2 * t);
  };
}
