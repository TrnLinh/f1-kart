// Lusail-inspired original geometry. Facility siting, profiles and heights are
// visual estimates, not surveyed building footprints or 2026 race-day furniture.
import * as THREE from "three";
import { footprintClear as rectangleClear, foundation } from "./qatar-foundations.js";

const BOX = new THREE.BoxGeometry(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const metal = new THREE.MeshStandardMaterial({ color: 0xc7d0d2, roughness: 0.58 });
const white = new THREE.MeshStandardMaterial({ color: 0xe7e4da, roughness: 0.7 });
const glass = new THREE.MeshStandardMaterial({ color: 0x243844, roughness: 0.3, metalness: 0.22 });
const maroon = new THREE.MeshStandardMaterial({ color: 0x882541, roughness: 0.8 });
const lamp = new THREE.MeshBasicMaterial({ color: 0xe9f3ff });

function box(group, width, height, depth, x, y, z, material = white) {
  const mesh = new THREE.Mesh(BOX, material);
  mesh.scale.set(width, height, depth); mesh.position.set(x, y, z);
  mesh.castShadow = material !== lamp; mesh.receiveShadow = true;
  group.add(mesh); return mesh;
}

function sampleAt(ctx, distance) {
  const length = ctx.samples.at(-1).dist + ctx.samples[1].dist;
  distance = ((distance % length) + length) % length;
  return ctx.samples.reduce((a, b) => Math.abs(a.dist - distance) < Math.abs(b.dist - distance) ? a : b);
}

// Every sampled road segment is checked against the complete model envelope.
function footprintClear(ctx,x,z,yaw,width,depth,margin=2){
  return rectangleClear(ctx,x,z,new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw)),width/2,depth/2,margin);
}

function place(ctx, group, sample, side, offset, width, depth) {
  const x = sample.pos.x + sample.normal.x * offset * side;
  const z = sample.pos.z + sample.normal.z * offset * side;
  const yaw = Math.atan2(-sample.tangent.z, sample.tangent.x);
  if (!footprintClear(ctx, x, z, yaw, width, depth)) return false;
  const heights=[];
  for(let u=-width/2;u<=width/2+.001;u+=width/Math.ceil(width/5))for(let v=-depth/2;v<=depth/2+.001;v+=depth/Math.ceil(depth/5))heights.push(ctx.groundAt(x+Math.cos(yaw)*u+Math.sin(yaw)*v,z-Math.sin(yaw)*u+Math.cos(yaw)*v));
  group.position.set(x,Math.max(...heights)+.03,z);group.rotation.y=yaw;
  group.userData.footprint = { x, z, yaw, width, depth, clearance: 2, tangent:[Math.cos(yaw),0,-Math.sin(yaw)],normal:[Math.sin(yaw),0,Math.cos(yaw)],halfLength:width/2,halfDepth:depth/2 };
  foundation(ctx,group);
  ctx.group.add(group); return true;
}

// Small world-space instance batches let frustum culling skip distant foliage,
// poles and detail. No circuit-spanning aggregate bounding boxes.
class Batches {
  constructor(parent) { this.parent = parent; this.tiles = new Map(); }
  add(x, y, z, sx, sy, sz, yaw, material, tag) {
    const key = `${tag}:${Math.floor(x / 120)},${Math.floor(z / 120)}`;
    if (!this.tiles.has(key)) this.tiles.set(key, { material, tag, items: [] });
    this.tiles.get(key).items.push({ x, y, z, sx, sy, sz, yaw });
  }
  flush() {
    const matrix = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (const [key, tile] of this.tiles) {
      const mesh = new THREE.InstancedMesh(BOX, tile.material, tile.items.length);
      mesh.name = `Lusail ${key}`; mesh.userData.spatialBatch = true;
      for (let i = 0; i < tile.items.length; i++) {
        const p = tile.items[i]; q.setFromAxisAngle(UP, p.yaw);
        matrix.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(p.sx, p.sy, p.sz));
        mesh.setMatrixAt(i, matrix);
      }
      mesh.computeBoundingBox(); mesh.computeBoundingSphere();
      mesh.castShadow = tile.material !== lamp; mesh.receiveShadow = true;
      this.parent.add(mesh);
    }
  }
}

