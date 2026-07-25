// Track metadata. Centerline points come from real circuit data — see
// scripts/generate-layouts.mjs. roadWidth is the full asphalt width;
// boundary is grass width beyond the kerb before the wall (Monaco is
// armco-tight like the real street circuit).
import { POINTS, LIFTS } from "./layoutPoints.js";

export const TRACKS = [
  {
    id: "monza",
    name: "Monza",
    country: "Italy",
    flag: "🇮🇹",
    roadWidth: 12,
    boundary: 10,
    theme: {
      name: "parkland",
      sky: 0x8ecdf5,
      grass: 0x4c9e4a,
      wall: 0xf2efe6,
      accent: 0xe5322e,
      fog: 0xbfe0f5,
    },
    points: POINTS.monza,
  },
  {
    id: "monaco",
    name: "Monaco",
    country: "Monaco",
    flag: "🇲🇨",
    roadWidth: 9,
    boundary: 2.5,
    theme: {
      name: "riviera",
      sky: 0x9fd8f0,
      grass: 0x8a9098, // concrete streets, not grass
      wall: 0xb8bec6,
      accent: 0xe03131,
      fog: 0xc9e6f2,
    },
    points: POINTS.monaco,
  },
  {
    id: "silverstone",
    name: "Silverstone",
    country: "United Kingdom",
    flag: "🇬🇧",
    roadWidth: 13,
    boundary: 9,
    theme: {
      name: "countryside",
      sky: 0xa5cdea,
      grass: 0x5aa851,
      wall: 0xeef0f2,
      accent: 0x2456c4,
      fog: 0xc4dcec,
    },
    points: POINTS.silverstone,
  },
  {
    id: "suzuka",
    name: "Suzuka",
    country: "Japan",
    flag: "🇯🇵",
    roadWidth: 11,
    boundary: 8,
    theme: {
      name: "funfair",
      sky: 0x93c9ef,
      grass: 0x55a06b,
      wall: 0xf4f1ea,
      accent: 0xe0402e,
      fog: 0xc2ddef,
    },
    points: POINTS.suzuka,
    lift: LIFTS.suzuka,
  },
];

export const trackById = (id) => TRACKS.find((t) => t.id === id);
