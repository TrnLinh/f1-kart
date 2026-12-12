// Original procedural scenery, informed by BIC's public descriptions.
// Dimensions, positions and lighting are estimates; no official imagery,
// architectural model, race branding or LED video is redistributed.
import * as THREE from 'three';
import { wallDistance } from '../sections.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeNoiseTexture, makeGroundDetailTexture } from '../textures.js';

const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color,
  roughness: 0.84, metalness: 0, ...extra });
const BOX = new THREE.BoxGeometry(1, 1, 1);
function box(g, mat, size, position, rotation = 0) {
  const mesh = new THREE.Mesh(BOX, mat);
  mesh.scale.set(...size); mesh.position.set(...position); mesh.rotation.y = rotation;
  mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
}
function instances(g, geo, mat, list, name, colors = null) {
  if (!list.length) return;
  const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D();
  list.forEach((p, i) => {
    d.position.set(...p.position); d.scale.set(...(p.scale ?? [1, 1, 1]));
    d.rotation.set(...(p.euler ?? [0, p.rotation ?? 0, 0])); d.updateMatrix();
    m.setMatrixAt(i, d.matrix); if (colors) m.setColorAt(i, new THREE.Color(colors[i]));
  });
  m.name = name; m.castShadow = m.receiveShadow = true;
  m.computeBoundingBox(); m.computeBoundingSphere(); g.add(m); return m;
}
function physicalGroundMaterial(color, seed) {
  const mat = material(color, { roughness: 1 });
  if (typeof document !== 'undefined') {
    mat.map = makeNoiseTexture({ seed, size: 256, floor: 0.89, blotches: 13 });
    mat.bumpMap = makeGroundDetailTexture(); mat.bumpScale = 0.025;
  }
  return mat;
}

