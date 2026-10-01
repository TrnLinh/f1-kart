import * as THREE from "three";

// Deterministic PRNG (same algorithm as scenery/helpers.js) so a given
// seed always produces the same speckle.
function mulberry32(seed) {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tileable near-white noise: multiplied over a colored material it darkens
// each texel a touch without shifting the average brightness much.
// floor = darkest texel value (0..1). blotches adds soft low-frequency
// patches, stamped 3x3 so they wrap seamlessly.
export function makeNoiseTexture({ seed = 1, size = 128, floor = 0.82, blotches = 0 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d");
  const rand = mulberry32(seed);
  const img = g.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round(255 * (floor + (1 - floor) * rand()));
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  for (let b = 0; b < blotches; b++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.08 + rand() * 0.16);
    const dark = rand() < 0.5;
    g.fillStyle = `rgba(${dark ? "0,0,0" : "255,255,255"},${(0.04 + rand() * 0.05).toFixed(3)})`;
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, r, r * (0.5 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
        g.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// Fine ground grain and short fibres in a 4m tile, independent of the
// geographic imagery's resolution. Also used as a subtle bump map.
export function makeGroundDetailTexture() {
  const texture = makeNoiseTexture({ seed: 2026, size: 512, floor: 0.6, blotches: 16 });
  const g = texture.image.getContext("2d"), rand = mulberry32(77);
  for (let i = 0; i < 16000; i++) {
    const x = rand() * 512, y = rand() * 512;
    g.strokeStyle = rand() < 0.5 ? "rgba(55,55,55,0.22)" : "rgba(255,255,255,0.3)";
    g.lineWidth = 0.5 + rand() * 0.8;
    g.beginPath(); g.moveTo(x, y);
    g.lineTo(x + (rand() - 0.5) * 3, y - 1 - rand() * 5); g.stroke();
  }
  texture.anisotropy = 16;
  texture.channel = 1;
  texture.needsUpdate = true;
  return texture;
}