function transformedBatch(batch, group, dims, p, mat, tag) {
  const v = new THREE.Vector3(...p).applyMatrix4(group.matrixWorld);
  batch.add(v.x, v.y, v.z, ...dims, group.rotation.y, mat, tag);
}

function pitComplex(ctx, high, detailBatch, baseBatch) {
  const group = new THREE.Group(); group.name = "Lusail 402m estimated pit complex";
  // 402.1m and 50 boxes are operator references. Cross section, placement and
  // facade are estimates; the original building has not been measured here.
  const length = 402.1, bays = 50, pitch = length / bays;
  box(group,length,5.4,29,0,2.7,0);
  for(const floor of [0,1]){
    const base=5.4+floor*4.1;
    box(group,length,4.05,31,0,base+2.05,0);
    box(group,length-3,2.9,.2,0,base+2.05,-15.65,glass);
    box(group,length+1,.35,4.5,0,base+.15,-17.75);
    box(group,length,1.05,.12,0,base+.8,-19.8,glass);
    box(group,length,.12,.12,0,base+1.35,-19.85,metal);
    for(let x=-193;x<=193;x+=24)box(group,.35,4.1,.35,x,base+2.05,-18.7);
  }
  box(group,length+3,.65,38,0,13.85,-1);group.userData.hospitalityLevels=2;
  box(group, length, 0.35, 1.4, 0, 7.3, -15.2, maroon);

  // A stair/media pavilion and the geometric white end caps distinguish the
  // new hospitality building from an undetailed warehouse box.
  box(group, 22, 14.7, 31, -185, 7.35, 1);
  box(group, 20, 4.6, 1, -185, 12.7, -16, glass);
  const endCap = box(group, 24, 0.65, 40, -185, 15.2, -2); endCap.rotation.z = -0.08;
  if (!place(ctx, group, sampleAt(ctx, -55), 1, 91, length + 6, 46)) return;
  group.updateMatrixWorld(true);
  for (let bay = 0; bay < bays; bay++) {
    const x = (bay - (bays - 1) / 2) * pitch;
    transformedBatch(baseBatch, group, [5.9, 4.2, 0.25], [x, 2.2, -14.65], glass, "pit-door");
    transformedBatch(baseBatch, group, [0.38, 6.8, 0.8], [x - pitch/2, 3.4, -15.2], white, "pit-post");
    transformedBatch(baseBatch, group, [6.4, 0.13, 0.22], [x, 4.7, -15.3], lamp, "pit-door-light");
    for (let pane = -2; pane <= 2; pane++) {
      transformedBatch(detailBatch, group, [0.12, 2.7, 0.25], [x + pane * 1.4, 11.5, -15.9], white, "pit-window-frame");
    }
    transformedBatch(detailBatch, group, [6.2, 0.45, 0.24], [x, 5.75, -15.4], maroon, "pit-bay-header");
  }
  // Separate approximate pit lane outside the gameplay barrier, decorative.
  const lane = new THREE.Group(); lane.name = "Lusail approximate decorative pit lane";
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x38434a, roughness: 0.95 });
  box(lane, 430, 0.08, 15, 0, 0, 0, asphalt);
  box(lane, 426, 0.025, 0.18, 0, 0.05, -6.7, white);
  place(ctx, lane, sampleAt(ctx, -55), 1, 57, 430, 15);
  high.userData.pitBayCount = bays;
}

