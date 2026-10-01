// Deterministic offline Jeddah bake. Pinned MIT input is distributed beside
// the result. No scaling, image download, credential, DEM or map artwork used.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const sha = value => createHash('sha256').update(value).digest('hex');
const commit = '394d8fbe70ef2c0b0c8d23ff7bee61fa09606055';
export function utm37(lon, lat) {
  const a=6378137,e2=0.0066943799901413165,ep2=e2/(1-e2),k=0.9996;
  const phi=lat*Math.PI/180,lam=lon*Math.PI/180,lam0=39*Math.PI/180;
  const N=a/Math.sqrt(1-e2*Math.sin(phi)**2),T=Math.tan(phi)**2,C=ep2*Math.cos(phi)**2,A=Math.cos(phi)*(lam-lam0);
  const M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*phi-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*phi)
    +(15*e2**2/256+45*e2**3/1024)*Math.sin(4*phi)-35*e2**3/3072*Math.sin(6*phi));
  return [500000+k*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120),
    k*(M+N*Math.tan(phi)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720))];
}
function resample(points, step=10) {
  const distances=points.map((p,i)=>Math.hypot(p[0]-points[(i+1)%points.length][0],p[1]-points[(i+1)%points.length][1]));
  const length=distances.reduce((a,b)=>a+b,0),count=Math.round(length/step),out=[];
  let index=0,acc=0;
  for(let i=0;i<count;i++) {
    const target=i*length/count;
    while(acc+distances[index]<target){acc+=distances[index];index++;}
    const t=(target-acc)/distances[index],p=points[index],q=points[(index+1)%points.length];
    out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
  }
  return {points:out,length};
}
export function shoreAt(coast,z) {
  const i=Math.max(0,Math.min(coast.length-2,Math.floor((z-coast[0][1])/40)));
  const a=coast[i],b=coast[i+1],t=Math.max(0,Math.min(1,(z-a[1])/(b[1]-a[1])));
  return a[0]+(b[0]-a[0])*t;
}
export function bakeJeddah() {
  const raw=read('src/track/data/jeddah-source-sa-2021.geojson'),licence=read('src/track/data/jeddah-source-LICENSE.txt');
  if(sha(raw)!=='4500c0f47b9329cc9359d75a397b39c00e4646a318d5c54edbf30d28d59b5df5') throw new Error('Pinned Jeddah trace hash mismatch');
  if(sha(licence)!=='f093960027c8ebcc3220000b8316ec29cc6f9149b7625ebad02524bf44ebf2f3') throw new Error('Pinned MIT licence hash mismatch');
  const coords=JSON.parse(raw).features[0].geometry.coordinates.slice(0,-1),projected=coords.map(p=>utm37(...p));
  const origin=[projected.reduce((s,p)=>s+p[0],0)/projected.length,projected.reduce((s,p)=>s+p[1],0)/projected.length,0];
  const {points:metric,length}=resample(projected.map(([e,n])=>[e-origin[0],origin[1]-n]));
  // Historic trace begins on the long pit straight. Start/finish timing is an
  // estimate at its first coordinate, not a survey of the 2026 painted line.
  const points=metric.map(([x,z])=>[+x.toFixed(3),0,+z.toFixed(3)]);
  const minX=Math.floor((Math.min(...points.map(p=>p[0]))-700)/20)*20;
  const minZ=Math.floor((Math.min(...points.map(p=>p[2]))-300)/40)*40;
  const maxX=Math.ceil((Math.max(...points.map(p=>p[0]))+800)/20)*20;
  const maxZ=Math.ceil((Math.max(...points.map(p=>p[2]))+300)/40)*40;
  // A road-relative western coast gives a recognisable coastal setting while
  // avoiding any claim of a digitized shoreline, tidal datum or bathymetry.
  const coast=[];
  for(let z=minZ;z<=maxZ;z+=40) {
    const near=points.filter(p=>Math.abs(p[2]-z)<100);
    const fallback=points.reduce((a,b)=>Math.abs(a[2]-z)<Math.abs(b[2]-z)?a:b);
    const x=near.length?Math.min(...near.map(p=>p[0])):fallback[0];
    coast.push([+(x-100).toFixed(3),z]);
  }
  const cellSize=20,columns=(maxX-minX)/20+1,rows=(maxZ-minZ)/20+1,heights=[];
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++) {
    const x=minX+c*20,z=minZ+r*20,shore=shoreAt(coast,z);
    heights.push(x<shore-20?-2.5:x<shore?+(-2.5*(shore-x)/20).toFixed(3):0);
  }
  return {revision:'jeddah-metric-coastal-fallback-2026-v1',targetSeason:2026,referenceLength:6174,projectedTraceLength:+length.toFixed(3),
    frame:{horizontal:'EPSG:32637 — WGS 84 / UTM zone 37N',origin,axes:'[easting-E0, synthetic display height, N0-northing]',units:'metres',verticalDatum:'none; road plane 0m is an arbitrary visual origin, not a measured elevation'},
    reconstruction:{label:'Historical metric trace · estimated coastal night setting',layoutVerifiedForTargetSeason:false,
      eventStatus:'Saudi Arabian GP did not take place in April 2026; absent from official 2026 calendar checked 2026-10-02',
      eventStatusReviewed:'2026-10-02',sourceSeason:'historical 2021 venue identifier; trace date not established',
      terrain:'Synthetic flat land with estimated western coastal cutout; not measured DEM, shoreline or bathymetry',
      startLine:'Historic source first coordinate on the pit straight; race-day position unverified'},
    sources:{centerline:{url:`https://github.com/bacinger/f1-circuits/blob/${commit}/circuits/sa-2021.geojson`,rawUrl:`https://raw.githubusercontent.com/bacinger/f1-circuits/${commit}/circuits/sa-2021.geojson`,commit,sha256:sha(raw),licence:'MIT',licenceSha256:sha(licence),copyright:'Copyright (c) 2019-2025 Tomislav Bacinger',acquisitionDate:'2026-10-02',input:'jeddah-source-sa-2021.geojson',transformation:'WGS84 to UTM37N, local metre offsets, closed 10m resampling; scale factor 1'},
      reference:{url:'https://www.formula1.com/en/racing/2025/saudi-arabia',reviewed:'2026-10-02',length:6174,scope:'Official 2025 circuit length; no surveyed 2026 layout claim'},
      event:{url:'https://www.formula1.com/en/latest/article/bahrain-and-saudi-arabian-grands-prix-will-not-take-place-in-april.1hnqllVG85RSt8pbFc5Ivx',published:'2026-03-14',reviewed:'2026-10-02',calendarUrl:'https://www.formula1.com/en/racing/2026'}},
    points,coast:{points:coast,waterY:-0.6,estimated:true,derivation:'Western offset from historical road envelope; original synthetic display coast'},
    terrain:{columns,rows,cellSize,minX,minZ,heights,kind:'synthetic coastal ground; no local elevation source'}};
}
if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const data=bakeJeddah();writeFileSync(new URL('src/track/data/jeddah-2026.json',root),JSON.stringify(data));
  console.log(JSON.stringify({points:data.points.length,length:data.projectedTraceLength,terrain:[data.terrain.columns,data.terrain.rows]}));
}