// Exact horizontal rectangle/capsule clearance, including every sampled branch.
export function footprintClear(ctx, x, z, tangent, normal, halfLength, halfDepth, margin = 4) {
  const corners=[[-halfLength,-halfDepth],[halfLength,-halfDepth],[halfLength,halfDepth],[-halfLength,halfDepth]];
  const distance=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);};
  for(let i=0;i<ctx.samples.length;i++){
    const sa=ctx.samples[i],sb=ctx.samples[(i+1)%ctx.samples.length];
    const local=p=>[(p.x-x)*tangent.x+(p.z-z)*tangent.z,(p.x-x)*normal.x+(p.z-z)*normal.z];
    const a=local(sa.pos),b=local(sb.pos),radius=Math.max(sa.bound,sb.bound)+margin;
    if(Math.min(a[0],b[0])>halfLength+radius||Math.max(a[0],b[0])<-halfLength-radius||Math.min(a[1],b[1])>halfDepth+radius||Math.max(a[1],b[1])<-halfDepth-radius)continue;
    // Slab clipping catches a segment whose endpoints lie outside opposite edges.
    let lo=0,hi=1;
    for(let k=0;k<2;k++){const h=k?halfDepth:halfLength,d=b[k]-a[k];if(Math.abs(d)<1e-10){if(Math.abs(a[k])>h){lo=2;break;}}else{const t1=(-h-a[k])/d,t2=(h-a[k])/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}}
    if(lo<=hi)return false;
    const pointBox=p=>Math.hypot(Math.max(0,Math.abs(p[0])-halfLength),Math.max(0,Math.abs(p[1])-halfDepth));
    if(Math.min(pointBox(a),pointBox(b),...corners.map(p=>distance(p,a,b)))<radius)return false;
  }
  return true;
}
// A level platform with a closed, terrain-following foundation, not floating legs.
function foundation(ctx,g){
  const f=g.userData.footprint,nx=Math.ceil(f.halfLength*2/5),nz=Math.ceil(f.halfDepth*2/5),positions=[],indices=[],contacts=[];
  g.updateMatrix();const world=new THREE.Vector3();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=-f.halfLength+i/nx*f.halfLength*2,z=-f.halfDepth+j/nz*f.halfDepth*2;
    world.set(x,0,z).applyMatrix4(g.matrix);const bottom=ctx.groundAt(world.x,world.z)-.18-g.position.y;
    positions.push(x,-.02,z,x,bottom,z);contacts.push([world.x,bottom+g.position.y,world.z]);
  }
  const stride=nx+1;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const a=(j*stride+i)*2,b=a+2,c=a+stride*2,d=c+2;
    indices.push(a,c,b,b,c,d,a+1,b+1,c+1,b+1,d+1,c+1);
  }
  const edge=[];for(let i=0;i<=nx;i++)edge.push(i*2);for(let j=1;j<=nz;j++)edge.push((j*stride+nx)*2);for(let i=nx-1;i>=0;i--)edge.push((nz*stride+i)*2);for(let j=nz-1;j>0;j--)edge.push(j*stride*2);
  for(let i=0;i<edge.length;i++){const a=edge[i],b=edge[(i+1)%edge.length];indices.push(a,b,a+1,b,b+1,a+1);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material(0x9e9683));mesh.name='Terrain-following estimated foundation';mesh.receiveShadow=true;g.add(mesh);g.userData.foundationContacts=contacts;
}
function reservationAt(r, x, z, margin = 0) {
  const dx = x - r.x, dz = z - r.z;
  return Math.abs(dx*r.tangent.x + dz*r.tangent.z) < r.halfLength + margin &&
    Math.abs(dx*r.normal.x + dz*r.normal.z) < r.halfDepth + margin;
}
function overlaps(a, b) {
  // Separating-axis test avoids excluding opposite-side buildings because
  // a long pit building's circumscribed circle happens to cover both sides.
  for (const axis of [a.tangent,a.normal,b.tangent,b.normal]) {
    const project = r => Math.abs(r.tangent.dot(axis))*r.halfLength + Math.abs(r.normal.dot(axis))*r.halfDepth;
    if (Math.abs((a.x-b.x)*axis.x + (a.z-b.z)*axis.z) > project(a)+project(b)+6) return false;
  }
  return true;
}
function site(ctx, reservations, distance, side, offset, halfLength, halfDepth) {
  for (const shift of [0, 12, -12, 24, -24]) {
    const s = ctx.samples.reduce((a, b) => Math.abs(a.dist - distance - shift) < Math.abs(b.dist - distance - shift) ? a : b);
    const x = s.pos.x + s.normal.x * offset * side, z = s.pos.z + s.normal.z * offset * side;
    if (!footprintClear(ctx, x, z, s.tangent, s.normal, halfLength, halfDepth)) continue;
    const r = { x, z, tangent:s.tangent, normal:s.normal, halfLength, halfDepth,
      radius: Math.hypot(halfLength, halfDepth) + 8 };
    if (reservations.some(other => overlaps(r,other))) continue;
    const group = new THREE.Group();
    // Level estimated foundations slightly above the tallest footprint corner.
    const ground = [];
    for (let a=-halfLength;a<=halfLength+.01;a+=2*halfLength/Math.ceil(2*halfLength/5)) for (let d=-halfDepth;d<=halfDepth+.01;d+=2*halfDepth/Math.ceil(2*halfDepth/5))
      ground.push(ctx.groundAt(x + s.tangent.x * a + s.normal.x * d, z + s.tangent.z * a + s.normal.z * d));
    group.position.set(x, Math.max(...ground) + 0.03, z);
    group.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + Math.PI / 2;
    group.userData.footprint = { x, z, tangent: s.tangent.toArray(), normal: s.normal.toArray(), halfLength, halfDepth };
    group.userData.estimated = true;
    reservations.push(r); ctx.group.add(group); return group;
  }
  return null;
}