function grandstand(ctx, distance, side, length, highBatch) {
  const stand = new THREE.Group(); stand.name = "Lusail estimated shaded grandstand";
  const depth = 32;
  for (let row = 0; row < 11; row++) {
    const height = 1.1 + row * 0.74;
    box(stand, length, height, 2.4, 0, height / 2, (row - 5) * 2.4 * side, row % 3 ? white : maroon);
  }
  // Cantilever shade canopy, rear columns and original triangular outriggers.
  const roof = box(stand, length + 4, 0.65, depth + 2, 0, 13, 0);
  roof.rotation.x = side * -0.04;
  for (let x = -length/2 + 4; x < length/2; x += 15) {
    box(stand, 0.6, 13, 0.65, x, 6.5, side > 0 ? 13 : -13, metal);
    const rafter = box(stand, 0.35, 0.5, 33, x, 12.3, 0, metal); rafter.rotation.x = side * 0.045;
    const brace = box(stand, 0.35, 5.5, 0.35, x, 9.6, side > 0 ? 11.5 : -11.5, metal);
    brace.rotation.x = side * 0.48;
  }
  if (!place(ctx, stand, sampleAt(ctx, distance), side, 78, length + 5, depth + 3)) return;
  stand.updateMatrixWorld(true);
  for (let row = 0; row < 11; row++) for (let col = 0; col < Math.floor(length / 1.15); col++) {
    const x = -length/2 + 0.7 + col * 1.15;
    transformedBatch(highBatch, stand, [0.65, 0.16, 0.65], [x, 1.28 + row*0.74, (row-5)*2.4*side], row % 3 ? maroon : white, `seat-${row%3}`);
  }
}

function mediaCentre(ctx,high){
  let group;
  for(const offset of [165,195,225]){
    const candidate=new THREE.Group();candidate.name='Lusail estimated media centre behind paddock';
    if(place(ctx,candidate,sampleAt(ctx,110),1,offset,78,42)){group=candidate;break;}
  }
  if(!group)return;group.userData.mediaCentre=true;
  box(group,72,10.6,34,0,5.3,0);box(group,76,.6,40,0,11.3,-1);
  for(const z of [-17.15,17.15])for(const y of [3.2,7.8])box(group,68,3.1,.18,0,y,z,glass);
  box(group,74,.35,3.8,0,5.5,-18.7);
  for(let x=-33;x<=33;x+=11)box(group,.25,10.4,.3,x,5.2,-17.4,metal);
  const detail=new THREE.Group();detail.name='Lusail media facade fine frames';
  for(let x=-31;x<=31;x+=4)for(const y of [3.2,7.8])box(detail,.09,3.1,.14,x,y,-17.3,metal);
  detail.position.copy(group.position);detail.rotation.copy(group.rotation);high.add(detail);
}
function lusailHill(ctx){
  let g;
  for(const offset of [155,185,215]){const candidate=new THREE.Group();candidate.name='Lusail estimated planted Turn 1 viewing hill';if(place(ctx,candidate,sampleAt(ctx,390),-1,offset,112,78)){g=candidate;break;}}
  if(!g)return;g.userData.lusailHill={heightEstimate:7.5,dimensionsEstimated:true};
  const nx=28,nz=20,pos=[],indices=[],pathIndices=[],colors=[],world=new THREE.Vector3(),green=new THREE.Color(0x537346),sand=new THREE.Color(0xb5a078);
  g.updateMatrix();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=-56+i/nx*112,z=-39+j/nz*78,r2=(x/54)**2+(z/37)**2,h=7.5*Math.max(0,1-r2)**1.5;
    world.set(x,0,z).applyMatrix4(g.matrix);pos.push(x,ctx.groundAt(world.x,world.z)-g.position.y+h+.015,z);const c=green.clone().lerp(sand,THREE.MathUtils.smoothstep(r2,.75,1));colors.push(c.r,c.g,c.b);
  }
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,x=-56+(i+.5)/nx*112,z=-39+(j+.5)/nz*78;const dest=(Math.abs(z)<2&&Math.abs(x)<40)||(Math.abs(x+40)<2.1&&z>0&&z<32)?pathIndices:indices;dest.push(a,c,b,b,c,c+1);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex([...indices,...pathIndices]);geo.addGroup(0,indices.length,0);geo.addGroup(indices.length,pathIndices.length,1);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,[new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}),new THREE.MeshStandardMaterial({color:0xc1b399,roughness:1})]);mesh.name='Original grass-and-sand viewing mound with mesh-following paths';mesh.receiveShadow=true;g.add(mesh);

}

