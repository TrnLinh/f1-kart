import {describe,it,expect} from 'vitest';
import * as THREE from 'three';
import {fitCircuitPreview} from '../src/trackViewer.js';
import {TRACKS} from '../src/track/layouts.js';

describe('circuit preview framing',()=>{
  it('fits every circuit at narrow and wide panel sizes without cropping',()=>{
    for(const track of TRACKS)for(const aspect of [.7,300/340,1.5]){
      const points=track.points.map(p=>new THREE.Vector3(...p)),camera=new THREE.OrthographicCamera();
      fitCircuitPreview(camera,points,aspect);
      const screen=points.map(p=>p.clone().project(camera));
      for(const p of screen){expect(Math.abs(p.x)).toBeLessThan(.86);expect(Math.abs(p.y)).toBeLessThan(.86);expect(Math.abs(p.z)).toBeLessThan(1);}
      const extent=Math.max(...screen.map(p=>p.x))-Math.min(...screen.map(p=>p.x));
      const height=Math.max(...screen.map(p=>p.y))-Math.min(...screen.map(p=>p.y));
      expect(Math.max(extent,height)).toBeGreaterThan(1.65);
    }
  });
});
