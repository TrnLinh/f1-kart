import * as THREE from "three";
import { buildTrack } from "./track/builder.js";
import { createCarMesh, CarPhysics } from "./car.js";
import { createInput } from "./input.js";
import { ChaseCamera } from "./chaseCamera.js";
import { TrackLocator } from "./progress.js";
import { LapTimer, loadBest, saveBest } from "./timing.js";
import { Hud } from "./hud.js";
import { addScenery } from "./track/scenery/index.js";
import { createTerrain } from "./track/terrain.js";
import { createSkyDome, deriveSkyColors } from "./render/sky.js";

const KERB_REACH = 1.4;
const CAR_HALF_WIDTH = 0.95;

// One racing session on one track: scene, physics, timing, HUD, F1 start
// lights, pause. Owned by main.js which calls update(dt) every frame.
export class Game {
  constructor(
    uiRoot,
    renderer,
    layout,
    { onExit, pipeline, quality = "high", onQualityChange } = {}
  ) {
    this.renderer = renderer;
    this.pipeline = pipeline ?? { render: (s, c) => renderer.render(s, c), quality };
    this.onQualityChange = onQualityChange;
    this.layout = layout;
    this.onExit = onExit;
    this.uiRoot = uiRoot;

    this.scene = new THREE.Scene();
    this.scene.background = deriveSkyColors(layout.theme).horizon;
    this.scene.fog = new THREE.FogExp2(layout.theme.fog, layout.theme.fogDensity ?? 0.0012);
    this.sky = createSkyDome(layout.theme);
    this.scene.add(this.sky);

    this.track = buildTrack(layout);
    this.scene.add(this.track.group);

    this.terrain = createTerrain(this.track, layout.theme);
    this.scene.add(this.terrain.mesh);

    this.scenery = addScenery(layout, this.track, this.terrain, this.pipeline.quality);
    this.scene.add(this.scenery.group);

    const light = {
      hemiSky: 0xffffff,
      hemiGround: 0x667755,
      hemiIntensity: 1.15,
      sunColor: 0xfff4e0,
      sunIntensity: 2.1,
      ...(layout.theme.light ?? {}),
    };
    this.scene.add(
      new THREE.HemisphereLight(light.hemiSky, light.hemiGround, light.hemiIntensity)
    );
    this.sun = new THREE.DirectionalLight(light.sunColor, light.sunIntensity);
    this.sun.castShadow = true;
    const shadowSize = this.pipeline.quality === "high" ? 2048 : 1024;
    this.sun.shadow.mapSize.set(shadowSize, shadowSize);
    if (layout.geography) {
      this.sun.shadow.normalBias = 0.08;
      this.sun.shadow.bias = -0.00008;
    }
    Object.assign(this.sun.shadow.camera, {
      left: -90,
      right: 90,
      top: 90,
      bottom: -90,
      far: 500,
    });
    this.scene.add(this.sun, this.sun.target);

    this.car = createCarMesh({ body: this.layout.theme.accent });
    this.scene.add(this.car.group);

    this.physics = new CarPhysics();
    this.locator = new TrackLocator(this.track.samples, this.track.length);
    this.input = createInput();
    this.input.onPause(() => this.#togglePause());

    this.camera = new THREE.PerspectiveCamera(
      62,
      window.innerWidth / window.innerHeight,
      0.3,
      3000
    );
    this.chase = new ChaseCamera(this.camera);

    this.hud = new Hud(uiRoot, layout, this.track.samples);
    this.bestMs = loadBest(layout.timingId ?? layout.id);
    this.hud.setTimes({ current: 0, last: null, best: this.bestMs });

    this.#buildPauseOverlay();
    this.#startSession();
  }

  #startSession() {
    this.physics.place(this.track.spawn.position, this.track.spawn.heading);
    this.locator.reset(this.track.spawn.index);
    this.chase.snapTo(this.physics.position, this.physics.heading);
    this.timer = new LapTimer(this.track.length);
    this.lapInvalid = false;
    this.hud.setLapValid(true);
    this.bestSectors = [null, null];
    this.hud.setTimes({ current: 0, last: null, best: this.bestMs });

    // F1 start: five red lights at intervals, a breath, then lights out
    this.state = "lights";
    this.lightsOn = 0;
    this.lightsClock = 0;
    this.lightsHold = 0.4 + Math.random() * 0.7;
    this.hud.showLights(0);
  }

