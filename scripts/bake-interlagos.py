# /// script
# requires-python = ">=3.10"
# dependencies = ["pyproj>=3.6,<4"]
# ///
"""Offline metric Interlagos fallback. Run: uv run scripts/bake-interlagos.py.

No remote imagery, LAZ or invented precision: older MIT road trace, inherited
Mapzen profile, and a deliberately synthetic off-road terrain interpolation.
"""
import hashlib
import json
import math
from pathlib import Path
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]
TRACE = ROOT / "scratch/br-1940.geojson"
CACHE = ROOT / "scratch/elev-interlagos.json"

def resample(points, count):
    lengths = [math.hypot(points[(i+1)%len(points)][0]-p[0],
                          points[(i+1)%len(points)][1]-p[1]) for i,p in enumerate(points)]
    total = sum(lengths)
    out, index, accumulated = [], 0, 0.0
    for k in range(count):
        target = k * total / count
        while accumulated + lengths[index] < target:
            accumulated += lengths[index]
            index += 1
        a,b = points[index],points[(index+1)%len(points)]
        t = (target-accumulated)/lengths[index]
        out.append([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
    return out,total

def smooth(values, radius):
    return [sum(values[(i+k)%len(values)] for k in range(-radius,radius+1))/(2*radius+1)
            for i in range(len(values))]

coords = json.loads(TRACE.read_text())["features"][0]["geometry"]["coordinates"]
if coords[-1] == coords[0]:
    coords = coords[:-1]
cache = json.loads(CACHE.read_text())
# Recreate the inherited generator's *exact* unscaled sample positions and
# verify its coordinate fingerprint before reusing any cached elevation.
lat0 = sum(p[1] for p in coords)/len(coords)
lon0 = sum(p[0] for p in coords)/len(coords)
kx,kz = 111320*math.cos(math.radians(lat0)),110540
old,unused = resample([[(lon-lon0)*kx,-(lat-lat0)*kz] for lon,lat in coords],116)
locations = [[lat0-z/kz,lon0+x/kx] for x,z in old]
fingerprint = hashlib.sha256("".join(f"{lat:.6f},{lon:.6f};" for lat,lon in locations).encode()).hexdigest()[:16]
if fingerprint != cache["key"] or len(cache["values"]) != 116:
    raise ValueError("Inherited elevation cache fingerprint mismatch")
values = cache["values"]
if not all(isinstance(v,(int,float)) and math.isfinite(v) for v in values):
    raise ValueError("Incomplete elevation cache")
median = [sorted(values[(i+k)%len(values)] for k in [-1,0,1])[1] for i in range(len(values))]
profile = smooth(median,2)
height0 = math.floor(min(profile))
project = Transformer.from_crs("EPSG:4326","EPSG:32723",always_xy=True)
projected = [list(project.transform(lon,lat)) for lon,lat in coords]
e0,n0 = project.transform(lon0,lat0)
local = [[e-e0,n0-n] for e,n in projected]
raw_length = resample(local,2)[1]
planar,length = resample(local,round(raw_length/12))
points = []
for i,(x,z) in enumerate(planar):
    p = i/len(planar)*len(profile)
    a = int(p)
    y = profile[a]+(profile[(a+1)%len(profile)]-profile[a])*(p-a)-height0
    points.append([round(x,3),round(y,3),round(z,3)])

# Smooth IDW extension, plus low-amplitude broad hills away from the road.
# This raster is procedural, NOT a GeoSampa/Mapzen sampled off-track DEM.
anchors = points[::3]
def synthetic_height(x,z):
    weights = [(1/((x-px)**2+(z-pz)**2+2500)**2,py) for px,py,pz in anchors]
    mean = sum(w*h for w,h in weights)/sum(w for w,h in weights)
    distance = math.sqrt(min((x-px)**2+(z-pz)**2 for px,py,pz in anchors))
    blend = min(1,distance/180)
    hills = 4*math.sin(x/350)*math.cos(z/420)+2*math.sin((x+z)/230)
    return round(mean + hills*blend*blend,2)
cell = 20
min_x = math.floor((min(p[0] for p in points)-320)/cell)*cell
min_z = math.floor((min(p[2] for p in points)-320)/cell)*cell
columns = math.ceil((max(p[0] for p in points)+320-min_x)/cell)+1
rows = math.ceil((max(p[2] for p in points)+320-min_z)/cell)+1
terrain = {"kind":"synthetic-idw","label":"Synthetic hills from a coarse inherited road profile",
           "columns":columns,"rows":rows,"cellSize":cell,"minX":min_x,"minZ":min_z,
           "heights":[synthetic_height(min_x+c*cell,min_z+r*cell) for r in range(rows) for c in range(columns)]}
data = {
    "revision":"interlagos-metric-coarse-v1", "targetSeason":2026,
    "label":"Older metre-scale trace / coarse elevation / synthetic hills",
    "layoutVerifiedForTargetSeason":False,
    "coordinates":{"crs":"EPSG:32723","crsName":"WGS 84 / UTM zone 23S",
        "units":"metres","origin":[e0,n0,height0],"axes":"east, up, south",
        "verticalDatum":"Inherited Mapzen cache; local vertical datum and component unresolved"},
    "points":points,"terrain":terrain,
    "validation":{"traceLengthM":round(length,3),"officialReferenceLengthM":4309,
        "roadHeightRangeM":round(max(p[1] for p in points)-min(p[1] for p in points),3),
        "elevationRequestFingerprint":fingerprint},
    "sources":[
        {"name":"Tomislav Bacinger f1-circuits","url":"https://github.com/bacinger/f1-circuits",
         "licence":"MIT","file":"scratch/br-1940.geojson","sha256":hashlib.sha256(TRACE.read_bytes()).hexdigest(),
         "captureDate":"unknown; inherited repository trace","verified":"2026-10-01"},
        {"name":"Inherited Open Topo Data Mapzen cache","url":"https://www.opentopodata.org/datasets/mapzen/",
         "file":"scratch/elev-interlagos.json","sha256":hashlib.sha256(CACHE.read_bytes()).hexdigest(),
         "nominalResolutionM":30,"resolutionCaveat":"Some areas interpolate lower-resolution components",
         "captureDate":"unknown; inherited cache; documented service v1.1 downloaded May 2020",
         "licence":"Mixed open source components; component at this location unresolved",
         "attribution":"Mapzen / Open Topo Data; global SRTM and GMTED2010 courtesy of USGS; ETOPO1 courtesy of NOAA",
         "attributionUrl":"https://github.com/tilezen/joerd/blob/master/docs/attribution.md"},
        {"name":"Municipal official circuit reference","url":"https://autodromodeinterlagos.prefeitura.sp.gov.br/circuito",
         "use":"Reference facts only: 4309m and 23 pit boxes; no image copied","verified":"2026-10-01"}
    ],
    "limitations":["2026 event-specific road edges, pit entry and kerbs are unverified",
        "Road elevations are filtered coarse legacy DEM values, not surveyed track heights",
        "Off-road terrain is entirely synthetic and does not reconstruct urban ground",
        "GeoSampa 2017 MDT identified but portal challenge prevented bounded acquisition; crop licence/CRS/datum not verified",
        "All buildings, stands and trees are procedural estimates; no licensed aerial imagery used"]
}
output = ROOT/"src/track/data/interlagos-2026.json"
output.write_text(json.dumps(data,separators=(",",":"))+"\n")
print(f"{len(points)} road points; trace {length:.2f}m; {columns}x{rows} synthetic raster; height span {data['validation']['roadHeightRangeM']:.2f}m")
