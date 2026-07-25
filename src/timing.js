// Pure lap/sector timing. No three.js imports — unit tested in tests/timing.test.js.

export function formatTime(ms) {
  if (ms == null || !isFinite(ms)) return "--:--.---";
  const total = Math.max(0, Math.round(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${String(
    millis
  ).padStart(3, "0")}`;
}

// Sector boundaries at 1/3 and 2/3 of the lap. A wrap (dist jumping from the
// end of the lap back to the start) only counts as a lap if both sectors were
// crossed forward this lap — reversing over the line can never score.
export class LapTimer {
  constructor(lapLength) {
    this.lapLength = lapLength;
    this.currentMs = 0;
    this.lastLapMs = null;
    this.prevDist = 0;
    this.sectorDone = [false, false];
    this.sectorTimesMs = [null, null];
  }

  update(dist, dtMs) {
    this.currentMs += dtMs;
    const events = [];
    const L = this.lapLength;
    const prev = this.prevDist;

    // A genuine forward crossing moves a few meters per frame; a huge jump is
    // a reverse over the line or a spawn/reset and must not trip sectors.
    const plausibleStep = dist - prev >= 0 && dist - prev < 0.2 * L;
    for (let i = 0; i < 2; i++) {
      const boundary = ((i + 1) * L) / 3;
      if (
        plausibleStep &&
        !this.sectorDone[i] &&
        prev < boundary &&
        dist >= boundary
      ) {
        this.sectorDone[i] = true;
        this.sectorTimesMs[i] = this.currentMs;
        events.push({ type: "sector", index: i, time: this.currentMs });
      }
    }

    const wrappedForward = prev > 0.8 * L && dist < 0.2 * L;
    if (wrappedForward) {
      if (this.sectorDone[0] && this.sectorDone[1]) {
        this.lastLapMs = this.currentMs;
        events.push({ type: "lap", time: this.currentMs });
        this.currentMs = 0;
      }
      this.sectorDone = [false, false];
      this.sectorTimesMs = [null, null];
    }

    this.prevDist = dist;
    return events;
  }
}

const bestKey = (trackId) => `f1kart:best:${trackId}`;

export function loadBest(trackId, store = globalThis.localStorage) {
  const raw = store.getItem(bestKey(trackId));
  const ms = raw == null ? NaN : Number(raw);
  return isFinite(ms) ? ms : null;
}

export function saveBest(trackId, ms, store = globalThis.localStorage) {
  const existing = loadBest(trackId, store);
  if (existing == null || ms < existing) store.setItem(bestKey(trackId), ms);
}
