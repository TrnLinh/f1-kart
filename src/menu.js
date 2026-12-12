import { TRACKS } from "./track/layouts.js";
import { circuitCurve } from "./track/builder.js";
import { loadBest, formatTime } from "./timing.js";
import { createTrackViewer } from "./trackViewer.js";
import { seasonLabel, precisionLabel, creditMarkup } from "./track/metadata.js";
import { skyFor } from "./render/sky.js";

const PAINT = [
  ["Corsa", "#ed2416", "studio"],
  ["Azure", "#216ff4", "studio-azure"],
  ["Jade", "#0dd6aa", "studio-jade"],
  ["Solar", "#ffb91e", "studio-sun"],
  ["Ice", "#eceff6", "studio-ice"],
];
const TURNS = { monza:11, monaco:19, silverstone:18, suzuka:18, spa:19,
  singapore:19, bahrain:15, interlagos:15, qatar:16, cota:20, jeddah:27 };
const CONDITIONS = { clear:"Sunny", cloud:"Partly cloudy", dusk:"Dusk", night:"Night" };
const pad = i => String(i).padStart(2, "0");
const asset = file => `${import.meta.env.BASE_URL}race/${file}.webp`;
let paintIndex = 0;
let selected = TRACKS[0];

const distances = new Map();
function distanceKm(track) {
  if (!distances.has(track)) distances.set(track, (circuitCurve(track).getLength()/1000).toFixed(2));
  return distances.get(track);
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
  const scale = Math.min((w - 32) / (maxX - minX), (h - 24) / (maxZ - minZ));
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
  ctx.lineWidth = 6;
  ctx.stroke();
  // start dot
  const sx = ox + (points[0][0] - minX) * scale;
  const sy = oz + (points[0][2] - minZ) * scale;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(sx, sy, 8, 0, Math.PI * 2);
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
    <header class="menu-head">
      <div class="brand">
        <svg viewBox="0 0 64 32" aria-hidden="true"><path fill="currentColor" d="M0 30 19 3h12L12 30zm18 0L37 3h27l-7 10H42l-3 4h15l-6 8H33l-3 5z"/></svg>
        F1 KART
      </div>
      <span class="mode">Time trial</span>
      <div class="menu-quality">
        <svg class="icon" viewBox="0 0 24 24"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/></svg>
        <span>Graphics</span>
        <div class="quality-switch"><button data-q="high">High</button><button data-q="low">Low</button></div>
      </div>
    </header>
    <main class="menu-body">
      <section class="menu-side">
        <div class="hero-heading">
          <div class="venue"><span class="track-country"></span><i></i><span class="track-conditions"></span></div>
          <h1 class="track-viewer-name"></h1>
        </div>
        <button class="map-switch" aria-label="Circuit map" aria-pressed="false">
          <svg class="icon" viewBox="0 0 24 24"><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15"/></svg>
          <span>Circuit map</span>
        </button>
        <div class="showroom">
          <img class="studio" alt="Veloce 26 single-seater" fetchpriority="high">
          <div class="track-viewer" role="img" aria-label="Circuit overview"></div>
        </div>
        <div class="paint-panel">
          <span class="model"><em>26</em> Veloce</span>
          <div class="swatches" role="group" aria-label="Car paint"></div>
        </div>
        <div class="track-evidence"></div>
        <div class="launch">
          <div class="metrics">
            <div><span>Length</span><strong class="distance"></strong></div>
            <div><span>Turns</span><strong class="turns"></strong></div>
            <div><span>Best lap</span><strong class="record"></strong></div>
          </div>
          <button class="start-session">Start session
            <svg class="icon" viewBox="0 0 24 24"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>
          </button>
        </div>
      </section>
      <section class="selector" aria-label="Select circuit">
        <div class="selector-title"><h2>Circuits</h2><span><b></b> / ${TRACKS.length}</span></div>
        <div class="menu-grid"></div>
      </section>
    </main>
    <footer class="menu-footer">
      <div><kbd>↑</kbd><kbd>↓</kbd> Accelerate / brake</div>
      <div><kbd>←</kbd><kbd>→</kbd> Steer</div>
      <div><kbd>C</kbd> Camera</div><div><kbd>R</kbd> Reset</div><div><kbd>Esc</kbd> Pause</div>
      <a href="./race/credits.txt" target="_blank" rel="noopener">Asset credits</a>
    </footer>
  `;
  const grid = el.querySelector(".menu-grid");
  root.appendChild(el);
  const get = selector => el.querySelector(selector);
  const map = get(".map-switch");
  let viewer;
  const start = () => onSelect(selected, PAINT[paintIndex][1]);
  get(".start-session").addEventListener("click", start);
  map.addEventListener("click", () => {
    const active = el.classList.toggle("map-mode");
    map.setAttribute("aria-pressed", String(active));
    map.querySelector("span").textContent = active ? "Show car" : "Circuit map";
    if (active) {
      viewer ??= createTrackViewer(get(".track-viewer"));
      viewer.setTrack(selected);
    }
  });
  const swatches = get(".swatches");
  function paint(index) {
    paintIndex = index;
    get(".studio").src = asset(PAINT[index][2]);
    [...swatches.children].forEach((b, i) => b.setAttribute("aria-pressed", String(index === i)));
  }
  PAINT.forEach(([name, color], i) => {
    const b = document.createElement("button");
    b.style.setProperty("--paint", color);
    b.setAttribute("aria-label", name);
    b.title = name;
    b.addEventListener("click", () => paint(i));
    swatches.appendChild(b);
  });
  paint(paintIndex);
  const previewTrack = track => {
    selected = track;
    if (el.classList.contains("map-mode")) viewer.setTrack(track);
    get(".track-viewer").setAttribute("aria-label", `${track.name} circuit and surroundings`);
    get(".track-country").textContent = `${track.country}  ${seasonLabel(track)}`;
    get(".track-conditions").textContent = CONDITIONS[skyFor(track.id)];
    get(".track-viewer-name").textContent = track.name;
    get(".track-viewer-name").classList.toggle("long", track.name.length > 12);
    get(".distance").innerHTML = `${distanceKm(track)} <small>km</small>`;
    get(".turns").textContent = TURNS[track.id];
    get(".record").textContent = formatTime(loadBest(track.timingId ?? track.id));
    get(".selector-title b").textContent = pad(TRACKS.indexOf(track) + 1);
    get(".track-evidence").innerHTML = creditMarkup(track);
    get(".track-evidence").prepend(precisionLabel(track));
    for (const card of grid.children) {
      const active = card.dataset.track === track.id;
      card.classList.toggle("previewing", active);
      card.setAttribute("aria-current", String(active));
    }
  };

  for (const track of TRACKS) {
    const card = document.createElement("button");
    card.className = "track-card";
    card.dataset.track = track.id;
    card.title = `Start at ${track.name} · ${precisionLabel(track)}`;
    card.innerHTML = `
      <span class="flag">${track.flag}</span>
      <span class="track-card-name">${track.name}</span>
      <canvas width="216" height="136"></canvas>
    `;
    drawMiniLayout(card.querySelector("canvas"), track.points, "#ff3d35");
    card.addEventListener("click", event => {
      previewTrack(track);
      if (event.pointerType !== "touch") start();
    });
    card.addEventListener("pointermove", e => {
      if (e.pointerType === "mouse" && selected !== track) previewTrack(track);
    });
    card.addEventListener("focus", () => previewTrack(track));
    grid.appendChild(card);
  }

  const qButtons = [...el.querySelectorAll(".menu-quality button")];
  const markQuality = q => qButtons.forEach(b => {
    b.classList.toggle("active", b.dataset.q === q);
    b.setAttribute("aria-pressed", String(b.dataset.q === q));
  });
  markQuality(quality);
  for (const b of qButtons) {
    b.addEventListener("click", () => {
      markQuality(b.dataset.q);
      onQualityChange?.(b.dataset.q);
    });
  }

  function navigate(e) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) {
      e.preventDefault();
      grid.children[(TRACKS.indexOf(selected) + step + TRACKS.length) % TRACKS.length].focus();
    } else if (e.key === "Enter" && e.target === document.body) start();
  }
  window.addEventListener("keydown", navigate);
  previewTrack(selected);
  get(".previewing").scrollIntoView({ block: "nearest" });
  return {
    dispose() {
      window.removeEventListener("keydown", navigate);
      viewer?.dispose();
      el.remove();
    },
  };
}
