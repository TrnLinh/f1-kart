import { formatTime } from "./timing.js";

// DOM heads-up display: speed/gear, lap times, sector toasts, start lights,
// lap banner, and a live minimap.
export class Hud {
  constructor(root, layout, samples) {
    this.root = root;
    this.el = document.createElement("div");
    this.el.className = "hud";
    this.el.innerHTML = `
      <div class="hud-track">${layout.flag} <span>${layout.name}${layout.geography ? " · 2026" : ""}</span></div>
      ${layout.geography ? '<div class="hud-credit">Terrain &amp; imagery adapted from <a href="https://geoportail.wallonie.be/catalogue/0757bc5d-d918-47f4-8e70-8600c9286be5.html" target="_blank" rel="noopener noreferrer">SPW</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a> · <a href="./track-data-attribution.txt" target="_blank" rel="noopener noreferrer">Sources</a></div>' : ""}
      <canvas class="hud-map" width="200" height="200"></canvas>
      <div class="hud-speed">
        <div class="hud-kmh">0</div>
        <div class="hud-kmh-label">km/h</div>
        <div class="hud-gear">N</div>
      </div>
      <div class="hud-times">
        <div class="hud-time-row hud-current">0:00.000</div>
        <div class="hud-time-row"><span>LAST</span><b class="hud-last">--:--.---</b></div>
        <div class="hud-time-row"><span>BEST</span><b class="hud-best">--:--.---</b></div>
      </div>
      <div class="hud-toast"></div>
      <div class="hud-banner"></div>
      <div class="hud-lights">
        ${'<div class="light"></div>'.repeat(5)}
      </div>
      <div class="hud-hint">↑ accelerate&nbsp;&nbsp;↓ brake&nbsp;&nbsp;←→ steer&nbsp;&nbsp;R reset&nbsp;&nbsp;Esc pause</div>
    `;
    root.appendChild(this.el);

    this.kmh = this.el.querySelector(".hud-kmh");
    this.gear = this.el.querySelector(".hud-gear");
    this.current = this.el.querySelector(".hud-current");
    this.last = this.el.querySelector(".hud-last");
    this.best = this.el.querySelector(".hud-best");
    this.toast = this.el.querySelector(".hud-toast");
    this.banner = this.el.querySelector(".hud-banner");
    this.lights = [...this.el.querySelectorAll(".light")];
    this.map = this.el.querySelector(".hud-map");

    // Precompute minimap transform + backdrop path
    const xs = samples.map((s) => s.pos.x);
    const zs = samples.map((s) => s.pos.z);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const scale = 176 / Math.max(maxX - minX, maxZ - minZ);
    const ox = (200 - (maxX - minX) * scale) / 2;
    const oz = (200 - (maxZ - minZ) * scale) / 2;
    this.mapPt = (x, z) => [ox + (x - minX) * scale, oz + (z - minZ) * scale];

    this.mapBack = document.createElement("canvas");
    this.mapBack.width = 200;
    this.mapBack.height = 200;
    const b = this.mapBack.getContext("2d");
    b.strokeStyle = "rgba(255,255,255,0.9)";
    b.lineWidth = 4;
    b.lineJoin = "round";
    b.beginPath();
    samples.forEach((s, i) => {
      const [x, y] = this.mapPt(s.pos.x, s.pos.z);
      i === 0 ? b.moveTo(x, y) : b.lineTo(x, y);
    });
    b.closePath();
    b.stroke();
    const [sx, sy] = this.mapPt(samples[0].pos.x, samples[0].pos.z);
    b.fillStyle = "#ffca28";
    b.beginPath();
    b.arc(sx, sy, 4, 0, Math.PI * 2);
    b.fill();

    this.toastTimer = null;
    this.bannerTimer = null;
  }

  setSpeed(kmh, gearLabel) {
    this.kmh.textContent = String(Math.round(Math.abs(kmh)));
    if (gearLabel !== this.gear.textContent) {
      this.gear.textContent = gearLabel;
      this.gear.classList.remove("shift");
      void this.gear.offsetWidth; // restart the animation
      this.gear.classList.add("shift");
    }
  }

  setTimes({ current, last, best }) {
    this.current.textContent = formatTime(current);
    if (last !== undefined) this.last.textContent = formatTime(last);
    if (best !== undefined) this.best.textContent = formatTime(best);
  }

  sectorSplit(index, ms, deltaMs) {
    let cls = "even";
    let text = `S${index + 1}  ${formatTime(ms)}`;
    if (deltaMs != null && isFinite(deltaMs)) {
      const sign = deltaMs <= 0 ? "-" : "+";
      cls = deltaMs <= 0 ? "faster" : "slower";
      text += `  (${sign}${(Math.abs(deltaMs) / 1000).toFixed(3)})`;
    }
    this.#toast(text, cls);
  }

  #toast(text, cls) {
    this.toast.textContent = text;
    this.toast.className = `hud-toast show ${cls}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toast.className = "hud-toast";
    }, 2600);
  }

  lapFlash(ms, isBest) {
    this.banner.textContent = isBest
      ? `★ BEST LAP  ${formatTime(ms)}`
      : `LAP  ${formatTime(ms)}`;
    this.banner.className = `hud-banner show ${isBest ? "purple" : ""}`;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.banner.className = "hud-banner";
    }, 3000);
  }

  showLights(count) {
    this.el.querySelector(".hud-lights").classList.add("show");
    this.lights.forEach((l, i) => l.classList.toggle("on", i < count));
  }

  hideLights() {
    this.el.querySelector(".hud-lights").classList.remove("show");
  }

  updateMinimap(x, z) {
    const ctx = this.map.getContext("2d");
    ctx.clearRect(0, 0, 200, 200);
    ctx.drawImage(this.mapBack, 0, 0);
    const [px, py] = this.mapPt(x, z);
    ctx.fillStyle = "#e5322e";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  dispose() {
    clearTimeout(this.toastTimer);
    clearTimeout(this.bannerTimer);
    this.el.remove();
  }
}
