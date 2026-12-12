import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

// Owns everything between "scene is ready" and "pixels on screen".
// Tone mapping is always on; the high tier renders through a composer
// (bloom + SMAA), the low tier renders directly (MSAA from the canvas).
export function createPipeline(renderer, { quality = "high" } = {}) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  let composer = null;
  let renderPass = null;
  let mode = "low";

  function buildComposer() {
    const size = renderer.getSize(new THREE.Vector2());
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio());
    renderPass = new RenderPass(null, null); // scene/camera set per render()
    composer.addPass(renderPass);
    const bloom = new UnrealBloomPass(size.clone(), 0.35, 0.4, 0.85);
    // A single non-finite HDR sample can otherwise spread across the entire
    // blur pyramid (reproduced on approach to Roggia in the onboard camera).
    const filter = bloom.materialHighPassFilter;
    filter.fragmentShader = filter.fragmentShader.replace("vec3 luma =", `
      if (any(isnan(texel)) || any(isinf(texel))) texel = vec4(0.0);
      vec3 luma =`);
    composer.addPass(bloom);
    composer.addPass(new OutputPass()); // tone map + sRGB
    composer.addPass(new SMAAPass(size.x, size.y)); // AA after tone mapping
  }

  function setQuality(q) {
    if (q === "high" && !composer) {
      try {
        buildComposer();
      } catch (err) {
        console.warn("post-processing unavailable, staying on low", err);
        composer = null;
      }
    }
    mode = q === "high" && composer ? "high" : "low";
  }

  setQuality(quality);

  return {
    get quality() {
      return mode;
    },
    setQuality,
    render(scene, camera) {
      if (mode === "high") {
        renderPass.scene = scene;
        renderPass.camera = camera;
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    },
    setSize(w, h) {
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    },
  };
}
