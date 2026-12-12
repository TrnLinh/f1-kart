import * as THREE from "three";
import { silverstoneParcelClear, silverstoneParcelsOverlap } from "./silverstone-photo-landmarks.js";
import { wallDistance } from "../sections.js";
import { treeGeometry, treeMaterial } from "./foliage.js";

// First bay centre, side, centre offset, bay count, rows, covered. Short
// independently grounded modules follow both the camber and the changing
// direction of the spectator banks. All coordinates are visual estimates.
const BANKS = {
  monza: [
    ["Tribune", 154,-1,43,5,16,true],
    ["Rettifilo", 414,-1,37,6,14],
    ["Prima variante", 555,1,36,4,13],
    ["Roggia", 1760,1,46,4,12],
    ["Ascari", 3505,1,43,5,15],
    ["Alboreto", 4680,-1,38,6,16],
    ["Centrale", 5520,-1,42,8,16,true],
  ],
  suzuka: [
    ["First Curve", 314,-1,37,7,14],
    ["B", 504,-1,42,5,13],
    ["C", 700,-1,34,6,12],
    ["S Curves", 926,-1,31,7,14],
    ["Dunlop", 1200,-1,35,6,14],
    ["Hairpin", 2620,-1,36,4,11],
    ["Spoon", 3580,1,37,6,10],
    ["Final chicane", 5095,-1,35,5,14],
    ["Q", 5320,-1,36,8,17],
  ],
  spa: [
    ["Gold 1", 6830,-1,35,10,15,true],
    ["La Source", 108,-1,38,4,14],
    ["Endurance", 388,-1,34,9,14,true],
    ["Eau Rouge", 675,-1,31,9,12],
    ["Raidillon", 1010,-1,41,4,11],
    ["Kemmel", 1250,-1,31,9,12],
    ["Les Combes", 2080,-1,37,5,10],
    ["Bruxelles", 2735,-1,38,5,9],
    ["Pouhon", 3680,1,41,7,10],
    ["Bus Stop", 6500,-1,41,4,14],
  ],
};

// Unbroken tree lines along the park and the far side of the figure eight.
// Do not close the open views across Suzuka's east course or the Spa valley.
// Each interval specifies start, end, side (0 = both) and rows of canopy.
const WOODLAND = {
  monza: [
    [340,790,1,2],[770,1695,0,3],[1700,1960,-1,2],[1950,3060,0,3],
    [3060,3235,-1,3],[3390,3850,-1,2],[3800,4660,0,3],[4680,5200,-1,3],
    [5250,5490,-1,2],
  ],
  suzuka: [
    [620,960,-1,1],[1420,1720,-1,2],[1810,2210,1,2],[2170,2340,-1,2],
    [2460,2680,-1,2],[2810,3550,1,2],[3580,3920,1,2],[3980,4500,1,2],
    [4800,5080,-1,1],[5420,5530,-1,1],
  ],
  spa: [
    [1260,2040,1,3],[1710,2070,-1,2],[2340,2690,-1,2],[3000,3290,1,2],
    [3390,3630,1,2],[3890,4250,1,2],[4120,4290,-1,2],[4620,4730,-1,2],
    [5120,5800,-1,3],[5660,6060,1,2],[5910,6410,-1,3],
  ],
};

function local(p, x, y, z) {
  const c = Math.cos(p.angle), s = Math.sin(p.angle);
  return new THREE.Vector3(p.x + x*c + z*s, p.y+y, p.z - x*s + z*c);
}

