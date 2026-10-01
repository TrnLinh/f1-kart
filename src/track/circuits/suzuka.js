import data from '../data/suzuka-2026.json';
import { suzukaDetail } from '../scenery/suzuka-detail.js';
export const circuit = {
  targetSeason: 2026,
  theme: { name: 'funfair', sky: 0x93c9ef, grass: 0x68804b, wall: 0xf4f1ea, accent: 0xe0402e, fog: 0xc2ddef },
  reconstruction: { label: 'Historic metric trace · GSI terrain · estimated bridge and landmarks', layoutVerifiedForTargetSeason: false, sourceDate: 'Terrain acquisition dates and individual tile datum epochs unresolved' },
  credits: { label: 'GSI · PDL 1.0 / centreline MIT', url: 'https://www.gsi.go.jp/ENGLISH/page_e30286.html', attributionUrl: './track-data-attribution.txt' },
  detailScenery: suzukaDetail,
  points: data.points,
  geography: data,
  timingId: data.revision,
  lift: data.lift,
  kerbColors: ['#c6322e', '#e8e9e3'],
  surfaceDetail: true,
  terrainOptions: { refinement: 2, name: 'Suzuka — GSI 10m resample, estimated road joins', tint: 0x5b7545, detailTileSize: 4 },
};
