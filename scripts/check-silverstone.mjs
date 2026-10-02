// Start integrated Vite, then: BASE_URL=http://127.0.0.1:5199 node scripts/check-silverstone.mjs
import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';

const base=process.env.BASE_URL??'http://127.0.0.1:5199';
const isolated=process.argv.includes('--isolated');
const output='scratch/silverstone-2026';await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`${r.status()} ${r.url()}`);});
  if(isolated){
    await page.route('**/src/track/layouts.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text())+"\nimport { circuit as c } from '/src/track/circuits/silverstone.js';Object.assign(TRACKS.find(t=>t.id==='silverstone'),c);"});});
    await page.route('**/src/track/scenery/index.js',async route=>{const response=await route.fetch(),source=(await response.text()).replace('THEMES[layout.theme.name]?.(ctx);',"ctx.quality=new URLSearchParams(location.search).get('gfx')??'high';ctx.qualityGroups=[];(layout.detailScenery??THEMES[layout.theme.name])?.(ctx);").replace('dispose() {',"setQuality(value){for(const group of ctx.qualityGroups)group.visible=value==='high';},dispose() {");await route.fulfill({response,body:source});});
    await page.route('**/src/track/builder.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace('if (layout.geography) addSpaBarriers',"if (layout.barrierStyle==='spa') addSpaBarriers")});});
    await page.route('**/src/track/terrain.js',async route=>{const response=await route.fetch(),source=(await response.text()).replace('trackData.layout.geography.imagery.bounds','trackData.layout.geography.imagery?.bounds??[minX,minZ,minX+width,minZ+depth]').replace('typeof document === "undefined" ? null :','typeof document === "undefined" || !trackData.layout.geography.imagery ? null :');await route.fulfill({response,body:source});});
  }
  await page.goto(`${base}/?track=silverstone&auto=1&gfx=high`,{waitUntil:'networkidle'});
  await page.evaluate(async()=>{await window.__game().scenery.ready;});
  const result=await page.evaluate(()=>{
    const g=window.__game(),render=g.pipeline.render;g.pipeline.render=()=>{};
    try {
      for(let step=0;step<36000;step++){g.update(1/60);if(g.timer.lastLapMs!=null)break;}
      const detail=g.scenery.group.userData.silverstone;
      return {length:g.track.length,lapMs:g.timer.lastLapMs,landmarks:detail?.landmarks.map(l=>l.name),
        instances:detail?.instanceCounts,terrainVertices:g.terrain.mesh.children[0].geometry.attributes.position.count,
        photoLandmarks:g.scenery.group.userData.silverstonePhotoReview?.footprints.map(p=>p.name),residenceUnits:g.scenery.group.userData.silverstonePhotoReview?.residenceUnits,
        hotelBridge:g.scenery.group.userData.silverstonePhotoReview?.overhead[0]};
    }finally{g.pipeline.render=render;}
  });
  if(result.lapMs==null||!result.landmarks?.includes('Wing')||Math.abs(result.length-5891)>20||
    !result.photoLandmarks?.includes('Hilton Garden Inn Silverstone')||
    !result.photoLandmarks?.includes('Escapade The Gallery at Becketts')||
    JSON.stringify([...result.residenceUnits].sort((a,b)=>a-b))!==JSON.stringify(Array.from({length:60},(_,i)=>i+1))||
    result.hotelBridge?.documentedLength!==80)
    throw new Error(`Silverstone integration failed: ${JSON.stringify(result)}`);
  for(const tier of ['high','low']) {
    await page.evaluate(tier=>{
      const g=window.__game(),p=g.scenery.group.userData.silverstone.landmarks[0].pose;
      g.state='paused';g.pipeline.setQuality(tier);g.setShadowQuality(tier);
      g.scenery.setQuality?.(tier);
      g.camera.position.set(p.x-p.tx*160-p.nx*120,p.y+45,p.z-p.tz*160-p.nz*120);
      g.camera.lookAt(p.x,p.y+7,p.z);g.hud.el.style.display='none';
      g.pipeline.render(g.scene,g.camera);
    },tier);
    await page.screenshot({path:`${output}/integrated-wing-${tier}.png`});
    for(const [name,identifier]of [['hotel-bridge','Hilton Garden'],['escapade','Escapade residence 16']]){
      await page.evaluate(identifier=>{const g=window.__game(),p=g.scenery.group.userData.silverstonePhotoReview.footprints.find(p=>p.name.includes(identifier));if(!p)throw Error('Missing '+identifier);g.scene.fog=null;g.camera.near=1;g.camera.far=10000;g.camera.updateProjectionMatrix();g.camera.up.set(0,1,0);const c=Math.cos(p.angle),s=Math.sin(p.angle),front=identifier.includes('Hilton')?95:65;g.camera.position.set(p.x+Math.sin(p.angle)*front-Math.cos(p.angle)*60,g.terrain.heightAt(p.x,p.z)+45,p.z+Math.cos(p.angle)*front+Math.sin(p.angle)*60);g.camera.lookAt(p.x,g.terrain.heightAt(p.x,p.z)+7,p.z);g.pipeline.render(g.scene,g.camera);},identifier);
      await page.screenshot({path:`${output}/${name}-${tier}.png`});
    }
  }
  await page.evaluate(()=>{
    const g=window.__game();g.scene.fog=null;g.camera.position.set(0,1900,300);g.camera.up.set(0,0,-1);
    g.camera.lookAt(0,0,0);g.pipeline.render(g.scene,g.camera);
  });
  await page.screenshot({path:`${output}/integrated-aerial.png`});
  if(errors.length)throw new Error(errors.join('\n'));
  await writeFile(`${output}/runtime-validation.json`,JSON.stringify({...result,errors},null,2));
  console.log(JSON.stringify({...result,errors},null,2));
}finally{await browser.close();}
