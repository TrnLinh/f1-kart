import * as THREE from "three";
import { silverstoneParcelClear, silverstoneParcelsOverlap } from "./silverstone-photo-landmarks.js";
import { flyFlag, grandstandCrowds } from "./gp-env-raceday.js";

const WHITE = 0xe7e6de, STEEL = 0x9fa9ae, DARK = 0x303942, GLASS = 0x294658;
const CONCRETE = 0xa19f97, RED = 0xb32139, GREEN = 0x23635b;
const UP = new THREE.Vector3(0, 1, 0);

function point(p, x, y, z) {
  const c = Math.cos(p.angle), s = Math.sin(p.angle);
  return new THREE.Vector3(p.x + c * x + s * z, p.y + y, p.z - s * x + c * z);
}

// Reserve the existing architecture, extended roof edges, decorative aprons,
// trees and houses. These three modules all batch in world coordinates.
function reservations(ctx) {
  const data = ctx.group.userData;
  const plots = [...(data.silverstonePhotoReview?.footprints ?? [])];
  for (const { pose, length, depth } of data[ctx.layout.id]?.landmarks ?? []) {
    plots.push({ x: pose.x, z: pose.z, w: length + 4, d: Math.max(depth, 35),
      angle: Math.atan2(-pose.tz, pose.tx) });
  }
  for (const p of data.interlagosPlacements ?? []) plots.push({ ...p, w: p.width, d: p.depth });
  const trees = Object.values(ctx.trees ?? {});
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  ctx.group.traverse(mesh => {
    if (!mesh.isMesh) return;
    if (/estimated .*runoff|pit apron|amphitheatre|service road/i.test(mesh.name)) {
      const b = new THREE.Box3().setFromObject(mesh);
      if (b.isEmpty()) return;
      plots.push({ x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2,
        w: b.max.x - b.min.x, d: b.max.z - b.min.z, angle: 0 });
    }
    const tree = trees.includes(mesh.material);
    if (!mesh.isInstancedMesh || !(tree || mesh.name === "Interlagos city:false")) return;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      scale.setFromMatrixScale(matrix);
      const diameter = 1.25 * Math.max(scale.x, scale.z);
      plots.push({ x: matrix.elements[12], z: matrix.elements[14],
        w: tree ? diameter : scale.x + 1, d: tree ? diameter : scale.z + 1, angle: 0 });
    }
  });
  return plots;
}

