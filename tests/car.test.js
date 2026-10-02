import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { createCarMesh } from "../src/car.js";

describe("createCarMesh", () => {
  const car = createCarMesh({ body: 0x2456c4, number: 5 });

  it("keeps the game.js contract", () => {
    expect(car.group).toBeInstanceOf(THREE.Group);
    expect(car.wheels).toHaveLength(4);
    expect(car.frontPivots).toHaveLength(2);
    for (const p of car.frontPivots) {
      expect(p.position.z).toBeCloseTo(1.45, 5);
      expect(p.position.y).toBeCloseTo(0.46, 5);
    }
  });

  it("stays inside the physics footprint", () => {
    const box = new THREE.Box3().setFromObject(car.group);
    expect(box.max.z - box.min.z).toBeLessThan(6.0);
    expect(box.max.x - box.min.x).toBeCloseTo(1.9, 6);
    expect(box.max.y).toBeLessThan(1.6);
  });

  it("works with default options", () => {
    const d = createCarMesh();
    expect(d.wheels).toHaveLength(4);
  });
});