function floodlights(ctx, batches, high) {
  for (let distance = 0; distance < ctx.samples.at(-1).dist; distance += 105) {
    const s = sampleAt(ctx, distance);
    for (const side of [-1, 1]) {
      const nearPits = s.dist < 260 || s.dist > ctx.samples.at(-1).dist - 450;
      const off = nearPits && side === 1 ? 145 : s.bound + 12;
      const x = s.pos.x + s.normal.x * off * side, z = s.pos.z + s.normal.z * off * side;
      if (!footprintClear(ctx, x, z, 0, 8, 8, 2)) continue;
      if(ctx.group.children.some(o=>{const f=o.userData.footprint;if(!f)return false;const dx=x-f.x,dz=z-f.z,c=Math.cos(f.yaw),si=Math.sin(f.yaw);return Math.abs(dx*c-dz*si)<f.width/2+6&&Math.abs(dx*si+dz*c)<f.depth/2+6;}))continue;
      const y = ctx.groundAt(x, z), yaw = Math.atan2(-s.tangent.z, s.tangent.x);
      batches.add(x, y + 12, z, 0.55, 24, 0.55, 0, metal, "light-pole");
      batches.add(x, y + 23.4, z, 7, 0.38, 1, yaw, metal, "light-crossarm");
      for (const d of [-2.55, -0.85, 0.85, 2.55]) {
        const px = x + s.tangent.x*d, pz = z + s.tangent.z*d;
        batches.add(px, y+23.2, pz, 1.28, 0.25, 1.12, yaw, lamp, "floodlight");
      }
      // Sparse light pools are illustrative illumination, not physical lux.
      if (distance % 315 === 0) {
        const pool = new THREE.Mesh(new THREE.CircleGeometry(18, 24), new THREE.MeshBasicMaterial({
          color: 0xd9eaff, transparent: true, opacity: 0.035, depthWrite: false,
          blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        pool.rotation.x = -Math.PI/2;
        pool.position.set(s.pos.x + s.normal.x * 18 * side, s.pos.y + 0.06, s.pos.z + s.normal.z * 18 * side);
        high.add(pool);
      }
    }
  }
}

function runoff(ctx) {
  const materials = [0x39767a, 0x7b2446].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide }));
  const geoParts = [[], []];
  const half = ctx.layout.roadWidth/2;
  for (let i=0; i<ctx.n; i++) {
    const s=ctx.samples[i], t=ctx.samples[(i+1)%ctx.n];
    // Continuous thin painted escape strips. Expanded segments on selected
    // outside curves are estimates, kept inside the playable road boundary.
    for (const side of [-1,1]) {
      const expansion=THREE.MathUtils.smoothstep(s.curvature,0.006,0.014);
      const a=half+1.8, b=Math.min(s.bound-0.6, a+4+9*expansion);
      const p = (v,off) => [v.pos.x+v.normal.x*off*side, v.pos.y+0.005, v.pos.z+v.normal.z*off*side];
      const corners=[p(s,a),p(s,b),p(t,a),p(t,b)], dest=geoParts[(Math.floor(s.dist/95)+1)%2];
      for (const j of [0,1,2,1,3,2]) dest.push(...corners[j]);
    }
  }
  geoParts.forEach((vertices,i) => {
    const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,materials[i]);mesh.name="Lusail estimated teal / maroon runoff paint"; mesh.receiveShadow=true;ctx.group.add(mesh);
  });
}

