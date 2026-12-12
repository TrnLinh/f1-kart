import * as THREE from "three";
import { wallDistance } from "../sections.js";
import { offset, roadside } from "./street-env-kit.js";

// A whole curtain wall in one mipmapped, non-repeating tile. Lights switch
// in office-sized groups, with dark service floors and narrow blind slits.
function curtainWall(residential) {
  const columns = residential ? 10 : 18, rows = residential ? 22 : 38;
  const width = columns*12, height = rows*12;
  const data = new Uint8Array(width*height*4);
  for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
    const row = Math.floor(y/12), col = Math.floor(x/12);
    const u = x%12, v = y%12;
    const room = (row*53 + Math.floor(col/3)*97 + row*col)%37;
    const on = row%10 !== 0 && room < (residential ? 6 : 13);
    let color = residential ? 0x152233 : 0x0b1928;
    if (v < 3 || u === 0) color = residential ? 0x49556c : 0x152434;
    else if (u === 1 || v === 3) color = 0x070f20;
    else if (on && v < (room%4 === 0 ? 7 : 11)) {
      color = room%3 ? (v < 9 ? 0xb89570 : 0xffe6b8) : (v < 9 ? 0x7794ac : 0xd5f5ff);
    } else if (v === 10 || u === 9) color = 0x243852;
    const i = (y*width+x)*4;
    data[i] = color>>16; data[i+1] = color>>8; data[i+2] = color; data[i+3] = 255;
  }
  const map = new THREE.DataTexture(data,width,height);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return new THREE.MeshBasicMaterial({ map });
}

// Different silhouettes: a dense financial district behind the bay versus
// isolated, sun-screened apartment slabs on the land side of the Corniche.
export function nightBuildings(ctx, kit) {
  const homes = ctx.layout.id === "jeddah";
  const glass = kit.batch(homes ? "Corniche apartment glazing" : "CBD curtain walls", undefined, curtainWall(homes));
  const { box, light, fine } = kit;
  let count = 0;
  return (p, w, h, d, distant = false) => {
    const site = { ...p, w:w+7, d:d+7 };
    if (!kit.fits(site)) return;
    kit.reserved.push(site);
    const levels = [ctx.groundAt(p.x,p.z)];
    for (const x of [-site.w/2,site.w/2]) for (const z of [-site.d/2,site.d/2]) {
      const q = offset(p,x,z);
      levels.push(ctx.groundAt(q.x,q.z));
    }
    p.y = Math.max(...levels);
    const basement = p.y-Math.min(...levels)+2;
    const tint = [0xfff6ed,0xa9ceff,0xe2f2ff,0xfbe3cf][count%4];
    const neon = [0x68caff,0xffda99,0x8ca2ff,0xf2f9ff,0x45dbd9][count%5];
    const framing = homes ? 0xccbfac : 0x415770;
    box(p, 0,-basement/2,0, w+6,basement,d+6, 0x48505e);
    box(p, 0,4.2,0, w+4,8.4,d+4, 0x162635);
    for (const y of [3.9,8.4]) {
      box(p, 0,y,0, w+6,.5,d+6, framing);
      light(p, 0,y-.32,0, w+5,.15,d+5, y < 4 ? 0xffc87c : neon);
    }
    if (!distant) for (const side of [-1,1]) {
      for (let i=0; i<w/5; i++) {
        const x = -w/2+i*5;
        fine(p, x,4.2,side*(d/2+2.2), .5,8.4,.55, framing);
        light(p, x+1.5,5.8,side*(d/2+2.05), 1.9,1.9,.15, (count+i)%3 ? 0xa38263 : 0x417394);
      }
    }
    glass(p, 0,(h+8)/2,0, w,h-8,d, tint);
    if (homes) {
      // The side walls are important here: the race passes longitudinally.
      for (const sign of [-1,1]) {
        for (const end of [-1,1]) box(p, sign*(w/2-.6),h/2,end*(d/2-.6), 1.7,h,2.4, framing);
        box(p, 0,h/2,sign*d/2, 1.6,h,.85, framing);
      }
      for (let i=2; i<=22; i+=2) {
        const y = 8+i*(h-8)/22;
        box(p, 0,y,0, w+1.4,.3,d+2.3, 0xb0a9a1);
        if (i%6 === 0) light(p, 0,y-.28,0, w+.9,.24,d+2, neon);
      }
    } else {
      const inset = count%3 === 0 ? .67 : .84;
      const rise = 5+(count%4)*3;
      box(p, 0,h+rise/2,0, w*inset,rise,d*inset, 0x223243);
      light(p, 0,h+rise,0, w*inset+.6,.62,d*inset+.6, neon);
      if (count%3 === 0) {
        box(p, 0,h+rise+5,0, .38,10,.38, 0x657585);
        light(p, 0,h+rise+10,0, .67,.85,.67, 0xff4038);
      }
      for (let i=1; i<=38; i++) {
        const y = 8+i*(h-8)/38;
        if (count%4 === 1 && i%2 === 0) light(p, 0,y,0, w+.55,.24,d+.55, 0x4679a5);
        else if (!distant && i%5 === 0) fine(p, 0,y,0, w+.4,.32,d+.4, framing);
      }
      if (count%2 === 0) for (const sign of [-1,1])
        light(p, sign*w/2,(h+8)/2,sign*d/2, .43,h-8,.43, neon);
    }
    light(p, 0,h+.25,0, w+.6,.48,d+.6, neon);
    count++;
  };
}

// Singapore has long continuous longitudinal lighting rigs, not just paired
// lamps over each upright. Fit links to the existing nine-sample pole rhythm.
export function lightingTruss(ctx, kit) {
  const points = [], faces = [];
  for (let i=0; i<16; i++) {
    const x = i/16-.5, y = i%2 ? -.5 : .5, j = points.length/3;
    points.push(x,y,0, x+.002,y,0, x+1/16,-y,0, x+1/16+.002,-y,0);
    faces.push(j,j+1,j+2, j+1,j+3,j+2);
  }
  const web = new THREE.BufferGeometry();
  web.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
  web.setIndex(faces);
  const brace = kit.batch("Lighting lattice", web, new THREE.MeshBasicMaterial({ side:THREE.DoubleSide }), true);
  const rail = kit.batch("Longitudinal lighting trusses");
  function joint(s,side) {
    const point = roadside(s,side,wallDistance(s,side)-s.bound+1.55);
    point.y = s.pos.y+10.96;
    return point;
  }
  for (let i=0; i<ctx.n; i+=9) for (const side of [-1,1]) {
    const a = joint(ctx.samples[i],side), b = joint(ctx.samples[i+9] ?? ctx.samples[0],side);
    const dx = b.x-a.x, dy = b.y-a.y, dz = b.z-a.z;
    const width = Math.hypot(dx,dz), length = Math.hypot(width,dy);
    const p = { x:(a.x+b.x)/2, y:(a.y+b.y)/2, z:(a.z+b.z)/2, angle:Math.atan2(-dz,dx), w:width+.2, d:.85 };
    if (width < 6 || !kit.fits(p)) continue; // skip chords that cut tight bends
    const slope = Math.atan2(dy,width);
    rail(p, 0,0,0, length,.16,.25, 0xc0cad4, 0,slope);
    kit.fine(p, 0,.48,0, length,.09,.12, 0xcbd5da, 0,slope);
    brace(p, 0,.24,0, length,.48,1, 0x9aabb7, 0,slope);
    for (let j=1; j<5; j++) {
      const t = j/5-.5;
      kit.light(p, t*width,t*dy-.17,0, 1.14,.24,.78, 0xd9f6ff, 0,slope);
    }
  }
}