function environment(ctx) {
  const root = new THREE.Group(), fine = new THREE.Group();
  root.name = `${ctx.layout.id} Grand Prix environment`;
  fine.name = `${root.name} trim`;
  fine.visible = ctx.quality !== "low";
  ctx.qualityGroups?.push(fine);
  root.add(fine);
  ctx.group.add(root);
  const crowd = grandstandCrowds(ctx, root);
  const plots = reservations(ctx);
  const sites = [];
  root.userData.sites = sites;
  // Use the existing continuous rectangle/capsule test, expanded to BOTH
  // live wall offsets and the far edge of the pit speed lane on every branch.
  const corridor = ctx.samples.map(s => ({ pos: s.pos, bound: Math.max(
    s.bound, s.leftBound ?? 0, s.rightBound ?? 0, (s.halfWidth ?? 0) + (s.pitSide ? 14 : 0),
  ) }));
  function plot(name, x, z, w, d, angle = 0) {
    const p = { name, x, z, w, d, angle, y: 0 };
    const radius = Math.hypot(w, d) / 2 + 1;
    if (plots.some(q => Math.abs(x - q.x) < radius + (q.w + q.d) / 2 &&
      Math.abs(z - q.z) < radius + (q.w + q.d) / 2 && silverstoneParcelsOverlap(p, q, .75))) return;
    if (!silverstoneParcelClear(corridor, p, 6)) return;
    // Grade each small plot independently. A buried solid toe spans the
    // difference between the continuous query and the displayed triangles.
    const nx = Math.ceil(w / 4), nz = Math.ceil(d / 4);
    const heights = [];
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const q = point(p, (i / nx - .5) * w, 0, (j / nz - .5) * d);
      heights.push(ctx.groundAt(q.x, q.z));
    }
    p.y = Math.max(...heights) + .09;
    p.bottom = Math.min(...heights) - .65;
    plots.push(p);
    sites.push(p);
    return p;
  }
  // Signed offset along the road normal; positive is driver's right.
  function at(name, station, offset, w, d, turn = 0) {
    const s = ctx.samples[Math.round(station / ctx.samples[1].dist)];
    if (!s) return;
    return plot(name, s.pos.x + s.normal.x * offset, s.pos.z + s.normal.z * offset,
      w, d, Math.atan2(-s.tangent.z, s.tangent.x) + turn);
  }

  // One instanced box batch per spatial cell and tier, including all the
  // sloping roof panels, structural bracing, windows and vehicles.
  const bins = new Map();
  const cube = new THREE.BoxGeometry();
  const material = new THREE.MeshLambertMaterial();
  function add(pos, rotation, scale, color, detail) {
    const key = `${Math.floor(pos.x / 550)},${Math.floor(pos.z / 550)},${detail}`;
    if (!bins.has(key)) bins.set(key, { detail, items: [] });
    bins.get(key).items.push({ matrix: new THREE.Matrix4().compose(pos, rotation, scale), color });
  }
  function box(p, x, y, z, w, h, d, color, detail = false, pitch = 0) {
    const rotation = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, p.angle, 0, "YXZ"));
    add(point(p, x, y, z), rotation, new THREE.Vector3(w, h, d), color, detail);
  }
  function beam(p, a, b, width, color, detail = false) {
    const start = point(p, ...a), end = point(p, ...b), delta = end.clone().sub(start);
    const scale = new THREE.Vector3(width, delta.length(), width);
    add(start.lerp(end, .5), new THREE.Quaternion().setFromUnitVectors(UP, delta.normalize()), scale, color, detail);
  }
  function base(p, w = p.w, d = p.d, color = CONCRETE) {
    const height = p.y - p.bottom;
    box(p, 0, -height / 2, 0, w, height, d, color);
  }
  function flag(p, kind, height) {
    if (!p) return;
    const x = 1 - p.w / 2;
    box(p, x, (height + p.bottom - p.y) / 2, 0, .32, height + p.y - p.bottom, .32, STEEL);
    box(p, x, height, 0, .48, .48, .48, 0xc4a85d);
    flyFlag(ctx, root, p, kind, height, p.w - 2);
  }
  function finish() {
    crowd.finish();
    const tint = new THREE.Color();
    for (const [key, { detail, items }] of bins) {
      const mesh = new THREE.InstancedMesh(cube, material, items.length);
      items.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, tint.set(color));
      });
      mesh.name = `GP structures ${key}`;
      mesh.castShadow = !detail;
      mesh.receiveShadow = true;
      (detail ? fine : root).add(mesh);
    }
  }
  return { ctx, root, at, plot, box, base, beam, flag, row: crowd.row, finish };
}

// Short runs of grandstand on a steel undercroft. The stepped profile and
// crowds stay in low graphics; extra trusswork and rails are switchable.
function bleachers(env, p, side, roof, color) {
  if (!p) return;
  const { ctx, box, beam, row } = env;
  const w = p.w - 1, uk = roof === "lean-to", first = uk ? 3.5 : 1.85;
  const bays = Math.ceil(w / 13);
  for (let i = 0; i < 10; i++) {
    const y = first + i * .69, z = side * (-6.3 + 1.4 * i);
    box(p, 0, y - .35, z, w, .7, 1.4, i === 0 ? color : DARK);
    box(p, 0, y + .08, z, w, .18, .59, color, true);
    for (let j = 0; j < bays; j++) {
      const x = -w / 2 + j * w / bays;
      row(p, x + .53, x + w / bays - .53, z, y);
    }
  }
  const eave = first + 9.4;
  for (let i = 0; i <= bays; i++) {
    const x = (i / bays - .5) * (w - .4);
    for (const sign of [-1, 1]) {
      const top = roof ? eave + (uk ? -sign * .9 + .14 : .51) : first + (sign === 1 ? 6 : .95);
      const z = sign * side * 6.9, foot = point(p, x, 0, z);
      const ground = ctx.groundAt(foot.x, foot.z) - p.y;
      box(p, x, ground - .21, z, .85, 1.12, .85, CONCRETE);
      box(p, x, (top + ground) / 2, z, .19, top - ground, .19, STEEL);
    }
    beam(p, [x, first - .64, -side * 6.9], [x, first + 5.82, side * 6.9], .28, STEEL);
    beam(p, [x, 0, -side * 6.9], [x, first + 5.5, side * 6.9], .16, STEEL, true);
    if (roof) {
      for (const sign of [-1, 1]) beam(p, [x, eave + (uk ? 0 : 1.75), 0],
        [x, eave + (uk ? -sign * 1.08 : 0), sign * side * 8.6], .18, DARK, true);
    }
  }
  box(p, 0, first + .95, -side * 6.98, w, .09, .09, STEEL, true);
  if (uk) box(p, 0, eave + .13, 0, w + .6, .28, 17.8, WHITE, false, side * .125);
  if (roof === "ridge") for (const sign of [-1, 1]) {
    box(p, 0, eave + 1, sign * 4.4, w + .6, .26, 9, WHITE, false, sign * .2);
  }
}

