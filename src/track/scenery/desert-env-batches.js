import * as THREE from "three";

// Static construction kit. Local dimensions are metres, +z away from the
// road. The two tiers share the same foundations, stand silhouettes and lamps.
export function localFrame(ctx, f) {
  const point = (x, y, z) => new THREE.Vector3(
    f.x + x * f.tangent.x + z * f.normal.x,
    f.y + y,
    f.z + x * f.tangent.z + z * f.normal.z,
  );
  const ground = (x, z, lift = 0) => {
    const p = point(x, 0, z);
    p.y = ctx.groundAt(p.x, p.z) + lift;
    return p;
  };
  return { point, ground };
}

const up = new THREE.Vector3(0, 1, 0);

// One instanced box draw for all beams in a batch, and one indexed mesh
// for the folded surfaces. No per-pole objects or lights live in the scene.
class Batch {
  constructor(parent, name, lit, map = null) {
    this.parent = parent;
    this.name = name;
    this.lit = lit;
    this.map = map;
    this.positions = [];
    this.colors = [];
    this.uvs = [];
    this.indices = [];
    this.instances = [];
  }

  box(f, color, x, y, z, w, h, d) {
    const m = new THREE.Matrix4().makeBasis(f.tangent, up, f.normal);
    m.scale(new THREE.Vector3(w, h, d));
    m.setPosition(f.x + x*f.tangent.x + z*f.normal.x, f.y + y, f.z + x*f.tangent.z + z*f.normal.z);
    this.instances.push([m, color]);
  }

  beam(color, a, b, width) {
    const v = b.clone().sub(a);
    const q = new THREE.Quaternion().setFromUnitVectors(up, v.clone().normalize());
    const m = new THREE.Matrix4().compose(a.clone().lerp(b, .5), q, new THREE.Vector3(width, v.length(), width));
    this.instances.push([m, color]);
  }

  quad(color, a, b, c, d, repeat) {
    const i = this.positions.length / 3;
    const tint = new THREE.Color(color);
    for (const p of [a, b, c, d]) {
      this.positions.push(p.x, p.y, p.z);
      this.colors.push(tint.r, tint.g, tint.b);
      if (this.map && !repeat) this.uvs.push((p.x + .4*p.z)/5, (p.y + .73*p.z - .3*p.x)/5);
    }
    if (repeat) this.uvs.push(0, 0, repeat, 0, repeat, 1, 0, 1);
    this.indices.push(i, i+1, i+2, i, i+2, i+3);
  }

  flush() {
    const Material = this.lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
    if (this.instances.length) {
      const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new Material(), this.instances.length);
      this.instances.forEach(([m, color], i) => {
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, new THREE.Color(color));
      });
      mesh.name = `${this.name} — framing`;
      mesh.computeBoundingSphere();
      this.parent.add(mesh);
    }
    if (!this.positions.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    if (this.map) geo.setAttribute("uv", new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setIndex(this.indices);
    if (this.lit) geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new Material({ vertexColors: true, side: THREE.DoubleSide, map: this.map }));
    mesh.name = this.name;
    mesh.receiveShadow = this.lit;
    this.parent.add(mesh);
  }
}

function texture(size, pixel) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) data.set(pixel(i % size, Math.floor(i / size)), 4*i);
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Tiny original crowd tile. Rows of staggered jackets, heads, and steps in
// the gangways read as spectators even when mipmapped in the distance.
function spectators() {
  const shirts = [0xe3dbcc, 0x222a3a, 0x27262e, 0x294776, 0xef8a35, 0xd33b35, 0x838ba2, 0x328983];
  const map = texture(256, (x, y) => {
    const row = y >> 4;
    x += (row % 2) * 4;
    const u = x % 8, v = y % 16;
    const hash = Math.abs(Math.sin((x >> 3)*419 + row*37) * 12345) | 0;
    let c = 0x222632;
    if (x < 16) c = v % 4 === 0 ? 0xb0a999 : 0x4a5158;
    else if (hash % 13 !== 0) {
      if (v < 9 && u < 7) c = shirts[hash % shirts.length];
      else if (v < 14 && u > 1 && u < 6) c = hash % 3 ? 0xac795f : 0x603f36;
    }
    return [c >> 16, (c >> 8) & 255, c & 255, 255];
  });
  map.wrapS = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// Seamless fine grit over the larger facets. The slanted rock projection
// follows both the face and the level top without stretching one quad per UV.
function aggregate() {
  let seed = 709;
  const map = texture(128, (x, y) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const stratum = Math.sin(y*Math.PI/8 + 2*Math.sin(x*Math.PI/16));
    const v = Math.round(163 + 80*seed/4294967296 + 12*stratum);
    return [v, v, v, 255];
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

export function desertBatches(ctx, root, qatar) {
  const high = new THREE.Group();
  high.name = "Extra latticework, fixtures and light scatter";
  high.visible = ctx.quality !== "low";
  ctx.qualityGroups.push(high);
  root.add(high);
  const solid = new Batch(root, "Architecture", true);
  const earth = new Batch(root, "Graded ground", true, aggregate());
  const lights = new Batch(root, "Floodlights and illumination", false);
  const crowd = new Batch(root, "Occupied terraces", false, spectators());
  const trim = new Batch(high, "Secondary steelwork", true);
  const spots = new Batch(high, "Lamps and aisle lights", false);
  const halos = [];
  function flush() {
    for (const batch of [solid, earth, lights, crowd, trim, spots]) batch.flush();
    if (!halos.length) return;
    const geo = new THREE.BufferGeometry().setFromPoints(halos);
    const map = texture(64, (x, y) => {
      const r = Math.hypot(x - 31.5, y - 31.5) / 32;
      return [255, 255, 255, Math.round(190 * Math.max(0, 1 - r)**4)];
    });
    const glow = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 26, map, color: qatar ? 0xaccfff : 0xffce93, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, opacity: .56,
    }));
    glow.name = "Lamp scatter";
    high.add(glow);
  }
  return { solid, earth, lights, crowd, trim, spots, halos, flush };
}
