// Monaco-only open-sea visual fallback. Existing road points/height namespace
// stay byte-for-byte unchanged; this script writes a separate versioned asset.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),raw=readFileSync(new URL('src/track/data/monaco-2026.json',root),'utf8'),base=JSON.parse(raw);
const initialEdge=[[2000,-4500],[900,-900],[515,-500],[465,-380],[440,-250],[415,-170],[355,-80],[290,0],[260,40],[-160,70],[-250,105],[-265,160],[-250,300],[-235,395],[-185,440],[-75,478],[-75,520],[-125,580],[-260,720],[-500,1050],[-800,1800],[-1100,4500]];
function initialX(z){for(let i=1;i<initialEdge.length;i++)if(z<=initialEdge[i][1]){const a=initialEdge[i-1],b=initialEdge[i],t=(z-a[1])/(b[1]-a[1]);return a[0]+(b[0]-a[0])*t;}return initialEdge.at(-1)[0];}
const shoreZ=[...new Set([...initialEdge.map(p=>p[1]),...Array.from({length:20},(_,i)=>105+i*20)])].sort((a,b)=>a-b);
const waterEdge=shoreZ.map(z=>{
  let x=initialX(z);
  if(z>=105&&z<=478){const roads=base.points.filter(p=>p[0]<80&&Math.abs(p[2]-z)<14);if(roads.length)x=Math.max(x,Math.max(...roads.map(p=>p[0]))+24);}
  return [+x.toFixed(3),z];
});
function edgeX(z){for(let i=1;i<waterEdge.length;i++)if(z<=waterEdge[i][1]){const a=waterEdge[i-1],b=waterEdge[i],t=(z-a[1])/(b[1]-a[1]);return a[0]+(b[0]-a[0])*t;}return waterEdge.at(-1)[0];}
const terrain={...base.terrain,heights:base.terrain.heights.map((h,i)=>{
  const x=base.terrain.minX+i%base.terrain.columns*base.terrain.cellSize,z=base.terrain.minZ+Math.floor(i/base.terrain.columns)*base.terrain.cellSize;
  return x>edgeX(z)?-8.4:h;
}),kind:'synthetic road-derived urban land; estimated sea floor and open Mediterranean coastline'};
const data={revision:'monaco-ocean-2026-v2',roadRevision:base.revision,baseSha256:createHash('sha256').update(raw).digest('hex'),waterY:base.harbour.waterY,waterEdge,
  harbour:{polygon:[[-250,360],[-260,265],[-265,160],[-260,105],[-160,70],[130,75],[320,190],[390,280],[340,400],[170,478],[-75,478],[-185,440],[-235,395]],estimated:true},
  breakwaters:[{name:'main',start:[-70,515],end:[280,552.47],width:16,deckHeight:2.1,referenceLength:352},{name:'lee',start:[300,120],end:[356.69,253.46],width:8,deckHeight:1.7,referenceLength:145}],
  sources:{port:{url:'https://www.ports-monaco.com/en/the-ports-of-monaco/port-hercule/',reviewed:'2026-10-02',position:'43°44.1′N, 7°25.8′E',mainBreakwaterLength:352,leeBreakwaterLength:145,usage:'Reference facts and visual orientation; original estimated geometry, no image redistribution'},
    map:{url:'https://www.google.com/maps/search/Port%20Hercules%20and%20Luxury%20Yachts%20Walk%2C%20Monaco',reviewed:'2026-10-02',usage:'Navigation/reference link; interactive map could not be visually loaded in this session; no Google data or image pixels bundled'},
    limitations:'Coastline, sea-floor depression, quay widths/heights, breakwater orientation, berth rows and yacht designs remain original visual estimates; not bathymetric/cadastral measurements'},terrain};
writeFileSync(new URL('src/track/data/monaco-ocean-2026-v2.json',root),JSON.stringify(data));
console.log(JSON.stringify({asset:data.revision,seaCells:terrain.heights.filter(h=>h===-8.4).length,roadRevision:base.revision}));
