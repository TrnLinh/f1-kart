import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import data from '../src/track/data/cota-2026.json';
import { circuit } from '../src/track/circuits/cota.js';
import { rasterHeightAt } from '../src/track/heightfield.js';
import { createTerrain } from '../src/track/terrain.js';
import { cotaDetail,footprintClear } from '../src/track/scenery/cota-detail.js';
function context(){
  const curve=new THREE.CatmullRomCurve3(data.points.map(p=>new THREE.Vector3(...p)),true,'centripetal');
  curve.arcLengthDivisions=data.points.length*12;
  const n=Math.ceil(curve.getLength()/3),pts=curve.getSpacedPoints(n).slice(0,-1);
  const samples=pts.map((pos,i)=>{const tangent=pts[(i+1)%n].clone().sub(pts[(i+n-1)%n]);tangent.y=0;tangent.normalize();
    return{pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),bound:circuit.roadWidth/2+circuit.boundary};});
  let seed=88;
  return{curve,samples,group:new THREE.Group(),qualityGroups:[],quality:'high',groundAt:rasterHeightAt(data.terrain),
    rand:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;},
    isClear:(x,z,m)=>samples.every(s=>Math.hypot(s.pos.x-x,s.pos.z-z)>=s.bound+m)};
}
describe('COTA metric historical trace and licensed measured terrain',()=>{
  it('pins complete raw inputs and preserves the measured climb rather than length-compressing it',()=>{
    const ctx=context(),f=data.terrain;
    expect(f.heights).toHaveLength(f.columns*f.rows);expect(f.heights.every(Number.isFinite)).toBe(true);
    expect(f.cellSize).toBe(10);expect(Math.abs(ctx.curve.getLength()-5513)).toBeLessThan(20);
    expect(data.stats.startToFirstTurnClimbMetres).toBeGreaterThan(25);
    expect(data.stats.roadHeightRangeMetres).toBeGreaterThan(30);
    expect(data.sources.terrain.surveyDates).toBe('2017-01-28 to 2017-03-22');
    expect(data.sources.terrain.sourceMetadata.VerticalDatum).toContain('1988');
    expect(circuit.reconstruction.layoutVerifiedForTargetSeason).toBe(false);
    for(const[x,y,z]of data.points){
      expect(x-f.minX).toBeGreaterThan(250);expect(z-f.minZ).toBeGreaterThan(250);
      expect(f.minX+(f.columns-1)*10-x).toBeGreaterThan(250);expect(f.minZ+(f.rows-1)*10-z).toBeGreaterThan(250);
      expect(Math.abs(ctx.groundAt(x,z)-y)).toBeLessThan(.29);
    }
    for(const[file,hash]of[['cota-centerline-source.geojson',data.sources.centerline.sha256],['cota-usgs-dtm-10m.tif',data.sources.terrain.sha256]]){
      expect(createHash('sha256').update(readFileSync(new URL(`../src/track/data/${file}`,import.meta.url))).digest('hex')).toBe(hash);
    }
  });
  it('keeps original tower/pit/stands clear of every branch, while preserving the silhouette in low graphics',()=>{
    const ctx=context();cotaDetail(ctx);const info=ctx.group.userData.cota;
    console.log('COTA scene',info.instanceCounts,info.landmarks.map(l=>l.name));
    expect(info.landmarks.some(l=>l.name.includes('Observation tower'))).toBe(true);
    expect(info.landmarks.some(l=>l.name==='Pit facade')).toBe(true);
    expect(info.landmarks.length).toBeGreaterThanOrEqual(6);
    for(const l of info.landmarks)expect(footprintClear(ctx,l.pose,l.length,l.depth)).toBe(true);
    expect(ctx.qualityGroups).toHaveLength(1);expect(ctx.qualityGroups[0].children.length).toBeGreaterThan(0);
    expect(info.instanceCounts.high).toBeGreaterThan(6000);
    ctx.qualityGroups[0].visible=false;
    expect(ctx.group.children.filter(o=>o.isInstancedMesh).length).toBeLessThan(100);
    ctx.qualityGroups[0].visible=true;expect(ctx.qualityGroups[0].visible).toBe(true);
  });
  it('keeps the source-supported amphitheatre fan off every road and faces its seats toward the stage',()=>{
    const ctx=context();cotaDetail(ctx);ctx.group.updateMatrixWorld(true);
    const fan=ctx.group.getObjectByName('COTA original amphitheatre fan terraces');
    expect(fan).toBeTruthy();expect(ctx.group.userData.cota.amphitheatre.terracePatches).toBeGreaterThan(400);
    const pos=fan.geometry.attributes.position;
    for(let i=0;i<pos.count;i++)expect(ctx.isClear(pos.getX(i),pos.getZ(i),5.99)).toBe(true);
    const tower=ctx.group.userData.cota.landmarks.find(l=>l.name.includes('Observation tower')).pose;
    const stage=new THREE.Vector3(tower.x-43,0,tower.z),matrix=new THREE.Matrix4();let checked=0;
    ctx.qualityGroups[0].traverse(mesh=>{
      if(!mesh.isInstancedMesh)return;
      mesh.userData.cotaRoles?.forEach((role,i)=>{if(role?.kind!=='amphitheatreSeat')return;
        mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
        const seat=new THREE.Vector3().setFromMatrixPosition(matrix),front=new THREE.Vector3(0,0,-1).transformDirection(matrix),toStage=stage.clone().sub(seat);toStage.y=0;toStage.normalize();
        expect(front.dot(toStage)).toBeGreaterThan(.99);checked++;
      });
    });
    expect(checked).toBeGreaterThan(500);
    ctx.qualityGroups[0].visible=false;expect(fan.parent).toBe(ctx.group);expect(fan.visible).toBe(true);
  });
  it('grounds the actual terrace meshes and connects every rendered support to concrete or canopy beams',()=>{
    const ctx=context();
    const terrain=createTerrain({layout:circuit,samples:ctx.samples,halfWidth:circuit.roadWidth/2},circuit.theme);
    ctx.groundAt=terrain.heightAt;cotaDetail(ctx);ctx.group.updateMatrixWorld(true);terrain.mesh.updateMatrixWorld(true);
    const ground=terrain.mesh.children[0],attr=ground.geometry.attributes.position,cols=ground.geometry.parameters.widthSegments+1;
    const cell=ground.geometry.parameters.width/(cols-1),minX=attr.getX(0)+ground.position.x,minZ=attr.getZ(0)+ground.position.z;
    // Interpolate the displayed triangles, not the source raster or stored
    // claimed support heights. This catches gaps in the actual rendered scene.
    const meshGroundAt=(x,z)=>{
      const c0=(x-minX)/cell,r0=(z-minZ)/cell,c=Math.floor(c0),r=Math.floor(r0),u=c0-c,v=r0-r;
      const a=attr.getY(r*cols+c),b=attr.getY((r+1)*cols+c),d=attr.getY(r*cols+c+1),e=attr.getY((r+1)*cols+c+1);
      return u+v<=1?(1-u-v)*a+u*d+v*b:(1-u)*b+(1-v)*d+(u+v-1)*e;
    };
    const supports=[],beams=[],terraces=new Map(),canopies=new Map();
    ctx.group.traverse(o=>{
      const part=o.userData.cotaStand;
      if(part?.component==='terraces')terraces.set(part.anchor,o);
      if(part?.component==='canopy')canopies.set(part.anchor,o);
      if(!o.isInstancedMesh)return;
      o.userData.cotaRoles?.forEach((role,i)=>{
        if(!role)return;const matrix=new THREE.Matrix4();o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld);
        const object={...role,matrix};if(role.kind==='roofBeam')beams.push(object);else if(['roofPost','terracePost'].includes(role.kind))supports.push(object);
      });
    });
    expect(terraces.size).toBe(5);expect(canopies.size).toBe(5);expect(supports.length).toBeGreaterThan(500);
    let firstRowMaxGap=-Infinity;
    for(const mesh of terraces.values())for(const i of mesh.userData.cotaStand.firstRow){
      const point=new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i).applyMatrix4(mesh.matrixWorld);
      const gap=point.y-meshGroundAt(point.x,point.z);firstRowMaxGap=Math.max(firstRowMaxGap,gap);
      expect(gap).toBeGreaterThan(.65);expect(gap).toBeLessThan(3);
    }
    const ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
    for(const support of supports){
      const bottom=new THREE.Vector3(0,-.5,0).applyMatrix4(support.matrix),top=new THREE.Vector3(0,.5,0).applyMatrix4(support.matrix);
      const contact=bottom.y-meshGroundAt(bottom.x,bottom.z);
      expect(contact).toBeLessThan(.03);expect(contact).toBeGreaterThan(-.4);
      if(support.kind==='roofPost'){
        expect(beams.some(beam=>{
          if(beam.stand!==support.stand)return false;
          const p=top.clone().applyMatrix4(beam.matrix.clone().invert());
          return Math.abs(p.x)<=.51&&Math.abs(p.y)<=.51&&Math.abs(p.z)<=.51;
        })).toBe(true);
      }else{
        ray.set(top.clone().addScaledVector(down,-.5),down);
        const hits=ray.intersectObject(terraces.get(support.stand),false).filter(h=>Math.abs(h.point.y-top.y)<.4);
        expect(hits.length).toBeGreaterThanOrEqual(2);
        expect(top.y).toBeGreaterThanOrEqual(Math.min(...hits.map(h=>h.point.y))-.03);
        expect(top.y).toBeLessThanOrEqual(Math.max(...hits.map(h=>h.point.y))+.03);
      }
    }
    for(const beam of beams){
      const top=new THREE.Vector3(0,.5,0).applyMatrix4(beam.matrix),canopy=canopies.get(beam.stand);
      const landmark=ctx.group.userData.cota.landmarks.find(l=>l.name===`${beam.stand} supported stand`),p=landmark.pose;
      let hits=[];
      for(const offset of[0,.01,-.01]){
        ray.set(new THREE.Vector3(top.x+p.tx*offset,top.y+1,top.z+p.tz*offset),down);
        hits=ray.intersectObject(canopy,false);if(hits.length)break;
      }
      expect(hits.length).toBeGreaterThanOrEqual(2);
      expect(top.y).toBeGreaterThanOrEqual(Math.min(...hits.map(h=>h.point.y))-.04);
      expect(top.y).toBeLessThanOrEqual(Math.max(...hits.map(h=>h.point.y))+.04);
    }
    ctx.qualityGroups[0].visible=false;
    expect([...terraces.values(),...canopies.values()].every(o=>o.visible&&o.parent===ctx.group)).toBe(true);
    console.log('COTA actual support contacts',supports.length,'canopy beams',beams.length,'maximum front terrace clearance',firstRowMaxGap);
  });
  it('rejects a footprint with a road branch through its interior',()=>{
    const ctx={isClear:(x,z,m)=>Math.hypot(x,z)>m+2};
    expect(footprintClear(ctx,{x:0,z:0,tx:1,tz:0,nx:0,nz:1},100,40)).toBe(false);
  });
});