function pitComplex(ctx, reservations, high) {
  const g = site(ctx, reservations, 145, 1, 59, 166, 19);
  if (!g) return;
  g.name = 'Bahrain — estimated pit garages, hospitality and race control';
  const wall = material(0xd4cfb8), shade = material(0xf0ecdc), trim = material(0xb82f32);
  const frame = material(0x757e80, { metalness: 0.48, roughness: 0.43 });
  const glass = material(0x303f49, { roughness: 0.26, metalness: 0.35 });
  const shutter = material(0x626667), slab = material(0x858378);
  box(g, slab, [330, 0.55, 37], [0, -0.25, 0]);
  box(g, wall, [320, 9, 26], [0, 4.5, -2]);
  box(g, shade, [326, 0.5, 30], [0, 9.2, -2]);
  box(g, trim, [321, 0.5, 0.3], [0, 5.2, 11.25]);
  const doors = [], windows = [], frames = [], canopies = [], slats = [];
  for (let bay = 0; bay < 32; bay++) {
    const x = -155 + bay * 10;
    doors.push({ position: [x, 2.2, 11.1], scale: [8.2, 4.2, 0.2] });
    windows.push({ position: [x, 7.0, 11.1], scale: [8.4, 2.6, 0.2] });
    for (const dx of [-4.3, 0, 4.3]) frames.push({ position: [x + dx, 7.1, 11.3], scale: [0.15, 2.8, 0.24] });
    canopies.push({ position: [x, 5.1, 13], scale: [9.1, 0.25, 3.6] });
    for (let i = 0; i < 10; i++) slats.push({ position: [x, 0.4 + i * 0.4, 11.24], scale: [8.0, 0.055, 0.1] });
  }
  instances(g, BOX, shutter, doors, '32 pit garage doors');
  instances(g, BOX, glass, windows, 'Hospitality glazing');
  instances(g, BOX, shade, frames, 'Separate facade frames');
  instances(g, BOX, shade, canopies, 'Garage entrance shades');
  const details = new THREE.Group(); details.name = 'Bahrain — pit shutter and rooftop detail';
  instances(details, BOX, frame, slats, 'Individual shutter slats');
  const roofUnits = [];
  for (let x = -143; x <= 143; x += 22) roofUnits.push({ position: [x, 10.1, -4], scale: [3.4, 1.35, 4.2] });
  instances(details, BOX, shutter, roofUnits, 'Rooftop mechanical housings');
  for (const z of [-15, 11.2]) box(details, frame, [320, 0.15, 0.15], [0, 10, z]);
  high.add(details); details.position.copy(g.position); details.rotation.copy(g.rotation);
  // Race control remains part of the declared clear pit footprint.
  box(g, wall, [18, 16, 27], [-148, 8, -2]);
  box(g, glass, [18.3, 3.5, 0.3], [-148, 13.7, 11.65]);
  box(g, shade, [22, 0.6, 30], [-148, 16.3, -2]);
}

