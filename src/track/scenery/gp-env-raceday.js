import * as THREE from "three";

function artwork(pixels, w, h) {
  const map = new THREE.DataTexture(pixels, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// A strip of small, cut-out seated silhouettes, drawn once per loaded venue.
// Painting the figures keeps tens of thousands of seats down to two triangles
// per run between aisles. No image downloads or browser canvas required.
function spectators(id) {
  const w = 2048, h = 64, pixels = new Uint8Array(w * h * 4);
  let seed = 149;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const pick = a => a[Math.floor(random() * a.length)];
  const shirts = [0x192535, 0x31353e, 0xedebe2, 0xc53021, 0x476790, 0x151921, 0xe49132,
    ...(id === "interlagos" ? [0xe6c52d, 0x208258] : [0xe34925, 0xf3eddd])];
  function oval(cx, cy, rx, ry, color) {
    for (let y = Math.max(0, cy - ry); y <= Math.min(cy + ry, h - 1); y++) {
      const radius = Math.floor(rx * Math.sqrt(1 - ((y - cy) / ry) ** 2));
      for (let x = cx - radius; x <= cx + radius; x++) {
        const i = (y * w + (x + w) % w) * 4;
        const light = .79 + .18 * (y - cy) / ry - .1 * (x - cx) / rx;
        pixels[i] = (color >> 16) * light;
        pixels[i + 1] = (color >> 8 & 255) * light;
        pixels[i + 2] = (color & 255) * light;
        pixels[i + 3] = 255;
      }
    }
  }
  for (let i = 0; i < 64; i++) {
    if (random() < .07) continue;
    const x = i * 32 + 13 + Math.floor(random() * 7), y = 39 + Math.floor(random() * 10);
    const shirt = pick(shirts), skin = pick([0xc3875c, 0xe8b38b, 0xb77c54, 0x805138, 0xf1c6a4]);
    oval(x, 5, 11, 13, 0x252831);
    for (const side of [-1, 1]) {
      const cheer = random() < .14;
      oval(x + 12 * side, cheer ? y - 1 : y - 21, 3, 11, skin);
      if (cheer) oval(x + 12 * side, y + 10, 3, 4, skin);
    }
    oval(x, y - 21, 11, 17, shirt);
    oval(x, y - 12, 14, 7, shirt);
    oval(x, y, 5, 7, skin);
    oval(x, y + 5, 6, 3, random() < .65 ? pick(shirts) : 0x382622);
  }
  const map = artwork(pixels, w, h);
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

export function grandstandCrowds(ctx, parent) {
  const vertices = [], uv = [], indices = [];
  function row(p, left, right, z, start, end = start, pitch = .72) {
    if (right - left < .5) return;
    const k = vertices.length / 3, u = (k * .1545085) % 1;
    const c = Math.cos(p.angle), s = Math.sin(p.angle);
    for (const [x, y] of [[left, start], [right, end]]) {
      for (const v of [0, 1]) {
        vertices.push(p.x + x * c + z * s, p.y + y + v * 1.64, p.z - x * s + z * c);
        uv.push(u + (x - left) / (64 * pitch), v);
      }
    }
    indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
  }

  // Follow the retained seating plans, including aisle gaps, not the track
  // profile: the existing venues have different row pitches and foundations.
  const data = ctx.group.userData;
  for (const { name, pose, length } of data.silverstone?.landmarks ?? []) {
    if (!name.endsWith(" stand")) continue;
    const p = { ...pose, angle: Math.atan2(-pose.tz, pose.tx) };
    for (let r = 0; r < 10; r++) {
      const y = 1.26 + r * .72;
      for (let x = -Math.ceil(length / 36) * 18; x < length / 2; x += 18) {
        row(p, Math.max(-length / 2 + 1, x + 1.8), Math.min(length / 2 - 1, x + 16.2),
          pose.side * (-10.16 + r * 2.1), y, y, .85);
      }
    }
  }
  for (const p of data.interlagosPlacements ?? []) {
    if (p.width !== 22 || p.depth !== 26) continue;
    for (let r = 0; r < 10; r++) {
      const z = p.side * (-8.56 + r * 1.85), y = 1.7 + r * .8;
      row(p, -9.6, -.7, z, y, y, .64);
      row(p, .7, 9.6, z, y, y, .64);
    }
  }
  for (const mesh of ctx.group.children) {
    const part = mesh.userData.cotaStand;
    if (part?.component !== "terraces") continue;
    // Each COTA bay has independently sloping ends. Use the actual front
    // tread vertices to avoid floating crowds on the climb to Turn 1.
    const { pose } = data.cota.landmarks.find(l => l.name === `${part.anchor} supported stand`);
    const p = { ...pose, angle: Math.atan2(-pose.tz, pose.tx) };
    const attr = mesh.geometry.attributes.position;
    const along = i => (attr.getX(i) - p.x) * p.tx + (attr.getZ(i) - p.z) * p.tz;
    for (let j = 0; j < part.firstRow.length; j += 4) {
      const a = part.firstRow[j], b = part.firstRow[j + 2], x0 = along(a), x1 = along(b);
      const base = x => THREE.MathUtils.lerp(attr.getY(a), attr.getY(b), (x - x0) / (x1 - x0)) - p.y;
      for (let x = Math.floor(x0 / 24) * 24; x < x1; x += 24) {
        const left = Math.max(x0, x + 1.7), right = Math.min(x1, x + 22.3);
        for (let r = 0; r < 12; r++) {
          const y = .12 + r * .78;
          row(p, left, right, p.side * (-13.16 + r * 2.2), base(left) + y, base(right) + y, .9);
        }
      }
    }
  }
  function finish() {
    if (!indices.length) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      map: spectators(ctx.layout.id), alphaTest: .38, side: THREE.DoubleSide,
    }));
    mesh.name = "Race weekend spectators";
    parent.add(mesh);
  }
  return { row, finish };
}

