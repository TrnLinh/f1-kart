import * as THREE from "three";
import { treeGeometry, treeMaterial } from "./foliage.js";
import { isMarineWater } from "./monaco-marine.js";
import { district, offset, roadside } from "./street-env-kit.js";
import { lightingTruss, nightBuildings } from "./street-env-night.js";
import { corniche } from "./street-env-jeddah.js";

// Original street-level scenery; photo sources and placement limits in
// docs/tracks/street-environments.md. Run after the landmark builders, which
// supply the actual, sometimes relocated, building and stand reservations.
export function addStreetEnvironments(ctx) {
  const build = { monaco:portHercule, singapore:marinaBay, jeddah:corniche }[ctx.layout.id];
  if (!build) return;
  const kit = district(ctx);
  build(ctx, kit);
  return kit.finish();
}

function trees(ctx, kit, night) {
  const tree = kit.batch(night ? "Rain trees along the promenade" : "Port Hercule umbrella pines",
    treeGeometry(), treeMaterial(ctx));
  return (s, side, distance) => {
    const size = 7 + ctx.rand()*3.6;
    const p = { ...roadside(s,side,distance), w:size*1.25, d:size*1.25 };
    if (!kit.fits(p) || (!night && isMarineWater(p.x,p.z))) return;
    kit.reserved.push(p);
    p.y = ctx.groundAt(p.x,p.z);
    const lift = night ? 0 : 1.5;
    if (lift) kit.box(p, 0,.64,0, .3,1.88,.3, 0x533e2e);
    tree(p, 0,lift,0, size,size*(night ? 1.1 : .8),size, night ? 0x638195 : 0xe1ebbd);
    kit.box(p, 0,.04,0, 3.2,.64,3.2, night ? 0x4c5863 : 0xb69276);
    if (night) kit.light(p, 0,.38,1.35, 1.65,.12,.27, 0xffc081);
  };
}

// A single floor of sliding doors: sky reflections, shutters, mullions and
// recess shade. This layer is opaque and in front of the old inset windows,
// but behind the projected balcony. No coplanar overlay or browser canvas.
function loggiaMaterial() {
  const w = 256, h = 48, pixels = new Uint8Array(w*h*4);
  for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
    const bay = Math.floor(x/32), u = x%32;
    let rgb = y < 18 ? 0x334443 : y < 38 ? 0x55717b : 0x303b41;
    if (bay === 3 || bay === 6) rgb = y%3 === 0 ? 0x968f82 : 0xc4bca8;
    if (u < 2 || u === 16 || y < 2 || y > 45) rgb = 0xddd3c2;
    if (u === 2 || u === 17 || y === 45) rgb = 0x252d34;
    const i = (y*w+x)*4;
    pixels[i] = rgb>>16; pixels[i+1] = rgb>>8; pixels[i+2] = rgb; pixels[i+3] = 255;
  }
  const map = new THREE.DataTexture(pixels,w,h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new THREE.MeshLambertMaterial({ map });
}

