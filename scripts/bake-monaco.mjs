// Offline, bounded fallback. Retains the exact historical DEM request identity.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { medianFilter3, smoothCircular } from '../src/track/profile.js';

const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const sha = s => createHash('sha256').update(s).digest('hex');
export function utm32(lon, lat) {
  const a = 6378137, e2 = 0.0066943799901413165, ep2 = e2 / (1 - e2), k = 0.9996;
  const phi = lat * Math.PI / 180, lam = lon * Math.PI / 180, lam0 = 9 * Math.PI / 180;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2), T = Math.tan(phi) ** 2;
  const C = ep2 * Math.cos(phi) ** 2, A = Math.cos(phi) * (lam - lam0);
  const M = a * ((1-e2/4-3*e2**2/64-5*e2**3/256)*phi
    -(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*phi)
    +(15*e2**2/256+45*e2**3/1024)*Math.sin(4*phi)-35*e2**3/3072*Math.sin(6*phi));
  return [500000+k*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120),
    k*(M+N*Math.tan(phi)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720))];
}
function length(points) { return points.reduce((sum,p,i) => sum + Math.hypot(p[0]-points[(i+1)%points.length][0],p[1]-points[(i+1)%points.length][1]),0); }
function resample(points, count) {
  const total = length(points), step = total / count, out = [];
  let acc = 0, i = 0;
  for (let j=0; j<count; j++) {
    const target=j*step;
    while (acc+Math.hypot(points[(i+1)%points.length][0]-points[i%points.length][0],points[(i+1)%points.length][1]-points[i%points.length][1]) < target) {
      acc+=Math.hypot(points[(i+1)%points.length][0]-points[i%points.length][0],points[(i+1)%points.length][1]-points[i%points.length][1]); i++;
    }
    const p=points[i%points.length],q=points[(i+1)%points.length],t=(target-acc)/Math.hypot(q[0]-p[0],q[1]-p[1]);
    out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
  }
  return out;
}
export function bakeMonaco() {
  const raw = read('scratch/mc-1929.geojson'), cacheRaw = read('scratch/elev-monaco.json');
  const coords = JSON.parse(raw).features[0].geometry.coordinates.slice(0,-1);
  // Reproduce old generator locations exactly, including its scaled resample.
  const lat0=coords.reduce((s,p)=>s+p[1],0)/coords.length,lon0=coords.reduce((s,p)=>s+p[0],0)/coords.length;
  const kx=111320*Math.cos(lat0*Math.PI/180),kz=110540;
  const old=coords.map(([lon,lat])=>[(lon-lon0)*kx,-(lat-lat0)*kz]);
  const scale=2300/length(old),legacy=resample(old.map(p=>p.map(v=>v*scale)),Math.round(2300/25));
  const locations=legacy.map(([x,z])=>[lat0-z/scale/kz,lon0+x/scale/kx]);
  const key=sha(locations.map(([lat,lon])=>`${lat.toFixed(6)},${lon.toFixed(6)};`).join('')).slice(0,16);
  const cache=JSON.parse(cacheRaw);
  if(cache.key!==key || cache.values.length!==locations.length || !cache.values.every(Number.isFinite)) throw new Error(`Monaco cache fingerprint mismatch: expected ${key}`);
  const profile=smoothCircular(medianFilter3(cache.values),5),h0=Math.min(...profile);
  const projected=coords.map(([lon,lat])=>utm32(lon,lat)),origin=utm32(lon0,lat0);
  const metric=projected.map(([e,n])=>[e-origin[0],origin[1]-n]);
  const count=Math.round(length(metric)/10),dense=resample(metric,count);
  let points=dense.map(([x,z],i)=>{
    const p=i/count*profile.length,a=Math.floor(p),t=p-a;
    return [x,profile[a]*(1-t)+profile[(a+1)%profile.length]*t-h0,z].map(v=>+v.toFixed(3));
  });
  // Estimated start line on Boulevard Albert I; historical trace started uphill.
  const startLL=[7.421245,43.73561],startUTM=utm32(...startLL),startXZ=[startUTM[0]-origin[0],origin[1]-startUTM[1]];
  const start=points.reduce((best,p,i)=>Math.hypot(p[0]-startXZ[0],p[2]-startXZ[1])<Math.hypot(points[best][0]-startXZ[0],points[best][2]-startXZ[1])?i:best,0);
  points=[...points.slice(start),...points.slice(0,start)];
  const local=ll=>{const [e,n]=utm32(...ll);return [+(e-origin[0]).toFixed(3),+(origin[1]-n).toFixed(3)];};
  const harbour=[[7.42269,43.73464],[7.42267,43.73526],[7.42278,43.73620],[7.42310,43.73655],[7.42485,43.73659],[7.42735,43.73477],[7.42666,43.73366],[7.42342,43.73312],[7.42276,43.73339]].map(local);
  const inside=(x,z)=>{let on=false;for(let i=0,j=harbour.length-1;i<harbour.length;j=i++){
    const a=harbour[i],b=harbour[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])on=!on;}return on;};
  // Synthetic coarse land interpolated from inherited road heights, with an
  // estimated harbour cutout. This is neither measured DTM nor bathymetry.
  const cellSize=10,minX=Math.floor((Math.min(...points.map(p=>p[0]))-140)/10)*10,minZ=Math.floor((Math.min(...points.map(p=>p[2]))-140)/10)*10;
  const columns=Math.ceil((Math.max(...points.map(p=>p[0]))+140-minX)/10)+1,rows=Math.ceil((Math.max(...points.map(p=>p[2]))+140-minZ)/10)+1;
  const heights=[];
  for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
    const x=minX+c*10,z=minZ+r*10;
    if(inside(x,z)){heights.push(+(-h0-1.5).toFixed(3));continue;}
    let ws=0,hs=0;for(const p of points){const d2=(x-p[0])**2+(z-p[2])**2,w=1/(d2+36)**2;ws+=w;hs+=w*p[1];}
    heights.push(+(hs/ws).toFixed(3));
  }
  const data={revision:'monaco-metric-fallback-2026-v1',targetSeason:2026,referenceLength:3337,
    frame:{horizontal:'EPSG:32632 — WGS 84 / UTM zone 32N',origin:[...origin,h0],axes:'[easting-E0, approximate height-H0, N0-northing]',units:'metres',verticalDatum:'unverified inherited Mapzen composite; relative display heights only'},
    reconstruction:{label:'Historical trace · coarse heights · estimated city',layoutVerifiedForTargetSeason:false,terrain:'Synthetic 10m grid, displayed at 2.5m; no measured local DTM',startLine:'estimated Boulevard Albert I'},
    sources:{centerline:{url:'https://github.com/bacinger/f1-circuits/blob/master/circuits/mc-1929.geojson',licence:'MIT',copyright:'Copyright (c) 2019-2025 Tomislav Bacinger',sha256:sha(raw),acquisitionDate:'unknown; repository inherited input'},
      elevation:{url:'https://www.opentopodata.org/datasets/mapzen/',cacheSha256:sha(cacheRaw),key,locations,values:cache.values,resolution:'1 arc-second composite, roughly 30m; some sources coarser',acquisitionDate:'inherited cache date unknown; public service Mapzen v1.1 downloaded May 2020',licence:'Mixed open terrain sources; see monaco-ATTRIBUTION.md',verticalDatum:'not established for this cached composite'},
      targetEvidence:{url:'https://www.formula1.com/en/latest/article/circuit-guide-everything-you-need-to-know-about-the-circuit-de-monaco.vFsmfGHr6RWyLFtxi58wi',reviewed:'2026-10-01',referenceLength:3337,limitation:'Confirms 2026 event length and landmarks; historical trace and race-day boundaries not surveyed or independently matched'}},
    points,harbour:{polygon:harbour,waterY:-h0+0.12,estimated:true},
    tunnel:{entry:local([7.42990,43.73903]),exit:local([7.42844,43.73794]),minimumClearance:6.2,estimated:true},
    terrain:{columns,rows,cellSize,minX,minZ,heights,kind:'synthetic road-derived urban ground; not measured terrain'}};
  return data;
}
if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const data=bakeMonaco();
  writeFileSync(new URL('src/track/data/monaco-2026.json',root),JSON.stringify(data));
  console.log(JSON.stringify({points:data.points.length,range:Math.max(...data.points.map(p=>p[1]))-Math.min(...data.points.map(p=>p[1])),cacheKey:data.sources.elevation.key,grid:[data.terrain.columns,data.terrain.rows]}));
}
