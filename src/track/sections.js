// Keep the independently redistributable historical profiles replaceable.
// A failed download still leaves all tracks drivable at their nominal widths.
export async function loadCrossSections(tracks) {
  let profiles = {};
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}race/widths/profiles.json`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    profiles = await response.json();
  } catch (err) {
    console.warn("Using nominal circuit widths", err);
  }
  for (const track of tracks) {
    const profile = profiles?.[track.id];
    if (Array.isArray(profile) && profile.length > 1 &&
        profile.every(cm => Number.isFinite(cm) && cm >= 800 && cm <= 2200)) {
      track.widthCm = profile;
    }
    if (track.id !== "monaco") {
      track.timingId = `${track.timingId}-${track.widthCm ? "profile" : "nominal"}-verges-v1`;
    }
  }
}

export function roadHalfWidth(layout, fraction) {
  const widths = layout.widthCm;
  if (!widths) return layout.roadWidth / 2;
  const station = fraction * widths.length;
  const i = Math.floor(station);
  const a = widths[i % widths.length], b = widths[(i+1) % widths.length];
  return (a + (b - a) * (station - i)) / 200;
}

export function wallDistance(sample, side) {
  return (side < 0 ? sample.leftBound : sample.rightBound) ?? sample.bound;
}

export function vergeType(sample, side) {
  return side < 0 ? sample.leftSurface : sample.rightSurface;
}

export const KERB_WIDTH = 1.4;

export function drivingSurface(at) {
  const d = Math.abs(at.lateral);
  if (d <= at.halfWidth) return "road";
  if (d <= at.halfWidth + KERB_WIDTH) return "kerb";
  return at.verge ?? "grass";
}
