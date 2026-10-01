// Offline, track-owned bake. Does not fetch, alter shared layouts, or mutate caches.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { medianFilter3, smoothCircular } from '../src/track/profile.js';

const radians = degrees => degrees * Math.PI / 180;
// WGS84 Transverse Mercator using SLA's published SVY21 origin/constants.
// Truncation at A^6 is well below a millimetre for this 1.5 km circuit crop.
export function svy21(lon, lat) {
  const a = 6378137, f = 1 / 298.257223563, e2 = f * (2-f), ep2 = e2 / (1-e2);
  const p = radians(lat), l = radians(lon), p0 = radians(1 + 22/60), l0 = radians(103 + 50/60);
  const meridian = phi => a * ((1-e2/4-3*e2**2/64-5*e2**3/256)*phi
    -(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*phi)
    +(15*e2**2/256+45*e2**3/1024)*Math.sin(4*phi)
    -(35*e2**3/3072)*Math.sin(6*phi));
  const N = a / Math.sqrt(1-e2*Math.sin(p)**2), T = Math.tan(p)**2, C = ep2*Math.cos(p)**2;
  const A = (l-l0)*Math.cos(p);
  return [28001.642 + N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120),
    38744.572 + meridian(p)-meridian(p0) + N*Math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720)];
}
export function polylineLength(points) {
  return points.reduce((sum,a,i) => { const b=points[(i+1)%points.length]; return sum+Math.hypot(b[0]-a[0],b[1]-a[1]); },0);
}
export function resample(points, count) {
  const step = polylineLength(points) / count, result=[];
  let target=0, acc=0, i=0;
  while(result.length<count) {
    const a=points[i%points.length], b=points[(i+1)%points.length], seg=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if (seg===0) { i++; continue; }
    while(acc+seg>=target && result.length<count) {
      const t=(target-acc)/seg; result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]); target+=step;
    }
    acc+=seg; i++;
  }
  return result;
}
export function latlonsKey(latlons) {
  const h=createHash('sha256');
  for(const [lat,lon] of latlons)h.update(`${lat.toFixed(6)},${lon.toFixed(6)};`);
  return h.digest('hex').slice(0,16);
}
export function bakeSingapore(sourceBytes, cacheBytes) {
  const geo=JSON.parse(sourceBytes), cache=JSON.parse(cacheBytes);
  let coords=geo.features[0].geometry.coordinates.slice();
  if(coords[0][0]===coords.at(-1)[0] && coords[0][1]===coords.at(-1)[1])coords=coords.slice(0,-1);
  coords=[coords[0],...coords.slice(1).reverse()]; // Real anti-clockwise driving direction.
  const lat0=coords.reduce((sum,p)=>sum+p[1],0)/coords.length, lon0=coords.reduce((sum,p)=>sum+p[0],0)/coords.length;
  const kx=111320*Math.cos(radians(lat0)), kz=110540;
  const unscaled=coords.map(([lon,lat])=>[(lon-lon0)*kx,-(lat-lat0)*kz]);
  const legacyScale=2800/polylineLength(unscaled);
  const legacy=resample(unscaled.map(([x,z])=>[x*legacyScale,z*legacyScale]),112);
  const queriedLatlons=legacy.map(([x,z])=>[lat0-z/legacyScale/kz,lon0+x/legacyScale/kx]);
  const key=latlonsKey(queriedLatlons);
  if(key!==cache.key || cache.values.length!==112 || !cache.values.every(Number.isFinite))
    throw new Error(`Singapore source/cache mismatch: expected exact 112-location key ${key}, found ${cache.key}`);
  const coarse=smoothCircular(medianFilter3(cache.values),5), heightOrigin=Math.min(...coarse);
  const metricRaw=coords.map(([lon,lat])=>svy21(lon,lat));
  const origin=metricRaw.reduce((sum,p)=>[sum[0]+p[0]/metricRaw.length,sum[1]+p[1]/metricRaw.length],[0,0]);
  // Dense road geometry follows the historical licensed polyline. Coarse DEM
  // elevations are interpolated, not represented as new measured 10 m samples.
  const fine=resample(unscaled,Math.round(polylineLength(unscaled)/10));
  const points=fine.map(([x,z],i)=>{
    const [E,N]=svy21(lon0+x/kx,lat0-z/kz), u=i/fine.length*coarse.length, j=Math.floor(u), t=u-j;
    const y=coarse[j]*(1-t)+coarse[(j+1)%coarse.length]*t-heightOrigin;
    return [Number((E-origin[0]).toFixed(3)),Number(y.toFixed(3)),Number((origin[1]-N).toFixed(3))];
  });
  const landmark=(name,lon,lat,extra={})=>{const [E,N]=svy21(lon,lat);return {name,location:[lon,lat],x:Number((E-origin[0]).toFixed(3)),z:Number((origin[1]-N).toFixed(3)),placement:'Author-estimated geographic position; no survey/footprint',...extra};};
  return {
    id:'singapore',targetSeason:2026,units:'metres',schemaVersion:1,
    coordinateSystem:{horizontal:'EPSG:3414 — SVY21 / Singapore TM',input:'GeoJSON lon/lat, assumed WGS84 EPSG:4326; upstream does not supply survey datum',origin:{easting:origin[0],northing:origin[1],height:heightOrigin},axes:'[E-E0, coarse estimated H-H0, N0-N]',vertical:'Unverified mixed-source Mapzen cache; NOT Singapore Height Datum / PLD or survey heights'},
    reconstruction:{label:'Metric trace · coarse height estimate',layoutVerifiedForTargetSeason:false,layoutEvidence:'2026 organiser map (10 Sep) shows 19 turns and current T15–T16 Raffles Avenue straight. Historical trace already includes this straight; no horizontal edits. Race-day widths, changed corner profiles, pit lane and start line remain approximate.',terrain:'Synthetic off-track heightfield blended from estimated road profile; no SLA DTM, no orthophoto',missing:['Surveyed road elevation/vertical datum','2026 surveyed boundaries/kerbs/barriers','Authoritative terrain/imagery','2026 detailed building footprints']},
    centerline:{source:'Tomislav Bacinger / f1-circuits',url:'https://github.com/bacinger/f1-circuits/blob/master/circuits/sg-2008.geojson',licence:'MIT',sourceFile:'scratch/sg-2008.geojson',sha256:createHash('sha256').update(sourceBytes).digest('hex'),sourceCaptureDate:null,verifiedOn:'2026-10-02',officialReferenceLength:4927,horizontalScale:1,controlSpacingApprox:10,pointCount:points.length},
    elevation:{source:'Existing Open Topo Data / Mapzen v1.1 cache',url:'https://www.opentopodata.org/datasets/mapzen/',sourceCaptureDate:null,serviceVersion:'v1.1; provider downloaded from AWS May 2020 (not acquisition date)',sourceResolution:'Approx 30m nominal global grid; actual input tile and acquisition date unverified',verticalDatum:'Unverified for this inherited cache; not SHD/PLD',licence:'Mapzen mixed-source terrain; global SRTM/GMTED2010/ETOPO1 US government public-domain source notices retained; no per-sample source identifier in inherited cache',cacheFile:'scratch/elev-singapore.json',cacheSha256:createHash('sha256').update(cacheBytes).digest('hex'),exactLocationFingerprint:key,locationsVerified:true,queriedLocations:queriedLatlons.map(([lat,lon])=>[Number(lat.toFixed(6)),Number(lon.toFixed(6))]),sampleCount:112,filters:'Circular 3-point median and 5-point mean (~220m window), same as original; interpolate into dense controls; builder then applies gentle five-tap filter',heightRange:Math.max(...coarse)-heightOrigin,estimated:true},
    referenceSources:[
      {url:'https://singaporegp.sg/en/event-info/eventguide/general/circuit-park-map/',sourceDate:'2026-09-15',verifiedOn:'2026-10-02',use:'Layout facts only; no map artwork redistributed'},
      {url:'https://storage.singaporegp.sg/web/2026/circuit-park-map/circuit-park-map-08.jpg',sourceDate:'2026-09-10',verifiedOn:'2026-10-02',use:'Viewed locally as reference only; NOT a runtime/distributed asset'},
      {url:'https://singaporegp.sg/en/news/22/2022-updates-to-the-marina-bay-street-circuit/',sourceDate:'2022-10-19',use:'Primary evidence for 2023 straight, 19 corners'},
      {url:'https://www.formula1.com/en/latest/article/formula-1-singapore-airlines-singapore-grand-prix-2026.1OXwlTH5jrpTiZX2Dvg7qE.1OXwlTH5jrpTiZX2Dvg7qE',use:'2026 4927m reference distance; no F1 artwork'},
      {url:'https://www.singaporeflyer.com/en/fun-facts',use:'165m height, 150m diameter, 28 capsules; original simplified model'},
      {url:'https://www.sla.gov.sg/qql/slot/u143/Newsroom/Circulars/Land-Survey/CS%20Directive%20V5_0.pdf',use:'Published SVY21 projection constants only; no SLA elevation/imagery'},
      {url:'https://www.onemap.gov.sg/legal/termsofuse.html',use:'Research only. No OneMap/SLA assets redistributed'},
    ],
    landmarks:[landmark('Singapore Flyer',103.86385,1.28922,{height:165,diameter:150,capsules:28}),landmark('Marina Bay Sands',103.8608,1.28375,{height:195,model:'Original simplified three towers and skypark; dimensions estimated'}),landmark('Esplanade',103.85545,1.28948,{height:32}),landmark('Fullerton Hotel',103.85218,1.28627,{height:30}),landmark('Swissotel Stamford',103.85364,1.29328,{height:226}),landmark('Suntec City',103.85879,1.2943,{height:160})],
    points,
  };
}
if (process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const data=bakeSingapore(readFileSync('scratch/sg-2008.geojson'),readFileSync('scratch/elev-singapore.json'));
  writeFileSync('src/track/data/singapore-2026.json',JSON.stringify(data,null,2)+'\n');
  console.log(`Singapore: ${data.points.length} metric points, exact inherited cache ${data.elevation.exactLocationFingerprint}, estimated ${data.elevation.heightRange.toFixed(2)}m range`);
}
