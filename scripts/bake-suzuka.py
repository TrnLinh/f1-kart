#!/usr/bin/env python3
"""uv run --with pyproj scripts/bake-suzuka.py [--fetch]
No API keys. --fetch requests a bounded GSI DEM5A crop with DEM10B fallback;
default rebuilds the road from the distributable numeric raster, offline.
"""
import json, math, hashlib, subprocess, sys
from pathlib import Path
from pyproj import Transformer
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'src/track/data/suzuka-2026.json'
geo=json.loads((ROOT/'scratch/jp-1962.geojson').read_text())
coords=geo['features'][0]['geometry']['coordinates']
if coords[0]==coords[-1]:coords=coords[:-1]
proj=Transformer.from_crs(4326,32653,always_xy=True)
unproj=Transformer.from_crs(32653,4326,always_xy=True)
e0,n0=proj.transform(136.533,34.844)
pts=[(e-e0,n0-n) for e,n in (proj.transform(*p) for p in coords)]
length=sum(math.dist(a,b) for a,b in zip(pts,pts[1:]+pts[:1]))
count=round(length/20); step=length/count; res=[]; acc=0; target=0
for a,b in zip(pts,pts[1:]+pts[:1]):
 seg=math.dist(a,b)
 while len(res)<count and target<=acc+seg:
  t=(target-acc)/seg;res.append((a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])));target+=step
 acc+=seg
cell=10
minx=math.floor((min(x for x,z in pts)-300)/cell)*cell
minz=math.floor((min(z for x,z in pts)-300)/cell)*cell
cols=math.ceil((max(x for x,z in pts)+300-minx)/cell)+1
rows=math.ceil((max(z for x,z in pts)+300-minz)/cell)+1
h0=20
sources=[]
if '--fetch' in sys.argv:
 cache=ROOT/'scratch/suzuka-2026';cache.mkdir(parents=True,exist_ok=True)
 tiles={};hits={'dem5a':0,'dem':0}
 def pixel(lon,lat,zoom):
  return ((lon+180)/360*2**zoom*256,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*2**zoom*256)
 def value(kind,zoom,px,py):
  tx,ty=int(px)//256,int(py)//256;key=(kind,zoom,tx,ty)
  if key not in tiles:
   url=f'https://cyberjapandata.gsi.go.jp/xyz/{kind}/{zoom}/{tx}/{ty}.txt'
   path=cache/f'{kind}-{zoom}-{tx}-{ty}.txt'
   if not path.exists():
    raw=subprocess.check_output(['curl','--fail','-L','--max-time','25','--retry','2','-s',url]);path.write_bytes(raw)
   raw=path.read_bytes();values=raw.decode().replace('\n',',').split(',');values=[None if v in ('e','') else float(v) for v in values if v!='']
   if len(values)!=65536:raise ValueError(f'Bad tile {url}')
   tiles[key]=values;sources.append({'url':url,'sha256':hashlib.sha256(raw).hexdigest()})
  return tiles[key][int(py)%256*256+int(px)%256]
 def dem(x,z):
  lon,lat=unproj.transform(x+e0,n0-z)
  for kind,zoom in [('dem5a',15),('dem',14)]:
   px,py=pixel(lon,lat,zoom);v=value(kind,zoom,px,py)
   if v is not None:hits[kind]+=1;return v-h0
  raise ValueError(f'Missing elevation {lon},{lat}')
 heights=[round(dem(minx+c*cell,minz+r*cell),2) for r in range(rows) for c in range(cols)]
 terrain={'columns':cols,'rows':rows,'cellSize':cell,'minX':minx,'minZ':minz,'heights':heights}
else:
 old=json.loads(OUT.read_text());terrain=old['terrain'];sources=old['sources']['tiles'];hits=old['sources']['gridSampleCounts']
def height(x,z):
 c=max(0,min(cols-1,(x-minx)/cell));r=max(0,min(rows-1,(z-minz)/cell));ci=min(cols-2,int(c));ri=min(rows-2,int(r));u=c-ci;v=r-ri;h=terrain['heights']
 return (h[ri*cols+ci]*(1-u)+h[ri*cols+ci+1]*u)*(1-v)+(h[(ri+1)*cols+ci]*(1-u)+h[(ri+1)*cols+ci+1]*u)*v
