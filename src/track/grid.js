import * as THREE from "three";
import { wallDistance } from "./sections.js";

// Signed stations around the lap seam. Align the side and length to the
// existing estimated garages. These are pit walls, not open pit shortcuts.
const PIT = {
  monza: [1, -145, 315], suzuka: [1, -112, 326], silverstone: [1, -198, 152],
  interlagos: [-1, -76, 238], bahrain: [1, -157, 369],
  cota: [-1, -176, 187], qatar: [1, -257, 204],
};

export function fitPitWall(layout, samples, length) {
  const pit = PIT[layout.id];
  if (!pit) return;
  const [side, from, to] = pit;
  for (const s of samples) {
    const d = s.dist > length/2 ? s.dist-length : s.dist;
    if (d < from || d > to) continue;
    const factor = THREE.MathUtils.smoothstep(Math.min(d-from, to-d), 0, Math.min(115, layout.boundary*5));
    s.pitSide = side;
    s[side > 0 ? "rightBound" : "leftBound"] = THREE.MathUtils.lerp(s.bound, s.halfWidth+2.2, factor);
  }
}

// A short paved apron beyond the pit separator, tied down to the ground as
// it recedes. Individual circuit modules keep their own garage forecourts.
export function addPitApron(track, terrain) {
  const { group, samples, layout } = track;
  if (!PIT[layout.id]) return;
  const run = samples.filter(s => s.pitSide).sort((a,b) => {
    const signed = s => s.dist > track.length/2 ? s.dist-track.length : s.dist;
    return signed(a)-signed(b);
  });
  const positions = [], colors = [], indices = [];
  const c = new THREE.Color();
  const rails = [[0, 0x686b6f], [2.5, 0x686b6f], [2.53, 0xf8f3ed], [2.72, 0xf8f3ed],
    [2.75, 0x595b60], [7.4, 0x595b60], [7.43, 0xffc53c], [7.6, 0xffc53c],
    [7.63, 0x777879], [11, 0x777879], [14, 0x727578]];
  for (const s of run) {
    for (const [j, [off, col]] of rails.entries()) {
      const p = s.pos.clone().addScaledVector(s.normal, s.pitSide*(s.halfWidth+off));
      const blend = THREE.MathUtils.smoothstep(off, 4, 11);
      const y = THREE.MathUtils.lerp(p.y, terrain.heightAt(p.x,p.z)+.012, blend);
      const i = positions.length/3;
      positions.push(p.x, y, p.z);
      c.set(col);
      colors.push(c.r,c.g,c.b);
      const a = i-rails.length;
      if (j && a > 0) indices.push(a-1,a,i-1,a,i,i-1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true,
    roughness: .93, side: THREE.DoubleSide }));
  mesh.name = "Pit straight shoulder and speed lane";
  mesh.receiveShadow = true;
  group.add(mesh);
}

function fascia(layout) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 160;
  const g = canvas.getContext("2d");
  g.fillStyle = "#101521";
  g.fillRect(0, 0, 2048, 160);
  g.fillStyle = `#${new THREE.Color(layout.theme.accent).getHexString()}`;
  for (let i = 0; i < 12; i++) {
    g.globalAlpha = 1-i*.067;
    for (const x of [i*55-30, 2000-i*55]) {
      g.beginPath();
      g.moveTo(x, 160); g.lineTo(x+90, 0);
      g.lineTo(x+128, 0); g.lineTo(x+38, 160); g.fill();
    }
  }
  g.globalAlpha = 1;
  g.textAlign = "center";
  g.fillStyle = "white";
  g.font = "italic 900 109px Arial, sans-serif";
  g.fillText(layout.name.toUpperCase(), 1024, 118, 1140);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Draw the staggered boxes as one batch. Both grade and the position of the