// Short general-admission strips follow the grade in both axes.
function lawn({ at, ctx, row }, name, from, to, offset, spacing) {
  for (let station = from; station <= to; station += 15) {
    const p = at(name, station, offset, 13, 15);
    if (!p) continue;
    for (let z = -6; z <= 6; z += spacing) {
      const foot = x => {
        const q = point(p, x, 0, z);
        return ctx.groundAt(q.x, q.z) - .25 - p.y;
      };
      for (let x = -6; x < 6; x += 4) row(p, x, x + 4, z, foot(x), foot(x + 4));
    }
  }
}

function silverstone(env) {
  const { at, plot, box, base, beam, row, root } = env;
  // The old national pits are on the *other* straight from the Wing.
  const pit = at("National pits and timing box", 2620, 44, 248, 25);
  if (pit) {
    base(pit, 246, 22);
    box(pit, 0, 3.91, 1.5, 244, 7.82, 18, CONCRETE);
    box(pit, 0, 2, -7.6, 243, 4, .3, DARK);
    box(pit, 0, 6, -7.8, 243, 2.7, .3, GLASS);
    box(pit, 0, 4.47, -9.2, 244, .86, 4, WHITE);
    box(pit, 0, 7.9, 0, 245, .35, 22, WHITE);
    box(pit, 0, 7.6, -11.1, 245, .57, .25, RED);
    for (let i = -15; i <= 15; i++) {
      const x = i * 8;
      box(pit, x, 3.72, -10.6, .28, 7.44, .28, STEEL);
      box(pit, x, 5.8, -10.7, 8, .09, .1, STEEL, true);
      box(pit, x, 2.4, -7.85, .43, 4.8, .26, STEEL, true);
      row(pit, x - 3.8, x + 3.8, -10.3, 4.9);
    }
    box(pit, 0, 9.1, -7.6, 17, 3.7, 9, WHITE);
    box(pit, 0, 9.3, -12.14, 16.5, 1.85, .2, GLASS);
    for (const x of [-85, 85]) {
      box(pit, x, 10, -3, .8, 4, .8, DARK);
      box(pit, x, 14.5, -3, 12, 7.5, .7, DARK);
      // Abstract sky, grass and tarmac on the two roof screens.
      for (const [dy, color] of [[2, 0x96c9df], [0, 0x71814b], [-2, 0x595c62]]) {
        box(pit, x, 14.5 + dy, -3.38, 11, 2, .09, color);
      }
      box(pit, x, 13.4, -3.46, 3, .76, .1, RED, true);
    }
  }
  bleachers(env, at("National Pits Straight", 2520, -61, 141, 19), -1, "lean-to", GREEN);
  bleachers(env, at("Luffield", 2114, -56, 69, 19), -1, "lean-to", 0x305677);
  bleachers(env, at("Woodcote", 2305, -58, 85, 19), -1, "lean-to", 0x305677);
  bleachers(env, at("Brooklands members", 1710, 44, 56, 19), 1, "lean-to", GREEN);
  bleachers(env, at("Village A", 612, -50, 82, 19), -1, null, 0x305677);
  bleachers(env, at("Village B", 720, -60, 86, 19), -1, "lean-to", 0x305677);
  bleachers(env, at("Chapel", 3980, -53, 84, 19), -1, null, GREEN);
  bleachers(env, at("Stowe entry", 4790, -68, 99, 19), -1, null, 0x668cb4);
  bleachers(env, at("Vale", 5260, -76, 115, 19), -1, null, 0x218681);
  lawn(env, "Vale lawn", 5150, 5300, -43, 3);

  // The white marquee sits across from Vale, offset from the sightline
  // towards the Wing. Its wine-coloured gable faces the Stowe approach.
  const marquee = at("Stowe hospitality", 5120, 95, 78, 29);
  if (marquee) {
    base(marquee, 75, 26);
    box(marquee, 0, 2.5, 1, 73, 5, 19, GLASS);
    for (const side of [-1, 1]) {
      box(marquee, 0, 6.66, side * 6.8, 76, .34, 14.15, WHITE, false, side * .25);
      box(marquee, side * 36.6, 4.6, 0, .45, 1.2, 26, 0x6e2642);
      for (let i = 0; i < 6; i++) {
        box(marquee, side * 36.6, 5.45 + i * .5, 0, .45, .5, 23 - i * 4, 0x6e2642);
      }
    }
    for (let x = -36; x <= 36; x += 6) {
      for (const z of [-12, 12]) box(marquee, x, 2.65, z, .23, 5.3, .23, WHITE);
      if (x < 36) row(marquee, x + .2, x + 5.8, -11, 0);
      box(marquee, x, 2.4, -8.6, .15, 4.8, .19, STEEL, true);
    }
  }

  // Rounded, two-storey green glazing, wraparound terraces and a scalloped
  // crown of tensile shades on the island between Brooklands and Woodcote.
  const club = plot("Brooklands clubhouse", -190, -610, 47, 47);
  if (club) {
    base(club, 37, 37);
    const ring = (radius, y, h, color) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, 32),
        new THREE.MeshLambertMaterial({ color }));
      mesh.position.copy(point(club, 0, y, 0));
      mesh.castShadow = true;
      root.add(mesh);
    };
    ring(16.6, 4.45, 8.9, 0x295459);
    ring(18.6, 4.3, .65, STEEL);
    ring(19, 8.7, .75, WHITE);
    for (let i = 0; i < 12; i++) {
      const p = { ...club, angle: i * Math.PI / 6 };
      box(p, 0, 6.46, 16.66, .27, 12.92, .28, WHITE);
      box(p, 0, 10.1, 18.15, 9.85, .12, .12, DARK, true);
      row(p, -4, 4, 17.2, 9.075);
      for (const sign of [-1, 1]) beam(p, [0, 11.6, 16.66], [sign * 3.5, 12.94, 16.66], .13, WHITE, true);
    }
    env.flag({ ...club, angle: -.65, w: 8, y: club.y + 9, bottom: club.y + 8 }, "Britain", 12);
    peakedRoofs(root, Array.from({ length: 12 }, (_, i) =>
      point({ ...club, angle: i * Math.PI / 6 }, 0, 12.8, 16.66)), 5.3, 1.35);
  }
}