function flags(ctx, parent, poles) {
  if (!poles.length) return;
  const { id } = ctx.layout;
  const cloth = new THREE.PlaneGeometry(1, .64, 18, 8);
  cloth.translate(.5, -.32, 0);
  const { position, uv } = cloth.attributes;
  const tint = new THREE.Color(), colours = [];
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    if (id === "suzuka") tint.set(Math.hypot((u-.5)*1.56,v-.5) < .31 ? 0xd82136 : 0xfff9ec);
    else {
      const stripes = id === "spa" ? [0x161821,0xffcc21,0xf42c31] : [0x008751,0xfff7ee,0xdc1c27];
      tint.set(stripes[Math.min(2,Math.floor(u*3))]);
    }
    colours.push(tint.r,tint.g,tint.b);
  }
  cloth.setAttribute("color",new THREE.Float32BufferAttribute(colours,3));
  const mesh = new THREE.InstancedMesh(cloth,new THREE.MeshLambertMaterial({
    vertexColors:true, side:THREE.DoubleSide,
  }),poles.length);
  mesh.name = "Supporters' flags";
  const dummy = new THREE.Object3D();
  poles.forEach(({top, angle}, i) => {
    dummy.position.copy(top);
    dummy.rotation.y = angle + .5 + .32 * Math.sin(i*4.2);
    dummy.scale.setScalar(3 + .57*Math.sin(i*2.41));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  let phase = 0;
  const update = dt => {
    phase += dt*3.2;
    for (let i=0; i<uv.count; i++) {
      const u=uv.getX(i), v=uv.getY(i);
      const wave = phase - u*8 + v*.67;
      position.setY(i,(v-1)*.64 + u*(.045*Math.sin(wave)-.12));
      position.setZ(i,u*(.12*Math.sin(wave)+.05*Math.sin(wave*2.3)));
    }
    position.needsUpdate = true;
    cloth.computeVertexNormals();
  };
  update(0);
  ctx.updaters.push(update);
  parent.add(mesh);
}

// Plan before any of the sites scatter their original trees. An uphill bay
// is raised only enough to clear the highest part under its stepped deck.
export function addParkBanks(ctx) {
  const plan = BANKS[ctx.layout.id];
  if (!plan || !ctx.layout.geography) return;
  const corridor = ctx.samples.map(s => ({pos:s.pos, bound:Math.max(
    wallDistance(s,-1),wallDistance(s,1),s.pitSide ? s.halfWidth+14 : 0,
  )}));
  const root = new THREE.Group();
  root.name = "Trackside spectator banks";
  const sites = root.userData.sites = [];
  const structure = [], poles = [];
  const box = (p,x,y,z,w,h,d,colour,tilt=0) => {
    structure.push({centre:local(p,x,y,z),angle:p.angle,w,h,d,colour,tilt});
  };
  const ground = (p,x,z) => {
    const q = local(p,x,0,z);
    return ctx.groundAt(q.x,q.z);
  };
  for (const [name,first,side,offset,count,rows,roof] of plan) {
    const centres = Array.from({length:count}, (_,i) => {
      const s = ctx.samples[Math.round((first+i*24)/ctx.samples[1].dist)%ctx.n];
      return {s, centre:s.pos.clone().addScaledVector(s.normal,side*offset)};
    });
    for (let i=0;i<count;i++) {
      const {s,centre} = centres[i];
      // Local +z is away from the track. Allow space for roof edges and flags.
      const p = {name, x:centre.x, z:centre.z, y:0, w:32, d:rows+3.6,
        angle:Math.atan2(-s.tangent.z,s.tangent.x) + (side < 0 ? Math.PI : 0)};
      // Share the gap at the chord midpoint between successive bays. Inner
      // banks need shorter seating rows, outer ones fan out around the bend.
      for (const next of [centres[i-1], centres[i+1]]) {
        if (!next) continue;
        const chord = next.centre.clone().sub(centre).setY(0);
        const length = chord.length();
        const skew = Math.abs(chord.normalize().dot(s.normal));
        p.w = Math.min(p.w,length-.48-skew*p.d);
      }
      if (p.w < 9) continue;
      if (!silverstoneParcelClear(corridor,p,3) ||
          sites.some(q => silverstoneParcelsOverlap(p,q,.1))) continue;
      const front = -rows*.5+.5, edge = p.w/2-.5;
      const levels = [];
      for (const x of [-edge,0,edge]) for (const f of [0,.5,1]) {
        levels.push(ground(p,x,front+f*(rows-1))-f*(rows-1)*.55);
      }
      p.y = Math.max(s.pos.y+1.8,Math.max(...levels)+1.28);
      if (p.y - s.pos.y > 8) continue;
      sites.push(p);
      const rise = (rows-1)*.55;
      const trim = ctx.layout.id === "spa" ? 0x465565 : ctx.layout.id === "monza" ? 0xb92027 : 0x33547a;
      for (let r=0;r<rows;r++) {
        const y = r*.55, z = front+r;
        box(p,0,y-.3,z,p.w-.36,.6,1,r===0 ? trim : 0x485159);
        ctx.crowd.row(p,-edge+.35,edge-.35,z-.12,y,y,.63);
      }
      const toe = Math.min(...levels)-p.y-1;
      box(p,0,toe*.5-.21,front,p.w-.5,-toe-.6,.8,0x868684);
      for (const x of [-edge,-edge/2,0,edge/2,edge]) {
        for (const z of [front,-front]) {
          const top = z < 0 ? 1.02 : rise + (roof ? 3.35 : 1.08);
          const base = ground(p,x,z)-p.y-.75;
          box(p,x,(top+base)/2,z,.21,top-base,.22,0x757e82);
        }
        box(p,x,rise*.5-.6,0,.21,.23,Math.hypot(rows,rise),0x9da5a7,-Math.atan(.55));
        box(p,x,rise*.25-1,0,.15,.17,Math.hypot(rows,rise*.5),0x747979,-Math.atan(.275));
        if (roof) box(p,x,rise+3.65,0,.31,.36,rows+2,0x444c53,.065);
      }
      box(p,0,.97,front-.52,p.w-.2,.09,.1,0xabb5b2);
      box(p,0,rise+.98,-front,p.w-.2,.09,.1,0xabb5b2);
      if (roof) {
        box(p,0,rise+3.96,0,p.w-.1,.29,rows+2.6,0xe1e3dc,.065);
        box(p,0,rise+4.48,front-1.74,p.w-.1,.45,.18,trim);
      } else {
        const h = rise+4.5+(i%3)*.6;
        box(p,-edge*.7,(rise+h)/2,-front,.075,h-rise,.075,0xc2c7c8);
        poles.push({top:local(p,-edge*.7,h-.05,-front),angle:p.angle});
      }
    }
  }
  const frame = new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial(),structure.length);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  structure.forEach(({centre,angle,w,h,d,tilt,colour:tint},i) => {
    dummy.position.copy(centre);
    dummy.rotation.set(tilt,angle,0,"YXZ");
    dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    frame.setMatrixAt(i,dummy.matrix);
    frame.setColorAt(i,colour.set(tint));
  });
  frame.name = "Raked decks, canopies and railings";
  frame.castShadow = frame.receiveShadow = true;
  root.add(frame);
  flags(ctx, root, poles);
  ctx.group.add(root);
  ctx.nearBank = (x,z) => sites.some(p => (p.x-x)**2 + (p.z-z)**2 < 28**2);
}

