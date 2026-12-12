import * as THREE from "three";
import { nightBuildings } from "./street-env-night.js";
import { offset, roadside } from "./street-env-kit.js";

// An original interpretation of the low arcades, blue-green dome and two
// projecting minaret galleries on the northern waterfront. The shoreline
// is synthetic; the deck straddles it without displacing the marina spine.
function floatingMosque(kit) {
  const p = { x:-184, z:-1068, angle:0, w:50, d:61 };
  if (!kit.fits(p)) return;
  kit.reserved.push(p);
  const { box, light, fine } = kit;
  const limestone = 0xe9e5db;
  const drum = kit.batch("Minaret galleries and arcade columns", new THREE.CylinderGeometry(.5,.5,1,10));
  const dome = kit.batch("Copper-blue dome and cupolas", new THREE.SphereGeometry(.5,22,10,0,2*Math.PI,0,Math.PI/2));
  const arch = kit.batch("Waterfront arcades", new THREE.TorusGeometry(2.35,.35,4,9,Math.PI));
  box(p, 0,1.9,0, 47,1.8,58, limestone);
  box(p, 0,6.7,0, 31,8,36, 0x93abb3);
  box(p, 0,11,0, 34,1,39, limestone);
  drum(p, 0,12.5,0, 30,2,30, limestone);
  dome(p, 0,13.45,0, 30,20,30, 0x56bdc6);
  drum(p, 0,24,0, .26,2.7,.26, 0xccac6f);
  for (let i=0; i<4; i++) {
    const face = { ...p, angle:i*Math.PI/2 };
    const n = i%2 ? 12 : 10, z = i%2 ? 22.5 : 27;
    box(face, 0,9.1,z-1, n*4.5,.7,3.2, limestone);
    for (let j=0; j<n; j++) {
      const x = (j-n/2)*4.5;
      drum(face, x,3.1,z, .8,7.5,.8, limestone);
      arch(face, x+2.25,6.4,z, 1,1,1, limestone);
      light(face, x,6.3,z, .95,.29,.95, 0xffebbb);
      fine(face, x,2.8,z, 1.17,.45,1.17, limestone);
    }
  }
  for (const [y,w,h] of [[12,5.4,19],[21.5,7.8,1.8],[28,4.1,12],[34,5.9,2],[37,3.1,5],[39.4,4,.8],[42, .22,4]])
    drum(p, 16,y,-19, w,h,w, limestone);
  dome(p, 16,39.8,-19, 3.6,4,3.6, limestone);
  for (const [y,w] of [[20.5,7.2],[33,5.2],[39,4.1]])
    light(p, 16,y,-19, w,.35,w, 0xb6ffe3);
}