function tower(ctx, reservations, high) {
  const g = site(ctx, reservations, 470, 1, 112, 22, 22);
  if (!g) return;
  g.name = 'Bahrain — estimated eight-level circular Sakhir Tower';
  const stone = material(0xe1d5bc), metal = material(0x626c75, { roughness: 0.42, metalness: 0.55 });
  const glass = material(0x253c4b, { roughness: 0.22, metalness: 0.38 });
  const bands = material(0x9c384e, { emissive: 0x961835, emissiveIntensity: 0.48 });
  const cylinder = (radiusTop, radiusBottom, height, y, mat) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, 48), mat);
    m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  cylinder(18, 19, 0.6, 0, stone);
  cylinder(8.4, 9.6, 36.5, 18.4, stone);
  const mullions = [], rails = [], columns = [];
  for (let level = 0; level < 8; level++) {
    const y = 2.1 + level * 4.4, r = 15.3 - level * 0.29;
    cylinder(r, r + 0.1, 3.6, y + 1.8, glass);
    cylinder(r + 1.9, r + 2.35, 0.45, y - 0.15, stone);
    cylinder(r + 1.15, r + 1.3, 0.36, y + 3.95, bands);
    for (let k = 0; k < 48; k++) {
      const a = k / 48 * Math.PI * 2;
      mullions.push({ position: [Math.cos(a) * (r + 0.08), y + 1.8, Math.sin(a) * (r + 0.08)],
        scale: [0.12, 3.6, 0.18], rotation: -a });
      rails.push({ position: [Math.cos(a) * (r + 1.25), y + 3.3, Math.sin(a) * (r + 1.25)],
        scale: [0.09, 1.05, 0.09], rotation: -a });
    }
  }
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    columns.push({ position: [Math.cos(a) * 15.8, 1.7, Math.sin(a) * 15.8], scale: [0.4, 3.4, 0.4] });
  }
  instances(g, BOX, metal, mullions, 'Radial tower glazing mullions');
  instances(g, BOX, stone, columns, 'Tower entrance colonnade');
  const d = new THREE.Group(); d.name = 'Bahrain — tower balustrade detail';
  instances(d, BOX, metal, rails, 'Tower balcony balusters');
  d.position.copy(g.position); d.rotation.copy(g.rotation); high.add(d);
  // Authored tent-like radial sail roof; no copied architectural mesh.
  const roofPositions=[],roofIndices=[],sectors=64,rings=8;
  for(let ring=0;ring<=rings;ring++)for(let i=0;i<=sectors;i++){
    const a=i/sectors*Math.PI*2,r=ring/rings*17.2;
    const y=42.4-4.6*Math.pow(r/17.2,.65)+Math.pow(r/17.2,2)*(.6+.75*Math.cos(a*8));
    roofPositions.push(Math.cos(a)*r,y,Math.sin(a)*r);
  }
  for(let j=0;j<rings;j++)for(let i=0;i<sectors;i++){const a=j*(sectors+1)+i,b=a+1,c=a+sectors+1;roofIndices.push(a,c,b,b,c,c+1);}
  const roofGeo=new THREE.BufferGeometry();roofGeo.setAttribute('position',new THREE.Float32BufferAttribute(roofPositions,3));roofGeo.setIndex(roofIndices);roofGeo.computeVertexNormals();
  const roof=new THREE.Mesh(roofGeo,material(0xe8dfc8,{side:THREE.DoubleSide}));roof.name='Original radial tensile sail canopy';roof.castShadow=true;g.add(roof);
  cylinder(0.16, 0.16, 7, 43, metal);
  g.userData.levels = 8;
}

