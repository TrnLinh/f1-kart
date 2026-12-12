import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CarPhysics } from "../src/car.js";
import { rigVeloce } from "../src/render/veloce.js";
import { TrackLocator } from "../src/progress.js";
import { TRACKS } from "../src/track/layouts.js";
import { buildTrack, circuitCurve } from "../src/track/builder.js";
import { drivingSurface, roadHalfWidth, wallDistance } from "../src/track/sections.js";

const profiles = JSON.parse(readFileSync(new URL("../public/race/widths/profiles.json", import.meta.url)));

describe("race package", () => {
  it("loads the distributed Blender asset at collision scale and steers on its wheel centres", async () => {
    const bytes = readFileSync(new URL("../public/race/veloce-26.glb", import.meta.url));
    const { scene } = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, "");
    const { wheels, frontPivots, signal, radius } = rigVeloce(scene, "#216ff4");
    const bounds = new THREE.Box3().setFromObject(scene);
    expect(bounds.min.y).toBeCloseTo(0, 5);
    expect(bounds.max.x-bounds.min.x).toBeCloseTo(1.9, 5);
    expect(bounds.max.z-bounds.min.z).toBeLessThan(6);
    expect(signal.emissive.r).toBeGreaterThan(.9);
    expect(frontPivots).toHaveLength(2);
    const centers = () => wheels.map(w => w.getWorldPosition(new THREE.Vector3()));
    const parked = centers();
    expect(parked.every(p => Math.abs(p.y-radius) < .001)).toBe(true);
    expect(parked[0].z-parked[2].z).toBeCloseTo(3.36);
    for (const p of frontPivots) p.rotation.y = .27;
    for (const w of wheels) w.rotation.x = 2.4;
    expect(centers()).toEqual(parked);
  });

  it("keeps the calibrated widths continuous around the seam and inside operator limits", () => {
    const limits = { monza:[10,12], spa:[10,14], suzuka:[10,16], silverstone:[13,17],
      bahrain:[14,22], interlagos:[12,15], cota:[12.8,15.85] };
    expect(Object.keys(profiles).sort()).toEqual(Object.keys(limits).sort());
    for (const [id, [low, high]] of Object.entries(limits)) {
      const widthCm = profiles[id];
      const layout = { ...TRACKS.find(t => t.id === id), widthCm };
      expect(Math.abs(circuitCurve(layout).getLength()/widthCm.length - 10)).toBeLessThan(.2);
      expect(Math.min(...widthCm)).toBeGreaterThanOrEqual(low*100);
      expect(Math.max(...widthCm)).toBeLessThanOrEqual(high*100);
      expect(Math.max(...widthCm)-Math.min(...widthCm)).toBeGreaterThan(100);
      expect(roadHalfWidth(layout, 1)).toBe(roadHalfWidth(layout, 0));
      expect(roadHalfWidth(layout, 1-.5/widthCm.length)).toBeCloseTo((widthCm.at(-1)+widthCm[0])/400);
    }
  });

  it("ties painted road edges, asymmetric runoff, collision and the pit separator to the same samples", () => {
    const layout = { ...TRACKS.find(t => t.id === "monza"), widthCm: profiles.monza };
    const { group, samples, length } = buildTrack(layout);
    const road = group.getObjectByName("Rubbered asphalt").geometry;
    const pos = road.getAttribute("position");
    const stride = pos.count/(samples.length+1);
    const loc = new TrackLocator(samples, length);
    const actual = new THREE.Vector3();
    for (let i = 0; i < samples.length; i += 17) {
      const s = samples[i];
      for (const side of [-1, 1]) {
        const edge = s.pos.clone().addScaledVector(s.normal, side*s.halfWidth);
        actual.fromBufferAttribute(pos, i*stride+(side > 0 ? stride-1 : 0));
        expect(actual.distanceTo(edge)).toBeLessThan(.0002);
        expect(wallDistance(s,side)).toBeGreaterThan(s.halfWidth);
      }
    }
    expect(samples[0].rightBound).toBeCloseTo(samples[0].halfWidth+2.2);
    const i = samples.findIndex(s => s.dist > 2600);
    const s = samples[i];
    loc.reset(i);
    const at = loc.update(s.pos.clone().addScaledVector(s.normal, -s.halfWidth-3));
    expect(drivingSurface(at)).toBe("gravel");
    expect(at.bound).toBeGreaterThan(s.bound);
    expect(drivingSurface(loc.update(s.pos.clone().addScaledVector(s.normal, s.halfWidth+3)))).toBe("grass");
  });

  it("slows in gravel faster than on paved exits", () => {
    const coast = surface => {
      const car = new CarPhysics();
      car.fwd = 42;
      for (let i = 0; i < 60; i++) car.update({ throttle: 0, steer: 0, brake: 0 }, 1/60, surface);
      return car.speed;
    };
    expect(coast("gravel")).toBeLessThan(coast("paved")*.65);
    expect(coast("paved")).toBeLessThan(coast("road"));
  });
});
