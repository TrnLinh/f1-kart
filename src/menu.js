import { TRACKS } from "./track/layouts.js";
import { loadBest, formatTime } from "./timing.js";
import { createCarViewer } from "./carViewer.js";
import { seasonLabel, precisionLabel, escapeHtml } from "./track/metadata.js";

function polylineLength(points) {
  let len = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    len += Math.hypot(b[0] - a[0], b[2] - a[2]);
  }
  return len;
}

function drawMiniLayout(canvas, points, accent) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[2]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const scale = (Math.min(w, h) - 36) / Math.max(maxX - minX, maxZ - minZ);
  const ox = (w - (maxX - minX) * scale) / 2;
  const oz = (h - (maxZ - minZ) * scale) / 2;

  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach((p, i) => {
    const x = ox + (p[0] - minX) * scale;
    const y = oz + (p[2] - minZ) * scale;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = "rgba(247,244,236,0.92)";
  ctx.lineWidth = 5;
  ctx.stroke();
  // start dot
  const sx = ox + (points[0][0] - minX) * scale;
  const sy = oz + (points[0][2] - minZ) * scale;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(sx, sy, 5, 0, Math.PI * 2);
  ctx.fill();
}

export function createMenu(
  root,
  onSelect,
  { quality = "high", onQualityChange } = {}
) {
  const el = document.createElement("div");
  el.className = "menu";
  el.innerHTML = `
    <div class="menu-head">
      <div class="menu-kerb"></div>
      <h1>F1 KART</h1>
      <p class="menu-sub">TIME TRIAL · pick a circuit</p>
    </div>
    <div class="menu-body">
      <div class="menu-grid"></div>
      <aside class="menu-side">
        <div class="car-viewer"></div>
        <div class="car-viewer-label">SHOWCAR</div>
      </aside>
    </div>
    <div class="menu-footer">
      <div class="menu-quality">
        <span>GRAPHICS</span>
        <button data-q="high">HIGH</button>
        <button data-q="low">LOW</button>
      </div>
      <p class="menu-hint">↑ accelerate&nbsp;&nbsp;↓ brake&nbsp;&nbsp;← → steer&nbsp;&nbsp;R reset&nbsp;&nbsp;Esc pause</p>
    </div>
  `;
  const grid = el.querySelector(".menu-grid");

  for (const track of TRACKS) {
    const best = loadBest(track.timingId ?? track.id);
    const card = document.createElement("button");
    card.className = "track-card";
    card.title = precisionLabel(track);
    card.innerHTML = `
      <canvas width="240" height="170"></canvas>
      <div class="track-card-name">${track.flag} ${track.name}</div>
      <div class="track-card-meta">
        <span>${seasonLabel(track) ? `${seasonLabel(track)} · ` : ""}${(polylineLength(track.points) / 1000).toFixed(1)} km</span>
        <span class="track-card-best ${best != null ? "has" : ""}">${formatTime(best)}</span>
      </div>
      <div class="track-card-evidence">${escapeHtml(precisionLabel(track))}</div>
    `;
    const accentCss = `#${track.theme.accent.toString(16).padStart(6, "0")}`;
    card.style.setProperty("--card-accent", accentCss);
    drawMiniLayout(card.querySelector("canvas"), track.points, accentCss);
    card.addEventListener("click", () => onSelect(track));
    card.addEventListener("mouseenter", () =>
      viewer.setLivery({ body: track.theme.accent })
    );
    card.style.setProperty("--i", grid.children.length);
    grid.appendChild(card);
  }

  const qButtons = [...el.querySelectorAll(".menu-quality button")];
  const markQuality = (q) =>
    qButtons.forEach((b) => b.classList.toggle("active", b.dataset.q === q));
  markQuality(quality);
  for (const b of qButtons) {
    b.addEventListener("click", () => {
      markQuality(b.dataset.q);
      onQualityChange?.(b.dataset.q);
    });
  }

  const viewer = createCarViewer(el.querySelector(".car-viewer"));
  viewer.setLivery({ body: TRACKS[0].theme.accent });

  root.appendChild(el);
  return {
    dispose() {
      viewer.dispose();
      el.remove();
    },
  };
}