function grandstand(ctx, reservations, high, distance, side, length, name) {
  const g = site(ctx, reservations, distance, side, 66, length / 2 + 4, 18);
  if (!g) return;
  g.name = `Bahrain — estimated ${name} supported grandstand`;
  if (side < 0) g.rotation.y += Math.PI;
  const steel = material(0x8a9192, { roughness: 0.5, metalness: 0.42 });
  const concrete = material(0xc3bda8), canopy = material(0xe5dfcd, { side: THREE.DoubleSide });
  const seats = material(0xffffff), risers = [], seatBodies = [], seatColors = [], legs = [];
  for (let row = 0; row < 12; row++) {
    const y = 1.2 + row * 0.7, z = 12.4 - row * 2.15;
    ctx.seatRow?.(g, length, z+.1, y+.25);
    risers.push({ position: [0, y - 0.2, z], scale: [length, 0.35, 2.15] });
    const cols = Math.floor(length / 0.78);
    for (let col = 0; col < cols; col++) {
      if (col % 30 < 3) continue;
      const x = (col - (cols - 1) / 2) * 0.78;
      const color = row < 4 ? 0xcd3336 : row < 8 ? 0xe4dfce : 0x535c79;
      seatBodies.push({ position: [x, y + 0.25, z], scale: [0.55, 0.15, 0.54] });
      seatBodies.push({ position: [x, y + 0.55, z - 0.24], scale: [0.55, 0.58, 0.1] });
      seatColors.push(color, color);
    }
  }
  for (let x = -length / 2 + 3; x < length / 2; x += 10) {
    legs.push({ position: [x, 6.3, -13], scale: [0.45, 12.6, 0.45] });
    legs.push({ position: [x, 1.5, 11], scale: [0.4, 3, 0.4] });
    legs.push({ position: [x, 12.4, 0], scale: [0.3, 0.35, 31] });
  }
  instances(g, BOX, concrete, risers, 'Separate terrace slabs');
  instances(g, BOX, steel, legs, 'Grandstand foundations and canopy beams');
  instances(g, BOX, seats, seatBodies, 'Individual colored seats', seatColors);
  // Six tented canopy modules, with real open space underneath.
  const modules = Math.max(2, Math.round(length / 25)), moduleWidth = length / modules;
  for (let i = 0; i < modules; i++) {
    const x = -length / 2 + moduleWidth * (i + 0.5);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 4, 1, true).rotateY(Math.PI / 4), canopy);
    roof.scale.set(moduleWidth * 0.73, 3.1, 22.8);
    roof.position.set(x, 14.1, -1); roof.castShadow = true; g.add(roof);
  }
  const detail = new THREE.Group(); detail.name = `Bahrain — ${name} rail detail`;
  const rails = [];
  for (let row = 0; row < 12; row++) {
    rails.push({ position: [-length / 2, 2.05 + row * 0.7, 12.4 - row * 2.15], scale: [0.12, 1.7, 0.12] });
    rails.push({ position: [length / 2, 2.05 + row * 0.7, 12.4 - row * 2.15], scale: [0.12, 1.7, 0.12] });
  }
  box(detail, steel, [length, 0.1, 0.1], [0, 2.2, 13.4]);
  instances(detail, BOX, steel, rails, 'Terrace side handrail posts');
  detail.position.copy(g.position); detail.rotation.copy(g.rotation); high.add(detail);
}

function oasisComplex(ctx,reservations,high){
  let g;
  for(const distance of [2290,2450,2180,2600])for(const offset of [123,148,178]){if(g)break;g=site(ctx,reservations,distance,1,offset,72,16);}
  if(!g)return;
  g.name='Bahrain — estimated Oasis support-race pit complex';g.userData.supportGarageBays=16;
  const wall=material(0xd7cdb4),roof=material(0xebe4d0),door=material(0x687075),glass=material(0x334a56),trim=material(0xa83f43);
  box(g,wall,[136,6.6,19],[0,3.3,-2]);box(g,roof,[140,.45,24],[0,6.85,-2]);
  const doors=[],windows=[],shades=[],posts=[],slats=[];
  for(let i=0;i<16;i++){const x=-63.75+i*8.5;doors.push({position:[x,1.9,7.65],scale:[6.9,3.7,.18]});windows.push({position:[x,5.3,7.7],scale:[6.7,1.1,.15]});shades.push({position:[x,4,10],scale:[7.8,.18,4.8]});posts.push({position:[x-3.5,2,12],scale:[.18,4,.18]});for(let j=0;j<8;j++)slats.push({position:[x,.4+j*.4,7.8],scale:[6.7,.045,.08]});}
  instances(g,BOX,door,doors,'16 estimated support garages');instances(g,BOX,glass,windows,'Support-paddock clerestory glazing');instances(g,BOX,roof,shades,'Support-garage shade awnings');instances(g,BOX,trim,posts,'Grounded support canopy posts');
  const detail=new THREE.Group();detail.name='Bahrain — Oasis shutter detail';instances(detail,BOX,roof,slats,'Support garage shutter slats');detail.position.copy(g.position);detail.rotation.copy(g.rotation);high.add(detail);
}

