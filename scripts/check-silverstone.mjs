// Start integrated Vite, then: BASE_URL=http://127.0.0.1:5199 node scripts/check-silverstone.mjs
import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';

const base=process.env.BASE_URL??'http://127.0.0.1:5199';
const output='scratch/silverstone-2026';await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`${r.status()} ${r.url()}`);});
  await page.goto(`${base}/?track=silverstone&auto=1&gfx=high`,{waitUntil:'networkidle'});
  await page.evaluate(async()=>{await window.__game().scenery.ready;});
  const result=await page.evaluate(()=>{
    const g=window.__game(),render=g.pipeline.render;g.pipeline.render=()=>{};
    try {
      for(let step=0;step<36000;step++){g.update(1/60);if(g.timer.lastLapMs!=null)break;}
      const detail=g.scenery.group.userData.silverstone;
      return {length:g.track.length,lapMs:g.timer.lastLapMs,landmarks:detail?.landmarks.map(l=>l.name),
        instances:detail?.instanceCounts,terrainVertices:g.terrain.mesh.children[0].geometry.attributes.position.count};
    }finally{g.pipeline.render=render;}
  });
  if(result.lapMs==null||!result.landmarks?.includes('Wing')||Math.abs(result.length-5891)>20)
    throw new Error(`Silverstone integration failed: ${JSON.stringify(result)}`);
  for(const tier of ['high','low']) {
    await page.evaluate(tier=>{
      const g=window.__game(),p=g.scenery.group.userData.silverstone.landmarks[0].pose;
      g.state='paused';g.pipeline.setQuality(tier);g.setShadowQuality(tier);
      g.camera.position.set(p.x-p.tx*160-p.nx*120,p.y+45,p.z-p.tz*160-p.nz*120);
      g.camera.lookAt(p.x,p.y+7,p.z);g.hud.el.style.display='none';
      g.pipeline.render(g.scene,g.camera);
    },tier);
    await page.screenshot({path:`${output}/integrated-wing-${tier}.png`});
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
