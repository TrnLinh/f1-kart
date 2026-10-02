import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.JEDDAH_URL??'http://127.0.0.1:5217',out=process.env.JEDDAH_MARINA_OUTPUT??'scratch/jeddah-photo-audit-2026/qa';
await mkdir(out,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`HTTP ${r.status()} ${r.url()}`)});
  if(!process.env.JEDDAH_MARINA_INTEGRATED)await page.route('**/src/track/layouts.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:await response.text()+"\nimport {circuit as MARINA_JEDDAH} from '/src/track/circuits/jeddah.js'; TRACKS.push(MARINA_JEDDAH);"});});
  await page.goto(`${base}/?track=jeddah&gfx=high&auto=1`,{waitUntil:'networkidle'});
  const info=await page.evaluate(async()=>{const g=window.__game();await g.scenery.ready;g.renderer.setAnimationLoop(null);g.state='paused';g.hud.el.style.display='none';
    const meta=g.scenery.group.userData.jeddahMarina;if(!meta)throw Error('Missing Jeddah marina');
    const group=g.scenery.group.getObjectByName('Jeddah — original northern marina boats and floating docks');let hulls=0;group.traverse(o=>{if(o.name.startsWith('Original tapered marina yacht hulls'))hulls+=o.count;});
    if(hulls!==meta.yachts||hulls<20)throw Error('Missing persistent yacht instances');
    g.camera.near=2;g.camera.far=10000;g.camera.updateProjectionMatrix();g.camera.position.set(-35,130,-895);g.camera.lookAt(-340,0,-1110);g.pipeline.render(g.scene,g.camera);
    return{yachts:meta.yachts,dockFingers:meta.dockFingers,waterY:meta.waterY,estimated:meta.estimated};});
  await page.screenshot({path:`${out}/marina-high.png`});
  const low=await page.evaluate(()=>{const g=window.__game(),group=g.scenery.group.getObjectByName('Jeddah — original northern marina boats and floating docks');g.overlay.querySelector('[data-act="q-low"]').click();g.overlay.classList.remove('show');g.pipeline.render(g.scene,g.camera);return{persistent:group.visible,detailVisible:g.scenery.group.getObjectByName('Jeddah — marina railings, mast and berth detail').visible};});
  if(!low.persistent||low.detailVisible)throw Error('Low tier failed');await page.screenshot({path:`${out}/marina-low.png`});
  const restored=await page.evaluate(()=>{const g=window.__game();g.overlay.querySelector('[data-act="q-high"]').click();g.overlay.classList.remove('show');return g.scenery.group.getObjectByName('Jeddah — marina railings, mast and berth detail').visible;});
  if(!restored||errors.length)throw Error(JSON.stringify({restored,errors}));
  await writeFile(`${out}/report.json`,JSON.stringify({info,low,restored,errors},null,2));console.log(JSON.stringify({info,low,restored,errors}));
}finally{await browser.close();}