function desert(ctx, reservations, high) {
  const palmTrunk = new THREE.CylinderGeometry(0.25, 0.45, 8, 8); palmTrunk.translate(0, 4, 0);
  const fronds = [], leaf = new THREE.Shape();
  leaf.moveTo(0, 0); leaf.quadraticCurveTo(1.2, 0.62, 4.5, 0);
  leaf.quadraticCurveTo(1.2, -0.62, 0, 0);
  for (let k = 0; k < 9; k++) {
    const geo = new THREE.ShapeGeometry(leaf, 8);
    geo.rotateX(-Math.PI / 2); geo.rotateZ(-0.27);
    geo.rotateY(k / 9 * Math.PI * 2); geo.translate(0, 8.1, 0); fronds.push(geo);
  }
  const crown = mergeGeometries(fronds), palms = new Map(), rocks = new Map();
  const placements = [];
  for (let attempt = 0; attempt < 3500 && placements.length < 230; attempt++) {
    // Concentrate planted palms around the visitor/pit side of the straight.
    const s = ctx.samples[Math.floor(ctx.rand() * (ctx.rand() < 0.7 ? ctx.n * 0.15 : ctx.n))];
    const side = ctx.rand() < 0.68 ? 1 : -1, off = s.bound + 24 + ctx.rand() * 155;
    const x = s.pos.x + s.normal.x * off * side, z = s.pos.z + s.normal.z * off * side;
    if (!ctx.isClear(x, z, 6) || reservations.some(r => reservationAt(r,x,z,6))) continue;
    const scale = 0.75 + ctx.rand() * 0.6, p = { position: [x, ctx.groundAt(x, z), z],
      scale: [scale, scale * (0.9 + ctx.rand() * 0.2), scale], rotation: ctx.rand() * Math.PI * 2 };
    const key = `${Math.floor(x / 180)},${Math.floor(z / 180)}`;
    if (!palms.has(key)) palms.set(key, []); palms.get(key).push(p); placements.push([x, z, scale]);
  }
  const trunkMat = material(0x87745a), leafMat = material(0x3f6042, { side: THREE.DoubleSide });
  for (const [key, list] of palms) {
    instances(ctx.group, palmTrunk, trunkMat, list, `Palm trunks ${key}`);
    instances(ctx.group, crown, leafMat, list, `Curved date-palm fronds ${key}`);
  }
  const rockGeo = new THREE.IcosahedronGeometry(1, 0), rockMat = material(0xaaa28b);
  for (let i = 0; i < 1100; i++) {
    const s = ctx.samples[Math.floor(ctx.rand() * ctx.n)], side = ctx.rand() < 0.5 ? -1 : 1;
    const off = s.bound + 8 + ctx.rand() * 250, x = s.pos.x + s.normal.x * off * side, z = s.pos.z + s.normal.z * off * side;
    if (!ctx.isClear(x, z, 2) || reservations.some(r => reservationAt(r,x,z,2))) continue;
    const key = `${Math.floor(x / 220)},${Math.floor(z / 220)}`, size = 0.15 + ctx.rand() * 0.55;
    if (!rocks.has(key)) rocks.set(key, []);
    rocks.get(key).push({ position: [x, ctx.groundAt(x, z) + size * 0.15, z], scale: [size, size * 0.45, size * 0.9], rotation: ctx.rand() * 6 });
  }
  for (const [key, list] of rocks) instances(high, rockGeo, rockMat, list, `Desert gravel ${key}`);
  ctx.group.userData.palms = placements;
  // Low desert ridges outside the circuit, with conservative spherical footprints.
  const duneMat = physicalGroundMaterial(0xb79a71, 22);
  for (let i = 0; i < 18; i++) {
    const s = ctx.samples[Math.floor(ctx.rand() * ctx.n)], side = ctx.rand() < 0.5 ? -1 : 1;
    const radius = 40 + ctx.rand() * 52, off = 340 + ctx.rand() * 180;
    const x = s.pos.x + s.normal.x * off * side, z = s.pos.z + s.normal.z * off * side;
    if (!ctx.isClear(x, z, radius + 12) || reservations.some(r => Math.hypot(x-r.x,z-r.z) < r.radius+radius)) continue;
    const dune = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10), duneMat);
    dune.scale.set(radius, radius * 0.09, radius * 0.65);
    dune.position.set(x, ctx.groundAt(x, z) - 1.7, z); dune.name = 'Bahrain — estimated low desert ridge';
    dune.receiveShadow = true; dune.userData.estimated = true; ctx.group.add(dune);
  }
}