function peakedRoofs(root, centres, radius, height) {
  if (!centres.length) return;
  const mesh = new THREE.InstancedMesh(new THREE.ConeGeometry(radius, height, 12),
    new THREE.MeshLambertMaterial({ color: WHITE }), centres.length);
  centres.forEach((c, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(c.x, c.y + height / 2, c.z)));
  mesh.castShadow = true;
  mesh.name = "Tensile shades";
  root.add(mesh);
}

function plazaWheel({ ctx, root, box, base, beam }, p) {
  if (!p) return;
  base(p, 26, 12);
  const radius = 18, hub = 22, n = 24;
  for (const side of [-1, 1]) {
    for (const x of [-11, 11]) beam(p, [x, 0, side * 5], [0, hub, side * 2], .74, 0x354575);
    box(p, 0, 1.5, side * 4.8, 19, .54, 1.5, STEEL);
  }
  box(p, 0, hub, 0, 2.2, 2.2, 4.7, WHITE);
  const frame = new THREE.Group();
  frame.name = "Grand Plaza wheel";
  frame.position.copy(point(p, 0, hub, 0));
  frame.rotation.y = p.angle;
  root.add(frame);
  const cube = new THREE.BoxGeometry(), material = new THREE.MeshLambertMaterial();
  const wheel = new THREE.InstancedMesh(cube, material, n * 5);
  const cars = new THREE.InstancedMesh(cube, material, n * 3);
  cars.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  frame.add(wheel, cars);
  const dummy = new THREE.Object3D(), tint = new THREE.Color();
  const step = Math.PI * 2 / n;
  function part(mesh, i, x, y, z, angle, w, h, d, color) {
    dummy.position.set(x, y, z);
    dummy.rotation.z = angle;
    dummy.scale.set(w, h, d);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (color !== undefined) mesh.setColorAt(i, tint.set(color));
  }
  for (let i = 0; i < n; i++) {
    const a = i * step, b = a + step / 2, r = radius * Math.cos(step / 2);
    for (const side of [-1, 1]) {
      const j = i * 5 + side + 1;
      part(wheel, j, radius / 2 * Math.cos(a), radius / 2 * Math.sin(a), side, a, radius, .14, .14, STEEL);
      part(wheel, j + 1, r * Math.cos(b), r * Math.sin(b), side, b, .28, 2 * radius * Math.sin(step / 2) + .1, .28, WHITE);
    }
    part(wheel, i * 5 + 4, radius * Math.cos(a), radius * Math.sin(a), 0, 0, .2, .2, 2.4, STEEL);
    cars.setColorAt(i * 3, tint.set(i % 2 ? RED : 0xe8ac45));
    cars.setColorAt(i * 3 + 1, tint.set(GLASS));
    cars.setColorAt(i * 3 + 2, tint.set(WHITE));
  }
  // Only the two hoops and spokes turn. Reposition the level gondolas
  // without allocating per-frame objects or modifying the static supports.
  const update = dt => {
    wheel.rotation.z += dt * .07;
    for (let i = 0; i < n; i++) {
      const a = i * step + wheel.rotation.z, x = radius * Math.cos(a), y = radius * Math.sin(a);
      part(cars, i * 3, x, y - 1.8, 0, 0, 2.3, .86, 1.72);
      part(cars, i * 3 + 1, x, y - .83, 0, 0, 1.96, 1.12, 1.54);
      part(cars, i * 3 + 2, x, y - .15, 0, 0, 2.45, .3, 1.84);
    }
    cars.instanceMatrix.needsUpdate = true;
  };
  update(0);
  ctx.updaters.push(update);
}

