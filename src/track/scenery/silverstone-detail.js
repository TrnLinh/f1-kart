import * as THREE from 'three';
import { treeGeometry, treeMaterial } from './foliage.js';
import geography from '../data/silverstone-2026.json';
import { silverstonePhotoLandmarks, silverstoneParcelContains, silverstoneParcelsOverlap } from './silverstone-photo-landmarks.js';

// Original parametric landmark interpretation, in metres. No aerial images,
// copied building meshes or claim of surveyed race-day object positions.
const PALETTE = {
  silver: 0xc7cac9, dark: 0x29343c, glass: 0x344e60,
  concrete: 0x969b98, blue: 0x31566e, red: 0x9a4140,
};

export function nearestSample(samples, point) {
  let best = samples[0], distance = Infinity;
  for (const s of samples) {
    const d = (s.pos.x - point[0]) ** 2 + (s.pos.z - point[1]) ** 2;
    if (d < distance) { best = s; distance = d; }
  }
  return best;
}

// Validate the complete footprint, including interior rows, against *all*
// branches. Narrow curving track sections cannot hide between corner checks.
export function footprintClear(ctx, pose, length, depth, margin = 3) {
  const nx = Math.ceil(length / 5), nz = Math.ceil(depth / 5);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    const x = (i / nx - .5) * length, z = (j / nz - .5) * depth;
    const p = localPoint(pose, x, z);
    if (!ctx.isClear(p.x, p.z, margin + 3.6)) return false;
  }
  return true;
}

function localPoint(p, x, z) {
  return { x: p.x + p.tx * x + p.nx * z, z: p.z + p.tz * x + p.nz * z };
}

function placedPose(ctx, anchor, side, length, depth, initialOffset) {
  const s = nearestSample(ctx.samples, geography.referenceAnchors[anchor]);
  for (let offset = initialOffset; offset <= initialOffset + 60; offset += 10) {
    const p = { x: s.pos.x + s.normal.x * side * offset,
      z: s.pos.z + s.normal.z * side * offset,
      tx: s.tangent.x, tz: s.tangent.z, nx: s.normal.x * side, nz: s.normal.z * side };
    // Cross axes are always a right-handed x/y/z frame, irrespective of side.
    p.nx = -p.tz; p.nz = p.tx;
    if (footprintClear(ctx, p, length, depth)) {
      p.y = ctx.groundAt(p.x,p.z); p.side = side; return p;
    }
  }
  return null;
}

function box(batch, pose, x,y,z, w,h,d, color) {
  const p = localPoint(pose,x,z);
  batch.push({x:p.x,y:pose.y+y,z:p.z,w,h,d,
    angle:Math.atan2(-pose.tz,pose.tx),color});
}

function flush(group, batch, name, leaves) {
  if (!batch.length) return;
  const buckets = new Map();
  for(const p of batch) {
    const key=`${Math.floor(p.x/256)},${Math.floor(p.z/256)},${p.shape??'box'}`;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(p);
  }
  const boxGeo=new THREE.BoxGeometry(1,1,1),crownGeo=treeGeometry();
  const material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.78});
  for(const [key,items] of buckets) {
  const canopy = items[0].shape === 'crown';
  const mesh = new THREE.InstancedMesh(canopy?crownGeo:boxGeo,canopy?leaves:material,items.length);
  mesh.name = `${name} ${key}`; mesh.castShadow = true; mesh.receiveShadow = true;
  const matrix = new THREE.Matrix4(), quat = new THREE.Quaternion(), color = new THREE.Color();
  items.forEach((p,i) => {
    quat.setFromAxisAngle(new THREE.Vector3(0,1,0),p.angle);
    matrix.compose(new THREE.Vector3(p.x,p.y,p.z),quat,new THREE.Vector3(p.w,p.h,p.d));
    mesh.setMatrixAt(i,matrix); mesh.setColorAt(i,color.set(p.color));
  });
  mesh.computeBoundingSphere(); group.add(mesh);
  }
}

