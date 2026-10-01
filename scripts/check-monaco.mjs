// Isolated integration: no shared layout edits. Requires Vite at CHECK_URL.
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const base=process.env.CHECK_URL??'http://127.0.0.1:5203';
const output='scratch/monaco-ocean-v2';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:720}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text());});
page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`HTTP ${r.status()} ${r.url()}`);});
await page.route('**/src/track/layouts.js',async route=>{
  const response=await route.fetch();let text=await response.text();
  text="import { circuit as monacoCircuit } from '/src/track/circuits/monaco.js';\n"+text;
  text+="\nObject.assign(TRACKS.find(t=>t.id==='monaco'),monacoCircuit);\n";
  await route.fulfill({response,body:text});
});
// Optional source override for isolated QA; integrated checkouts use served terrain.
if(process.env.CHECK_TERRAIN_SOURCE)await page.route('**/src/track/terrain.js',async route=>{
  const response=await route.fetch(),local=await response.text();
  const importLine=local.split('\n').find(line=>line.startsWith('import * as THREE'));
  const source=await readFile(process.env.CHECK_TERRAIN_SOURCE,'utf8');
  const body=source.replace(/^import \* as THREE.*$/m,importLine);
  await route.fulfill({contentType:'application/javascript',body});
});
const assert=(ok,message)=>{if(!ok)throw new Error(message);};
try{
  await page.goto(`${base}/?track=monaco&auto=1&gfx=high`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>typeof window.__game==='function'&&window.__game()?.scenery,{timeout:60000});
  await page.evaluate(async()=>{await window.__game().scenery.ready;});
  const lap=await page.evaluate(()=>{
    const g=window.__game();g.renderer.setAnimationLoop(null);const render=g.pipeline.render;g.pipeline.render=()=>{};
    for(let step=0;step<36000&&g.timer.lastLapMs==null;step++)g.update(1/60);
    g.pipeline.render=render;g.state='paused';
    const ss=g.track.samples;
    const joins=ss.map(s=>({error:g.terrain.heightAt(s.pos.x,s.pos.z)-s.pos.y,grade:s.grade}));
    const terrain=g.terrain.mesh.children[0],geo=terrain.geometry,pos=geo.attributes.position,params=geo.parameters,nx=params.widthSegments,nz=params.heightSegments;
    function meshY(x,z){
      const fx=(x-terrain.position.x+params.width/2)/params.width*nx,fz=(z-terrain.position.z+params.height/2)/params.height*nz;
      const c=Math.max(0,Math.min(nx-1,Math.floor(fx))),r=Math.max(0,Math.min(nz-1,Math.floor(fz))),u=fx-c,v=fz-r,a=r*(nx+1)+c;
      const y00=pos.getY(a),y10=pos.getY(a+1),y01=pos.getY(a+nx+1),y11=pos.getY(a+nx+2);
      return u+v<=1?y00+(y10-y00)*u+(y01-y00)*v:y11+(y01-y11)*(1-u)+(y10-y11)*(1-v);
    }
    const meshJoins=ss.flatMap((s,i)=>[-g.track.halfWidth,0,g.track.halfWidth].map(off=>({i,off,diff:meshY(s.pos.x+s.normal.x*off,s.pos.z+s.normal.z*off)-s.pos.y,query:g.terrain.heightAt(s.pos.x+s.normal.x*off,s.pos.z+s.normal.z*off)-s.pos.y})));
    const worst=meshJoins.reduce((a,b)=>a.diff>b.diff?a:b),low=meshJoins.reduce((a,b)=>a.diff<b.diff?a:b);
    return {length:g.track.length,lapMs:g.timer.lastLapMs,range:Math.max(...ss.map(s=>s.pos.y))-Math.min(...ss.map(s=>s.pos.y)),
      terrainVertices:g.terrain.mesh.children[0].geometry.attributes.position.count,
      timingId:g.layout.timingId,bestSaved:!!localStorage.getItem(`f1kart:best:${g.layout.timingId}`),
      roadJoinMax:Math.max(...joins.map(j=>Math.abs(j.error))),meshJoinMax:worst.diff,meshJoinMin:low.diff,worstJoin:worst,lowJoin:low,maxGrade:Math.max(...joins.map(j=>Math.abs(j.grade))),
      marineStructures:g.scenery.group.userData.monacoMarineStructures.length,city:g.scenery.group.userData.monacoFootprints.length,tunnel:g.scenery.group.userData.monacoTunnel,harbour:g.scenery.group.userData.monacoHarbour};
  });
  assert(lap.lapMs&&lap.bestSaved,'Full lap or timing failed');assert(lap.range>40,'Existing climb lost');
  assert(lap.roadJoinMax<.05&&lap.meshJoinMax<.02&&lap.meshJoinMin>-.3,`Ground/road displayed join failed: ${JSON.stringify(lap)}`);assert(lap.city>150&&lap.harbour.yachts>10,'City/marina placement failed');
  const marineClearance=await page.evaluate(async()=>{
    const {footprintClear}=await import('/src/track/scenery/monaco-detail.js');
    const g=window.__game(),structures=g.scenery.group.userData.monacoMarineStructures;
    return {count:structures.length,intrusions:structures.filter(p=>!footprintClear(g.track.samples,p.x,p.z,p.w,p.d,p.angle,p.margin))};
  });
  assert(marineClearance.count>100&&marineClearance.intrusions.length===0,'A marine structure intrudes into a road branch');
  for(const [name,f] of [['start',.01],['casino',.29],['hairpin',.37],['tunnel',.5],['harbour',.67],['pool',.76]]){
    await page.evaluate(f=>{
      const g=window.__game(),i=Math.floor(g.track.samples.length*f),s=g.track.samples[i];
      g.physics.place(s.pos,Math.atan2(s.tangent.x,s.tangent.z));g.locator.reset(i);g.chase.snapTo(g.physics.position,g.physics.heading);
      g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});g.state='running';g.update(1/60);g.state='paused';g.hud.hideLights();
      for(const el of g.hud.el.querySelectorAll('.hud-toast, .hud-banner'))el.style.display='none';g.pipeline.render(g.scene,g.camera);
    },f);await page.screenshot({path:`${output}/${name}-high.png`});
  }
  const marineViews=[['quay-facing',.76,[-185,5,285]],['rascasse-sea',.9,[160,5,480]],['tunnel-seaward',.515,[850,3,-80]]];
  for(const [name,f,target] of marineViews){
    await page.evaluate(({f,target})=>{
      const g=window.__game(),i=Math.floor(g.track.samples.length*f),s=g.track.samples[i];
      g.physics.place(s.pos,Math.atan2(s.tangent.x,s.tangent.z));g.locator.reset(i);
      g.camera.position.set(s.pos.x-s.tangent.x*3,s.pos.y+4,s.pos.z-s.tangent.z*3);
      g.camera.up.set(0,1,0);g.camera.lookAt(...target);g.pipeline.render(g.scene,g.camera);
    },{f,target});await page.screenshot({path:`${output}/${name}-high.png`});
  }
  const animation=await page.evaluate(()=>{
    const g=window.__game(),mesh=g.scenery.group.children.find(o=>o.name.startsWith('Curved varied motor'));
    const y0=mesh.instanceMatrix.array[13],time0=g.scenery.group.userData.monacoMarineTime;
    g.scenery.update(1.7);g.pipeline.render(g.scene,g.camera);
    return {timeBefore:time0,timeAfter:g.scenery.group.userData.monacoMarineTime,yBefore:y0,yAfter:mesh.instanceMatrix.array[13]};
  });
  assert(animation.timeAfter>animation.timeBefore&&Math.abs(animation.yAfter-animation.yBefore)>.001,'Ocean/yacht animation did not advance');
  const rendering=await page.evaluate(()=>{const g=window.__game(),before=g.renderer.info.autoReset;g.renderer.info.autoReset=false;g.renderer.info.reset();g.pipeline.render(g.scene,g.camera);const result={calls:g.renderer.info.render.calls,triangles:g.renderer.info.render.triangles,geometries:g.renderer.info.memory.geometries,textures:g.renderer.info.memory.textures};g.renderer.info.autoReset=before;return result;});
  await page.evaluate(()=>window.__game().overlay.classList.add('show'));
  await page.locator('[data-act="q-low"]').click();
  const low=await page.evaluate(()=>{const g=window.__game();g.overlay.classList.remove('show');g.pipeline.render(g.scene,g.camera);return {quality:g.pipeline.quality,detailVisible:g.scenery.group.children.find(o=>o.name==='Monaco high graphics facade and marina detail').visible};});
  assert(low.quality==='low'&&!low.detailVisible,'Live low graphics group toggle failed');
  await page.screenshot({path:`${output}/harbour-low.png`});
  await page.evaluate(()=>window.__game().overlay.classList.add('show'));
  await page.locator('[data-act="q-high"]').click();
  const high=await page.evaluate(()=>{const g=window.__game();g.overlay.classList.remove('show');g.pipeline.render(g.scene,g.camera);return {quality:g.pipeline.quality,detailVisible:g.scenery.group.children.find(o=>o.name==='Monaco high graphics facade and marina detail').visible};});
  assert(high.quality==='high'&&high.detailVisible,'Live high graphics restore failed');
  await page.evaluate(()=>{
    const g=window.__game(),s=g.track.samples,xs=s.map(p=>p.pos.x),zs=s.map(p=>p.pos.z),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
    g.scene.fog=null;g.camera.near=5;g.camera.far=10000;g.camera.updateProjectionMatrix();g.camera.position.set(cx+180,2050,cz+100);g.camera.up.set(0,0,-1);g.camera.lookAt(cx,0,cz);g.hud.el.style.display='none';g.pipeline.render(g.scene,g.camera);
  });await page.screenshot({path:`${output}/overview.png`});
  await page.goto(`${base}/?track=monaco&gfx=high`,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>typeof window.__game==='function'&&window.__game()?.scenery,{timeout:60000});
  await page.evaluate(()=>{const g=window.__game();g.renderer.setAnimationLoop(null);g.pipeline.render=()=>{};g.state='running';g.hud.hideLights();});
  await page.keyboard.down('w');const speed=await page.evaluate(()=>{const g=window.__game();for(let i=0;i<90;i++)g.update(1/60);return g.physics.fwd;});
  await page.keyboard.up('w');await page.keyboard.down('s');const braking=await page.evaluate(()=>{const g=window.__game();for(let i=0;i<20;i++)g.update(1/60);return g.physics.fwd;});await page.keyboard.up('s');
  assert(speed>5&&braking<speed,'Acceleration/braking failed');await page.keyboard.down('a');
  const steering=await page.evaluate(()=>{const g=window.__game(),before=g.physics.heading;for(let i=0;i<12;i++)g.update(1/60);return Math.abs(g.physics.heading-before);});await page.keyboard.up('a');assert(steering>.001,'Steering failed');
  await page.keyboard.press('Escape');const paused=await page.evaluate(()=>{const g=window.__game(),t=g.timer.currentMs;g.update(1);return g.state==='paused'&&g.timer.currentMs===t;});assert(paused,'Pause failed');await page.keyboard.press('Escape');
  const offtrack=await page.evaluate(()=>{const g=window.__game(),s=g.track.samples[g.locator.prev];g.physics.position.copy(s.pos).addScaledVector(s.normal,s.bound+20);g.update(1/60);const at=g.locator.update(g.physics.position);return {lateral:Math.abs(at.lateral),limit:g.track.samples[at.index].bound};});assert(offtrack.lateral<=offtrack.limit+.2,'Boundary clamp failed');
  await page.keyboard.down('r');const reset=await page.evaluate(()=>{const g=window.__game();g.update(1/60);return Math.abs(g.locator.update(g.physics.position).lateral);});await page.keyboard.up('r');assert(reset<.2,'Reset failed');assert(errors.length===0,errors.join('\n'));
  const report={...lap,marineClearance,animation,rendering,low,high,controls:{speed,braking,steering,paused,offtrack,reset},errors};
  await writeFile(`${output}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}catch(error){console.error(JSON.stringify({errors}));throw error;}finally{await browser.close();}
