#!/usr/bin/env python3
"""uv run --with numpy --with pyproj --with rasterio python scripts/bake-cota.py [--fetch]

Offline deterministic bake from the distributed small USGS numeric crop and
pinned MIT trace. --fetch acquires missing inputs only; no files are deleted.
The 1m lidar product is exported at 10m and reprojected to WGS84 UTM14N.
"""
import argparse
import hashlib
import gzip
import json
import math
from pathlib import Path
import urllib.parse
import urllib.request
import numpy as np
import rasterio
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'src/track/data'
SHA = '394d8fbe70ef2c0b0c8d23ff7bee61fa09606055'
TRACE = DATA / 'cota-centerline-source.geojson'
LICENSE = DATA / 'cota-centerline-LICENSE.txt'
RASTER = DATA / 'cota-usgs-dtm-10m.tif'
REQUEST = DATA / 'cota-usgs-export-request.json'
METADATA = DATA / 'cota-usgs-source-metadata.json.gz'
SERVICE = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'
BOUNDS = [630360,3333670,632780,3335330]
PARAMS = {'f':'json','bbox':','.join(map(str,BOUNDS)), 'bboxSR':32614,'imageSR':32614,
          'size':'242,166','format':'tiff','pixelType':'F32','noData':-9999,
          'interpolation':'RSP_BilinearInterpolation',
          'renderingRule':json.dumps({'rasterFunction':'None'}),
          'mosaicRule':json.dumps({'mosaicMethod':'esriMosaicLockRaster','lockRasterIds':[114911]})}

def fetch(url):
    with urllib.request.urlopen(url,timeout=55) as response: return response.read()