function wing(ctx,main,detail) {
  const p = placedPose(ctx,'hamilton',1,390,38,72);
  if (!p) return;
  ctx.group.userData.silverstone.landmarks.push({name:'Wing',pose:p,length:390,depth:38});
  box(main,p,0,5.6,0,390,11.2,34,PALETTE.silver);
  box(main,p,0,9.1,-17.1,380,3.1,.35,PALETTE.glass);
  box(main,p,0,4.4,-18.2,392,.4,3.5,PALETTE.dark);
  // Angular tapering roof folds: silhouette remains present in low graphics.
  const segments = 8, span = 390/segments;
  const roofPos = [], roofIdx = [];
  for(let i=0;i<=segments;i++) {
    const x=-195+i*span, peak=13.4+(i%3===1?3.4:0);
    for(const [z,y] of [[-19,12],[0,peak],[19,12.8]]) {
      const q=localPoint(p,x,z); roofPos.push(q.x,p.y+y,q.z);
    }
    if(i<segments) for(let strip=0;strip<2;strip++) {
      const a=i*3+strip; roofIdx.push(a,a+3,a+1,a+1,a+3,a+4);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(roofPos,3));
  geo.setIndex(roofIdx); geo.computeVertexNormals();
  const roof = new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xe0e2df,roughness:.61,side:THREE.DoubleSide}));
  roof.name='Silverstone Wing folded roof'; roof.castShadow=true; ctx.group.add(roof);
  for(let i=0;i<41;i++) {
    const x=-189+i*9.45;
    box(main,p,x,2,-17.15,7.5,3.8,.3,PALETTE.dark);
    box(detail,p,x,4.05,-17.5,7.7,.3,.5,i%3===0?PALETTE.red:PALETTE.blue);
    for(let y=.6;y<3.8;y+=.45) box(detail,p,x,y,-17.36,7.3,.035,.07,0x768088);
    box(detail,p,x+4.4,6.4,-17.4,.17,10.6,.2,0xe7e7dc);
  }
  // Solar arrays interpret the documented 2022 retrofit; count/positions estimated.
  for(let i=0;i<24;i++) for(let j=0;j<3;j++) {
    const x=-178+i*15.3,z=j*3.3+4;
    const along=(x+195)/span,a=Math.floor(along),u=along-a;
    const peak=THREE.MathUtils.lerp(13.4+(a%3===1?3.4:0),13.4+((a+1)%3===1?3.4:0),u);
    const height=THREE.MathUtils.lerp(peak,12.8,z/19)+.15;
    box(detail,p,x,height,z,11,.15,2.3,0x273e51);
  }
  box(main,p,173,11.7,0,24,23.4,30,PALETTE.silver);
  box(main,p,173,20.5,-15.2,22,4,.4,PALETTE.glass);
  // Pit lane/apron is visual only, outside the game's continuous wall.
  surface(ctx,p,410,13,-29,0x626567,'Wing pit apron');
}

function stand(ctx,anchor,side,length,main,detail) {
  const rows=10, depth=23;
  const p=placedPose(ctx,anchor,side,length,depth,47);
  if(!p) return;
  ctx.group.userData.silverstone.landmarks.push({name:`${anchor} stand`,pose:p,length,depth});
  // Facing toward road: local near edge is -side*z.
  for(let r=0;r<rows;r++) {
    const z=side*(-10+r*2.1), top=1.1+r*.72;
    box(main,p,0,top-.19,z,length,.38,2.12,PALETTE.concrete);
    for(const x of [-length/2+3,0,length/2-3])
      box(main,p,x,top/2,z, .35,top,.4,PALETTE.dark);
    for(let x=-length/2+1;x<length/2-1;x+=.85) {
      if(Math.abs(x)%18<1.8) continue;
      box(detail,p,x,top+.24,z,.57,.35,.61,r%3===0?PALETTE.silver:PALETTE.blue);
      box(detail,p,x,top+.56,z+side*.28,.57,.4,.1,PALETTE.blue);
    }
  }
  box(main,p,0,11.8,side*3,length+3,.55,27,0xced0cb);
  for(let x=-length/2+2;x<length/2;x+=12)
    box(main,p,x,6,side*10,.25,12,.35,PALETTE.silver);
  box(detail,p,0,12.2,-side*10,length+3,.75,.4,PALETTE.blue);
}

