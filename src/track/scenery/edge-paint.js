import * as THREE from "three";
import { KERB_WIDTH, vergeType, wallDistance } from "../sections.js";

const RED = 0xc8303c, WHITE = 0xebe9dd, GREEN = 0x158362, BLUE = 0x22549f;
// Palette changes visible during the lap, not a measured plan of all paint.
// Keep the same colours across adjoining painted gravel and verge ribbons.
export function lusailColours(d) {
  if (d < 680 || d > 4630) return [0xb52d55,0x47b8d3,0x1c6bb4];
  if (d < 1900) return [0xe88f29,0xc43b68,0x834777];
  if (d < 3080) return [0x5852b4,0x21baba,0x1c72b9];
  if (d < 4170) return [0x20a9c2,0x493ab0,0x97bb49];
  return [0xcb3b4b,0xee8c31,0x8bb94e];
}

// Start, end, side (0 both), metres beyond kerb, bands from inside out.
const PAINT = {
  spa: [
    [160,320,-1,5.7,[RED,0xf0b625]], [835,975,1,4.8,[RED,0xe8aa1c]],
    [915,1160,-1,6.2,[RED,0xe8aa1c]], [1080,1190,1,2.5,[GREEN]],
    [2160,2400,0,1.9,[GREEN]], [3600,3970,1,3.6,[GREEN,RED]],
    [4680,5110,0,1.4,[GREEN]], [6450,6710,0,3.7,[GREEN,RED]],
  ],
  monza: [[605,795,0,1.7,[GREEN]], [1740,1990,0,1.4,[GREEN]],
    [2560,2800,1,1.5,[GREEN]], [3460,3940,0,1.4,[GREEN]],[4880,5100,-1,2.6,[GREEN]]],
  suzuka: [[420,690,0,1.9,[GREEN]],[1020,1370,-1,1.6,[GREEN]],
    [3390,3870,1,1.8,[GREEN]], [4940,5350,0,2.2,[GREEN]]],
  silverstone: [[185,510,0,2.3,[GREEN]], [1890,2220,0,1.8,[BLUE]],
    [2900,3280,-1,3,[GREEN]], [3380,4010,0,1.8,[GREEN]],
    [4560,5120,0,2.5,[BLUE]], [5360,5700,0,2,[GREEN]]],
  bahrain: [[0,390,-1,3.2,[GREEN]], [560,760,-1,6,[0x4a91c1,BLUE]],
    [1220,1400,-1,3,[GREEN]], [1700,2010,0,4.6,[0x5d9ac7,BLUE]],
    [2370,2660,1,4.1,[BLUE,0x4e91c9]], [3350,3830,-1,6,[0xe5c77a,BLUE]],
    [4600,4860,0,2.8,[0x4891ba]], [5000,5450,-1,3.2,[GREEN]]],
  interlagos: [[0,253,1,2.6,[GREEN]], [315,485,0,3,[GREEN,BLUE]],
    [1220,1630,1,2.2,[GREEN]], [2470,2790,-1,2,[GREEN]],
    [3030,3380,-1,2,[GREEN]], [3970,4310,1,2.6,[GREEN]]],
  cota: [[202,570,0,3.5,[RED,WHITE,BLUE]], [690,1550,0,3.8,[RED,WHITE,BLUE]],
    [1850,2140,-1,3.4,[GREEN]], [3220,3670,0,4,[RED,WHITE,BLUE]],
    [3920,4820,-1,3.9,[RED,WHITE,BLUE]], [5040,5230,1,3.5,[RED,WHITE,BLUE]]],
  jeddah: [[330,625,0,1.7,[0xe65c28,0x8c449e]], [1100,1390,1,1.7,[0xf3b532]],
    [2750,3210,0,1.9,[0x9346a9,0x0985bb]], [4860,5170,-1,1.8,[0xe25e30,0xb32663]]],
  singapore: [[0,280,0,1.35,[BLUE,WHITE]], [350,590,0,1.25,[0xecbd33,BLUE]],
    [4300,4960,0,1.35,[BLUE,WHITE]]],
};

export function addEdgePaint(ctx) {
  const { id } = ctx.layout;
  const lusail = id === "qatar";
  const zones = PAINT[id];
  if (!zones && !lusail) return;
  const positions = [], colours = [], indices = [];
  const tint = new THREE.Color();
  for (let i = 0; i < ctx.n; i++) {
    const s = ctx.samples[i], t = ctx.samples[(i+1)%ctx.n];
    if (s.lift || t.lift) continue;
    for (const side of [-1,1]) {
      // Active corner verges already own the whole strip on their side.
      if (s.pitSide === side || t.pitSide === side || (vergeType(s,side) && vergeType(t,side))) continue;
      const zone = zones?.find(([a,b,sign]) => s.dist >= a && s.dist < b && (!sign || sign === side));
      if (!zone && !lusail) continue;
      const bands = lusail ? lusailColours(s.dist) : zone[4];
      const point = (sample,f) => {
        const half = sample.halfWidth ?? ctx.layout.roadWidth/2;
        const start = half + KERB_WIDTH + .08;
        const width = lusail ? 8+12*THREE.MathUtils.smoothstep(sample.curvature,.004,.013) : zone[3];
        const stop = Math.min(start + width, wallDistance(sample,side)-.36);
        return sample.pos.clone().addScaledVector(sample.normal,side*THREE.MathUtils.lerp(start,stop,f));
      };
      const a = point(s,0), b = point(s,1), c = point(t,0), d = point(t,1);
      // Avoid folding the outer edge back on itself in a tight hairpin.
      if (d.clone().sub(b).dot(s.tangent) < .15) continue;
      for (let j = 0; j < bands.length; j++) {
        tint.set(bands[j]);
        const k = positions.length/3;
        for (const [p,q] of [[a,b],[c,d]]) {
          for (const f of [j/bands.length,(j+1)/bands.length]) {
            const v = p.clone().lerp(q,f);
            positions.push(v.x,v.y+.006,v.z);
            colours.push(tint.r,tint.g,tint.b);
          }
        }
        if (side > 0) indices.push(k,k+1,k+2,k+1,k+3,k+2);
        else indices.push(k,k+2,k+1,k+1,k+2,k+3);
      }
    }
  }
  if (!positions.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colours,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({ vertexColors:true }));
  mesh.name = "Race weekend edge paint";
  mesh.receiveShadow = true;
  ctx.group.add(mesh);
}
