import * as THREE from 'three';
import { buildTrack } from './track/builder.js';
import { createTerrain } from './track/terrain.js';
import { addScenery } from './track/scenery/index.js';

// Fit the actual metric circuit in camera space. A tall menu must not shrink
// its preview according to the height of the entire circuit-card list.
export function fitCircuitPreview(camera, points, aspect) {
  const bounds = new THREE.Box3().setFromPoints(points);
  const centre = bounds.getCenter(new THREE.Vector3());
  const span = Math.max(bounds.max.x-bounds.min.x, bounds.max.z-bounds.min.z, 1);
  camera.position.copy(centre).add(new THREE.Vector3(.55, 1.5, 1).normalize().multiplyScalar(span*2));
  camera.up.set(0, 1, 0);
  camera.lookAt(centre);
  camera.updateMatrixWorld();
  const projected = points.map(p=>p.clone().applyMatrix4(camera.matrixWorldInverse));
  const view = new THREE.Box3().setFromPoints(projected);
  const cx=(view.min.x+view.max.x)/2, cy=(view.min.y+view.max.y)/2;
  const height=Math.max(view.max.y-view.min.y, (view.max.x-view.min.x)/aspect, 1)*1.18;
  camera.left=cx-height*aspect/2; camera.right=cx+height*aspect/2;
  camera.top=cy+height/2; camera.bottom=cy-height/2;
  camera.near=.1; camera.far=span*6+1000;
  camera.updateProjectionMatrix();
}

function release(root) {
  const geometries=new Set(), materials=new Set(), textures=new Set();
  root.traverse(o=>{
    if(o.isInstancedMesh)o.dispose();
    if(o.geometry)geometries.add(o.geometry);
    for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){
      materials.add(m);
      for(const value of Object.values(m))if(value?.isTexture)textures.add(value);
      for(const t of m.userData?.textures??[])textures.add(t);
    }
  });
  for(const g of geometries)g.dispose();
  for(const t of textures)t.dispose();
  for(const m of materials)m.dispose();
}

export function createTrackViewer(container) {
  let renderer=null, current=null, selected=null, disposed=false;
  const camera=new THREE.OrthographicCamera();
  const render=()=>{
    if(disposed||!selected||!container.clientWidth)return;
    if(!renderer){
      renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
      renderer.toneMapping=THREE.ACESFilmicToneMapping;
      container.appendChild(renderer.domElement);
    }
    if(!current||current.layout!==selected)build(selected);
    const w=container.clientWidth,h=container.clientHeight;
    renderer.setSize(w,h,false);
    fitCircuitPreview(camera,current.track.samples.map(s=>s.pos),w/h);
    renderer.render(current.scene,camera);
    container.dataset.track=selected.id;
  };
  const retire=preview=>{
    if(!preview)return;
    preview.scenery.dispose();
    release(preview.scene);
    // An asynchronous Spa landmark load may finish after a hover switch.
    preview.ready.then(()=>release(preview.scene));
  };
  function build(layout){
    retire(current);
    const scene=new THREE.Scene(),track=buildTrack(layout),terrain=createTerrain(track,layout.theme);
    const scenery=addScenery(layout,track,terrain,'low');
    scene.add(track.group,terrain.mesh,scenery.group);
    scene.add(new THREE.HemisphereLight(0xf2f5ff,0x788476,2));
    const sun=new THREE.DirectionalLight(0xfff3dd,2.5);sun.position.set(-300,900,500);scene.add(sun);
    // Keep the race route legible among the buildings in a small overview.
    const linePoints=track.samples.map(s=>s.pos.clone().add(new THREE.Vector3(0,1.3,0)));
    const extent=new THREE.Box3().setFromPoints(linePoints).getSize(new THREE.Vector3());
    const route=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(linePoints,true),linePoints.length,Math.max(extent.x,extent.z)/240,4,true),new THREE.MeshBasicMaterial({color:layout.theme.accent,depthTest:false}));
    route.renderOrder=100;
    scene.add(route);
    const start=new THREE.Mesh(new THREE.SphereGeometry(layout.roadWidth*1.1,12,8),new THREE.MeshBasicMaterial({color:layout.theme.accent}));
    start.material.depthTest=false;start.renderOrder=101;
    start.position.copy(track.samples[0].pos).y+=layout.roadWidth;scene.add(start);
    const ready=Promise.all([scenery.ready,terrain.ready]);
    current={layout,scene,track,scenery,ready};
    const preview=current;
    container.dataset.ready='false';
    ready.then(()=>{if(!disposed&&current===preview){render();container.dataset.ready='true';}});
  }
  const observer=new ResizeObserver(render);observer.observe(container);
  return {
    setTrack(layout){if(selected===layout)return;selected=layout;render();},
    dispose(){
      if(disposed)return;disposed=true;observer.disconnect();retire(current);
      renderer?.dispose();renderer?.forceContextLoss();renderer?.domElement.remove();
    },
  };
}
