import geography from '../data/interlagos-2026.json';
import { interlagosDetail } from '../scenery/interlagos-detail.js';

export const circuit = {
  targetSeason: 2026,
  roadWidth: 12, // municipal operator's minimum of the published 12–15m range
  reconstruction: {
    label: 'Older metric trace · coarse elevation · estimated setting',
    layoutVerifiedForTargetSeason: false,
    terrain: 'Synthetic hills extending the inherited coarse DEM road profile',
  },
  credits: {
    label: 'Bacinger / MIT · Mapzen coarse profile · procedural setting',
    url: 'https://github.com/bacinger/f1-circuits',
    attributionUrl: './track-data-attribution.txt',
  },
  points: geography.points,
  geography,
  timingId: `${geography.revision}-width-v2`,
  kerbColors: ['#c7b64d', '#476f4b', '#eeeece'],
  terrainOptions: { refinement: 4, detailTileM: 4, tint: 0x69804b, rasterLabel: 'Interlagos synthetic hills' },
  detailScenery: interlagosDetail,
};
