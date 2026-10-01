// These labels distinguish a target season from the age/precision of its sources.
export function seasonLabel(layout) {
  const season = layout.targetSeason ?? layout.geography?.targetSeason;
  return season == null ? "" : String(season);
}

export function precisionLabel(layout) {
  return layout.reconstruction?.label ?? (layout.geography ? "Geographic pilot" : "Procedural circuit");
}

export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

export function creditMarkup(layout) {
  const credit = layout.credits;
  if (!credit) return "";
  const label = escapeHtml(credit.label);
  const source = credit.url ? `<a href="${escapeHtml(credit.url)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
  const notices = credit.attributionUrl ? ` · <a href="${escapeHtml(credit.attributionUrl)}" target="_blank" rel="noopener noreferrer">Sources</a>` : "";
  return `<div class="hud-credit">${source}${notices}</div>`;
}
