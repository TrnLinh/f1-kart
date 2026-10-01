// Offline Bahrain bake. Run from repository root: node scripts/bake-bahrain.mjs
// No fetches; checks the precise inherited elevation query locations first.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { medianFilter3, smoothCircular } from '../src/track/profile.js';

const hash = data => createHash('sha256').update(data).digest('hex');
const sourceBytes = readFileSync('scratch/bh-2002.geojson');
const cacheBytes = readFileSync('scratch/elev-bahrain.json');
const source = JSON.parse(sourceBytes);
const coords = source.features[0].geometry.coordinates.slice(0, -1);
const cache = JSON.parse(cacheBytes);
const length = pts => pts.reduce((total, p, i) => {
  const b = pts[(i + 1) % pts.length];
  return total + Math.hypot(b[0] - p[0], b[1] - p[1]);
}, 0);
function resample(pts, count) {
  const total = length(pts), step = total / count, out = [];
  let acc = 0, target = 0;
  for (let i = 0; out.length < count; i++) {
    const a = pts[i % pts.length], b = pts[(i + 1) % pts.length];
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acc + seg >= target && out.length < count) {
      const t = (target - acc) / seg;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      target += step;
    }
    acc += seg;
  }
  return out;
}

// Forward transverse Mercator (WGS84 ellipsoid, UTM zone 39N).
// Standard six-order UTM expansion; error negligible at 0.49° from central meridian.
export function utm39(lon, lat) {
  const a = 6378137, e2 = 0.0066943799901413165, k = 0.9996;
  const phi = lat * Math.PI / 180, lambda = (lon - 51) * Math.PI / 180;
  const ep = e2 / (1 - e2), t = Math.tan(phi) ** 2;
  const c = ep * Math.cos(phi) ** 2, A = Math.cos(phi) * lambda;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi
    - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * phi)
    + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * phi)
    - 35 * e2 ** 3 / 3072 * Math.sin(6 * phi));
  return [500000 + k * N * (A + (1 - t + c) * A ** 3 / 6
    + (5 - 18 * t + t ** 2 + 72 * c - 58 * ep) * A ** 5 / 120),
  k * (M + N * Math.tan(phi) * (A ** 2 / 2 + (5 - t + 9 * c + 4 * c ** 2) * A ** 4 / 24
    + (61 - 58 * t + t ** 2 + 600 * c - 330 * ep) * A ** 6 / 720))];
}

// Reproduce the legacy generator exactly, including its projection/3200m scale.
const lat0 = coords.reduce((s, p) => s + p[1], 0) / coords.length;
const lon0 = coords.reduce((s, p) => s + p[0], 0) / coords.length;
const kx = 111320 * Math.cos(lat0 * Math.PI / 180), kz = 110540;
const legacy = coords.map(([lon, lat]) => [(lon - lon0) * kx, -(lat - lat0) * kz]);
const legacyScale = 3200 / length(legacy);
const scaled = legacy.map(([x, z]) => [x * legacyScale, z * legacyScale]);
const locations = resample(scaled, Math.round(length(scaled) / 25)).map(([x, z]) =>
  [lat0 - z / legacyScale / kz, lon0 + x / legacyScale / kx]);
const key = hash(locations.map(([lat, lon]) => `${lat.toFixed(6)},${lon.toFixed(6)};`).join('')).slice(0, 16);
if (cache.key !== key || cache.values.length !== locations.length || !cache.values.every(Number.isFinite))
  throw new Error('Inherited Bahrain elevation cache does not match its exact query locations');
const profile = smoothCircular(medianFilter3(cache.values), 5);
const origin = utm39(...coords[0]);
const projected = coords.map(p => { const [e, n] = utm39(...p); return [e - origin[0], origin[1] - n]; });
const control = resample(projected, Math.round(length(projected) / 8));
// Keep the coarse large-scale profile, not short per-point elevation steps.
const verticalOrigin = Math.min(...profile);
const points = control.map(([x, z], i) => {
  const f = i / control.length * profile.length, j = Math.floor(f), t = f - j;
  const h = profile[j] * (1 - t) + profile[(j + 1) % profile.length] * t;
  return [Number(x.toFixed(3)), Number((h - verticalOrigin).toFixed(3)), Number(z.toFixed(3))];
});
const out = {
  revision: 'bahrain-2026-metric-v1', targetSeason: 2026,
  points, coordinates: { horizontalCrs: 'EPSG:32639', units: 'metres',
    originEasting: origin[0], originNorthing: origin[1], originHeight: verticalOrigin,
    axes: '[easting-E0,height-H0,N0-northing]', verticalDatum: 'Unknown inherited Mapzen cache datum; relative visual heights only' },
  referenceLength: 5412, polylineLength: Number(length(projected).toFixed(3)),
  sources: [
    { name: 'bacinger/f1-circuits Bahrain trace', url: 'https://github.com/bacinger/f1-circuits/blob/master/circuits/bh-2002.geojson',
      licence: 'MIT', sha256: hash(sourceBytes), surveyDate: null, fetched: 'inherited repository file; date unknown',
      sourceCrs: 'WGS84 longitude/latitude (GeoJSON)', resolution: 'Unsurveyed centerline trace; 2026 geometry not field verified' },
    { name: 'Inherited OpenTopoData Mapzen elevation cache', url: 'https://api.opentopodata.org/v1/mapzen',
      sha256: hash(cacheBytes), locationKey: key, acquired: null, verticalDatum: null,
      licence: 'Mapzen terrain tiles attribution; component provenance not retained in inherited cache',
      resolution: 'Nominal 1 arc-second (~30m), sometimes interpolated from coarser sources; exact component/date unknown at Bahrain',
      attributionUrl: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
      sourceCrs: 'WGS84 geographic API query positions; source component CRS not retained',
      transformation: 'Exact location fingerprint checked; median-3 plus circular-5; periodic interpolation by lap fraction; no arcade vertical scaling' },
  ],
  layoutVerifiedForTargetSeason: false,
  eventStatus: { checked: '2026-10-02', description: 'Sakhir April 2026 event did not take place; Bahrain GP in Malaysia 2026 is at Sepang. This model retains historical Sakhir GP circuit.',
    sourceUrl: 'https://www.formula1.com/en/racing/2026/bahrain',
    historicalReferenceUrl: 'https://www.formula1.com/en/information/bahrain-international-circuit.2CaIdaOTCgQ3Yfnb37NmSS' },
  terrainStatus: 'No licensed numeric local DTM acquired. Surrounding ground is synthetic road-derived terrain.',
  imageryStatus: 'No imagery redistributed; scenery is authored procedural geometry.',
  assumptions: ['8m centerline resampling; no uniform length correction', '13m constant road width',
    'Sakhir Tower, pits, grandstands, desert and lighting dimensions/placement are authored estimates',
    'Historical Sakhir GP layout: 2026 Bahrain GP relocated to Sepang; target is model revision season, not verified 2026 Sakhir race geometry'],
};
writeFileSync('src/track/data/bahrain-2026.json', `${JSON.stringify(out)}\n`);
console.log(`Bahrain: ${points.length} points, ${out.polylineLength}m trace, ${Math.max(...points.map(p => p[1])).toFixed(2)}m coarse elevation range; cache fingerprint ${key}`);
