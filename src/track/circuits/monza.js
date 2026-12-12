import geography from '../data/monza-2026.json';
import { monzaDetail } from '../scenery/monza-detail.js';

export const circuit = {
  targetSeason: 2026,
  points: geography.points,
  geography,
  timingId: geography.revision,
  surfaceDetail: true,
  terrainOptions: { tint: 0x76864a },
  reconstruction: {
    label: 'Metric trace · coarse elevation · estimated park scenery',
    precision: 'Unsurveyed MIT centerline; inherited global DEM profile; synthetic surrounding ground',
    sourceSeason: null,
  },
  credits: {
    label: 'Trace: bacinger / MIT · elevations: Mapzen (coarse)',
    url: 'https://github.com/bacinger/f1-circuits',
    attributionUrl: './track-data-attribution.txt',
  },
  kerbColors: ['#c73328', '#eeeae0'],
  detailScenery: monzaDetail,
};