// Small checked terrain-conforming quads. Entire cells are rejected if their
// footprint could touch the driveable corridor; no road-shaped satellite stains.
function surface(ctx,pose,length,depth,lateral,color,name) {
  const positions=[],indices=[];
  for(let x=-length/2;x<length/2;x+=5) for(let z=-depth/2;z<depth/2;z+=5) {
    const w=Math.min(5,length/2-x),d=Math.min(5,depth/2-z);
    const corners=[[x,z+lateral],[x+w,z+lateral],[x,z+d+lateral],[x+w,z+d+lateral]]
      .map(([a,b])=>localPoint(pose,a,b));
    if(!corners.every(q=>ctx.isClear(q.x,q.z,6))) continue;
    const centre=localPoint(pose,x+w/2,z+lateral+d/2);
    const cell={...centre,w,d,angle:Math.atan2(-pose.tz,pose.tx)};
    if(ctx.group.userData.silverstonePhotoReview?.footprints.some(p=>silverstoneParcelsOverlap(p,cell,3)))continue;
    const k=positions.length/3;
    for(const q of corners) positions.push(q.x,ctx.groundAt(q.x,q.z)+.075,q.z);
    indices.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  if(!positions.length)return;
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:1}));
  mesh.name=name;mesh.receiveShadow=true;ctx.group.add(mesh);
}

function hedges(ctx,main,detail) {
  const {rand,samples,isClear,groundAt}=ctx;
  for(let i=0;i<230;i++) {
    const s=samples[Math.floor(rand()*samples.length)],side=rand()<.5?-1:1;
    const off=110+rand()*85,along=(rand()-.5)*80;
    const x=s.pos.x+s.normal.x*off*side+s.tangent.x*along;
    const z=s.pos.z+s.normal.z*off*side+s.tangent.z*along;
    if(!isClear(x,z,7)||ctx.group.userData.silverstonePhotoReview?.footprints.some(p=>silverstoneParcelContains(p,x,z,7)))continue;
    const p={x,z,y:groundAt(x,z),tx:1,tz:0,nx:0,nz:1},h=5+rand()*5;
    // Broad deciduous crowns suit the open former airfield; deliberately sparse.
    box(main,p,0,0,0,5+rand()*2.5,h,5+rand()*2,0xdfe8e2);
    main[main.length-1].shape='crown';
    box(detail,p,1.4,-.2,.8,4.4,h*.7,4.8,0xefeacb);
    detail[detail.length-1].shape='crown';
  }
}

export function silverstoneDetail(ctx) {
  ctx.group.name='Silverstone metric detail';
  ctx.group.userData.silverstone={landmarks:[],precision:'estimated original parametric geometry'};
  const high=new THREE.Group();high.name='Silverstone close detail';
  high.visible=ctx.quality!=='low';ctx.group.add(high);
  if(ctx.qualityGroups)ctx.qualityGroups.push(high);
  const main=[],detail=[];
  wing(ctx,main,detail);
  for(const [anchor,side,length] of [['hamilton',-1,150],['copse',-1,92],
    ['becketts',-1,120],['stowe',-1,104],['club',-1,105],['brooklands',-1,100]])
    stand(ctx,anchor,side,length,main,detail);
  silverstonePhotoLandmarks(ctx,high);
  for(const [anchor,side,length,depth] of [['stowe',-1,140,70],['copse',-1,100,45],
    ['becketts',-1,130,40],['club',-1,120,40]]) {
    const p=placedPose(ctx,anchor,side,length,depth,57);
    if(p)surface(ctx,p,length,depth,0,0xb5ae91,`${anchor} estimated gravel runoff`);
  }
  hedges(ctx,main,detail);
  const leaves=treeMaterial(ctx);
  flush(ctx.group,main,'Silverstone structure instances',leaves);
  flush(high,detail,'Silverstone seats facade and vegetation instances',leaves);
  ctx.group.userData.silverstone.instanceCounts={main:main.length,detail:detail.length};
}
