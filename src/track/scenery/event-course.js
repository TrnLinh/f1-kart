import * as THREE from "three";
import { wallDistance } from "../sections.js";

// A change of wall colour is a surprisingly useful approach marker. Stations
// are authored in metres on our splines, not distances from a published map.
// Each band ends at the next station. Uppercase = both sides, lowercase = one.
// P pit, V Veloce, L local colours, C circuit, S steel, - bare wall.
const COURSES = {
  monza: {
    colours: ["#db222f", "#006549", "#ffd130"], local: "ITALIA",
    bands: "0P 220V 550C 760S 1050l 1420- 1630C 1980S 2130c 2440L 2750S 3110l 3240S 3450C 3860L 4170S 4600v 4830C 5140S 5450L 5580P",
    bridges: [[405,"RETTIFILO"], [1690,"ROGGIA"], [3470,"ASCARI"], [4550,"ALBORETO"]],
  },
  suzuka: {
    colours: ["#d7202c", "#126a57", "#155699"], local: "SUZUKA",
    bands: "0P 275S 435V 715L 940C 1220L 1630S 1890V 2170C 2370S 2520L 2840c 3100S 3420V 3750L 4040S 4370c 4520S 4800V 5010L 5340C 5550P",
    bridges: [[365,"SUZUKA"], [1980,"DEGNER"], [3425,"SPOON"], [4980,"FINAL CHICANE"]],
  },
  spa: {
    colours: ["#ce1c36", "#243956", "#f4bd21"], local: "ARDENNES",
    bands: "0P 175L 305C 580- 750V 950L 1170- 1725c 2000V 2260L 2610- 2830c 3200- 3620V 3860- 4290C 4620- 4920l 5360V 5640- 5910c 6180V 6460L 6750P",
    bridges: [[515,"EAU ROUGE"], [1850,"KEMMEL"], [4150,"FAGNES"], [5740,"BLANCHIMONT"]],
  },
  silverstone: {
    colours: ["#16498c", "#872448", "#df3345"], local: "GREAT BRITAIN",
    bands: "0P 185C 480- 700L 940S 1240c 1550V 1890C 2200- 2460L 2740S 2910V 3240- 3490v 3770L 4060S 4320C 4700V 5040- 5280C 5600P",
    bridges: [[630,"VILLAGE"], [1440,"WELLINGTON"], [2805,"COPSE"], [4540,"HANGAR STRAIGHT"]],
  },
  interlagos: {
    colours: ["#084e78", "#008953", "#ffcc18"], local: "SÃO PAULO",
    bands: "0P 215C 405L 670S 1090V 1490C 1850- 2040l 2260S 2460V 2820- 3010L 3240C 3460S 3670V 3990P",
    bridges: [[890,"RETA OPOSTA"], [1690,"FERRADURA"], [3550,"INTERLAGOS"]],
  },
  cota: {
    colours: ["#164286", "#ad233a", "#e84435"], local: "AUSTIN  ★  TEXAS",
    bands: "0P 240C 510L 915- 1210c 1520- 1790V 2030C 2360S 2830l 3140V 3450C 3710L 3920- 4180V 4430S 4660C 4960L 5260P",
    bridges: [[735,"THE ESSES"], [2780,"AUSTIN"], [3210,"TEXAS"], [4690,"CIRCUIT OF THE AMERICAS"]],
  },
  monaco: {
    colours: ["#ad1c37", "#113256", "#d1ac6a"], local: "MONTE-CARLO",
    bands: "0P 130C 305S 545V 760C 950S 1100P 1280C 1410- 1810S 1930C 2200V 2380P 2560C 2780V 2950S 3070P",
    bridges: [],
  },
  singapore: {
    colours: ["#c02145", "#005db4", "#00bcac"], local: "MARINA BAY",
    bands: "0P 180C 420V 720C 1080- 1290L 1480P 1710C 1940V 2320C 2540P 2890V 3130L 3570C 3950V 4190C 4430L 4690P",
    bridges: [[785,"SINGAPORE"], [1590,"MARINA BAY"], [3680,"NIGHT RACE"]],
  },
  jeddah: {
    colours: ["#006c70", "#493386", "#43cdc3"], local: "CORNICHE",
    bands: "0P 230V 510C 740L 985V 1260C 1540- 1730P 2060V 2440C 2710L 3080P 3320C 3780V 4050P 4290C 4540L 4960V 5320C 5650L 5890P",
    bridges: [[310,"JEDDAH"], [1860,"CORNICHE"], [3420,"RED SEA"], [5170,"JEDDAH"]],
  },
  bahrain: {
    colours: ["#ba2238", "#274779", "#fbba44"], local: "SAKHIR",
    bands: "0P 295c 490V 840- 1080C 1340L 1635- 1880c 2050V 2280C 2410- 2770V 3090C 3370- 3670V 3860L 4170- 4520C 4820L 5090P",
    bridges: [[430,"BAHRAIN"], [1170,"SAKHIR"], [2860,"BAHRAIN"], [4520,"SAKHIR"]],
  },
  qatar: {
    colours: ["#94193d", "#005ab0", "#1dc9d1"], local: "QATAR",
    bands: "0P 350C 775- 1010V 1360C 1630L 1900- 2170V 2570P 2930- 3170C 3530L 3760V 4090C 4420- 4630L 4930P",
    bridges: [[380,"LUSAIL"], [1260,"QATAR"], [3140,"LUSAIL"], [4550,"QATAR"]],
  },
};

