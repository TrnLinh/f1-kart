// Track-owned preview injection keeps shared layouts.js untouched in worktrees.
// Start this worktree's Vite on 5216. After integration set
// SINGAPORE_CHECK_INTEGRATED=1 and TRACK_CHECK_URL to the coordinator's server.
import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';
const base=process.env.TRACK_CHECK_URL ?? 'http://127.0.0.1:5216';
const output=process.env.TRACK_CHECK_OUTPUT ?? 'scratch/singapore-2026-v1';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const assert=(ok,message)=>{if(!ok)throw new Error(message);};
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`HTTP ${r.status()} ${r.url()}`);});
  if(process.env.SINGAPORE_CHECK_INTEGRATED!=='1')await page.route(/\/src\/track\/layouts\.js(?:\?|$)/,async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:(await response.text())+`\nimport { circuit as singapore2026 } from '/src/track/circuits/singapore.js';\nObject.assign(TRACKS.find(t=>t.id==='singapore'), singapore2026);\n`});
  });
  await page.goto(`${base}/?track=singapore&auto=1&gfx=high`,{waitUntil:'networkidle'});
  await page.evaluate(async()=>{await window.__game().scenery.ready;});
  const report=await page.evaluate(()=>{
    const g=window.__game();g.renderer.setAnimationLoop(null);
    g.overlay.querySelector('[data-act="restart"]').click();
    const render=g.pipeline.render;g.pipeline.render=()=>{};
    try {for(let i=0;i<36000&&g.timer.lastLapMs==null;i++)g.update(1/60);}
    finally {g.pipeline.render=render;}
    g.state='paused';
    let maxGroundQueryJoin=0,maxGrade=0,lights=0,meshes=0,instances=0,groundIntrusion=-Infinity;
    const terrain=g.terrain.mesh.children[0],geo=terrain.geometry,p=geo.parameters,vertices=geo.attributes.position;
    const meshHeight=(x,z)=>{
      const col=(x-terrain.position.x+p.width/2)/p.width*p.widthSegments,row=(z-terrain.position.z+p.height/2)/p.height*p.heightSegments;
      if(col<0||row<0||col>=p.widthSegments||row>=p.heightSegments)return null;
      const c=Math.floor(col),r=Math.floor(row),u=col-c,v=row-r,a=r*(p.widthSegments+1)+c,b=a+p.widthSegments+1,d=a+1,cc=b+1;
      return terrain.position.y+(u+v<=1?vertices.getY(a)*(1-u-v)+vertices.getY(b)*v+vertices.getY(d)*u:vertices.getY(b)*(1-u)+vertices.getY(cc)*(u+v-1)+vertices.getY(d)*(1-v));
    };
    for(const s of g.track.samples)for(const side of [-1,0,1]){const h=meshHeight(s.pos.x+s.normal.x*g.track.halfWidth*side,s.pos.z+s.normal.z*g.track.halfWidth*side);if(h!=null)groundIntrusion=Math.max(groundIntrusion,h-s.pos.y);}
    for(const s of g.track.samples){maxGrade=Math.max(maxGrade,Math.abs(s.grade));for(const side of [-1,1])maxGroundQueryJoin=Math.max(maxGroundQueryJoin,Math.abs(g.terrain.heightAt(s.pos.x+s.normal.x*g.track.halfWidth*side,s.pos.z+s.normal.z*g.track.halfWidth*side)-s.pos.y));}
    g.scenery.group.traverse(o=>{if(o.isLight)lights++;if(o.isMesh){meshes++;instances+=o.isInstancedMesh?o.count:0;}});
    return {length:g.track.length,lapMs:g.timer.lastLapMs,samples:g.track.samples.length,timingId:g.layout.timingId,
      groundIntrusion,heightRange:Math.max(...g.track.samples.map(s=>s.pos.y))-Math.min(...g.track.samples.map(s=>s.pos.y)),maxGrade,maxGroundQueryJoin,
      estimated:g.layout.geography.elevation.estimated,fingerprint:g.layout.geography.elevation.exactLocationFingerprint,
      flyer:g.scenery.group.children[0].children.some(o=>o.userData.singaporeFlyer),lights,meshes,instances,
      terrainVertices:g.terrain.mesh.children[0].geometry.attributes.position.count};
  });
  assert(report.lapMs!=null&&report.length>4800&&report.length<5000,'Metric Singapore lap failed '+JSON.stringify(report));
  assert(report.flyer&&report.lights===0,'Flyer or no-additional-light check failed');
  if(process.env.SINGAPORE_CHECK_INTEGRATED==='1')assert(report.groundIntrusion<0.05,'Rendered terrain intrudes into road '+report.groundIntrusion);
  for(const [name,d] of [['pits',75],['turn1',410],['raffles',1180],['padang',2380],['esplanade',3420],['new-straight',3820],['flyer',4510]]) {
    await page.evaluate(distance=>{
      const g=window.__game(),s=g.track.samples.reduce((a,b)=>Math.abs(b.dist-distance)<Math.abs(a.dist-distance)?b:a);
      const i=g.track.samples.indexOf(s),heading=Math.atan2(s.tangent.x,s.tangent.z);
      g.physics.place(s.pos,heading);g.locator.reset(i);g.chase.snapTo(g.physics.position,heading);
      g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});g.state='running';g.update(1/60);g.state='paused';g.hud.hideLights();
      for(const el of g.hud.el.querySelectorAll('.hud-toast,.hud-banner,.hud-lights'))el.style.display='none';
      g.pipeline.render(g.scene,g.camera);
    },d);
    await page.screenshot({path:`${output}/${name}-high.png`});
  }
  const rendering=await page.evaluate(()=>{
    const g=window.__game(),previous=g.renderer.info.autoReset;g.renderer.info.autoReset=false;g.renderer.info.reset();g.pipeline.render(g.scene,g.camera);
    const v={calls:g.renderer.info.render.calls,triangles:g.renderer.info.render.triangles,geometries:g.renderer.info.memory.geometries,textures:g.renderer.info.memory.textures};g.renderer.info.autoReset=previous;g.overlay.classList.add('show');return v;
  });
  await page.locator('[data-act="q-low"]').click();
  report.low=await page.evaluate(()=>{const g=window.__game();g.overlay.classList.remove('show');g.pipeline.render(g.scene,g.camera);return {quality:g.pipeline.quality,detailVisible:g.scenery.group.children.find(o=>o.userData.singaporeHighDetail).visible};});
  assert(report.low.quality==='low'&&!report.low.detailVisible,'Live low tier failed');
  await page.screenshot({path:`${output}/flyer-low.png`});
  await page.evaluate(()=>window.__game().overlay.classList.add('show'));
  await page.locator('[data-act="q-high"]').click();
  report.high=await page.evaluate(()=>{const g=window.__game();g.overlay.classList.remove('show');return {quality:g.pipeline.quality,detailVisible:g.scenery.group.children.find(o=>o.userData.singaporeHighDetail).visible};});
  assert(report.high.quality==='high'&&report.high.detailVisible,'Live high tier failed');
  await page.evaluate(()=>{
    const g=window.__game();g.scene.fog=null;g.camera.near=5;g.camera.far=10000;g.camera.updateProjectionMatrix();
    g.camera.position.set(0,1850,120);g.camera.up.set(0,0,-1);g.camera.lookAt(0,0,120);g.hud.el.style.display='none';g.pipeline.render(g.scene,g.camera);
  });
  await page.screenshot({path:`${output}/overview-high.png`});
  await page.goto(`${base}/?track=singapore&gfx=high`,{waitUntil:'networkidle'});
  await page.evaluate(async()=>{const g=window.__game();await g.scenery.ready;g.renderer.setAnimationLoop(null);g.state='running';g.hud.hideLights();g.pipeline.render=()=>{};});
  await page.keyboard.down('w');report.speed=await page.evaluate(()=>{const g=window.__game();for(let i=0;i<90;i++)g.update(1/60);return g.physics.fwd;});await page.keyboard.up('w');
  await page.keyboard.down('s');report.braking=await page.evaluate(()=>{const g=window.__game();for(let i=0;i<20;i++)g.update(1/60);return g.physics.fwd;});await page.keyboard.up('s');
  assert(report.speed>5&&report.braking<report.speed,'Acceleration/braking failed');
  await page.keyboard.down('a');report.steering=await page.evaluate(()=>{const g=window.__game(),old=g.physics.heading;for(let i=0;i<12;i++)g.update(1/60);return Math.abs(old-g.physics.heading);});await page.keyboard.up('a');assert(report.steering>0.001,'Steering failed');
  await page.keyboard.press('Escape');report.paused=await page.evaluate(()=>{const g=window.__game(),old=g.timer.currentMs;g.update(1);return g.state==='paused'&&g.timer.currentMs===old;});assert(report.paused,'Pause failed');await page.keyboard.press('Escape');
  report.offtrack=await page.evaluate(()=>{const g=window.__game(),s=g.track.samples[g.locator.prev];g.physics.position.copy(s.pos).addScaledVector(s.normal,s.bound+20);g.update(1/60);const a=g.locator.update(g.physics.position);return {lateral:Math.abs(a.lateral),limit:g.track.samples[a.index].bound};});assert(report.offtrack.lateral<=report.offtrack.limit+0.2,'Wall clamp failed');
  await page.keyboard.down('r');report.reset=await page.evaluate(()=>{const g=window.__game();g.update(1/60);return Math.abs(g.locator.update(g.physics.position).lateral);});await page.keyboard.up('r');assert(report.reset<0.2,'Reset failed');
  report.minimap=await page.evaluate(()=>window.__game().hud.el.querySelector('canvas')?.width>0);assert(report.minimap,'Minimap missing');
  report.rendering=rendering;report.errors=errors;assert(errors.length===0,errors.join('\n'));
  await writeFile(`${output}/report.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
} finally {await browser.close();}