// Simple cloth designs, drawn at runtime. The flag edges and the pole share
// the same local origin; only the fly end is free to move.
function flagPattern(kind) {
  const w = 256, h = 160, pixels = new Uint8Array(w * h * 4);
  const red = 0xc92338, white = 0xf3f1e6, blue = 0x163666;
  function pigment(u, v) {
    if (kind === "Britain") {
      const dx = u - .5, dy = v - .5;
      if (Math.abs(dx) < .06 || Math.abs(dy) < .1) return red;
      if (Math.abs(dx) < .1 || Math.abs(dy) < .16) return white;
      const diagonal = Math.abs(dx) - Math.abs(dy);
      if (Math.abs(diagonal) > .12) return blue;
      return Math.abs(diagonal + Math.sign(dy) * .04) < .043 ? red : white;
    }
    if (kind === "Brazil") {
      if (Math.hypot((u - .5) * 1.6, v - .5) < .245) return Math.abs(v - .39 - u * .19) < .016 ? white : blue;
      return Math.abs(u - .5) + Math.abs(v - .5) < .409 ? 0xf0ca22 : 0x128049;
    }
    if (kind === "Texas") {
      if (u > 1/3) return v < .5 ? white : red;
      const x = (u - 1/6) * 1.6, y = v - .5;
      const angle = Math.atan2(x, -y), sector = Math.PI * .4;
      const a = Math.abs(angle - Math.round(angle / sector) * sector);
      return Math.hypot(x, y) * Math.sin(Math.PI * .1 + a) < .061 ? white : blue;
    }
    if (u < .4 && v < 7/13) {
      const r = Math.floor(v * 9 * 13 / 7);
      const dx = u * 15 % 1 - .5 * (1 - r % 2);
      const star = Math.min(Math.abs(dx), 1 - Math.abs(dx)) ** 2 + (v * 9 * 13 / 7 % 1 - .5) ** 2 < .065;
      return star && u > .016 && u < .384 ? white : blue;
    }
    return Math.floor(v * 13) % 2 ? white : red;
  }
  for (let i = 0; i < w * h; i++) {
    const color = pigment((i % w + .5) / w, 1 - (Math.floor(i / w) + .5) / h);
    pixels[i * 4] = color >> 16;
    pixels[i * 4 + 1] = color >> 8 & 255;
    pixels[i * 4 + 2] = color & 255;
    pixels[i * 4 + 3] = 255;
  }
  return artwork(pixels, w, h);
}

export function flyFlag(ctx, parent, p, kind, height, width) {
  const cloth = new THREE.PlaneGeometry(width, width / 1.6, 24, 3);
  cloth.translate(0, height - width / 3.2 - .55, 0);
  const mesh = new THREE.Mesh(cloth, new THREE.MeshLambertMaterial({
    map: flagPattern(kind), side: THREE.DoubleSide,
  }));
  mesh.name = `${kind} race flag`;
  mesh.position.set(p.x, p.y, p.z);
  mesh.rotation.y = p.angle;
  parent.add(mesh);
  const { position, uv } = cloth.attributes;
  position.setUsage(THREE.DynamicDrawUsage);
  cloth.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  const rest = position.array.slice();
  let phase = 0;
  const update = dt => {
    phase += dt * 3;
    for (let i = 0; i < position.count; i++) {
      const t = uv.getX(i), wave = phase - 9 * t + .65 * uv.getY(i);
      position.setY(i, rest[i * 3 + 1] + width * t * (.035 * Math.sin(wave) - .12));
      position.setZ(i, width * t * (.1 * Math.sin(wave) + .035 * Math.cos(2.1 * wave)));
    }
    position.needsUpdate = true;
    cloth.computeVertexNormals();
  };
  update(0);
  ctx.updaters.push(update);
}
