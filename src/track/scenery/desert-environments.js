import * as THREE from "three";
import { desertSites } from "./desert-env-sites.js";
import { desertBatches, localFrame } from "./desert-env-batches.js";

const ivory = 0xf3e9d5, steel = 0xa3abb3, shadow = 0x303943;
const amber = new THREE.Color(2.4, 1.44, .64);
const ice = new THREE.Color(2.1, 2.65, 3.6);
const tau = Math.PI * 2;

// A raked bank with a light-catching front lip and exposed triangular
// supports. Lusail's open stands and Bahrain's sail roofs share only the rake.
function terrace(ctx, b, f, covered) {
  if (!f) return;
  const { point: p, ground } = localFrame(ctx, f);
  const w = f.halfLength - 1, d = f.halfDepth - 1, front = 2.8, top = front + d*.87;
  const modules = Math.round(w/10), pitch = 2*w/modules;
  b.crowd.quad(0xffffff, p(-w, front, -d), p(w, front, -d), p(w, top, d), p(-w, top, d), modules);
  b.solid.box(f, shadow, 0, front-.6, -d, 2*w, 1.2, .55);
  b.solid.box(f, covered ? 0xb42b33 : 0x893251, 0, front-.27, -d-.34, 2*w, .58, .15);
  b.solid.box(f, shadow, 0, top-.3, d, 2*w, .75, .45);
  b.lights.box(f, covered ? amber : ice, 0, front+.1, -d-.36, 2*w, .09, .12);
  for (let i = 0; i <= modules; i++) {
    const x = -w + i*pitch;
    const foot = ground(x, d, -.3);
    b.solid.beam(steel, ground(x, -d, -.3), p(x, front, -d), .35);
    b.solid.beam(steel, foot, p(x, top, d), .42);
    b.solid.beam(steel, p(x, front-.1, -d), p(x, top-.1, d), .34);
    b.trim.beam(steel, foot, p(x, front-.1, -d), .16);
    if (i === modules) break;
    b.trim.beam(steel, foot, p(x+pitch, top, d), .15);
    b.trim.beam(steel, p(x, top, d), ground(x+pitch, d, -.3), .15);
    // Scattered bright handsets in the darker banks.
    for (let j = 0; j < 14; j++) {
      const t = ((i*29 + j*47) % 101) / 101;
      b.spots.box(f, ice, x + ((j*23 + i*19) % 97)/97*pitch, front + (top-front)*t+.2, (2*t-1)*d, .13, .16, .13);
    }
    if (!covered) continue;

    const eave = top + 4, peak = eave + 5.8;
    b.solid.beam(ivory, p(x+.4, top-.3, d), p(x+.4, eave, d), .34);
    b.solid.beam(ivory, p(x+.4, top, d), p(x+pitch*.5, peak, 0), .3);
    b.solid.box(f, ivory, x+.4, eave-.22, 0, .32, .42, 2*d);
    b.lights.box(f, amber, x+pitch/2, eave-.26, -d, pitch, .16, .16);
    b.trim.box(f, steel, x+pitch*.5, peak, 0, .13, 5, .13);
    // Pull the membrane up at its mast, and scallop the free edges.
    const sail = (u, v) => {
      const pull = Math.max(0, 1 - Math.hypot(u, v));
      return p(x + pitch*(.5 + u*.5), eave + 5.8*pull**2 + .78*u*u, v*d);
    };
    for (let j = -3; j < 3; j++) for (let k = -3; k < 3; k++) {
      b.solid.quad(ivory, sail(j/3,k/3), sail((j+1)/3,k/3), sail((j+1)/3,(k+1)/3), sail(j/3,(k+1)/3));
    }
  }
}

