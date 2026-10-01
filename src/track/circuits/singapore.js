import data from '../data/singapore-2026.json';
import { singaporeDetail } from '../scenery/singapore-detail.js';

export const circuit = {
  targetSeason: 2026,
  reconstruction: data.reconstruction,
  credits: {
    label: 'Bacinger / MIT · Mapzen coarse estimates',
    url: 'https://github.com/bacinger/f1-circuits',
    attributionUrl: './track-data-attribution.txt',
  },
  points: data.points,
  geography: data,
  timingId: 'singapore-metric-2026-v1',
  detailScenery: singaporeDetail,
  surfaceDetail: true,
  kerbColors: ['#e54d45', '#e7e8e2'],
  terrainOptions: { displayCellSize: 4, tint: 0x303843, name: 'Singapore — synthetic urban ground', detailTileSize: 4, bumpScale: 0.022 },
  theme: {
    name: 'nightcity', sky: 0x080e1d, skyTop: 0x02040b, skyHorizon: 0x18253c,
    fog: 0x111c30, fogDensity: 0.00075, grass: 0x303843,
    wall: 0xc0c8d0, accent: 0xe33f8f,
    light: { hemiSky: 0xbbcdeb, hemiGround: 0x252833, hemiIntensity: 0.85,
      sunColor: 0xd3e2ff, sunIntensity: 1.35 },
  },
};
