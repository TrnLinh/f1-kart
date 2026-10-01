#!/usr/bin/env python3
"""uv run --with pyproj --with rasterio python scripts/bake-silverstone.py [--fetch]

Offline by default. Fetches one bounded numeric EA WCS crop, never an image
hillshade. The service's 1m source is requested at 10m for a small runtime raster.
No input or cache is deleted. See docs/tracks/silverstone-2026.md.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import subprocess
import numpy as np
import rasterio
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'scratch/silverstone-2026'
SOURCE = ROOT / 'scratch/gb-1948.geojson'
RASTER = CACHE / 'ea-dtm-10m.tif'
URL = 'https://environment.data.gov.uk/spatialdata/lidar-composite-digital-terrain-model-dtm-1m-2022/wcs'
COVERAGE = '13787b9a-26a4-4775-8523-806d13af58fc__Lidar_Composite_Elevation_DTM_1m'
PARAMS = {'service':'WCS','version':'2.0.1','request':'GetCoverage',
          'coverageId':COVERAGE,'scaleFactor':'0.1','format':'image/tiff'}

def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    args = argparse.ArgumentParser()
    args.add_argument('--fetch', action='store_true')
    opt = args.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)
    if opt.fetch and not RASTER.exists():
        cmd = ['curl','--fail','--location','--max-time','55','--silent','--show-error','-G',URL]
        for k,v in PARAMS.items(): cmd += ['--data-urlencode',f'{k}={v}']
        cmd += ['--data-urlencode','subset=E(466700,468300)',
                '--data-urlencode','subset=N(240750,243000)','-o',str(RASTER)]
        subprocess.run(cmd, check=True)
    if not RASTER.exists(): raise SystemExit('Missing bounded raster; use --fetch')
    transform = Transformer.from_crs(4326,27700,always_xy=True)
    coords = json.loads(SOURCE.read_text())['features'][0]['geometry']['coordinates']
    if coords[0] == coords[-1]: coords = coords[:-1]
    # Original trace starts on the old National straight. Rotate it to the
    # Hamilton Straight (last long NE segment) without changing winding.
    projected = np.array([transform.transform(*p) for p in coords])
    origin = [467500.0,242000.0,170.0]
    # Densify the polyline to <=20m; CatmullRom in the runtime rounds its bends.
    raw = []
    for a,b in zip(projected,np.roll(projected,-1,axis=0)):
        divisions = max(1,math.ceil(np.linalg.norm(b-a)/20))
        raw.extend(a+(b-a)*i/divisions for i in range(divisions))
    start_anchor = np.array(transform.transform(-1.0219,52.0695))
    start = min(range(len(raw)), key=lambda i: np.linalg.norm(raw[i]-start_anchor))
    raw = raw[start:]+raw[:start]
    with rasterio.open(RASTER) as ds:
        heights = ds.read(1)
        if ds.crs.to_epsg()!=27700 or abs(ds.transform.a-10)>0.1:
            raise ValueError('Unexpected CRS or spacing')
        if not np.isfinite(heights).all() or heights.min()<0 or heights.max()>500:
            raise ValueError('Missing/invalid numeric source values')
        def at(e,n):
            c,r = (~ds.transform)*(e,n)
            c,r = c-.5,r-.5
            if c<0 or r<0 or c>=ds.width-1 or r>=ds.height-1:
                raise ValueError('Road outside raster')
            i,j=int(c),int(r); u,v=c-i,r-j
            return ((1-v)*((1-u)*heights[j,i]+u*heights[j,i+1])+
                    v*((1-u)*heights[j+1,i]+u*heights[j+1,i+1]))
        road_y = np.array([at(*p) for p in raw])
        # Gentle five-tap circular filtering; preserves the broad measured slope.
        filtered = sum(np.roll(road_y,k)*w for k,w in [(-2,1),(-1,2),(0,3),(1,2),(2,1)])/9
        points = [[round(float(e-origin[0]),3),round(float(y-origin[2]),3),
                   round(float(origin[1]-n),3)] for (e,n),y in zip(raw,filtered)]
        field = {'columns':ds.width,'rows':ds.height,'cellSize':float(ds.transform.a),
                 'minX':ds.transform.c+ds.transform.a/2-origin[0],
                 'minZ':origin[1]-(ds.transform.f+ds.transform.e/2),
                 'heights':[round(float(y-origin[2]),3) for y in heights.flat]}
        extent = list(ds.bounds)
    length = sum(math.hypot(b[0]-a[0],b[2]-a[2]) for a,b in zip(points,points[1:]+points[:1]))
    result = {'revision':'silverstone-metric-ea2022-v1','targetSeason':2026,
      'precision':'historical centreline / measured older bare-earth terrain / estimated landmarks',
      'coordinateSystem':{'horizontal':'EPSG:27700','vertical':'EPSG:5701 (ODN)',
        'origin':origin,'units':'metres','axes':'[easting-E0, height-H0, N0-northing]',
        'traceTransform':transform.get_last_used_operation().description,
        'traceTransformAccuracyMetres':transform.get_last_used_operation().accuracy,
        'note':'PROJ selected transformation recorded; trace not survey-accurate.'},
      'points':points,'terrain':field,
      'referenceAnchors':{name:[round(transform.transform(lon,lat)[0]-origin[0],3),
                               round(origin[1]-transform.transform(lon,lat)[1],3)]
        for name,lon,lat in [('hamilton',-1.022,52.069),('copse',-1.0118,52.0788),
          ('becketts',-1.0096,52.0734),('stowe',-1.018,52.0636),
          ('club',-1.0242,52.0674),('brooklands',-1.0194,52.0771)]},
      'stats':{'polylineLengthMetres':round(length,2),'officialLengthMetres':5891,
        'roadHeightRangeMetres':round(float(filtered.max()-filtered.min()),3),
        'roadFilterMaxChangeMetres':round(float(np.max(np.abs(filtered-road_y))),3)},
      'sources':{'terrain':{'provider':'Environment Agency','product':'2022 composite DTM 1m',
        'datasetUrl':'https://www.data.gov.uk/dataset/01b3ee39-da3f-47b6-83da-dc98e73a461f/lidar-composite-digital-terrain-model-dtm-1m',
        'url':URL,'request':{**PARAMS,'subsets':['E(466700,468300)','N(240750,243000)']},
        'sha256':digest(RASTER),'downloadDate':'2026-10-01','boundsEPSG27700':extent,
        'sourceResolutionMetres':1,'exportResolutionMetres':10,
        'surveyDates':'local index F_DTM_P_10720: 2019-01-18 to 2019-03-29',
        'surveyIndexUrl':'https://environment.data.gov.uk/spatialdata/survey-index-files/wfs',
        'surveyIndexLayer':'LIDAR_Composite_1m_DTM_2022_extents',
        'surveyIndexProperties':{'filename':'F_DTM_P_10720','polygon_id':'P_10720',
          'resolution':1,'year':'2019','sd_flown':'2019-01-18','ed_flown':'2019-03-29'},
        'licence':'Open Government Licence v3.0',
        'licenceUrl':'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
        'attribution':'© Environment Agency copyright and/or database right 2022. All rights reserved.',
        'warning':'Service endpoint is mutable; raster hash identifies acquired values. No 2026 survey claim.'},
       'centerline':{'url':'https://github.com/bacinger/f1-circuits/blob/master/circuits/gb-1948.geojson',
        'licence':'MIT','sha256':digest(SOURCE),'date':'undated historical trace',
        'modifications':'projected without scale compression; rotated approximate start; 20m densification'},
       'officialReference':{'url':'https://www.formula1.com/en/racing/2026/great-britain',
        'checked':'2026-10-01','lengthMetres':5891}},
      'limitations':['2026 road edges, kerbs and race-day barrier locations unverified',
        'No aerial imagery or surveyed building footprints distributed',
        'Terrain local flight dates are 2019; race-day earthworks unverified',
        'Pit lane is visual only; Hamilton start position approximate']}
    out = ROOT/'src/track/data/silverstone-2026.json'
    out.write_text(json.dumps(result,separators=(',',':'))+'\n')
    print(json.dumps(result['stats'],indent=2))

if __name__=='__main__': main()