function cota(env) {
  const { at, plot, flag, base, beam, box, root, row } = env;
  flag(at("Turn 1 Stars and Stripes", 275, 51, 21, 8, -Math.PI / 2), "USA", 35);
  flag(at("Turn 6 Lone Star", 1260, 50, 21, 8, -Math.PI / 2), "Texas", 33);
  lawn(env, "Turn 1 lawn", 150, 258, 42, 1.5);
  bleachers(env, at("Turn 6", 1256, -41, 69, 19), -1, null, RED);
  for (const station of [1748, 1794]) {
    bleachers(env, at("Turn 9 crest", station, 44, 43, 19), 1, null, RED);
  }
  bleachers(env, at("Turn 15 stadium", 3972, 73, 101, 19), 1, null, RED);
  bleachers(env, at("Turn 15 exit", 4134, 53, 97, 19), 1, null, RED);
  bleachers(env, at("Turn 19", 4705, 70, 74, 19), 1, null, RED);
  plazaWheel(env, plot("Grand Plaza wheel", -383, -121, 43, 14, .93));
  const tents = [];
  for (const x of [-455, -439, -423, -351, -335]) {
    const p = plot("Grand Plaza marquee", x, -115, 14, 14);
    if (!p) continue;
    base(p, 11, 11);
    box(p, 0, 1.55, 0, 10.4, 3.1, 9.8, WHITE);
    box(p, 0, 2.3, -4.95, 8.8, 1.25, .1, DARK);
    tents.push(point(p, 0, 3, 0));
  }
  peakedRoofs(root, tents, 7, 3.8);

  const deck = at("Back straight RV viewing deck", 2890, 39, 30, 14);
  if (deck) {
    base(deck);
    for (let i = -14; i <= 14; i += 7) {
      for (const z of [-5, 5]) {
        box(deck, i, 3.9, z, .22, 7.8, .22, STEEL);
        if (i < 14) beam(deck, [i, 0, z], [i + 7, 6.6, z], .2, STEEL);
      }
    }
    box(deck, 0, 6.5, 0, 29, .55, 11, DARK);
    box(deck, 0, 7.76, -5, 28, .11, .12, WHITE);
    row(deck, -13.8, 13.8, -4.5, 6.76);
  }
  // The coach bays face across the track, not along it. Keep an access
  // gap between each block and leave the central observation deck open.
  for (let i = 0; i < 66; i++) {
    if (i % 11 === 0) continue;
    const p = at("Back straight RV", 2592 + i * 9, 39, 6.2, 15);
    if (!p) continue;
    const l = 10 + i % 4, trim = [0x4b5b71, 0x7e3c35, 0x9e8a6d, DARK][i % 4];
    base(p, 5.9, 14.9, 0xa19c92);
    box(p, 0, .43, 0, 2.65, .83, l - 1.6, DARK);
    box(p, 0, 2.02, 0, 3.02, 2.95, l, i % 5 ? WHITE : 0xbdb19d);
    box(p, 0, 2.44, -l / 2, 2.86, 1.32, .18, GLASS);
    box(p, 0, 1.25, 0, 3.08, .38, l + .12, trim);
    box(p, 0, 3.69, 1.4, 1.6, .4, 1.25, STEEL);
    for (const side of [-1, 1]) {
      box(p, side * 1.53, 2.52, .7, .12, 1.12, l - 3.6, GLASS);
      box(p, side * 1.6, 2.5, -.7, .07, 1.24, .55, WHITE, true);
      box(p, side * 1.05, 1.04, -l / 2, .48, .21, .21, WHITE, true);
    }
    if (i % 3) {
      box(p, 2.24, 2.94, .6, 1.54, .13, 6.7, trim, true);
      for (const z of [-2.65, 3.85]) box(p, 2.93, 1.45, z, .085, 2.9, .085, STEEL, true);
    }
  }
}

