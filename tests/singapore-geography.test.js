import { describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
import data from '../src/track/data/singapore-2026.json';
import { bakeSingapore,svy21,latlonsKey } from '../scripts/bake-singapore.mjs';

const source=readFileSync(new URL('../scratch/sg-2008.geojson',import.meta.url));
const cache=readFileSync(new URL('../scratch/elev-singapore.json',import.meta.url));
describe('Singapore metric reconstruction provenance and coordinates',()=>{
  it('reproduces the checked-in bake entirely offline from exact inherited locations',()=>{
    expect(bakeSingapore(source,cache)).toEqual(data);
    expect(data.elevation.exactLocationFingerprint).toBe('514be771eb42e7f6');
    expect(latlonsKey(data.elevation.queriedLocations)).toBe('514be771eb42e7f6');
    expect(data.points.length).toBe(493);
    expect(data.elevation.estimated).toBe(true);
    expect(data.reconstruction.layoutVerifiedForTargetSeason).toBe(false);
  });
  it('rejects a stale keyed cache and any nonfinite profile instead of silently using wrong heights',()=>{
    const stale=JSON.parse(cache);stale.key='wrong-locations';
    expect(()=>bakeSingapore(source,JSON.stringify(stale))).toThrow(/mismatch/);
    const bad=JSON.parse(cache);bad.values[12]=null;
    expect(()=>bakeSingapore(source,JSON.stringify(bad))).toThrow(/mismatch/);
    const changed=JSON.parse(source);changed.features[0].geometry.coordinates[3][0]+=0.00005;
    expect(()=>bakeSingapore(JSON.stringify(changed),cache)).toThrow(/mismatch/);
  });
  it('matches SLA published origin and BASE7 SVY21 reference coordinates',()=>{
    const origin=svy21(103+50/60,1+22/60);
    expect(origin[0]).toBeCloseTo(28001.642,6);expect(origin[1]).toBeCloseTo(38744.572,6);
    const base7=svy21(103+49/60+31.975227/3600,1+22/60+2.915414/3600);
    expect(Math.abs(base7[0]-27135.303)).toBeLessThan(0.02);
    expect(Math.abs(base7[1]-38834.121)).toBeLessThan(0.02);
  });
  it('retains the post-2023 Raffles Avenue straight, metric dimensions, and correctly framed Flyer',()=>{
    const length=data.points.reduce((sum,a,i)=>{const b=data.points[(i+1)%data.points.length];return sum+Math.hypot(a[0]-b[0],a[2]-b[2]);},0);
    expect(length).toBeGreaterThan(4900);expect(length).toBeLessThan(4960);
    const [E1,N1]=svy21(103.8578,1.289725),[E2,N2]=svy21(103.8605,1.28958);
    const first=[E1-data.coordinateSystem.origin.easting,data.coordinateSystem.origin.northing-N1];
    const last=[E2-data.coordinateSystem.origin.easting,data.coordinateSystem.origin.northing-N2];
    const straight=data.points.filter(p=>p[0]>first[0]&&p[0]<last[0]&&p[2]>first[1]-10&&p[2]<last[1]+10);
    expect(straight.length).toBeGreaterThan(27);
    const flyer=data.landmarks.find(l=>l.name==='Singapore Flyer');
    expect(flyer.diameter).toBe(150);expect(flyer.height).toBe(165);expect(flyer.capsules).toBe(28);
    expect(flyer.x).toBeGreaterThan(600);expect(flyer.z).toBeGreaterThan(100);
    expect(data.coordinateSystem.vertical).toContain('NOT Singapore Height Datum');
  });
});
