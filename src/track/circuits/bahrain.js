import geography from '../data/bahrain-2026.json';
import { bahrainDetail } from '../scenery/bahrain-detail.js';

export const circuit = {
  targetSeason: 2026,
  roadWidth: 14, // GP minimum in the promoter's 2020 official 14–22m range
  points: geography.points,
  geography,
  timingId: `${geography.revision}-width-v2`,
  surfaceDetail: true,
  reconstruction: {
    label: 'Historical Sakhir GP · metric trace · estimated desert scenery',
    layoutVerifiedForTargetSeason: false,
    precision: 'Unsurveyed historical MIT centerline; inherited coarse DEM profile; synthetic surrounding ground',
    sourceSeason: null,
    eventStatus: geography.eventStatus.description,
  },
  credits: {
    label: 'Trace: bacinger / MIT · coarse heights: Mapzen',
    url: 'https://github.com/bacinger/f1-circuits',
    attributionUrl: './track-data-attribution.txt',
  },
  detailScenery: bahrainDetail,
  kerbColors: ['#bf312e', '#ece9dd'],
  // Narrower display cells keep the synthetic ground under the widened road.
  terrainOptions: { displayCellSize: 4, tint: 0xc1a77a,
    name: 'Bahrain — synthetic desert, road-derived coarse profile', detailTileSize: 4, bumpScale: 0.035 },
  theme: {
    name: 'desert', sky: 0x5d657f, grass: 0xc1a77a, wall: 0xe0dccb,
    accent: 0xb9272e, fog: 0x998c91, fogDensity: 0.00072,
    light: { hemiSky: 0xe1e7f3, hemiGround: 0x8c785f, hemiIntensity: 1.25,
      sunColor: 0xffd7b0, sunIntensity: 1.6 },
  },
};
