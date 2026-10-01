import geography from '../data/cota-2026.json';
import { cotaDetail } from '../scenery/cota-detail.js';

export const circuit = {
  id: 'cota', name: 'Circuit of the Americas', country: 'United States', flag: '🇺🇸',
  roadWidth: 14, boundary: 10,
  theme: { name: 'countryside', sky: 0xa8cce5, grass: 0x88916a,
    wall: 0xe5e2d9, accent: 0xb92332, fog: 0xd5dfde, fogDensity: 0.00085 },
  targetSeason: 2026, points: geography.points, geography,
  timingId: geography.revision, surfaceDetail: true, kerbColors: [0xbd2734, 0xf1eee7],
  terrainOptions: { refinement: 2, tint: 0x88916a, detailTileSize: 4,
    name: 'COTA — measured 2017 USGS terrain, 10m crop / 5m display' },
  reconstruction: {
    label: 'Metric trace · 2017 LiDAR · estimated landmarks',
    layoutVerifiedForTargetSeason: false, targetLayoutVerified: false,
    measured: 'USGS TX Central 2017 1m bare-earth source, exported at 10m; NAVD88',
    traced: 'Undated MIT historical centreline projected to UTM14N without scaling',
    estimated: 'Tower/plaza, pit facade, stands, road width, runoff and vegetation',
  },
  credits: { label: 'USGS / public domain · centreline / MIT',
    url: geography.sources.terrain.licenceUrl, attributionUrl: './track-data-attribution.txt' },
  detailScenery: cotaDetail,
};