function runoff(ctx) {
  const mats = [physicalGroundMaterial(0x817f74, 16), physicalGroundMaterial(0xb5a888, 24)];
  for (let type = 0; type < 2; type++) {
    const pos = [], uv = [], indices = [];
    for (let i = 0; i < ctx.n; i += 3) {
      const a = ctx.samples[i], b = ctx.samples[(i + 3) % ctx.n];
      if ((a.curvature > 0.005 ? 0 : 1) !== type) continue;
      for (const side of [-1, 1]) {
        const near = a.bound + 3, far = near + (type ? 14 : 24), corners = [];
        for (const s of [a, b]) for (const off of [near, far]) corners.push([
          s.pos.x + s.normal.x * off * side, s.pos.z + s.normal.z * off * side]);
        if (!corners.every(([x,z]) => ctx.isClear(x,z,2))) continue;
        const o = pos.length / 3;
        for (const [x,z] of corners) { pos.push(x,ctx.groundAt(x,z)+0.02,z); uv.push(x/4,z/4); }
        indices.push(o,o+2,o+1,o+1,o+2,o+3);
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); geo.setIndex(indices); geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo,mats[type]); mesh.material.side = THREE.DoubleSide;
    mesh.name = type ? 'Bahrain — estimated sandy gravel runoff' : 'Bahrain — estimated paved runoff';
    mesh.receiveShadow = true; ctx.group.add(mesh);
  }
}

function lighting(ctx, reservations, high) {
  const patches = new Map(), placements = [];
  for (let i = 0; i < ctx.n; i += 33) for (const side of [-1,1]) {
    const s = ctx.samples[i], offset = s.bound + 14;
    const x = s.pos.x + s.normal.x * offset * side, z = s.pos.z + s.normal.z * offset * side;
    if (!ctx.isClear(x,z,3) || reservations.some(r=>reservationAt(r,x,z,3))) continue;
    const p = { position:[x,ctx.groundAt(x,z),z], rotation:Math.atan2(s.tangent.x,s.tangent.z) };
    const key = `${Math.floor(x/250)},${Math.floor(z/250)}`;
    if (!patches.has(key)) patches.set(key,[]); patches.get(key).push(p); placements.push(p.position);
  }
  const mastGeo = new THREE.CylinderGeometry(0.13,0.27,17,8); mastGeo.translate(0,8.5,0);
  const lampGeo = new THREE.BoxGeometry(2.8,0.2,0.8); lampGeo.translate(0,17.2,0);
  const poleMat = material(0x899094,{roughness:0.45,metalness:0.65});
  const lampMat = material(0xe9ecdd,{emissive:0xffeaca,emissiveIntensity:2.1});
  for (const [key,list] of patches) {
    instances(ctx.group,mastGeo,poleMat,list,`Lighting masts ${key}`);
    const m = instances(ctx.group,lampGeo,lampMat,list,`Emissive luminaire heads ${key}`); m.castShadow = false;
  }
  // Emissive repeated poles are inexpensive. Only four unshadowed actual
  // local lights illuminate the nearby pit/visitor zone in the high tier.
  for (const d of [35,170,320,465]) {
    const s=ctx.samples.reduce((a,b)=>Math.abs(a.dist-d)<Math.abs(b.dist-d)?a:b);
    const light=new THREE.PointLight(0xffe8c4,1800,100,2);
    light.position.copy(s.pos).addScaledVector(s.normal,23); light.position.y+=15;
    light.name='Bahrain — local pit floodlight'; high.add(light);
  }
  ctx.group.userData.lightingMasts = placements;
}

