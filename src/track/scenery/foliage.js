import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// The expensive branch geometry is baked in Cycles. Three intersecting
// silhouettes give depth from the roadside, with six triangles per tree.
export function treeGeometry(width = 1, height = 1, bottom = 0, fir = false) {
  const h = height * (fir ? 1.09 : 1.27);
  const planes = [0, Math.PI/3, 2*Math.PI/3].map((rotation, i) => {
    const plane = new THREE.PlaneGeometry(width * (fir ? 1.64 : 1.24), h);
    plane.translate(0, bottom + height*.49, 0);
    plane.rotateY(rotation);
    if (i === 1) plane.scale(-1, .96, 1);
    return plane;
  });
  return mergeGeometries(planes);
}

export function treeMaterial(ctx, type = "broadleaf") {
  ctx.trees ??= {};
  if (ctx.trees[type]) return ctx.trees[type];
  const mat = new THREE.MeshBasicMaterial({
    alphaTest: .35, side: THREE.DoubleSide, visible: false,
  });
  // Baked diffuse light; vertex tint still varies by instance.
  mat.color.setRGB(1.48, 1.66, 1.53);
  if (typeof window !== "undefined") {
    ctx.assets.push(new Promise(resolve => {
      mat.map = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}race/${type}.webp`, map => {
        map.colorSpace = THREE.SRGBColorSpace;
        mat.visible = true;
        resolve();
      }, undefined, resolve);
    }));
  }
  ctx.trees[type] = mat;
  return mat;
}