function apartments(ctx, kit, buildings) {
  const doors = kit.batch("Recessed Riviera loggias", new THREE.PlaneGeometry(), loggiaMaterial());
  const render = kit.batch("Rendered stone surrounds", new THREE.PlaneGeometry());
  const awning = kit.batch("Retractable canvas sunshades");
  const { box, fine } = kit;
  const canvas = [0xf2ba32,0xeae3d2,0x327986,0xb44e3f,0x38629a,0xf1cd69];
  for (const b of buildings) {
    if (b.zone !== "street" && b.zone !== "terrace") continue;
    // Select the road-facing side of the existing, rotated apartment. Its
    // reservation already includes 0.8m on each side for the old short slabs.
    let nearest = 46*46, facing = 0;
    const c = Math.cos(b.angle), s = Math.sin(b.angle);
    for (const q of ctx.samples) {
      const dx = q.pos.x-b.x, dz = q.pos.z-b.z;
      if (dx*dx+dz*dz >= nearest) continue;
      nearest = dx*dx+dz*dz;
      facing = Math.sign(s*dx+c*dz);
    }
    if (!facing) continue;
    const w = b.w-1.6, angle = b.angle+(facing < 0 ? Math.PI : 0);
    const face = { ...offset({ ...b, angle },0,b.d/2-.8), y:b.y };
    const floors = Math.floor((b.h-.3)/3.45);
    const plaster = [0xe3c4ab,0xf1dec1,0xe1d5ca,0xd2b69e][floors%4];
    // Cover the old six-row transparent atlas just on the refitted faces:
    // otherwise its sills peek through between the metric storeys on High.
    // Return the glazing around the blank ends of the corner blocks. The
    // inset strip is inside the existing building reservation on each side.
    for (const sign of [-1,1]) {
      const end = { ...offset(b,sign*(b.w/2-.18),0), angle:b.angle+sign*Math.PI/2, y:b.y };
      const width = (b.d-1.6)*.73;
      if (!kit.fits({ ...end, w:b.d-1.6, d:.32 },b)) continue;
      render(end, 0,b.h/2,-.12, b.d-1.6,b.h,1, plaster);
      for (let i=0; i<floors; i++) doors(end, 0,1.75+i*3.45,0, width,2.3,1, 0xdbd2c2);
    }
    const site = { ...offset(face,0,1), w:w+.3, d:2.1 };
    if (!kit.fits(site,b)) continue;
    kit.reserved.push(site);
    render(face, 0,b.h/2,.1, w+.3,b.h,1, plaster);
    const shade = canvas[Math.floor(ctx.rand()*canvas.length)];
    const width = w*(ctx.rand() < .5 ? .96 : .78);
    const rail = ctx.rand() < .5 ? 0x729196 : 0xbcb2a1;
    for (let i=0; i<floors; i++) {
      const y = 3.45*i;
      doors(face, 0,y+1.62,.19, width-.3,2.87,1, i%3 ? 0xeee8dc : 0xcddbe7);
      box(face, 0,y+3.4,1.02, width,.23,1.76, 0xf7ebd7);
      if (i) {
        box(face, 0,y+.47,1.78, width,.79,.11, rail);
        fine(face, 0,y+.98,1.78, width,.09,.13, 0x364952);
      }
      if (!i || ctx.rand() < .58) {
        const length = width*(ctx.rand() < .48 ? .47 : .93);
        const x = (width*.93-length)*(ctx.rand() < .5 ? -.5 : .5);
        awning(face, x,y+2.81,.99, length,.095,1.88, shade, .32);
        fine(face, x,y+2.39,1.89, length,.23,.06, shade);
        fine(face, x,y+2.29,1.93, length,.045,.04, 0xfff7df);
      }
      if (i && ctx.rand() < .35) {
        const x = (ctx.rand()-.5)*width*.73;
        fine(face, x,y+.96,1.15, 1.87,.34,.46, 0x9e6444);
        fine(face, x,y+1.24,1.15, 2.14,.36,.54, 0x3f6636);
      }
    }
    for (const side of [-1,1])
      box(face, side*(width/2-.13),floors*1.725,.89, .25,floors*3.45,1.65, 0xe9d2b6);
  }
  // The very narrow upper-street frontages by the refuge have different
  // foundations. Add inset windows only, never a projecting balcony there.
  for (const b of ctx.chicaneFrontages) for (const side of [-1,1]) {
    const p = { ...offset(b,0,side*(b.d/2-.12)), angle:b.angle+(side<0 ? Math.PI : 0), y:b.y };
    if (!kit.fits({ ...p,w:b.w-.65,d:.18 },b)) continue;
    render(p, 0,b.h/2,-.08, b.w-.65,b.h,1, 0xd4b49e);
    for (let y=b.h-2; y>2; y-=3.45) doors(p, 0,y,0, b.w-1,2.1,1, 0xeadbc3);
  }
}

