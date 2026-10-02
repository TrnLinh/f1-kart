import baseGeography from '../data/monaco-2026.json';
import marine from '../data/monaco-ocean-2026-v2.json';
const geography={...baseGeography,terrain:marine.terrain,harbour:{...marine.harbour,waterY:marine.waterY},ocean:marine};
import { monacoDetail } from '../scenery/monaco-detail.js';
import { resolveMonacoStreets, fitMonacoTunnelCamera } from '../scenery/monaco-tunnel.js';
import { monacoTerraceHeight, monacoApronGround } from '../scenery/monaco-ground.js';

// Width, boundaries, timing sectors and all city geometry remain estimates.
export const circuit = {
  targetSeason: 2026,
  roadWidth: 8, // uniform street width estimate; not surveyed road edges
  boundary: 1.4, // estimated Armco boundary, directly beyond the full kerb
  reconstruction: geography.reconstruction,
  points: geography.points,
  geography,
  timingId: geography.revision,
  detailScenery: monacoDetail,
  runoffZones: samples => resolveMonacoStreets(samples).runoffZones,
  fitCamera: (camera, samples, scenery, look) => fitMonacoTunnelCamera(camera, samples, scenery.monacoTunnel, look),
  surfaceDetail: true,
  credits: { label: 'MIT trace · coarse Mapzen heights · estimated city',
    url: 'https://github.com/bacinger/f1-circuits', attributionUrl: './track-data-attribution.txt' },
  kerbColors: ['#c53930', '#eee9db'],
  terrainOptions: { refinement: 4, tint: 0xb5aa98, transformHeight: monacoTerraceHeight, fitHeight: monacoApronGround,
    name: 'Monaco — synthetic urban ground, estimated harbour', detailTileSize: 4, bumpScale: 0.025 },
};
