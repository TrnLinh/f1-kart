// Isolated city replacement while the tunnel worker changes a different file.
import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';
const base=process.env.CHECK_URL??'http://127.0.0.1:5199',output='scratch/monaco-city-v3';
await mkdir(output,{recursive:true});const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text());});
await page.route('**/src/track/scenery/monaco-detail.js',async route=>{const response=await route.fetch();const source=await response.text();const body=source.includes('monacoCity(ctx,detail,')?source:"import { monacoCity } from '/src/track/scenery/monaco-city.js';\n"+source.replace('city(ctx,detail);streets(ctx,detail);','monacoCity(ctx,detail,footprintClear);streets(ctx,detail);');await route.fulfill({response,body});});
try{
  await page.goto(`${base}/?track=monaco&auto=1&gfx=high`);await page.waitForFunction(()=>window.__game?.()?.scenery,{timeout:60000});
  await page.evaluate(()=>{const g=window.__game();g.renderer.setAnimationLoop(null);g.state='paused';g.hud.hideLights();});
  const report=await page.evaluate(async()=>{const g=window.__game(),data=g.scenery.group.userData,{footprintClear}=await import('/src/track/scenery/monaco-detail.js');return {city:data.monacoCity,landmarks:data.monacoLandmarks.map(p=>({id:p.id,x:p.x,z:p.z,y:p.y,features:p.features,footprints:p.footprints?.length})),intrusions:data.monacoFootprints.filter(p=>!footprintClear(g.track.samples,p.x,p.z,p.w,p.d,p.angle,p.margin)),triangles:g.renderer.info.render.triangles};});
  for(const [name,f] of [['approach-casino',.204],['casino',.232],['hairpin',.367],['start-dense',.01],['ostende',.13]]){await page.evaluate(f=>{const g=window.__game(),i=Math.floor(f*g.track.samples.length),s=g.track.samples[i];g.physics.place(s.pos,Math.atan2(s.tangent.x,s.tangent.z));g.locator.reset(i);g.chase.snapTo(g.physics.position,g.physics.heading);g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});g.state='running';g.update(1/60);g.state='paused';g.pipeline.render(g.scene,g.camera);},f);await page.screenshot({path:`${output}/${name}.png`});}
  for(const [name,pos,target] of [['casino-square',[215,75,-290],[260,45,-225]],['fairmont',[630,110,-280],[380,35,-260]],['church',[-405,35,-150],[-360,20,-90]],['overview',[-200,980,560],[0,0,0]]]){await page.evaluate(({pos,target})=>{const g=window.__game();g.scene.fog=null;g.camera.near=1;g.camera.far=10000;g.camera.updateProjectionMatrix();g.camera.position.set(...pos);g.camera.up.set(0,1,0);g.camera.lookAt(...target);g.hud.el.style.display='none';g.pipeline.render(g.scene,g.camera);},{pos,target});await page.screenshot({path:`${output}/${name}.png`});}
  report.errors=errors;await writeFile(`${output}/report.json`,JSON.stringify(report,null,2));if(errors.length||report.intrusions.length)throw new Error(JSON.stringify(report));console.log(JSON.stringify(report));
}finally{await browser.close();}