function interlagos(env) {
  const { at, plot, root, base, box, flag } = env;
  // Sector D through Curva do Sol: peaked covers, then the long *open*
  // Sector G bank above the braking zone on the right of the Reta Oposta.
  for (const [name, from, count, width, offset] of [
    ["Senna S D", 317, 1, 59, 48], ["Senna S H", 488, 2, 42, 42],
    ["Curva do Sol R", 710, 4, 33, 43], ["Reta Oposta G", 966, 10, 37, 38],
    ["Arquibancada A", 3750, 11, 39, 38],
  ]) {
    const covered = from < 900;
    for (let i = 0; i < count; i++) {
      const p = at(name, from + (width + 2) * i, offset, width, 19);
      bleachers(env, p, 1, covered ? "ridge" : null, covered ? 0x315677 : GREEN);
    }
  }
  flag(at("Subida dos Boxes flag", 4145, -37, 15, 6, Math.PI / 2), "Brazil", 24);
  const water = at("Caixa d'água", 4000, 81, 24, 24);
  if (water) {
    base(water, 8, 8);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(11, 1.85, 7, 24),
      new THREE.MeshLambertMaterial({ color: 0x297690 }));
    tank.position.copy(point(water, 0, 31.5, 0));
    tank.name = "Interlagos flared tank";
    tank.castShadow = true;
    root.add(tank);
    box(water, 0, 14, 0, 3.7, 28, 3.7, 0x267b9b);
    box(water, 0, 35.4, 0, 6, .86, 6, 0x879fa5);
    box(water, 0, 38, 0, .21, 6, .21, STEEL);
  }

  // Paired apartment shafts on the ridge beyond the final climb. Repeated
  // neighbourhoods frame the infield views; the low houses stay in front.
  const streets = [
    [-332, -515, 2, 72, .09], [-187, -644, 7, 44, -.08], [182, -600, 6, 35, -.18],
    [442, -432, 6, 48, -.82], [642, -60, 7, 41, -1.5], [632, 298, 5, 52, -1.4],
    [-472, -255, 6, 46, -1.58], [-508, 146, 5, 39, -1.48], [-258, 784, 7, 42, .1],
  ];
  for (const [x, z, count, height, angle] of streets) {
    for (let i = 0; i < count; i++) {
      const along = i * (count === 2 ? 60 : 39), cross = count === 2 ? 0 : (i % 3) * 13;
      const centre = point({ x, z, y: 0, angle }, along, 0, cross);
      const p = plot(count === 2 ? "Junção twins" : "São Paulo apartments", centre.x, centre.z, 28, 23, angle);
      if (!p) continue;
      const h = height + (count === 2 ? 0 : [0, 12, -8, 15, -6, 6, 2][i]);
      const paint = [0xdad9ce, 0xc3c4b6, 0xc7b8a9, 0xb5c2c8][i % 4];
      base(p);
      box(p, 0, h / 2, 0, 24, h, 18, paint);
      box(p, 0, h + 1.4, 0, 11, 2.8, 9, 0xa8a79f);
      box(p, 0, h + .16, 0, 25.2, .36, 19, WHITE);
      for (const side of [-1, 1]) {
        for (const dx of [-7, 7]) box(p, dx, h / 2, side * 9, 5.8, h - 3, .42, 0x485864);
        box(p, side * 12, h / 2, 1, .46, h - 2, 5.8, 0x627483);
      }
      for (let floor = 3; floor < h - 1; floor += 3.35) {
        box(p, 0, floor, 0, 24.9, .86, 18.9, paint, true);
      }
    }
  }
}

export function addGrandPrixEnvironments(ctx) {
  const build = { silverstone, cota, interlagos }[ctx.layout.id];
  if (!build) return;
  const env = environment(ctx);
  build(env);
  env.finish();
}
