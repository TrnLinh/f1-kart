import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import geography from '../src/track/data/monza-2026.json';
import { circuit } from '../src/track/circuits/monza.js';
import { createSceneryContext } from '../src/track/scenery/helpers.js';

function context() {
  const curve = new THREE.CatmullRomCurve3(geography.points.map(p => new THREE.Vector3(...p)), true, 'centripetal');
  curve.arcLengthDivisions = geography.points.length * 12;
  const length = curve.getLength(), count = Math.ceil(length / 3);
  const raw = curve.getSpacedPoints(count).slice(0, -1);
  const samples = raw.map((pos, i) => {
    const tangent = raw[(i + 1) % count].clone().sub(raw[(i - 1 + count) % count]);
    tangent.y = 0; tangent.normalize();
    return { pos, tangent, normal: new THREE.Vector3(-tangent.z, 0, tangent.x), bound: 16, dist: i / count * length };
  });
  const ctx = createSceneryContext({ id: 'monza', geography, roadWidth: 12 }, { samples }, { heightAt: () => 0 });
  ctx.quality = 'high'; ctx.qualityGroups = [];
  return ctx;
}

describe('Monza metric fallback', () => {
  it('retains metre scale, source uncertainty and separate lap namespace', () => {
    const ctx = context(), length = ctx.samples.at(-1).dist * ctx.n / (ctx.n - 1);
    expect(Math.abs(length - 5793)).toBeLessThan(35);
    expect(geography.coordinates.horizontalCrs).toBe('EPSG:32632');
    expect(geography.coordinates.verticalDatum).toContain('Unknown');
    expect(geography.sources[1].locationKey).toBe('18738b090bb0bcc9');
    expect(Math.max(...geography.points.map(p => p[1]))).toBeGreaterThan(14);
    expect(circuit.timingId).not.toBe('monza');
    expect(geography.terrain).toBeUndefined();
    expect(geography.imagery).toBeUndefined();
  });
  it('builds deterministic instanced forest, landmarks and a switchable high tier with road clearance', () => {
    const a = context(), b = context();
    circuit.detailScenery(a); circuit.detailScenery(b);
    const forestA = a.group.children.filter(g => g.userData.treeCount), forestB = b.group.children.filter(g => g.userData.treeCount);
    expect(forestA.map(g => g.userData.placements)).toEqual(forestB.map(g => g.userData.placements));
    expect(forestA.reduce((sum, g) => sum + g.userData.treeCount, 0)).toBe(3300);
    expect(a.qualityGroups).toHaveLength(1);
    expect(a.group.children.some(g => g.name.includes('pit garages'))).toBe(true);
    expect(a.group.children.filter(g => g.name.includes('supported grandstand')).length).toBeGreaterThan(2);
    for (const g of forestA) for (const [x, z] of g.userData.placements) expect(a.isClear(x, z, 8)).toBe(true);
    let calls = 0;
    a.group.traverse(o => { if (o.isMesh) calls++; });
    expect(calls).toBeLessThan(200); // Spatial crowns plus cheap tier-wide trunks/bushes.
  });
});
