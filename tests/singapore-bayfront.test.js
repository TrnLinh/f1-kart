import {describe,it,expect,vi,beforeAll,afterAll} from 'vitest';
import * as THREE from 'three';
import {circuit} from '../src/track/circuits/singapore.js';
import {buildTrack} from '../src/track/builder.js';
import {createTerrain} from '../src/track/terrain.js';
import {createSceneryContext} from '../src/track/scenery/helpers.js';
import {addSingaporeBayfront} from '../src/track/scenery/singapore-bayfront.js';
import reference from '../src/track/data/singapore-surroundings-reference-2026.json';
import {svy21} from '../scripts/bake-singapore.mjs';
vi.mock('../src/track/textures.js',async()=>{const{Texture}=await import('three');return{makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()}});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));afterAll(()=>vi.unstubAllGlobals());
function setup(){const layout={id:'singapore',roadWidth:9,boundary:3,...circuit},track=buildTrack(layout),terrain=createTerrain(track,layout.theme),ctx=createSceneryContext(layout,track,terrain),core=new THREE.Group(),high=new THREE.Group();ctx.group.add(core,high);const features=addSingaporeBayfront(ctx,core,high);ctx.group.updateMatrixWorld(true);return{ctx,track,core,high,features};}
describe('Singapore source-supported original bayfront landmarks',()=>{
  it('uses the road SVY21 frame for estimated anchors and retains distinct source/height limits',()=>{
    const origin=circuit.geography.coordinateSystem.origin;
    for(const a of Object.values(reference.estimatedAnchors)){const[e,n]=svy21(...a.lonLat);expect(Math.hypot(a.localXZ[0]-(e-origin.easting),a.localXZ[1]-(origin.northing-n))).toBeLessThan(.2);}
    expect(reference.coordinateLimits).toContain('No measured');
  });
  it('keeps actual museum/helix vertices clear of all roads and preserves essential silhouettes in low graphics',()=>{
    const{ctx,track,core,high,features}=setup();expect(features.map(f=>f.name)).toEqual(['ArtScience Museum','Helix Bridge']);
    const museum=core.getObjectByName('ArtScience Museum — original ten-frond silhouette');expect(museum.children.filter(o=>o.name.startsWith('ArtScience original white frond'))).toHaveLength(10);
    const helix=features.find(f=>f.name==='Helix Bridge');expect(helix.length).toBeGreaterThan(275);expect(helix.length).toBeLessThan(285);
    const m=new THREE.Matrix4(),p=new THREE.Vector3();let tested=0,minGap=Infinity;
    core.traverse(mesh=>{if(!mesh.isMesh)return;const a=mesh.geometry.attributes.position;
      for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
        if(mesh.isInstancedMesh){mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld);}else m.copy(mesh.matrixWorld);
        for(let k=0;k<a.count;k++){p.fromBufferAttribute(a,k).applyMatrix4(m);let distance=Infinity;
          for(const s of track.samples)distance=Math.min(distance,Math.hypot(p.x-s.pos.x,p.z-s.pos.z)-s.bound);
          minGap=Math.min(minGap,distance);expect(distance).toBeGreaterThan(3);tested++;
        }
      }
    });
    high.visible=false;expect(museum.visible&&museum.parent===core).toBe(true);expect(core.getObjectByName('Helix Bridge — original curved illuminated double spiral').visible).toBe(true);
    let lights=0;ctx.group.traverse(o=>{if(o.isLight)lights++});expect(lights).toBe(0);
    console.log('Singapore bayfront actual vertices',tested,'minimum corridor clearance',minGap,'estimated Helix length',helix.length);
  });
});