// The spectator plaza uses small tree shades; the pavilion repeats the
// branching idea above two deeply recessed, offset glazed floors.
function lusailCanopy(ctx, b, f, pavilion) {
  if (!f) return;
  const { point: p } = localFrame(ctx, f);
  const radius = pavilion ? 30 : 11, y = pavilion ? 22 : 12;
  if (pavilion) {
    b.solid.box(f, 0xc1b597, 0, 1.35, 0, 43, 3, 35);
    for (const side of [-1, 1]) {
      const x = side * 10, z = side * 2;
      for (const base of [3, 9]) {
        b.solid.box(f, 0x273e49, x, base+2.65, z, 19.8, 5.7, 29);
        b.solid.box(f, 0xe0c6a0, x, base+.5, z, 20, 1.5, 34);
        b.solid.box(f, ivory, x, base+5.7, z, 20, .6, 34);
        b.lights.box(f, amber, x, base+5.36, z-16.8, 19.8, .14, .22);
        b.lights.box(f, amber, side*19.85, base+5.36, z, .18, .14, 33.5);
        for (let j = -9; j <= 9; j += 3) {
          b.trim.box(f, ivory, x+j, base+3.2, z-14.6, .14, 4.5, .16);
        }
        for (let j = -14; j <= 14; j += 2) {
          b.trim.box(f, ivory, side*19.96, base+3.2, j+z, .17, 4.5, .14);
        }
      }
      b.solid.box(f, 0xe6cfac, x, 9, z+7, 7, 18.4, 10);
    }
  }

  const rim = (i, fraction, dy = 0) => {
    const a = tau*i/36;
    return p(Math.cos(a)*radius*fraction, y+dy, Math.sin(a)*radius*fraction);
  };
  const trunk = p(0, y-6.5, 0);
  b.solid.beam(ivory, p(0, -.25, 0), trunk, 1.1);
  for (let i = 0; i < 36; i++) {
    b.solid.beam(ivory, rim(i,1), rim(i+1,1), .56);
    b.lights.beam(amber, rim(i,1,-.32), rim(i+1,1,-.32), .15);
    b.solid.beam(0xc8b790, rim(i+.5,.54), rim(i,1), .32);
    b.solid.beam(0xc8b790, rim(i+.5,.54), rim(i+1,1), .32);
    b.trim.beam(ivory, rim(i,.24), rim(i+1.5,.54), .25);
    b.trim.beam(ivory, rim(i,.24), rim(i-1.5,.54), .25);
    if (i % 3 === 0) {
      b.solid.beam(ivory, trunk, rim(i, .55), .44);
      b.solid.beam(ivory, rim(i,.55), rim(i+3,.55), .42);
      b.lights.beam(amber, rim(i,.54,-.28), rim(i+1,.54,-.28), .17);
    }
    b.solid.quad(0xd9c8a5, rim(i,.06,.2), rim(i+1,.06,.2), rim(i+1,.65,.2), rim(i,.65,.2));
    if (!pavilion) {
      b.earth.quad(0x58704b, rim(i,.06,-y+.1), rim(i+1,.06,-y+.1), rim(i+1,1,-y+.1), rim(i,1,-y+.1));
      b.spots.beam(amber, rim(i,1,-y+.12), rim(i+1,1,-y+.12), .09);
    }
  }
}

