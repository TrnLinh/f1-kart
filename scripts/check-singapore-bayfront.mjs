import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.TRACK_CHECK_URL??'http://127.0.0.1:5216',out=process.env.SINGAPORE_BAYFRONT_OUTPUT??'scratch/singapore-photo-audit-2026/bayfront-qa';
await mkdir(out,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`HTTP ${r.status()} ${r.url()}`)});
  if(process.env.SINGAPORE_BAYFRONT_INTEGRATED!=='1')await page.route(/\/src\/track\/layouts\.js(?:\?|$)/,async route=>{const response=await route.fetch();await route.fulfill({response,body:await response.text()+"\nimport { circuit as BAYFRONT_SG } from '/src/track/circuits/singapore.js'; Object.assign(TRACKS.find(t=>t.id==='singapore'),BAYFRONT_SG);"});});
  await page.goto(`${base}/?track=singapore&gfx=high&auto=1`,{waitUntil:'networkidle'});
  const info=await page.evaluate(async()=>{const g=window.__game();await g.scenery.ready;g.renderer.setAnimationLoop(null);g.state='paused';g.hud.el.style.display='none';const meta=g.scenery.group.userData.singaporeBayfront;
    if(meta.features.length!==2)throw Error('Missing museum/Helix');g.camera.near=2;g.camera.updateProjectionMatrix();g.camera.position.set(410,55,300);g.camera.lookAt(185,38,470);g.pipeline.render(g.scene,g.camera);
    return meta.features.map(({path,...f})=>f);});
  await page.screenshot({path:`${out}/museum-and-helix-high.png`});
  await page.evaluate(()=>{const g=window.__game();g.camera.position.set(250,37,125);g.camera.lookAt(250,28,300);g.pipeline.render(g.scene,g.camera);});
  await page.screenshot({path:`${out}/helix-detail-high.png`});
  const low=await page.evaluate(()=>{const g=window.__game();g.overlay.querySelector('[data-act="q-low"]').click();g.overlay.classList.remove('show');g.pipeline.render(g.scene,g.camera);return{museum:g.scenery.group.getObjectByName('ArtScience Museum — original ten-frond silhouette').visible,helix:g.scenery.group.getObjectByName('Helix Bridge — original curved illuminated double spiral').visible,detailVisible:g.scenery.group.children.find(o=>o.userData.singaporeHighDetail).visible};});
  if(!low.museum||!low.helix||low.detailVisible)throw Error('Low essential landmark retention failed');await page.screenshot({path:`${out}/helix-low.png`});
  const restored=await page.evaluate(()=>{const g=window.__game();g.overlay.querySelector('[data-act="q-high"]').click();g.overlay.classList.remove('show');return g.scenery.group.children.find(o=>o.userData.singaporeHighDetail).visible;});
  if(!restored||errors.length)throw Error(JSON.stringify({restored,errors}));await writeFile(`${out}/report.json`,JSON.stringify({info,low,restored,errors},null,2));console.log(JSON.stringify({info,low,restored,errors}));
}finally{await browser.close();}
