import QATAR from "../data/qatar-2026.json";
import { qatarDetail } from "../scenery/qatar-detail.js";

export const circuit = {
  id: "qatar", name: "Lusail", country: "Qatar", flag: "🇶🇦",
  roadWidth: 12, boundary: 35,
  theme: {
    name: "desert", sky: 0x111b2b, skyTop: 0x050916, skyHorizon: 0x34435c,
    grass: 0xb5a078, wall: 0xe5e5df, accent: 0x8d183d,
    fog: 0x344154, fogDensity: 0.00047,
    light: { hemiSky: 0xd3e6ff, hemiGround: 0x806e55, hemiIntensity: 1.2,
      sunColor: 0xf0f6ff, sunIntensity: 1.55 },
  },
  targetSeason: 2026, reconstruction: QATAR.reconstruction,
  credits: { label: "Bacinger · MIT · estimated terrain", url: "https://github.com/bacinger/f1-circuits",
    attributionUrl: "./track-data-attribution.txt" },
  points: QATAR.points, geography: QATAR, timingId: QATAR.revision,
  detailScenery: qatarDetail, surfaceDetail: true, kerbColors: ["#ae1e35", "#eee9d7"],
  terrainOptions: { refinement: 1, tint: 0xb5a078, name: "Lusail — flat estimated desert surface", detailTileSize: 4 },
};

export default circuit;