// Build the forest edge in clustered layers. Understorey blocks daylight at
// trunk level; taller, darker silhouettes form the distant woodland profile.
export function addWoodland(ctx) {
  const belts = WOODLAND[ctx.layout.id];
  if (!belts || !ctx.layout.geography) return;
  const root = new THREE.Group(), fine = new THREE.Group();
  root.name = "Trackside woodland";
  fine.name = "Forest edge understorey";
  ctx.group.add(root);
  ctx.qualityGroups.push(fine);
  root.add(fine);
  const bins = new Map();
  const spa = ctx.layout.id === "spa";
  const trees = [treeGeometry(),treeGeometry(1,1,0,true)];
  const broadleaf = treeMaterial(ctx);
  const materials = [broadleaf,spa ? treeMaterial(ctx,"fir") : broadleaf];
  const reserve = ctx.group.userData.monzaPhotoReview?.overhead[0];
  const add = (s,side,offset,layer) => {
    const pos = s.pos.clone().addScaledVector(s.normal,side*offset);
    const small = layer === 0;
    const fir = !small && spa && ctx.rand() < .68 ? 1 : 0;
    const w = small ? 5+ctx.rand()*5 : (fir ? 9 : 13)+ctx.rand()*6;
    const h = small ? w*.68 : (spa ? 16 : 13) + ctx.rand()*9 + layer*1.9;
    if (!ctx.isClear(pos.x,pos.z,w*.57+1) || ctx.nearBank(pos.x,pos.z)) return;
    if (reserve && Math.hypot(pos.x-reserve.x,pos.z-reserve.z) < reserve.w/2+12) return;
    pos.y = ctx.groundAt(pos.x,pos.z)-(small ? 1.75 : .58);
    const key = `${Math.floor(pos.x/520)},${Math.floor(pos.z/520)},${fir},${small}`;
    if (!bins.has(key)) bins.set(key,{fir,small,trees:[]});
    bins.get(key).trees.push({pos,w,h,rotation:ctx.rand()*Math.PI,tint:ctx.rand()});
  };
  for (const [from,to,which,layers] of belts) {
    for (const side of which ? [which] : [-1,1]) {
      for (let layer=0;layer<=layers;layer++) {
        for (let d=from;d<to;d+=(layer ? 5.4 : 3.3)+ctx.rand()*4) {
          const s = ctx.samples[Math.round(d/ctx.samples[1].dist)];
          const distance = wallDistance(s,side)+(layer ? 1.7+layer*9+ctx.rand()*7 : 5+ctx.rand()*4);
          add(s,side,distance,layer);
        }
      }
    }
  }
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  for (const {fir,small,trees:points} of bins.values()) {
    const mesh = new THREE.InstancedMesh(trees[fir],materials[fir],points.length);
    mesh.name = small ? "Shrub belt" : fir ? "Spruce" : "Deciduous canopy";
    points.forEach(({pos,w,h,rotation,tint},i) => {
      dummy.position.copy(pos);
      dummy.scale.set(w,h,w);
      dummy.rotation.y = rotation;
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
      const light = (small ? .31 : .45) + tint*.56;
      mesh.setColorAt(i,colour.setRGB(light*.89,light,light*(spa ? 1.05 : .73)));
    });
    mesh.castShadow = !small;
    (small ? fine : root).add(mesh);
  }
}