// Low, level service roads beyond the gravel; the outer bank carries a
// narrow echo of the race palette, never a second driveable escape surface.
function lusailBank(ctx, b, f, planted) {
  if (!f) return;
  const { ground } = localFrame(ctx, f);
  const w = f.halfLength, d = f.halfDepth;
  const count = Math.ceil(w/3);
  const earth = planted ? 0x4a6b42 : 0xa39380;
  const rails = [[-d,-.15], [-d+1,.08], [-d+6,.1], [-d+7,.15], [-2,.42], [3,1.65], [7,2.45], [d,-.22]];
  const palette = [0xb6aa98, 0x51525a, 0xd8cebc, 0x812849, 0x345d8c, 0x589896, earth];
  let prev;
  for (let i = 0; i <= count; i++) {
    const x = w*(2*i/count-1);
    const rise = THREE.MathUtils.smoothstep(Math.min(i, count-i), 0, 4);
    const row = rails.map(([z,h], j) => {
      const skew = !planted && j >= 3 ? (j%2 ? 1 : -1)*1.65*rise : 0;
      return ground(x+skew,z, h*rise - .21*(1-rise));
    });
    if (prev) for (let j = 0; j < rails.length-1; j++) {
      let color = palette[j];
      if (j >= 3 && j <= 5) {
        if (planted) color = j === 4 ? 0xbeb8a7 : earth;
        else if ((i+j) % 5 === 0) color = j === 5 ? 0x9eb35b : 0x439ca3;
      }
      b.earth.quad(color, prev[j], row[j], row[j+1], prev[j+1]);
    }
    if (planted && i > 4 && i < count-3) {
      b.lights.beam(amber, prev[5], row[5], .13);
      if (!(i % 4)) b.spots.beam(amber, row[3], row[6], .14);
    }
    prev = row;
  }
}

// Sparse amber rows beyond the cool race lamps, denser on the parking
// side. Keep the far field flat; the circuit is well outside the city.
function perimeter(ctx, b, f, parking) {
  if (!f) return;
  const { ground } = localFrame(ctx, f);
  const w = f.halfLength, d = parking ? 19 : 4;
  b.earth.quad(0x504e51, ground(-w,-d,.02), ground(w,-d,.02), ground(w,d,.02), ground(-w,d,.02));
  for (let x = -w+5; x < w-3; x += parking ? 25 : 42) {
    const z = d-1;
    b.solid.box(f, shadow, x, 5, z, .29, 10.35, .29);
    b.lights.box(f, amber, x, 10, z, 2.2, .51, 1.12);
    if (!parking) continue;
    b.trim.box(f, steel, x, 3.5, -z, .19, 7.3, .19);
    b.spots.box(f, ice, x, 7, -z, 1.8, .32, .9);
  }
}

function lusail(ctx, b, reserve) {
  lusailCanopy(ctx, b, reserve("T1 tree canopy", 352, 1, 78, 31, 31), true);
  for (const station of [215, 280]) {
    lusailCanopy(ctx, b, reserve("T1 plaza shade", station, 1, 70, 13, 13), false);
  }
  for (const [name, station, offset, w, d] of [
    ["North",180,68,54,10], ["T2",926,69,35,11], ["T3",1040,70,51,12],
    ["T16 entry",4680,72,78,14], ["T16 exit",4755,72,57,14],
  ]) terrace(ctx, b, reserve(`${name} open terrace`, station, -1, offset, w, d), false);

  // Stations on the imported spline, not official chainages. Leave the
  // intervening straights open to see the light arrays on the next sector.
  for (const [name, station, side, offset, w, d] of [
    ["Hill approach",400,-1,82,61,14], ["T1",480,-1,73,58,14], ["T2",801,1,72,54,14],
    ["T4",1498,-1,71,48,12], ["T5",1610,-1,71,63,13], ["T6",1920,1,70,72,13],
    ["T7",2330,-1,73,78,15], ["T9",2656,-1,69,65,13], ["T10",2900,1,68,67,15],
    ["T12",3550,-1,71,85,15], ["T13",3715,-1,68,67,15], ["T14",3940,-1,68,67,15],
    ["T15",4230,1,68,63,15],
  ]) lusailBank(ctx, b, reserve(`${name} outer bank`, station, side, offset, w, d), station <= 480);
  for (const [station, offset, w] of [
    [476,240,180], [1275,240,240], [1478,240,250], [3520,270,240],
    [3890,240,188], [4630,250,165], [4960,269,238], [106,270,195],
  ]) perimeter(ctx, b, reserve("Perimeter lights", station, -1, offset, w, 25), station > 4600 || station < 500);
}

