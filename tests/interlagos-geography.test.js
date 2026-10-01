import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import geography from '../src/track/data/interlagos-2026.json';
import { buildTrack } from '../src/track/builder.js';
import { trackById } from '../src/track/layouts.js';
import { createSceneryContext } from '../src/track/scenery/helpers.js';
import { rasterHeightAt, roadGroundHeight } from '../src/track/heightfield.js';
import { interlagosDetail } from '../src/track/scenery/interlagos-detail.js';

// Geometry assertions run without a browser canvas; textures are checked in
// the Playwright runtime, not mirrored by a fabricated canvas implementation.
vi.mock('../src/track/textures.js', () => ({ makeNoiseTexture: () => null, makeGroundDetailTexture: () => null }));
vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) });

const layout = { ...trackById('interlagos'), points: geography.points };

describe('Interlagos metric fallback', () => {
  it('retains metre scale, a continuous coarse profile, and honest precision metadata', () => {
    const track=buildTrack(layout);
    expect(track.length).toBeGreaterThan(4250);
    expect(track.length).toBeLessThan(4340);
    expect(geography.coordinates.crs).toBe('EPSG:32723');
    expect(geography.layoutVerifiedForTargetSeason).toBe(false);
    expect(geography.terrain.kind).toBe('synthetic-idw');
    expect(geography.validation.elevationRequestFingerprint).toBe('63c4c9c831976db6');
    expect(Math.max(...track.samples.map(s=>Math.abs(s.grade)))).toBeLessThan(.22);
    const y=geography.points.map(p=>p[1]);
    expect(Math.abs(y.at(-1)-y[0])).toBeLessThan(1);
    expect(Math.max(...y)-Math.min(...y)).toBeGreaterThan(35);
  });
  it('covers the whole road corridor and clamps synthetic ground beneath the road', () => {
    const track=buildTrack(layout),f=geography.terrain;
    const base=rasterHeightAt(f),ground=roadGroundHeight(track.samples,base,track.halfWidth);
    expect(f.heights).toHaveLength(f.columns*f.rows);
    for(const s of track.samples.filter((_,i)=>i%7===0)) {
      expect(s.pos.x-f.minX).toBeGreaterThan(300);
      expect(s.pos.z-f.minZ).toBeGreaterThan(300);
      expect(f.minX+(f.columns-1)*f.cellSize-s.pos.x).toBeGreaterThan(300);
      expect(f.minZ+(f.rows-1)*f.cellSize-s.pos.z).toBeGreaterThan(300);
      expect(ground(s.pos.x,s.pos.z)).toBeCloseTo(s.pos.y,5);
    }
  });
  it('keeps the estimated landmark/vegetation budget finite and stable across quality tiers', () => {
    const track=buildTrack(layout);
    const ground=roadGroundHeight(track.samples,rasterHeightAt(geography.terrain),track.halfWidth);
    const make=(quality)=>{
      const ctx=createSceneryContext(layout,track,{heightAt:ground});
      ctx.quality=quality;ctx.qualityGroups=[];
      interlagosDetail(ctx);
      return ctx;
    };
    const high=make('high'),low=make('low');
    expect(high.group.userData.interlagos).toEqual(low.group.userData.interlagos);
    expect(high.group.userData.interlagos.garages).toBe(23);
    expect(high.group.userData.interlagos.stands).toBeGreaterThan(10);
    expect(high.group.userData.interlagos.houses).toBeGreaterThan(200);
    expect(high.group.userData.interlagos.trees).toBeGreaterThan(250);
    expect(high.qualityGroups).toHaveLength(1);
    expect(low.qualityGroups[0].visible).toBe(false);
    const matrix=new THREE.Matrix4();
    let calls=0;
    high.group.traverse(obj=>{
      if(!obj.isInstancedMesh)return;
      calls++;
      for(let i=0;i<obj.count;i++) {
        obj.getMatrixAt(i,matrix);
        expect(matrix.elements.every(Number.isFinite)).toBe(true);
      }
    });
    expect(calls).toBeLessThan(40);
  });
});