function portHercule(ctx, kit) {
  const data = ctx.group.userData;
  const buildings = data.monacoFootprints;
  kit.reserved.push(...buildings, ...data.monacoChicaneFrontages, ...data.monacoMarineStructures,
    ...data.monacoLandmarks.flatMap(p => p.footprints ?? []));
  apartments(ctx,kit,buildings);
  const tree = trees(ctx,kit,false);
  // White peaked hospitality tents read above the wall along the north
  // quay, with the boat silhouettes still visible between the clusters.
  const peak = kit.batch("Port Hercule marquee roofs", new THREE.ConeGeometry(.707,1,4).rotateY(Math.PI/4));
  for (let dist=1830; dist<2870; dist+=9) {
    const s = ctx.samples[Math.round(dist/ctx.samples[1].dist)];
    if (dist%63 < 18) continue;
    const p = { ...roadside(s,-1,10.5), w:7.4,d:7.4 };
    if (!kit.fits(p) || isMarineWater(p.x,p.z)) continue;
    kit.reserved.push(p);
    p.y = ctx.groundAt(p.x,p.z);
    kit.box(p, 0,.24,0, 7,.94,7, 0xd6cab6);
    kit.box(p, 0,3.7,0, 7.2,.41,7.2, 0xfffcf4);
    peak(p, 0,5.14,0, 7.2,2.55,7.2, 0xfaf9f0);
    for (const x of [-3.3,3.3]) for (const z of [-3.3,3.3])
      kit.box(p, x,2.1,z, .14,3.2,.14, 0xf6eee1);
    for (let j=-2; j<=2; j++) {
      const x = j+ctx.rand()*.48, y = 1.29+ctx.rand()*.22, z = 1+ctx.rand()*2;
      kit.fine(p, x,y,z, .43,1.23,.35, [0xc34a39,0x325e8b,0xebe1d4][Math.floor(ctx.rand()*3)]);
      kit.fine(p, x,y+.74,z, .27,.29,.27, 0xd09d78);
    }
  }
  for (let i=0; i<ctx.n; i+=4) {
    const s = ctx.samples[i];
    if (s.dist < 645 || s.dist > 2910) tree(s,1,10);
    else if (s.dist > 1880) tree(s,-1,18);
    else if (s.dist > 1000 && s.dist < 1360) tree(s,-1,12);
  }
}

// Warmly lit fan-village kiosks with jewel-coloured fabric roofs. Allow gaps
// through to the bay, especially between Raffles Avenue and the Flyer.
function kiosks(ctx, kit) {
  const roof = kit.batch("Promenade fan village",new THREE.CylinderGeometry(.32,.707,1,4).rotateY(Math.PI/4));
  for (const [from,to,side] of [[530,820,-1],[1820,2030,-1],[2170,2600,-1],
    [3580,4070,1],[4240,4820,1]]) {
    for (let d=from; d<to; d+=16) {
      if (d%100 < 24) continue;
      const s = ctx.samples[Math.round(d/ctx.samples[1].dist)];
      const p = { ...roadside(s,side,17), w:12,d:9 };
      if (!kit.fits(p)) continue;
      const grades = [-5,0,5].map(x => {
        const q = offset(p,x,0);
        return ctx.groundAt(q.x,q.z);
      });
      if (Math.max(...grades)-Math.min(...grades) > 2) continue;
      kit.reserved.push(p);
      p.y = Math.max(...grades);
      const tint = [0xd94e7a,0x008a9e,0x6555b4][Math.floor(ctx.rand()*3)];
      kit.box(p, 0,1,0, 10,6,6, 0x364051);
      kit.light(p, 0,2.5,0, 10.2,1.8,6.2, d%3 ? 0xb48158 : 0xd2a474);
      kit.light(p, 0,4,0, 11,.31,7.6, tint);
      kit.box(p, 0,1.6,0, 10.7,.16,6.75, 0x516378);
      roof(p, 0,4.93,0, 11.5,1.7,8.4, tint);
      for (let j=-2; j<=2; j++) {
        kit.box(p, j*2.45,2,3.2, .19,4.2,.22, 0x536276);
        kit.fine(p, j*2.45,3.72,3.58, .35,.4,.35, 0xfef6dd);
      }
      for (const side of [-1,1]) kit.box(p, side*5.12,2.5,0, .16,2.2,.27, 0x536276);
    }
  }
}