// Crumbled limestone benches: loose foot, narrow ledges, broken lip and a
// shallow back slope. All edges return under the synthetic terrain. Taller,
// coarser silhouettes are used only well beyond the circuit.
function escarpment(ctx, b, f, height, distant) {
  if (!f) return;
  const { ground } = localFrame(ctx, f);
  const w = f.halfLength, d = f.halfDepth;
  const count = Math.ceil(w / (distant ? 7 : 1.5));
  const profile = distant ? [[-1,-.02], [-.55,.48], [-.22,.61], [.18,1], [.6,.73], [1,-.02]] :
    [[-1,-.04], [-.9,.012], [-.63,.03], [-.38,.24], [-.27,.56], [-.16,.58], [-.1,.86], [.08,1], [.43,.87], [1,-.05]];
  const palette = distant ? [0xb49279,0x977963,0x83675b,0xbd9e82,0x937565] :
    [0xb5a388,0x625c56,0xc29c70,0xb38a68,0xd8b283,0x987460,0xc39b72,0xe4c798,0xb29374];
  let prev;
  for (let i = 0; i <= count; i++) {
    const x = w*(i*2/count-1), phase = i + f.station;
    const fade = THREE.MathUtils.smoothstep(Math.min(i,count-i), 0, Math.ceil(count*.17));
    const ridge = height*fade*(.83 + .12*Math.sin(phase*.34) + .1*Math.cos(phase*.71) + .04*Math.sin(phase*5));
    const row = profile.map(([off, h], j) => {
      const jag = Math.sin(phase*7.24+j*32) * Math.cos(i*13.38+j);
      const shift = j > 1 && j < profile.length-1 ? .037*jag : 0;
      return ground(x, d*(off + shift), ridge*(h+shift) - (1-fade)*.5);
    });
    if (prev) for (let j = 0; j < row.length-1; j++) {
      const rock = new THREE.Color(palette[j]);
      const sun = .94 + .16*Math.cos(phase*13+j*7);
      rock.multiplyScalar(sun);
      if (!distant && j >= 2 && j < 6) {
        // Baked sodium uplight scallops on the lower rock, not scene lights.
        const light = Math.max(0, Math.cos(i*.83))**3;
        rock.r += .38*light;
        rock.g += .11*light;
      }
      b.earth.quad(rock, prev[j], row[j], row[j+1], prev[j+1]);
    }
    if (!distant && i > 2 && i < count-2 && i % 8 === 0) {
      b.spots.beam(amber, row[2], row[2].clone().add(new THREE.Vector3(0,.24,0)), .32);
    }
    prev = row;
  }
}

function flags(ctx, b, f) {
  if (!f) return;
  const { ground } = localFrame(ctx, f);
  for (let i = 0; i < 14; i++) {
    const x = (i/13*2-1)*(f.halfLength-4);
    const foot = ground(x, 0, -.3);
    const cloth = (u, v) => foot.clone()
      .addScaledVector(f.tangent, 2.8*u)
      .addScaledVector(f.normal, -2*u + .25*u*Math.sin(8*u+i))
      .addScaledVector(THREE.Object3D.DEFAULT_UP, 10+2*v-.45*u);
    b.solid.beam(ivory, foot, cloth(0,1), .12);
    b.lights.beam(i%2 ? 0xff3342 : ivory, cloth(0,-3.6), cloth(0,0), .15);
    for (let j = 0; j < 5; j++) {
      const u = j/5, v = (j+1)/5;
      b.solid.quad(j === 0 ? ivory : 0xd72937, cloth(u,0), cloth(v,0), cloth(v,1), cloth(u,1));
    }
  }
}

