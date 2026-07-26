// src/settings.js
// Persisted graphics quality tier. Same injectable-store pattern as
// timing.js loadBest/saveBest so it unit-tests without a browser.
const KEY = "f1kart:quality";

export const QUALITIES = ["high", "low"];

export function loadQuality(store = globalThis.localStorage) {
  try {
    const raw = store.getItem(KEY);
    return QUALITIES.includes(raw) ? raw : "high";
  } catch {
    return "high";
  }
}

export function saveQuality(quality, store = globalThis.localStorage) {
  if (!QUALITIES.includes(quality)) return;
  try {
    store.setItem(KEY, quality);
  } catch {
    // storage unavailable (private mode etc.) — quality just won't persist
  }
}
