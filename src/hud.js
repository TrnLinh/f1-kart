import { formatTime } from "./timing.js";
import { seasonLabel, creditMarkup } from "./track/metadata.js";

// DOM heads-up display: speed/gear, lap times, sector toasts, start lights,
// lap banner, and a live minimap.
export class Hud {
  constructor(root, layout, samples) {
    this.root = root;
    this.el = document.createElement("div");
    this.el.className = "hud";
    this.el.innerHTML = `
      <canvas class="hud-map" width="200" height="200"></canvas>
      <div class="hud-speed">
        <div class="rpm"></div>
        <div class="hud-kmh">0</div>
        <div class="hud-kmh-label">km/h</div>
        <div class="hud-gear">N</div>
      </div>
      <div class="hud-times">
        <div class="hud-track">${layout.flag} <span>${layout.name}</span> <small>${seasonLabel(layout)}</small></div>
        <div class="sectors"><i></i><i></i><i></i></div>
        <div class="hud-time-row hud-current">0:00.000</div>
        <div class="hud-time-row"><span>LAST</span><b class="hud-last">--:--.---</b></div>
        <div class="hud-time-row"><span>BEST</span><b class="hud-best">--:--.---</b></div>
      </div>
      <div class="hud-toast"></div>
      <div class="hud-banner"></div>
      <div class="hud-lights" role="status">Launch when the lights go out</div>
      ${creditMarkup(layout)}
      <div class="hud-hint"><kbd>C</kbd> Camera <kbd>R</kbd> Reset <kbd>Esc</kbd> Pause</div>
      <div class="touch-controls">
        <div class="touch-tools">
          <button data-control="camera">View</button>
          <button data-control="r">Reset</button>
          <button data-control="pause" aria-label="Pause">Ⅱ</button>
        </div>
        <div class="touch-steering">
          <button data-control="a" aria-label="Steer left">←</button>
          <button data-control="d" aria-label="Steer right">→</button>
        </div>
        <div class="touch-pedals">
          <button data-control="s">Brake</button>
          <button data-control="w">Gas</button>
        </div>
      </div>
    `;
    root.appendChild(this.el);

    this.kmh = this.el.querySelector(".hud-kmh");
    this.gear = this.el.querySelector(".hud-gear");
    this.current = this.el.querySelector(".hud-current");
    this.last = this.el.querySelector(".hud-last");
    this.best = this.el.querySelector(".hud-best");
    this.toast = this.el.querySelector(".hud-toast");
    this.banner = this.el.querySelector(".hud-banner");
    this.lights = this.el.querySelector(".hud-lights");
    this.rpm = this.el.querySelector(".rpm");
    this.sectors = [...this.el.querySelectorAll(".sectors i")];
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
    b.lineJoin = "round";
    b.beginPath();
    samples.forEach((s, i) => {
      const [x, y] = this.mapPt(s.pos.x, s.pos.z);
      i === 0 ? b.moveTo(x, y) : b.lineTo(x, y);
    });
    b.closePath();
    b.strokeStyle = "rgba(6,12,20,.68)";
    b.lineWidth = 8;
    b.stroke();
    b.strokeStyle = "#fafafa";
    b.lineWidth = 4;
    b.stroke();
    const [sx, sy] = this.mapPt(samples[0].pos.x, samples[0].pos.z);
    b.fillStyle = "#ffffff";
    b.beginPath();
    b.arc(sx, sy, 4, 0, Math.PI * 2);
    b.fill();

    this.toastTimer = null;
    this.bannerTimer = null;
  }

  setSpeed(kmh, gearLabel, revs) {
    this.kmh.textContent = String(Math.round(Math.abs(kmh)));
    this.rpm.style.setProperty("--revs", `${Math.round(revs * 100)}%`);
    if (gearLabel !== this.gear.textContent) this.gear.textContent = gearLabel;
  }

  setTimes({ current, last, best }) {
    this.current.textContent = `${formatTime(current)}${this.lapValid === false ? ' · INVALID' : ''}`;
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

  setLapValid(valid) {
    this.lapValid=valid;
    this.current.classList.toggle('invalid',!valid);
    if(!valid)this.#toast('LAP INVALID — rejoin the circuit','slower');
  }

  lapFlash(ms, isBest, invalid=false) {
    this.banner.textContent = invalid ? `LAP INVALID  ${formatTime(ms)}` : isBest
      ? `★ BEST LAP  ${formatTime(ms)}`
      : `LAP  ${formatTime(ms)}`;
    this.banner.className = `hud-banner show ${invalid ? 'invalid' : isBest ? "purple" : ""}`;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      this.banner.className = "hud-banner";
    }, 3000);
  }

  showLights(count) {
    this.lights.classList.add("show");
    this.lights.setAttribute("aria-label", `${count} of 5 red lights`);
  }

  hideLights() {
    this.lights.classList.remove("show");
  }

  updateMinimap(x, z, progress) {
    const sector = Math.floor(progress*3);
    if (sector !== this.sector) {
      this.sector = sector;
      this.sectors.forEach((el, i) => el.classList.toggle("active", i === sector));
    }
    const ctx = this.map.getContext("2d");
    ctx.clearRect(0, 0, 200, 200);
    ctx.drawImage(this.mapBack, 0, 0);
    const [px, py] = this.mapPt(x, z);
    ctx.fillStyle = "#e5322e";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  dispose() {
    clearTimeout(this.toastTimer);
    clearTimeout(this.bannerTimer);
    this.el.remove();
  }
}
