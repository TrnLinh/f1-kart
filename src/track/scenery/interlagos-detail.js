// Metric, deterministic estimates. No race-day layout, city footprint or
// building height in this module is presented as mapped/surveyed geometry.
import * as THREE from 'three';
import { footprintClear, foundation } from './interlagos-foundations.js';

const COLORS = [0xc7b89d, 0xd4cbbb, 0xa88162, 0xb99b80, 0xaab0a4, 0xb4a092];
const SEATS = [0xd2bf56, 0x467659, 0x567b90];

export function interlagosDetail(ctx) {
  const { group, samples, n, rand, groundAt, isClear } = ctx;
  group.name = 'Interlagos estimated pit complex, amphitheatre and urban hills';
  const detail = new THREE.Group();
  detail.name = 'Interlagos seats, glazing and roof detail';
  group.add(detail);
  if (ctx.qualityGroups) ctx.qualityGroups.push(detail);
  detail.visible = ctx.quality !== 'low';
  const batches = new Map(), placements=[];
  const matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion();
  const material = (color, roughness = .9, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mats = {
    concrete: material(0xb9b8a9), pale: material(0xdbd8c8), steel: material(0x67746c, .48, .6),
    roof: material(0x8c9987, .7, .25), door: material(0x747b75, .7, .2),
    dark: material(0x263b3c,.6), glass: material(0x577c86,.25,.25),
    trunk: material(0x665640), leaf: material(0x4a6c42), urban: material(0xffffff),
    seats: material(0xffffff), terracotta: material(0x866b53),
  };
  const unitBox = new THREE.BoxGeometry(1,1,1);
  const unitCrown = new THREE.IcosahedronGeometry(1,1);
  const unitTrunk = new THREE.CylinderGeometry(.75,1,1,5);
  function instance(key, geo, mat, pos, scale, angle=0, color=null, high=false) {
    const batchKey = `${key}:${high}`;
    if (!batches.has(batchKey)) batches.set(batchKey,{geo,mat,rows:[],high});
    quaternion.setFromAxisAngle(new THREE.Vector3(0,1,0),angle);
    matrix.compose(new THREE.Vector3(...pos),quaternion,new THREE.Vector3(...scale));
    batches.get(batchKey).rows.push({matrix:matrix.clone(),color});
  }
  function at(distance) {
    const fraction = ((distance % samples.at(-1).dist) + samples.at(-1).dist) % samples.at(-1).dist;
    return samples[Math.min(n-1,Math.round(fraction/samples.at(-1).dist*(n-1)))];
  }
  function anchor(s,side,offset,width,depth) {
    const x=s.pos.x+s.normal.x*side*offset, z=s.pos.z+s.normal.z*side*offset;
    if(!footprintClear(ctx,x,z,s.tangent,s.normal,width/2,depth/2,5))return null;
    const angle=Math.atan2(-s.tangent.z,s.tangent.x),heights=[];
    for(let u=-width/2;u<=width/2+.001;u+=width/Math.ceil(width/4))for(let v=-depth/2;v<=depth/2+.001;v+=depth/Math.ceil(depth/4))heights.push(groundAt(x+s.tangent.x*u+s.normal.x*v,z+s.tangent.z*u+s.normal.z*v));
    const result={x,z,y:Math.max(...heights)+.03,angle,s,width,depth,side};placements.push(result);return result;
  }

  function local(a,key,mat,x,y,z,w,h,d,color=null,high=false) {
    const c=Math.cos(a.angle),s=Math.sin(a.angle);
    instance(key,unitBox,mat,[a.x+c*x+s*z,a.y+y,a.z-s*x+c*z],[w,h,d],a.angle,color,high);
  }

  // Official municipal reference: 23 boxes. Their module footprint and
  // architectural treatment here are estimates, safely behind the boundary.
  let garages=0;
  for(let i=0;i<23;i++) {
    const s=at(25+i*8.1),a=anchor(s,-1,s.bound+31,8.4,26);
    if(!a) continue;
    garages++;
    local(a,'garage-body',mats.pale,0,4,-1,7.8,8,18);
    local(a,'garage-open',mats.dark,0,2.25,8.07,6.6,4.5,.12);
    local(a,'door',mats.door,0,2.95,8.2,6.5,2.5,.14);
    for(let rib=0;rib<10;rib++) local(a,'door-rib',mats.steel,0,1.8+rib*.26,8.31,6.5,.045,.05,null,true);
    local(a,'garage-canopy',mats.roof,0,4.7,9,8,.22,4);
    local(a,'pit-fascia',mats.roof,0,8.05,0,8.2,.5,20);
    local(a,'pit-window',mats.glass,0,6.4,8.13,6.8,1.6,.1,null,true);
    for(const x of [-3.45,0,3.45]) local(a,'window-mullion',mats.pale,x,6.4,8.24,.1,1.8,.1,null,true);
    for(const x of [-3.2,3.2]) local(a,'canopy-post',mats.steel,x,2.3,10,.16,4.6,.16);
    local(a,'pit-apron',mats.concrete,0,.05,11,8.1,.15,3.7);
  }
  // Timing/control block adjacent to the garages; no facade artwork copied.
  const controlSample=at(228), control=anchor(controlSample,-1,controlSample.bound+33,19,21);
  if(control) {
    local(control,'control',mats.pale,0,7,-1,17,14,18);
    local(control,'control-glass',mats.glass,0,10,8.08,16,3.8,.15);
    local(control,'control-roof',mats.roof,0,14.2,0,19,.5,21);
  }

  // Amphitheatre: stepped seating grouped along the start straight and the
  // outer bowl. Independent foundations follow the coarse terrain.
  let stands=0;
  const length=samples.at(-1).dist;
  const standSites=[...Array.from({length:9},(_,i)=>[40+i*22,1,true]),
    ...Array.from({length:5},(_,i)=>[length*.28+i*22,-1,false]),
    ...Array.from({length:6},(_,i)=>[length*.83+i*22,1,false])];
  for(const [distance,side,covered] of standSites) {
    const s=at(distance),a=anchor(s,side,s.bound+27,22,26);
    if(!a) continue;
    stands++;
    // local +z follows the normal: higher tiers recede away from the road.
    for(let row=0;row<10;row++) {
      const z=side*(-8.4+row*1.85), y=1.5+row*.8;
      local(a,'terrace',mats.concrete,0,y,z,20,.3,1.9);
      local(a,'riser',mats.pale,0,y+.25,z+side*.87,20,.8,.16);
      for(const x of [-8.5,0,8.5]) {
        const h=y+.4;
        local(a,'stand-leg',mats.steel,x,h/2,z,.22,h,.22);
      }
      if(row%3===0) local(a,'aisle',mats.dark,0,y+.22,z,1.2,.1,1.75);
      for(let col=0;col<30;col++) {
        if(col===14 || col===15) continue;
        const x=-9.3+col*.64;
        local(a,'seat-pan',mats.seats,x,y+.39,z,.5,.15,.48,SEATS[(row+Math.floor(col/10))%3],true);
        local(a,'seat-back',mats.seats,x,y+.63,z+side*.2,.5,.55,.12,SEATS[(row+Math.floor(col/10))%3],true);
      }
    }
    if(covered) {
      local(a,'stand-roof',mats.roof,0,11.4,0,22,.25,25);
      for(const x of [-9,9]) {
        local(a,'roof-column',mats.steel,x,5.6,side*9,.3,11.2,.3);
        local(a,'roof-beam',mats.steel,x,11,0,.22,.5,25);
      }
    }
    for(const x of [-9.8,9.8]) local(a,'stand-rail',mats.steel,x,6,0,.08,.08,22);
  }

  // Municipal 2024/2025 improvement descriptions: new three-floor centre
  // behind the paddock. Scale and architectural treatment remain estimates.
  let hospitality=null;
  for(const offset of [108,138,168]){if(hospitality)break;hospitality=anchor(at(125),-1,offset,226,34);}
  if(hospitality){
    hospitality.feature='hospitality';
    for(let floor=0;floor<3;floor++){
      const y=2.8+floor*5.2;
      local(hospitality,'hospitality-floor',mats.pale,0,y,-1,220,4.8,28);
      local(hospitality,'hospitality-glass',mats.glass,0,y+.2,13.05,218,3.2,.15);
      local(hospitality,'hospitality-rear-glass',mats.glass,0,y+.2,-15.05,210,2.8,.15);
      for(const x of [-110.05,110.05])local(hospitality,'hospitality-end-glass',mats.glass,x,y+.2,-1,.15,2.8,24);
      local(hospitality,'hospitality-balcony',mats.concrete,0,y-2.4,14.2,222,.3,4.4);
      for(let x=-105;x<=105;x+=7)local(hospitality,'hospitality-frame',mats.steel,x,y+.1,13.25,.16,3.4,.2,null,true);
      local(hospitality,'hospitality-rail',mats.steel,0,y-1.4,16.3,222,.12,.12);
    }
    local(hospitality,'hospitality-roof',mats.pale,0,16.3,0,224,.45,33);
    for(let x=-106;x<110;x+=14)local(hospitality,'hospitality-sunshade',mats.roof,x,16.8,0,.3,.7,32,null,true);
  }
  for(const a of placements){
    const g=new THREE.Group();g.name=a.feature==='hospitality'?'Interlagos estimated three-floor hospitality centre':'Interlagos grounded landmark platform';g.position.set(a.x,a.y,a.z);g.rotation.y=a.angle;
    g.userData.footprint={x:a.x,z:a.z,tangent:a.s.tangent.toArray(),normal:a.s.normal.toArray(),halfLength:a.width/2,halfDepth:a.depth/2};g.userData.feature=a.feature??'pit-or-stand';foundation(ctx,g);group.add(g);
  }
  const reservedModel=(x,z,radius=0)=>placements.some(a=>{const dx=x-a.x,dz=z-a.z;return Math.abs(dx*a.s.tangent.x+dz*a.s.tangent.z)<a.width/2+radius&&Math.abs(dx*a.s.normal.x+dz*a.s.normal.z)<a.depth/2+radius;});

  // Street clusters stay outside the circuit bounds. Muted masonry and
  // terracotta replace the former multicoloured boxes inside the infield.
  const xs=samples.map(s=>s.pos.x),zs=samples.map(s=>s.pos.z);
  const bounds={minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)};
  let houses=0,trees=0;
  for(let block=0;block<10;block++) {
    const west=block<5;
    const bx=(west?bounds.minX-145:bounds.maxX+145)+(rand()-.5)*80;
    const bz=bounds.minZ+(block%5+.5)/5*(bounds.maxZ-bounds.minZ);
    for(let row=0;row<5;row++) for(let col=0;col<6;col++) {
      const x=bx+(col-2.5)*19,z=bz+(row-2)*23;
      const w=9+rand()*4,d=11+rand()*5,h=5+Math.floor(rand()*3)*3;
      if(!isClear(x,z,Math.hypot(w,d)/2+8)||reservedModel(x,z,Math.hypot(w,d)/2+2)) continue;
      const heights=[];for(let xx=-w/2;xx<=w/2+.001;xx+=w/3)for(let zz=-d/2;zz<=d/2+.001;zz+=d/3)heights.push(groundAt(x+xx,z+zz));
      const y=Math.max(...heights)+.02,color=COLORS[Math.floor(rand()*COLORS.length)],bottom=Math.min(...heights)-.2;
      instance('city-foundation',unitBox,mats.concrete,[x,(y+bottom)/2,z],[w+.2,y-bottom,d+.2]);
      houses++;
      instance('city',unitBox,mats.urban,[x,y+h/2,z],[w,h,d],0,color);
      instance('city-roof',unitBox,mats.terracotta,[x,y+h+.25,z],[w+.6,.5,d+.6]);
      for(let floor=0;floor<Math.floor(h/3);floor++) for(const dx of [-w*.28,w*.28]) {
        instance('city-window',unitBox,mats.dark,[x+dx,y+1.8+floor*3,z-d/2-.02],[1.25,1.2,.1],0,null,true);
      }
    }
  }
  // Broadleaf crowns and palms; trees must clear the building/stand reserve.
  function reserved(x,z) {
    return (x<bounds.minX-60 || x>bounds.maxX+60) || samples.slice(0,80).some(s=>Math.hypot(x-s.pos.x,z-s.pos.z)<85);
  }
  for(let tries=0;tries<2800 && trees<460;tries++) {
    const s=samples[Math.floor(rand()*n)],side=rand()<.5?-1:1;
    const off=s.bound+36+rand()*90;
    const x=s.pos.x+s.normal.x*off*side+(rand()-.5)*30,z=s.pos.z+s.normal.z*off*side+(rand()-.5)*30;
    if(!isClear(x,z,8)||reserved(x,z)||reservedModel(x,z,8)) continue;
    // Keep the estimated stand zones clear too.
    if(standSites.some(([d])=>Math.hypot(x-at(d).pos.x,z-at(d).pos.z)<70)) continue;
    const y=groundAt(x,z),h=7+rand()*8,r=3+rand()*2;
    instance('tree-trunk',unitTrunk,mats.trunk,[x,y+h*.35,z],[.5,h*.7,.5]);
    instance('tree-crown',unitCrown,mats.leaf,[x,y+h*.73,z],[r,h*.35,r],rand()*Math.PI,0x426a3d);
    if(trees%3===0) instance('tree-crown',unitCrown,mats.leaf,[x+1.4,y+h*.6,z-1],[r*.8,h*.25,r*.8],rand()*Math.PI,0x59794a);
    trees++;
  }
  for(const [key,b] of batches) {
    const mesh=new THREE.InstancedMesh(b.geo,b.mat,b.rows.length);
    mesh.name=`Interlagos ${key}`;
    b.rows.forEach((row,i)=>{mesh.setMatrixAt(i,row.matrix);if(row.color!==null)mesh.setColorAt(i,new THREE.Color(row.color));});
    mesh.instanceMatrix.needsUpdate=true;
    mesh.castShadow=!b.high;mesh.receiveShadow=true;
    mesh.computeBoundingSphere();
    (b.high?detail:group).add(mesh);
  }
  group.userData.interlagos={garages,stands,houses,trees,hospitalityFloors:hospitality?3:0,estimated:true};
  group.userData.interlagosPlacements=placements.map(a=>({x:a.x,z:a.z,y:a.y,angle:a.angle,side:a.side,feature:a.feature??"pit-or-stand",width:a.width,depth:a.depth}));
}