  #togglePause() {
    if (this.state === "paused") {
      this.state = this.stateBeforePause;
      this.overlay.classList.remove("show");
    } else if (this.state === "running" || this.state === "lights") {
      this.stateBeforePause = this.state;
      this.state = "paused";
      this.overlay.classList.add("show");
    }
  }

  #buildPauseOverlay() {
    this.overlay = document.createElement("div");
    this.overlay.className = "pause-overlay";
    this.overlay.innerHTML = `
      <div class="pause-panel">
        <h2>PAUSED</h2>
        <button data-act="resume">Resume</button>
        <button data-act="restart">Restart</button>
        <div class="pause-quality">
          <span>GRAPHICS</span>
          <button data-act="q-high">HIGH</button>
          <button data-act="q-low">LOW</button>
        </div>
        <button data-act="exit">Back to menu</button>
      </div>`;
    this.overlay.addEventListener("click", (e) => {
      const act = e.target.dataset?.act;
      if (act === "resume") this.#togglePause();
      if (act === "restart") {
        this.overlay.classList.remove("show");
        this.#startSession();
      }
      if (act === "q-high" || act === "q-low") {
        const q = act === "q-high" ? "high" : "low";
        this.onQualityChange?.(q);
        this.#markQuality(this.pipeline.quality); // reflect actual tier (composer may fall back)
      }
      if (act === "exit") this.onExit?.();
    });
    this.uiRoot.appendChild(this.overlay);
    this.#markQuality(this.pipeline.quality);
  }

  #markQuality(q) {
    for (const b of this.overlay.querySelectorAll(".pause-quality button")) {
      b.classList.toggle("active", b.dataset.act === `q-${q}`);
    }
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  setShadowQuality(quality) {
    this.scenery.setQuality(quality);
    const size = quality === "high" ? 2048 : 1024;
    if (this.sun.shadow.mapSize.x === size) return;
    this.sun.shadow.mapSize.set(size, size);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null; // renderer re-allocates at the new size
  }

  update(dt) {
    this.sky.position.copy(this.camera.position);

    if (this.state === "paused") {
      this.pipeline.render(this.scene, this.camera);
      return;
    }

    this.scenery.update(dt);

    if (this.state === "lights") {
      this.lightsClock += dt;
      const target = Math.min(5, Math.floor(this.lightsClock / 0.75));
      if (target !== this.lightsOn) {
        this.lightsOn = target;
        this.hud.showLights(target);
      }
      if (this.lightsClock > 5 * 0.75 + this.lightsHold) {
        this.state = "running";
        this.hud.hideLights();
      }
    }

    const state = this.state === "running" ? this.input.get() : {
      throttle: 0,
      brake: 0,
      steer: 0,
      reset: false,
    };

    let at = this.locator.update(this.physics.position);

    if (state.reset) {
      this.physics.place(
        new THREE.Vector3(at.center.x, at.height, at.center.z),
        Math.atan2(at.tangent.x, at.tangent.z)
      );
      this.chase.snapTo(this.physics.position, this.physics.heading);
    }

    const beforeRunoff = this.track.runoff.at(this.physics.position.x, this.physics.position.z);
    const absLat = Math.abs(at.lateral);
    const surface =
      beforeRunoff || absLat <= this.track.halfWidth
        ? "road"
        : absLat <= this.track.halfWidth + KERB_REACH
          ? "kerb"
          : "grass";

    this.physics.update(state, dt, surface);
    at = this.locator.update(this.physics.position);
    let runoff = this.track.runoff.at(this.physics.position.x, this.physics.position.z);
    if (runoff && Math.abs(at.lateral) > this.track.halfWidth + KERB_REACH && !this.lapInvalid) {
      this.lapInvalid = true;
      this.hud.setLapValid(false);
    }

    // Soft wall: clamp position, kill outward velocity, scrub some speed
    const bound = this.track.samples[at.index].bound - CAR_HALF_WIDTH;
    if ((runoff || beforeRunoff) && Math.abs(at.lateral) > bound) {
      // Follow the refuge's outer wall instead of snapping the car back to the
      // racing line. Its open mouth permits a normal return to the road.
      const zone=runoff??beforeRunoff;
      const forward={x:Math.sin(this.physics.heading),z:Math.cos(this.physics.heading)};
      const p = zone.clamp(this.physics.position.x, this.physics.position.z, normal=>
        CAR_HALF_WIDTH*Math.abs(normal.x*forward.z-normal.z*forward.x)+3*Math.abs(normal.x*forward.x+normal.z*forward.z)+.25);
      const outwardNormal = new THREE.Vector3(this.physics.position.x-p.x,0,this.physics.position.z-p.z).normalize();
      const collided=outwardNormal.lengthSq()>0;
      this.physics.position.x=p.x; this.physics.position.z=p.z;
      const outward=this.physics.velocity.dot(outwardNormal);
      if(outward>0)this.physics.velocity.addScaledVector(outwardNormal,-outward);
      if(collided)this.physics.fwd*=0.8;
      at=this.locator.update(this.physics.position);
      runoff=zone;
    } else if (!runoff && Math.abs(at.lateral) > bound) {
      const side = Math.sign(at.lateral);
      this.physics.position.set(
        at.center.x + at.normal.x * bound * side,
        this.physics.position.y,
        at.center.z + at.normal.z * bound * side
      );
      const n = new THREE.Vector3(at.normal.x, 0, at.normal.z);
      const outward = this.physics.velocity.dot(n) * side;
      if (outward > 0) {
        this.physics.velocity.addScaledVector(n, -outward * side);
        this.physics.velocity.multiplyScalar(0.96);
        this.physics.fwd *= 0.985;
      }
    }

    if (runoff && Math.abs(at.lateral) > this.track.halfWidth + KERB_REACH)
      this.physics.position.y = runoff.heightAt(this.physics.position.x, this.physics.position.z);
    else if (this.layout.geography) this.physics.position.y = at.height;
    else this.physics.position.y +=
      (at.height - this.physics.position.y) * Math.min(1, dt * 12);

    // Timing
    if (this.state === "running") {
      const wrappedForward=this.timer.prevDist>this.track.length*.8&&at.dist<this.track.length*.2;
      const events = this.timer.update(at.dist, dt * 1000);
      for (const ev of events) {
        if (ev.type === "sector") {
          if(this.lapInvalid)continue;
          const prevBest = this.bestSectors[ev.index];
          this.hud.sectorSplit(
            ev.index,
            ev.time,
            prevBest == null ? null : ev.time - prevBest
          );
          this.bestSectors[ev.index] =
            prevBest == null ? ev.time : Math.min(prevBest, ev.time);
        } else if (ev.type === "lap") {
          const isBest = !this.lapInvalid && (this.bestMs == null || ev.time < this.bestMs);
          if (isBest) {
            this.bestMs = ev.time;
            saveBest(this.layout.timingId ?? this.layout.id, ev.time);
          }
          this.hud.lapFlash(ev.time, isBest, this.lapInvalid);
          this.hud.setTimes({
            current: 0,
            last: ev.time,
            best: this.bestMs,
          });
        }
      }
      if(wrappedForward){this.lapInvalid=false;this.hud.setLapValid(true);}
    }

    // Car visuals
    this.car.group.position.copy(this.physics.position);
    this.car.group.rotation.order = "YXZ";
    let pitch = 0;
    if (this.layout.geography) {
      const alignment = Math.sin(this.physics.heading) * at.tangent.x +
        Math.cos(this.physics.heading) * at.tangent.z;
      const targetPitch = -Math.atan(at.grade * alignment);
      pitch = THREE.MathUtils.lerp(this.car.group.rotation.x, targetPitch, 1 - Math.exp(-dt * 16));
    }
    this.car.group.rotation.set(pitch, this.physics.heading, 0);
    this.car.group.rotation.z =
      this.physics.steerSmooth * Math.min(1, this.physics.speed / 40) * 0.07;
    const roll = (this.physics.forwardSpeed / 0.46) * dt;
    for (const w of this.car.wheels) w.rotation.x += roll;
    for (const p of this.car.frontPivots)
      p.rotation.y = this.physics.steerSmooth * 0.35;

    this.sun.position.set(
      this.physics.position.x + 120,
      this.physics.position.y + 200,
      this.physics.position.z + 60
    );
    this.sun.target.position.copy(this.physics.position);

    this.chase.update(
      this.physics.position,
      this.physics.heading,
      this.physics.speed,
      dt
    );
    this.layout.fitCamera?.(this.camera,this.track.samples,this.scenery.group.userData,this.chase.look);

    // HUD
    const kmh = this.physics.forwardSpeed * 3.6;
    const gear =
      this.physics.forwardSpeed < -0.5
        ? "R"
        : this.physics.speed < 0.5
          ? "N"
          : String(Math.min(8, 1 + Math.floor(this.physics.speed / 9.5)));
    this.hud.setSpeed(kmh, gear);
    if (this.state === "running")
      this.hud.setTimes({ current: this.timer.currentMs });
    this.hud.updateMinimap(this.physics.position.x, this.physics.position.z);

    this.pipeline.render(this.scene, this.camera);
  }

  dispose() {
    this.scenery.dispose();
    this.input.dispose();
    this.hud.dispose();
    this.overlay.remove();
    this.scene.traverse((obj) => {
      // Instance attributes and shadow targets are owned by the object/light,
      // rather than by its shared geometry or material.
      if (obj.isInstancedMesh) obj.dispose();
      obj.shadow?.dispose?.();
      obj.geometry?.dispose?.();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        for (const key of ["map", "bumpMap", "normalMap", "roughnessMap", "alphaMap", "emissiveMap"])
          m?.[key]?.dispose?.();
        for (const texture of m?.userData?.textures ?? []) texture.dispose();
        m?.dispose?.();
      });
    });
  }
}
