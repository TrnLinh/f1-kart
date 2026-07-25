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
  {
    id: "spa",
    name: "Spa-Francorchamps",
    country: "Belgium",
    flag: "🇧🇪",
    roadWidth: 12,
    boundary: 9,
    theme: {
      name: "ardennes",
      sky: 0x9fb4c4,
      grass: 0x3f7d3c,
      wall: 0xe8e6df,
      accent: 0xdd8c1c,
      fog: 0xb4c3cf,
    },
    points: POINTS.spa,
  },
  {
    id: "singapore",
    name: "Singapore",
    country: "Singapore",
    flag: "🇸🇬",
    roadWidth: 9,
    boundary: 3,
    theme: {
      name: "nightcity",
      sky: 0x0a1122,
      grass: 0x23262e, // night streets, not grass
      wall: 0xbfc6cf,
      accent: 0xe33f8f,
      fog: 0x121a2e,
      light: {
        hemiSky: 0x8fa3cc,
        hemiGround: 0x11141c,
        hemiIntensity: 0.42,
        sunColor: 0xbcd0ff,
        sunIntensity: 0.75,
      },
    },
    points: POINTS.singapore,
  },
  {
    id: "bahrain",
    name: "Bahrain",
    country: "Bahrain",
    flag: "🇧🇭",
    roadWidth: 13,
    boundary: 12,
    theme: {
      name: "desert",
      sky: 0xcfe0ea,
      grass: 0xd9c188, // sand, not grass
      wall: 0xf5f2e8,
      accent: 0xc02a2a,
      fog: 0xe6d3a8,
    },
    points: POINTS.bahrain,
  },
  {
    id: "interlagos",
    name: "Interlagos",
    country: "Brazil",
    flag: "🇧🇷",
    roadWidth: 11,
    boundary: 7,
    theme: {
      name: "hillside",
      sky: 0x8fd0f0,
      grass: 0x4fae4a,
      wall: 0xf0eee6,
      accent: 0xf0b91d,
      fog: 0xc6e4f2,
    },
    points: POINTS.interlagos,
  },
];

export const trackById = (id) => TRACKS.find((t) => t.id === id);