function marinaBay(ctx, kit) {
  const data = ctx.group.userData;
  for (const s of data.singaporeStands) {
    kit.reserved.push({ x:s.center[0], z:s.center[2], angle:s.angle, w:s.length+3, d:14 });
  }
  // Protect the existing landmark groups, including both ends of the wheel,
  // the four Suntec towers and the curve of the Helix.
  const sizes = {
    "Singapore Flyer":[165,36,-Math.PI/4], "Marina Bay Sands":[350,75,-.43],
    "Fullerton Hotel":[98,56,.28], Esplanade:[181,74,0],
    "Swissotel Stamford":[50,50,0], "Suntec City":[215,215,0],
  };
  for (const l of ctx.layout.geography.landmarks) {
    const [w,d,angle] = sizes[l.name];
    kit.reserved.push({ x:l.x, z:l.z, w,d,angle });
  }
  for (const f of data.singaporeBayfront.features) {
    if (f.center) kit.reserved.push({ x:f.center[0],z:f.center[2],w:96,d:96,angle:0 });
    for (const [x,,z] of f.path ?? []) kit.reserved.push({ x,z,w:18,d:18,angle:0 });
  }
  // The older secondary skyline and pits don't publish site metadata. Use
  // their actual core instances instead of replaying the random placement.
  const m = new THREE.Matrix4();
  const core = ctx.group.children.find(g => g.userData.singaporeDetail);
  for (const mesh of core.children) {
    if (!mesh.isInstancedMesh) continue;
    for (let i=0; i<mesh.count; i++) {
      mesh.getMatrixAt(i,m);
      const e = m.elements;
      if (e[5] < 9 || Math.hypot(e[0],e[2]) < 10) continue;
      kit.reserved.push({ x:e[12],z:e[14],w:Math.hypot(e[0],e[2])+4,d:Math.hypot(e[8],e[10])+2,angle:Math.atan2(-e[2],e[0]) });
    }
  }
  lightingTruss(ctx,kit);
  const tower = nightBuildings(ctx,kit);
  // Previously the bounded skyline ended north of the waterfront. Put
  // the CBD beyond the river approach, with a second row visible above it.
  for (let i=0; i<8; i++) for (let j=0; j<4; j++) {
    const x = -752-j*65-i*17, z = 285+i*58+j*13;
    tower({ x,z,angle:.28 }, 35+ctx.rand()*12, 96+j*19+ctx.rand()*84, 33+ctx.rand()*10, true);
  }
  for (const [from,to,side] of [[325,735,1],[880,1680,1],[1780,2060,1],[2090,2480,1],[3660,4100,-1]]) {
    for (let distance=from; distance<=to; distance+=59) {
      const s = ctx.samples[Math.round(distance/ctx.samples[1].dist)];
      if (Math.abs(s.curvature) > .02) continue;
      tower(roadside(s,side,44+ctx.rand()*13), 36+ctx.rand()*10, 72+ctx.rand()*79, 26);
    }
  }
  kiosks(ctx,kit);
  const tree = trees(ctx,kit,true);
  for (let i=5; i<ctx.n; i+=4) {
    const s = ctx.samples[i];
    if (s.dist < 520 || s.dist > 4650 || (s.dist > 2650 && s.dist < 3390)) continue;
    tree(s,1,12);
    if (i%3 !== 0) tree(s,-1,13);
  }
}