def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--fetch',action='store_true');args=parser.parse_args()
    DATA.mkdir(parents=True,exist_ok=True)
    if args.fetch:
        for path,remote in [(TRACE,'circuits/us-2012.geojson'),(LICENSE,'LICENSE.md')]:
            if not path.exists(): path.write_bytes(fetch(f'https://raw.githubusercontent.com/bacinger/f1-circuits/{SHA}/{remote}'))
        if not RASTER.exists():
            response=json.loads(fetch(SERVICE+'/exportImage?'+urllib.parse.urlencode(PARAMS)))
            if 'href' not in response:raise RuntimeError(response)
            response['requestParameters']=PARAMS;REQUEST.write_text(json.dumps(response,indent=2)+'\n')
            RASTER.write_bytes(fetch(response['href']))
    if not all(p.exists() for p in [TRACE,LICENSE,RASTER,METADATA]):
        raise SystemExit('Missing pinned input. Restore distributed COTA sources; --fetch only acquires bounded missing inputs.')
    coords=json.loads(TRACE.read_text())['features'][0]['geometry']['coordinates']
    if coords[0]==coords[-1]:coords=coords[:-1]
    transform=Transformer.from_crs(4326,32614,always_xy=True)
    projected=np.array([transform.transform(*c)for c in coords]);closed=np.vstack([projected,projected[0]])
    distances=np.r_[0,np.cumsum(np.linalg.norm(np.diff(closed,axis=0),axis=1))]
    total=float(distances[-1]);count=math.ceil(total/12)
    locations=np.arange(count)*total/count
    road=np.array([[np.interp(s,distances,closed[:,axis])for axis in [0,1]]for s in locations])
    origin=[631500.,3334500.,150.]
    with rasterio.open(RASTER)as ds:
        terrain=ds.read(1)
        if ds.crs.to_epsg()!=32614 or abs(ds.transform.a-10)>1e-6 or abs(ds.transform.e+10)>1e-6:
            raise ValueError('Unexpected metric output frame')
        if not np.isfinite(terrain).all()or terrain.min()<100 or terrain.max()>250:
            raise ValueError('Missing/implausible numeric elevation')
        def at(e,n):
            c,r=(~ds.transform)*(e,n);c-=.5;r-=.5
            if c<0 or r<0 or c>=ds.width-1 or r>=ds.height-1:raise ValueError('Road outside acquired crop')
            i,j=int(c),int(r);u,v=c-i,r-j
            return float((1-v)*((1-u)*terrain[j,i]+u*terrain[j,i+1])+v*((1-u)*terrain[j+1,i]+u*terrain[j+1,i+1]))
        y=np.array([at(*p)for p in road])
        # Short symmetric 5-tap filter; preserves T1 climb, removes cell chatter.
        filtered=sum(np.roll(y,k)*w for k,w in [(-2,1),(-1,2),(0,3),(1,2),(2,1)])/9
        points=[[round(float(e-origin[0]),3),round(float(h-origin[2]),3),round(float(origin[1]-n),3)]for(e,n),h in zip(road,filtered)]
        field={'columns':ds.width,'rows':ds.height,'cellSize':10,
               'minX':ds.transform.c+5-origin[0],'minZ':origin[1]-(ds.transform.f-5),
               'heights':[round(float(h-origin[2]),3)for h in terrain.flat]}
    metadata_bytes=gzip.decompress(METADATA.read_bytes())
    source_features=json.loads(metadata_bytes)['features']
    lidar=next(f['attributes']for f in source_features if f['attributes']['OBJECTID']==114911)
    def anchor(lon,lat):
        e,n=transform.transform(lon,lat);return[round(e-origin[0],3),round(origin[1]-n,3)]
    anchors={key:anchor(*c)for key,c in {
      'start':coords[0], 'turn1':[-97.636846,30.13004], 'esses':[-97.6344,30.134523],
      'turn9':[-97.62908,30.136196], 'turn11':[-97.624629,30.139453],
      'turn12':[-97.636585,30.13736], 'stadium':[-97.637787,30.136474],
      'tower':[-97.63955,30.13444], 'turn19':[-97.64049,30.13529],
      'turn20':[-97.64336,30.13302]}.items()}
    t1=min(range(count),key=lambda i:math.hypot(points[i][0]-anchors['turn1'][0],points[i][2]-anchors['turn1'][1]))
    result={'revision':'cota-metric-usgs2017-v1','targetSeason':2026,
      'precision':'historical MIT trace / measured 2017 bare-earth terrain / estimated original landmarks',
      'coordinateSystem':{'horizontal':'EPSG:32614 (WGS 84 / UTM zone 14N)',
        'vertical':'NAVD88 orthometric metres (EPSG:5703)', 'origin':origin,'units':'metres',
        'axes':'[easting-E0, height-H0, N0-northing]',
        'sourceHorizontal':'USGS Texas 1m tile NAD83 / UTM zone 14N, service-reprojected to EPSG:32614',
        'traceTransform':transform.get_last_used_operation().description,
        'note':'Historic trace is not surveyed; datum conversion is performed by the public service; no ellipsoid-height substitution.'},
      'points':points,'terrain':field,'referenceAnchors':anchors,
      'stats':{'polylineLengthMetres':round(total,2),'officialLengthMetres':5513,
        'roadHeightRangeMetres':round(float(filtered.max()-filtered.min()),3),
        'roadFilterMaxChangeMetres':round(float(np.max(np.abs(filtered-y))),3),
        'firstTurnDistanceMetres':round(float(locations[t1]),2),
        'startToFirstTurnClimbMetres':round(float(filtered[t1]-filtered[0]),3)},
      'sources':{'centerline':{'provider':'Tomislav Bacinger','url':f'https://github.com/bacinger/f1-circuits/blob/{SHA}/circuits/us-2012.geojson',
        'commit':SHA,'date':'undated historical trace; file identifier 2012 is opening year',
        'licence':'MIT','licenceFile':'cota-centerline-LICENSE.txt','sha256':digest(TRACE),
        'modifications':'WGS84 lon/lat projected to UTM14N; original winding/start; uniform <=12m resampling; heights replaced with local numeric DEM; no length scaling'},
       'terrain':{'provider':'USGS National Geospatial Program','product':'USGS one meter x63y334 TX Central B1 2017',
        'url':SERVICE,'datasetUrl':lidar['URL'],'sourceMetadata':lidar,
        'licence':'US Government public domain','licenceUrl':'https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map',
        'attribution':'Map services and data available from U.S. Geological Survey, National Geospatial Program.',
        'surveyDates':'2017-01-28 to 2017-03-22','productPublicationDate':'2020-03-30',
        'serviceSnapshot':'2026-08-24 products; acquired 2026-10-02',
        'sourceResolutionMetres':1,'exportResolutionMetres':10,'boundsEPSG32614':BOUNDS,
        'request':PARAMS,'sha256':digest(RASTER),'sourceMetadataSha256':hashlib.sha256(metadata_bytes).hexdigest(),'sourceMetadataArchiveSha256':digest(METADATA),'nativeRasterInfoSha256':digest(DATA/'cota-usgs-raster-info.json'),
        'modifications':'Bounded numeric F32 crop, locked source raster114911, bilinear reprojection/resampling; terrain relative to H0=150m; road 5-tap smoothing',
        'warning':'2017 bare-earth terrain does not verify 2026 road surface or earthworks.'},
       'officialReference':{'url':'https://www.formula1.com/en/racing/2026/united-states','checked':'2026-10-02','lengthMetres':5513,'raceDate':'2026-10-25',
         'layoutVerifiedForTargetSeason':False,
         'previousMapUrl':'https://www.fia.com/system/files/decision-document/2025_united_states_grand_prix_-_event_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_quarantine_zone_map_red_zones_map.pdf'},
       'landmarks':{'architectReference':'https://www.mirorivera.com/observation-tower',
         'heightReference':'251ft total; 230ft deck per architect',
         'licence':'Original project code-native approximation; no third-party images/meshes distributed',
         'note':'Approximate anchor, footprint, tube count, stairs, pit facade, stands and canopy geometry; reference page reviewed without copying assets.'}},
      'limitations':['Target-season 2026 exact road-edge/kerb/barrier layout remains unverified before the Oct25 event',
        'Uniform 14m road width, runoff, pit lane and all scenery footprints are estimates',
        'USGS 1m source sampled at10m, display interpolation adds no survey detail',
        'No aerial imagery distributed; surfaces are original parametric approximations',
        'Start, finish and equal-third sectors are approximate; no race timing claim']}
    (DATA/'cota-2026.json').write_text(json.dumps(result,separators=(',',':'),ensure_ascii=False)+'\n')
    print(json.dumps(result['stats'],indent=2))
if __name__=='__main__':main()