// One atlas for the entire venue. Leave vertical bleed space in each row and
// repeat only along U, so a bend does not need a separate mesh per board.
const ROW = 128, WIDTH = 1024;
const STYLES = "PVCLS";
function eventAtlas(layout, course) {
  if (typeof window === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = ROW * (STYLES.length + course.bridges.length);
  const g = canvas.getContext("2d");
  const [primary, secondary, accent] = course.colours;
  const text = (word, x, limit, size = 76, colour = "#fff") => {
    g.fillStyle = colour;
    g.textAlign = "center";
    g.font = `italic 900 ${size}px Arial, sans-serif`;
    g.fillText(word, x, 64 + size * .35, limit);
  };
  function flashes(x, colour) {
    g.save();
    g.transform(1, 0, -.45, 1, x, 0);
    g.fillStyle = colour;
    for (let j = 0; j < 3; j++) g.fillRect(38*j, 25, 25, 78);
    g.restore();
  }
  for (const [row, style] of [...STYLES, ...course.bridges.map(([, title]) => title)].entries()) {
    g.save();
    g.translate(0, row*ROW);
    const bg = style === "P" ? "#101626" : style === "V" ? accent : style === "C" ? secondary : primary;
    g.fillStyle = bg;
    g.fillRect(0, 0, WIDTH, ROW);
    if (style === "P") {
      g.fillStyle = primary;
      g.fillRect(565, 0, 459, ROW);
      flashes(90, primary);
      text("VELOCE", 362, 340);
      text(layout.country.toUpperCase(), 790, 390, 64);
    } else if (style === "V") {
      const ink = ["suzuka","silverstone","cota"].includes(layout.id) ? "#ffffff" : "#132337";
      for (const x of [0, 512]) {
        flashes(x+64, ink);
        text("VELOCE", x+310, 305, 77, ink);
      }
    } else if (style === "L") {
      const blocks = {
        suzuka: ["#198254", "#ece9d9", primary],
        monza: ["#00714c", "#fff8ea", primary],
        spa: [primary, accent],
      }[layout.id];
      if (blocks) {
        for (let j = 0; j < blocks.length * 2; j++) {
          const w = WIDTH/(blocks.length*2);
          g.fillStyle = blocks[j%blocks.length];
          g.fillRect(w*j, 0, w+1, ROW);
          g.fillStyle = "#051c2940";
          g.fillRect(w*j, 0, 3, ROW);
        }
      } else {
        flashes(106, accent);
        text(course.local, 538, 617);
        flashes(894, accent);
      }
    } else if (style === "S") {
      // Corrugated face of the steel guardrail, with recessed bolt heads.
      for (let y = 0; y < ROW; y++) {
        const v = 161 + Math.round(58 * Math.sin((y-12)*Math.PI/17.33));
        g.fillStyle = `rgb(${v-5},${v+3},${v+6})`;
        g.fillRect(0,y,WIDTH,1);
      }
      for (let x = 48; x < WIDTH; x += 256) for (const y of [30,64,98]) {
        g.fillStyle = "#414847";
        g.fillRect(x,y,6,5);
      }
    } else {
      const title = style === "C" ? course.local : style;
      text(title, 512, 684, 80);
      flashes(84, accent);
      flashes(895, accent);
    }
    const shade = g.createLinearGradient(0, 0, 0, ROW);
    shade.addColorStop(.08, "#ffffff20");
    shade.addColorStop(.26, "#ffffff00");
    shade.addColorStop(.72, "#12182100");
    shade.addColorStop(.95, "#12182156");
    g.fillStyle = shade;
    g.fillRect(0, 0, WIDTH, ROW);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Use exactly the same open/closed wall runs as the collision-side mesh.
// In particular, no quad may span the mouth of the Nouvelle Chicane refuge.
export function eventCourse(group, layout, samples) {
  const course = COURSES[layout.id];
  if (!course) return;
  const bands = course.bands.split(" ").map(entry => [Number(entry.slice(0,-1)), entry.at(-1)]);
  const rows = STYLES.length + course.bridges.length;
  const positions = [], indices = [], uv = [];
  function face(a, b, row, h, u0, u1) {
    const k = positions.length / 3;
    const v = 1 - (row+.5)/rows;
    for (const [p, u] of [[a,u0],[b,u1]]) {
      positions.push(p.x,p.y,p.z, p.x,p.y+h,p.z);
      uv.push(u,v-.4/rows, u,v+.4/rows);
    }
    indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  function addWalls(side, run) {
    const steel = layout.id === "spa";
    const point = s => {
      const p = s.pos.clone().addScaledVector(s.normal, side*(wallDistance(s,side)-(steel ? .105 : .026)));
      p.y += steel ? .12 : .025;
      return p;
    };
    const { indices, closed } = run;
    const end = indices.length - (closed ? 0 : 1);
    let i = 0;
    while (i < end) {
      const s = samples[indices[i]];
      const [from, style] = bands.findLast(([station]) => s.dist >= station);
      const next = bands.find(([station]) => station > from)?.[0] ?? Infinity;
      const row = STYLES.indexOf(style.toUpperCase());
      const start = i++;
      while (i < end && samples[indices[i]].dist < next && samples[indices[i]].dist >= from) i++;
      if (row < 0 || (style !== style.toUpperCase() && side > 0)) continue;
      const points = [point(s)], distances = [0];
      let length = 0;
      for (let j = start+1; j <= i; j++) {
        const p = point(samples[indices[j%indices.length]]);
        length += p.distanceTo(points.at(-1));
        distances.push(length);
        points.push(p);
      }
      if (length < 2) continue;
      const scale = -side * Math.max(1, Math.round(length/10)) / length;
      for (let j = 1; j < points.length; j++) {
        // Inside offsets can reverse in a hairpin. Do not print mirrored
        // text on that fold, or on the back seen from a neighbouring leg.
        const tangent = samples[indices[start+j-1]].tangent;
        if (points[j].clone().sub(points[j-1]).dot(tangent) < .1) continue;
        const a = side === 1 ? j-1 : j, b = side === 1 ? j : j-1;
        face(points[a],points[b],row,.973,distances[a]*scale,distances[b]*scale);
      }
    }
  }

  function finish() {
    const beams = [], portals = [];
    const up = new THREE.Vector3(0,1,0);
    for (const [k, [station, title]] of course.bridges.entries()) {
      const s = samples[Math.round(station/samples[1].dist)];
      if (!s || s.lift > 0 || s.pitSide) continue;
      const width = Math.max(wallDistance(s, -1),wallDistance(s, 1)) + 1.55;
      const foot = side => s.pos.clone().addScaledVector(s.normal, side*width);
      // Reject nearby return legs and bridges; the deck has to cross just
      // this straight. Supports are behind both wall faces, never on a verge.
      if (samples.some(q => Math.abs(q.dist-s.dist) > width + q.bound + 6 &&
          q.pos.distanceToSquared(s.pos) < (width + q.bound + 3)**2)) continue;
      const height = width > 30 ? 3.1 : 2.15;
      const position = (x,y,z) => s.pos.clone().addScaledVector(s.normal,x)
        .addScaledVector(up,y).addScaledVector(s.tangent,z);
      const yaw = Math.atan2(s.tangent.x,s.tangent.z);
      const beam = (x,y,z,w,h,d,angle = 0) =>
        beams.push({position:position(x,y,z),yaw,w,h,d,angle});
      const bottom = 6.3;
      const count = Math.ceil(width*2/2.9), step = width*2/count;
      for (const side of [-1,1]) {
        beam(side*width,3.1,0,.58,7.7,1.17);
        beam(side*width,.62,0,.98,2.35,1.56);
        beam(0,bottom+(side > 0 ? height : 0),0,2*width+.7,.19,1.2);
      }
      for (let j=0;j<count;j++) {
        beam(-width+(j+.5)*step,bottom+height/2,0,.16,Math.hypot(step,height),.64,
          (j%2 ? 1 : -1)*Math.atan2(step,height));
      }
      const repeats = width > 30 ? 3 : width > 15 ? 2 : 1;
      face(position(width,bottom,-.62),position(-width,bottom,-.62),STYLES.length+k,height,repeats,0);
      portals.push({title,station:s.dist,feet:[foot(-1),foot(1)],clearance:bottom-.095});
    }
    if (beams.length) {
      const truss = new THREE.InstancedMesh(new THREE.BoxGeometry(),
        new THREE.MeshStandardMaterial({color:0x58646c,roughness:.55,metalness:.32}),beams.length);
      const dummy = new THREE.Object3D();
      beams.forEach(({position,yaw,w,h,d,angle},i) => {
        dummy.position.copy(position);
        dummy.scale.set(w,h,d);
        dummy.rotation.set(0,yaw,angle,"YXZ");
        dummy.updateMatrix();
        truss.setMatrixAt(i,dummy.matrix);
      });
      truss.name = "Sector trusses";
      truss.userData.portals = portals;
      truss.castShadow = truss.receiveShadow = true;
      group.add(truss);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
      map:eventAtlas(layout,course),polygonOffset:true,polygonOffsetFactor:-2,
      polygonOffsetUnits:-2,
    }));
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = "Event wraps and bridge faces";
    group.add(mesh);
  }
  return {addWalls,finish};
}