// Tapered, curved strips. Each frond shares its tip and base vertices;
// all the remaining points lie within the crown's unit square.
function palmCrown() {
  const positions = [], colors = [], indices = [];
  for (let i=0; i<11; i++) {
    const angle = i*2.4, c = Math.cos(angle), s = Math.sin(angle);
    const inner = i%3 === 0;
    const tint = new THREE.Color(inner ? 0x6d9952 : i%2 ? 0x437c54 : 0x306953);
    const k = positions.length/3;
    for (let j=0; j<=4; j++) {
      const t = j/4, r = t*(inner ? .31 : .48);
      const y = t*(inner ? .67 : .49)-t*t*.71;
      const width = .061*Math.sin(Math.PI*t);
      for (const u of [0,4].includes(j) ? [0] : [-width,width]) {
        positions.push(c*r-s*u,y+u*.26,s*r+c*u);
        colors.push(tint.r,tint.g,tint.b);
      }
    }
    for (let j=k; j<k+6; j++) {
      if ((j-k)%2) indices.push(j+1,j,j+2);
      else indices.push(j,j+1,j+2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Independent gantry on the pit forecourt. Its support legs stay outside
// the reserved 44m-deep garage complex and the complete playable corridor.
function pitIllumination(ctx, kit) {
  const pit = ctx.group.userData.jeddahFootprints.find(p => p.kind.includes("pit and hospitality"));
  if (!pit) return;
  const pin = kit.batch("Forecourt mast lighting");
  for (let i=-15; i<=15; i++) {
    const p = { ...offset(pit,8.8*i,-pit.d/2-2), w:8.4, d:3 };
    if (!kit.fits(p)) continue;
    kit.reserved.push(p);
    p.y = ctx.groundAt(p.x,p.z);
    pin(p, 0,6,0, .3,12.5,.3, 0xd7e2ea);
    pin(p, 0,12.2,-.5, 2.2,.35,1.5, 0xb8cfdd);
    kit.light(p, 0,11.96,-1, 2,.25,.72, 0xe4f8ff);
    kit.light(p, 0,8,0, .36,6,.36, 0xafdcff);
    kit.light(p, 0,5.25,0, 8.38,.27,.39, i%3 ? 0xaa64ec : 0x665bfa);
    kit.fine(p, 0,5.58,0, 8.38,.45,.32, 0x415872);
  }
}

export function corniche(ctx, kit) {
  kit.reserved.push(...ctx.group.userData.jeddahFootprints);
  floatingMosque(kit);
  pitIllumination(ctx,kit);
  const tower = nightBuildings(ctx,kit);
  // A skyline behind the braking zone, then a broken row along the inland
  // side. Leave the western side low so the coastal outlook remains open.
  tower({ x:94, z:283, angle:-.35 }, 29,135,24);
  for (let i=0; i<38; i++) {
    const s = ctx.samples[Math.round((i*74 + 5520) / ctx.samples[1].dist) % ctx.n];
    const p = { x:s.pos.x+84+ctx.rand()*70, z:s.pos.z, angle:-.15-ctx.rand()*.24 };
    tower(p, 26+ctx.rand()*15, 56+ctx.rand()*76, 24+ctx.rand()*9);
  }

  // Long stepped hospitality galleries, with cool, closely spaced light fins
  // and a violet eave contrasting with the warm residential window lights.
  const fins = kit.batch("Corniche hospitality fins");
  for (const [from,to,side] of [[18,295,-1],[315,415,1],[610,975,1],[1570,1910,1],[2170,2480,1],
    [3180,3500,1],[3820,4250,1],[4820,5440,-1],[5770,6120,1]]) {
    for (let dist=from; dist<=to; dist+=38) {
      const s = ctx.samples[Math.round(dist/ctx.samples[1].dist)];
      const p = { ...roadside(s,side,24), w:36, d:16 };
      if (!kit.fits(p)) continue;
      kit.reserved.push(p);
      p.y = ctx.groundAt(p.x,p.z);
      kit.box(p, 0,4.7,0, 33,10.8,12, 0x173044);
      for (const y of [4.7,10]) {
        kit.box(p, 0,y,0, 35,.45,15, 0xd1d1db);
        kit.light(p, 0,y-.34,0, 34.8,.23,14.8, y === 10 ? 0xad78fb : 0x6cbee9);
      }
      for (let i=-4; i<=4; i++) {
        const x = i*3.9;
        fins(p, x,5,6.72, .27,10,.32, 0xd9e4ec);
        kit.light(p, x,7.3,6.94, .15,4.8,.14, 0xedf8ff);
        kit.fine(p, x,2.3,6.05, 3.5,3.5,.14, 0x68798e);
        kit.fine(p, x,7.5,6.08, 3.1,.4,.23, 0x88b0c0);
      }
    }
  }

  const crown = kit.batch("Corniche date palms",palmCrown(),
    new THREE.MeshLambertMaterial({ side:THREE.DoubleSide, vertexColors:true }));
  const trunk = kit.batch("Tapered palm trunks",new THREE.CylinderGeometry(.33,.5,1,6));
  for (let i=2; i<ctx.n; i+=7) {
    const s = ctx.samples[i];
    if (s.dist < 310 || s.dist > 6120 || (s.dist > 2290 && s.dist < 2670)) continue;
    const side = s.dist > 2450 && s.dist < 4450 ? 1 : -1;
    for (const bank of [side,-side]) {
      if (bank !== side && (i%5 > 1 || (s.dist > 4450 && s.dist < 5540))) continue;
      const p = { ...roadside(s,bank,11), w:8, d:8 };
      if (!kit.fits(p)) continue;
      kit.reserved.push(p);
      p.y = ctx.groundAt(p.x,p.z);
      const h = 7.5 + ctx.rand()*4;
      kit.box(p, 0,.02,0, 3.2,.55,3.2, 0x65747a);
      trunk(p, 0,h/2,0, .61,h,.61, 0x967560);
      crown(p, 0,h,0, 8,7,8, i%3 ? 0xe3ffd6 : 0x9bbbad);
      kit.light(p, 0,2.25,0, .57,.18,.57, i%3 ? 0xffce87 : 0x64e8c4);
      for (const y of [1.95,2.55]) kit.fine(p, 0,y,0, .59,.07,.59, 0xffdfa6);
    }
  }
}