// lane edge come from the actual road at each slot, not the start tangent.
function addGridPaint(group, samples) {
  const dummy = new THREE.Object3D();
  const paint = new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshLambertMaterial({ color: 0xecebe2 }), 22*4+2);
  let count = 0;
  for (let i = 0; i < 22; i++) {
    const d = 7 + i*8;
    const s = samples[samples.length-Math.round(d/samples[1].dist)];
    const offset = (i%2 ? -1 : 1) * s.halfWidth*.51;
    dummy.rotation.set(-Math.atan(s.grade), Math.atan2(s.tangent.x, s.tangent.z), 0, "YXZ");
    function mark(x, z, w, l) {
      dummy.position.copy(s.pos).addScaledVector(s.normal, offset+x).addScaledVector(s.tangent, z);
      dummy.position.y += .017 + z*s.grade;
      dummy.scale.set(w, .009, l);
      dummy.updateMatrix();
      paint.setMatrixAt(count++, dummy.matrix);
    }
    mark(0, 2.5, 2.72, .12);
    for (const side of [-1, 1]) mark(1.3*side, 1.68, .12, 1.74);
    mark(0, -2.5, .84, .1);
  }
  paint.name = "Starting grid";
  paint.receiveShadow = true;
  paint.count = count;
  group.add(paint);
}

export function addStartingGrid(group, layout, samples) {
  addGridPaint(group, samples);
  const start = samples[0];
  const frame = new THREE.Group();
  frame.name = "Timing bridge";
  frame.position.copy(start.pos);
  frame.rotation.y = Math.atan2(start.tangent.x, start.tangent.z);
  group.add(frame);
  const width = start.halfWidth*2;
  const span = Math.max(wallDistance(start, 1), wallDistance(start, -1))+.32;
  const dummy = new THREE.Object3D();
  const truss = new THREE.InstancedMesh(new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({ color: 0x5c646a, roughness: .56, metalness: .28 }), 120);
  let count = 0;
  function beam(x, y, z, w, h, d, angle = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(0, 0, angle);
    dummy.updateMatrix();
    truss.setMatrixAt(count++, dummy.matrix);
  }
  for (const side of [-1, 1]) {
    for (const z of [-.4, .4]) {
      beam(span*side, 3.45, z, .24, 7.2, .23);
      beam(0, side > 0 ? 6.96 : 5.5, z, span*2, .14, .14);
    }
    for (let j = 0; j < 9; j++) beam(span*side, .5+j*.8, 0, .18, .1, .84);
  }
  const bays = Math.ceil(span*2/1.6), step=span*2/bays;
  for (let j = 0; j < bays; j++) {
    beam(-span+(j+.5)*step, 6.2, 0, .095, Math.hypot(step, 1.45), .13,
      (j%2 ? 1 : -1)*Math.atan2(step, 1.45));
  }
  truss.count = count;
  truss.castShadow = true;
  frame.add(truss);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(19, span*2), 1.52),
    new THREE.MeshBasicMaterial({ map: fascia(layout) }));
  panel.rotation.y = Math.PI;
  panel.position.set(0, 6.23, -.52);
  frame.add(panel);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(width, .32),
    new THREE.MeshStandardMaterial({ color: 0xecebe5, roughness: .9 }));
  line.rotation.x = -Math.PI/2 - Math.atan(start.grade);
  line.position.y = .022;
  line.receiveShadow = true;
  frame.add(line);

  const chassis = new THREE.MeshStandardMaterial({ color: 0x13151b });
  const housing = new THREE.BoxGeometry(.73, 1.24, .3);
  const lens = new THREE.CylinderGeometry(.225, .225, .04, 24);
  lens.rotateX(Math.PI/2);
  const lamps = [];
  for (let i = 0; i < 5; i++) {
    const x = (2-i)*.825;
    const box = new THREE.Mesh(housing, chassis);
    box.position.set(x, 4.87, -.42);
    frame.add(box);
    const signal = new THREE.MeshStandardMaterial({ color: 0x3a1618, emissive: 0xff0b02, emissiveIntensity: 0 });
    lamps.push(signal);
    for (const y of [4.61, 5.14]) {
      const lamp = new THREE.Mesh(lens, signal);
      lamp.position.set(x, y, -.59);
      frame.add(lamp);
    }
  }
  return count => lamps.forEach((mat, i) => { mat.emissiveIntensity = i < count ? 4.2 : 0; });
}