function catchFences(ctx, high) {
  let map = null;
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d'); c.strokeStyle = '#818787'; c.lineWidth = 1.8;
    for (let i = 0; i <= 128; i += 16) {
      c.beginPath();c.moveTo(i,0);c.lineTo(i,128);c.moveTo(0,i);c.lineTo(128,i);c.stroke();
    }
    map = new THREE.CanvasTexture(canvas);map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  }
  const posts=[],beams=[],pos=[],uv=[],indices=[];
  for(let i=0;i<ctx.n;i+=4)for(const side of [-1,1]){
    const a=ctx.samples[i],b=ctx.samples[(i+4)%ctx.n];
    const p=a.pos.clone().addScaledVector(a.normal,(wallDistance(a,side)+.8)*side);
    const q=b.pos.clone().addScaledVector(b.normal,(wallDistance(b,side)+.8)*side);
    if(!ctx.isClear(p.x,p.z,0.35)||!ctx.isClear(q.x,q.z,0.35))continue;
    const ay=ctx.groundAt(p.x,p.z),by=ctx.groundAt(q.x,q.z),o=pos.length/3;
    posts.push({position:[p.x,ay+1.7,p.z],scale:[0.07,3.4,0.07]});
    const delta=q.clone().sub(p),l=delta.length();
    beams.push({position:[(p.x+q.x)/2,(ay+by)/2+3.25,(p.z+q.z)/2],scale:[0.045,0.045,l],rotation:Math.atan2(delta.x,delta.z)});
    pos.push(p.x,ay+1.02,p.z,q.x,by+1.02,q.z,p.x,ay+3.25,p.z,q.x,by+3.25,q.z);
    uv.push(a.dist/2,0,(a.dist+l)/2,0,a.dist/2,1.1,(a.dist+l)/2,1.1);
    indices.push(o,o+1,o+2,o+1,o+3,o+2);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  const mat=material(0xffffff,{map,transparent:true,alphaTest:0.3,side:THREE.DoubleSide,roughness:0.8});
  const net=new THREE.Mesh(geo,mat);net.name='Bahrain — estimated two-metre tiled catch-fence mesh';high.add(net);
  const metal=material(0x8b9291,{roughness:0.46,metalness:0.5});
  instances(high,BOX,metal,posts,'Catch-fence posts beyond concrete walls');
  instances(high,BOX,metal,beams,'Catch-fence continuous upper cables');
}

export function bahrainDetail(ctx) {
  ctx.group.name = 'Bahrain — authored Sakhir desert reconstruction';
  const reservations = [], high = new THREE.Group();
  high.name = 'Bahrain — switchable facade, gravel and local-light detail';
  ctx.group.add(high); ctx.qualityGroups?.push(high); high.visible = ctx.quality !== 'low';
  pitComplex(ctx,reservations,high); tower(ctx,reservations,high);
  grandstand(ctx,reservations,high,180,-1,182,'main');
  grandstand(ctx,reservations,high,640,-1,95,'Turn 1');
  grandstand(ctx,reservations,high,2290,1,65,'infield');
  grandstand(ctx,reservations,high,4610,-1,74,'final sector');
  oasisComplex(ctx,reservations,high);
  for(const g of ctx.group.children.filter(o=>o.userData.footprint))foundation(ctx,g);
  runoff(ctx); desert(ctx,reservations,high); lighting(ctx,reservations,high); catchFences(ctx,high);
  ctx.group.userData.bahrainDetail = true;
  ctx.group.userData.reservations = reservations;
}
