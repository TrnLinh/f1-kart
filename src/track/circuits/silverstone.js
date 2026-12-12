import geography from '../data/silverstone-2026.json';
import { silverstoneDetail } from '../scenery/silverstone-detail.js';

export const circuit = {
  targetSeason: 2026,
  roadWidth: 15, // operator's published average; local widths still estimated
  kerbColors: ['#25262c', '#efece3'],
  points: geography.points,
  geography,
  timingId: `${geography.revision}-width-v2`,
  surfaceDetail: true,
  terrainOptions: { refinement: 2, tint: 0x71815b },
  reconstruction: {
    label: 'Metric trace · 2019 LiDAR · estimated landmarks',
    measured: 'EA bare-earth terrain; local flight January–March 2019',
    traced: 'Undated MIT centreline projected to metres',
    estimated: 'Wing, stands, pit apron, runoff and vegetation',
    targetLayoutVerified: false,
  },
  credits: {
    label: 'EA / OGL 3 · centreline / MIT',
    url: geography.sources.terrain.datasetUrl,
    attributionUrl: './track-data-attribution.txt',
  },
  detailScenery: silverstoneDetail,
};