function landscaping(ctx, batches) {
  const trunkMat = new THREE.MeshStandardMaterial({ color:0x796443,roughness:1 });
  const greenMat = new THREE.MeshStandardMaterial({ color:0x4a6150,roughness:1 });
  const scrubMat = new THREE.MeshStandardMaterial({ color:0x847c58,roughness:1 });
  // Irrigated planting chiefly around the paddock; scrub in the sandy infield.
  let placed = 0;
  for(let attempt=0;attempt<1600 && placed<210;attempt++) {
    const s=ctx.samples[Math.floor(ctx.rand()*ctx.n)], side=ctx.rand()<0.5?-1:1;
    const off=s.bound+35+ctx.rand()*135;
    const x=s.pos.x+s.normal.x*off*side, z=s.pos.z+s.normal.z*off*side;
    if(!footprintClear(ctx,x,z,0,8,8,3))continue;
    const occupied = ctx.group.children.some(object => {
      const f = object.userData.footprint;
      if (!f) return false;
      const dx=x-f.x, dz=z-f.z, c=Math.cos(f.yaw), si=Math.sin(f.yaw);
      return Math.abs(dx*c-dz*si) < f.width/2+5 && Math.abs(dx*si+dz*c) < f.depth/2+5;
    });
    if (occupied) continue;
    const y=ctx.groundAt(x,z), height=5+ctx.rand()*3;
    if (s.dist < 400 || s.dist > ctx.samples.at(-1).dist-450) {
      batches.add(x,y+height/2,z,0.32,height,0.35,0,trunkMat,"palm-trunk");
      for(let k=0;k<5;k++) batches.add(x,y+height,z,6,0.2,0.75,k*Math.PI/5,greenMat,"palm-fronds");
    } else batches.add(x,y+0.45,z,1.5+ctx.rand()*1.6,0.9,1.5+ctx.rand()*1.6,ctx.rand()*Math.PI,scrubMat,"desert-scrub");
    placed++;
  }
}

export function qatarDetail(ctx) {
  ctx.group.name = "Lusail original estimated architecture / night circuit setting";
  ctx.group.userData.qatarDetail = true;
  const high=new THREE.Group();high.name="Lusail high-tier seats / facade / light pools";
  ctx.group.add(high);ctx.qualityGroups.push(high);high.visible=ctx.quality!=="low";
  const baseBatch=new Batches(ctx.group), highBatch=new Batches(high);
  runoff(ctx);pitComplex(ctx,high,highBatch,baseBatch);
  grandstand(ctx,-210,-1,112,highBatch);grandstand(ctx,-75,-1,112,highBatch);grandstand(ctx,60,-1,112,highBatch);
  grandstand(ctx,610,-1,90,highBatch);grandstand(ctx,1450,-1,78,highBatch);
  mediaCentre(ctx,high);lusailHill(ctx);
  floodlights(ctx,baseBatch,high);landscaping(ctx,highBatch);
  baseBatch.flush();highBatch.flush();
  // This loop gives the sky a subtle, static field of actual geometry stars.
  const starPositions=[];
  for(let i=0;i<260;i++) {
    const a=ctx.rand()*Math.PI*2, altitude=0.3+ctx.rand()*1.1;
    starPositions.push(Math.cos(a)*2400*Math.cos(altitude),2400*Math.sin(altitude),Math.sin(a)*2400*Math.cos(altitude));
  }
  const starsGeo=new THREE.BufferGeometry();starsGeo.setAttribute("position",new THREE.Float32BufferAttribute(starPositions,3));
  const stars=new THREE.Points(starsGeo,new THREE.PointsMaterial({color:0xd7e5f6,size:1.4,sizeAttenuation:false,fog:false}));
  stars.name="Lusail estimated night stars"; high.add(stars);
}