function sakhir(ctx, b, reserve) {
  for (const station of [800, 856, 914]) {
    terrace(ctx, b, reserve("University sails", station, -1, 50, 28, 14), true);
  }
  terrace(ctx, b, reserve("Victory sails", 4380, -1, 53, 42, 14), true);
  terrace(ctx, b, reserve("Inner straight sails", 2970, 1, 50, 40, 14), true);
  flags(ctx, b, reserve("T4 flag field", 1011, -1, 45, 66, 5));
  flags(ctx, b, reserve("T4 flag field", 1154, -1, 43, 47, 4));
  for (const [turn, station, side, offset, w, d, height] of [
    [1,557,-1,64,40,14,5], [4,1155,-1,66,56,18,8], [4,1360,-1,67,78,25,12],
    [4,1420,-1,65,81,25,13], [4,1396,-1,139,68,30,17], [5,1554,-1,64,50,16,7],
    [6,1674,-1,55,43,16,6], [8,2084,-1,50,52,15,5], [10,2440,1,52,48,14,4],
    [11,3374,-1,80,36,14,5], [12,3610,-1,60,65,17,8], [12,3780,-1,65,52,20,8],
    [13,3950,-1,65,90,20,11], [14,4750,-1,58,46,17,5], [4,1260,-1,70,38,12,9],
  ]) escarpment(ctx, b, reserve(`T${turn} limestone`, station, side, offset, w, d), height, false);
  for (const [station, offset, w, d, height] of [
    [1350,288,205,56,39], [1000,367,180,65,30], [124,442,220,62,25],
    [3972,330,192,51,40], [4410,330,191,51,28], [4754,315,220,55,24], [1379,315,160,45,43],
  ]) escarpment(ctx, b, reserve("Sakhir horizon", station, -1, offset, w, d), height, true);
}

// Fill the gaps between the existing flat fixtures. Staggered banks of
// separate lamps read edge-on from the car; no real-time per-mast lighting.
function floodlights(ctx, b, reserve, qatar) {
  const spacing = qatar ? 35 : 49.5;
  const color = qatar ? ice : new THREE.Color(3.3, 2.8, 2.15);
  for (let i = 1; i*spacing < ctx.samples.at(-1).dist; i++) {
    if (i % (qatar ? 3 : 2) === 0) continue;
    for (const side of [-1, 1]) {
      const station = i*spacing + (side === 1 ? 7 : 0);
      const f = reserve("Floodlight", station, side, qatar ? 49 : 30, 3, 3);
      if (!f) continue;
      const { point: p } = localFrame(ctx, f);
      const h = qatar ? 24 : 19;
      b.solid.box(f, steel, 0, h/2, 0, .32, h+.6, .32);
      b.solid.box(f, 0x767573, 0, .7, 0, .8, 2, .8);
      b.solid.box(f, shadow, 0, h, 0, 4.1, 1.8, .25);
      b.trim.box(f, steel, 0, h-1.1, 0, 4.3, .17, 1.22);
      for (let j = -1; j <= 1; j++) {
        const y = h+j*.61;
        b.lights.box(f, color, 0, y, -.32, 3.93, .42, .34);
        for (const x of [-2.09,2.09]) {
          b.spots.quad(color, p(x,y-.19,-.56), p(x,y-.19,.12), p(x,y+.19,.12), p(x,y+.19,-.56));
        }
      }
      for (const x of [-1, 0, 1]) b.trim.box(f, shadow, x, h, -.51, .09, 1.8, .08);
      b.halos.push(p(0, h, -.65));
    }
  }
}

export function addDesertEnvironments(ctx) {
  const qatar = ctx.layout.id === "qatar";
  if (!qatar && ctx.layout.id !== "bahrain") return;
  const root = new THREE.Group();
  root.name = qatar ? "Lusail — illuminated terraces and plaza" : "Sakhir — escarpments and sail stands";
  const { reserve, sites } = desertSites(ctx);
  const batches = desertBatches(ctx, root, qatar);
  (qatar ? lusail : sakhir)(ctx, batches, reserve);
  floodlights(ctx, batches, reserve, qatar);
  batches.flush();
  root.userData.sites = sites;
  ctx.group.add(root);
  return root;
}