hs=[height(x,z) for x,z in res]
# Road heights are a smoothed bare-earth proxy, never a survey of the asphalt.
for _ in range(3):hs=[sum(hs[(i+d)%count]*w for d,w in [(-2,1),(-1,2),(0,3),(1,2),(2,1)])/9 for i in range(count)]
def crossing(points):
 for i,a in enumerate(points):
  b=points[(i+1)%len(points)];dx=b[0]-a[0];dz=b[1]-a[1]
  for j in range(i+2,len(points)):
   if i==0 and j==len(points)-1:continue
   c=points[j];d=points[(j+1)%len(points)];ex=d[0]-c[0];ez=d[1]-c[1];det=dx*ez-dz*ex
   if abs(det)<1e-9:continue
   t=((c[0]-a[0])*ez-(c[1]-a[1])*ex)/det;u=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/det
   if 0<t<1 and 0<u<1:return i+t,j+u
 raise ValueError('Missing figure-eight crossing')
under,over=crossing(res)
interp=lambda values,f:values[int(f)]*(1-f%1)+values[(int(f)+1)%count]*(f%1)
# Two paths share the same bare earth at the crossing. Correct smoothing's
# branch-dependent ground mismatch before adding a separately modelled deck.
delta=interp(hs,under)-interp(hs,over)
hs=[h+delta*0.5*(1+math.cos(math.pi*abs(i-over)*step/200)) if abs(i-over)*step<200 else h for i,h in enumerate(hs)]
amp=max(9,9+interp(hs,under)-interp(hs,over))
lifts=[amp*0.5*(1+math.cos(math.pi*abs(i-over)*step/160)) if abs(i-over)*step<160 else 0 for i in range(count)]
points=[[round(x,3),round(h+l,3),round(z,3)] for (x,z),h,l in zip(res,hs,lifts)]
def position(lon,lat):
 e,n=proj.transform(lon,lat);return [round(e-e0,2),round(n0-n,2)]
result={'revision':'suzuka-metric-gsi-v1','targetSeason':2026,'points':points,'lift':[round(v,3) for v in lifts],
 'terrain':terrain,'projection':{'crs':'EPSG:32653','originEasting':e0,'originNorthing':n0,'originHeight':h0,'axes':'[easting-E0, orthometric elevation-H0, N0-northing]','inputTrace':'WGS84 longitude/latitude assumed from GeoJSON'},
 'bridge':{'underControl':under,'overControl':over,'estimatedRoadSeparation':interp([h+l for h,l in zip(hs,lifts)],over)-interp(hs,under),'deckThickness':1.1,'rampLengthEachSide':160,'surveyed':False},
 'landmarks':{'wheel':position(136.54121876,34.84335053),'wheelPositionEstimated':True},
 'sources':{'traceUrl':'https://github.com/bacinger/f1-circuits/blob/master/circuits/jp-1962.geojson','traceLicense':'MIT','traceSha256':hashlib.sha256((ROOT/'scratch/jp-1962.geojson').read_bytes()).hexdigest(),'retrieved':'2026-10-02','terrain':'GSI DEM5A at z15, DEM10B at z14 for no-data cells; nearest tile pixels, resampled to 10m grid','terrainLicense':'GSI Website Terms / PDL 1.0','terrainAcquisitionDate':None,'verticalDatum':'GSI published orthometric metres, Tokyo Bay MSL; individual tile JGD2011/2024 revision epoch not supplied, unresolved','gridSampleCounts':hits,'tiles':sources,'imageryDistributed':False},
 'accuracy':{'officialReferenceLength':5807,'sourcePolylineLength':length,'layoutVerifiedForTargetSeason':False,'roadHeights':'smoothed DEM proxy plus estimated overpass; historic centreline not race-day road edge','buildings':'original approximate geometry; no surveyed footprints/heights'}}
OUT.write_text(json.dumps(result,separators=(',',':'))+'\n')
print(json.dumps({'length':length,'points':count,'grid':[cols,rows],'sources':hits,'bridge':result['bridge']},indent=2))
