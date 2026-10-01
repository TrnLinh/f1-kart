// Start Vite then run node scripts/check-interlagos.mjs http://127.0.0.1:5199
// --isolated previews owned files on the Spa checkpoint using in-memory HTTP
// module adaptation. It never edits shared files. Omit after integration.
import { chromium } from 'playwright-core';
import { mkdir,writeFile } from 'node:fs/promises';
const base=process.argv.find(a=>a.startsWith('http'))??'http://127.0.0.1:5199';
const isolated=process.argv.includes('--isolated');
await mkdir('scratch/interlagos-2026',{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`HTTP ${r.status()} ${r.url()}`);});
  if(isolated) {
    await page.route(/\/src\/track\/(layouts|builder|terrain|scenery\/index)\.js(?:\?.*)?$/,async route=>{
      const response=await route.fetch();let body=await response.text();
      const path=new URL(route.request().url()).pathname;
      if(path.endsWith('/layouts.js')) body+='\nimport {circuit as interlagosCircuit} from "/src/track/circuits/interlagos.js";\nObject.assign(TRACKS.find(t=>t.id==="interlagos"),interlagosCircuit);';
      if(path.endsWith('/scenery/index.js')) body=body.replace('THEMES[layout.theme.name]?.(ctx);',
        'ctx.qualityGroups=[];ctx.quality="high";(layout.detailScenery ?? THEMES[layout.theme.name])?.(ctx);')+'\n';
      if(path.endsWith('/builder.js')) body=body.replace('if (layout.geography) addSpaBarriers(group, samples);',
        'if (layout.barrierStyle === "spa") addSpaBarriers(group, samples);');
      if(path.endsWith('/terrain.js')) body=body.replace('trackData.layout.geography.imagery.bounds',
        '(trackData.layout.geography.imagery?.bounds ?? [minX,minZ,minX+width,minZ+depth])')
        .replace('typeof document === "undefined" ? null :','typeof document === "undefined" || !trackData.layout.geography.imagery ? null :')
        .replace('(columns - 1) * 2, (rows - 1) * 2','(columns - 1) * 4, (rows - 1) * 4');
      await route.fulfill({response,body});
    });
  }
  await page.goto(`${base}/?track=interlagos&auto=1&gfx=high`,{waitUntil:'networkidle'});
  await page.evaluate(async()=>{await window.__game().scenery.ready;});
  const report=await page.evaluate(()=>{
    const g=window.__game(),render=g.pipeline.render;g.pipeline.render=()=>{};
    try {
      for(let i=0;i<36000;i++){g.update(1/60);if(g.timer.lastLapMs!=null)break;}
      const mesh=g.terrain.mesh.children[0],p=mesh.geometry.parameters,pos=mesh.geometry.attributes.position;
      const grid=(r,c)=>pos.getY(r*(p.widthSegments+1)+c);
      const displayHeight=(x,z)=>{
        const fc=(x-mesh.position.x+p.width/2)/p.width*p.widthSegments;
        const fr=(z-mesh.position.z+p.height/2)/p.height*p.heightSegments;
        const c=Math.floor(fc),r=Math.floor(fr),u=fc-c,v=fr-r;
        const a=grid(r,c),b=grid(r,c+1),d=grid(r+1,c),e=grid(r+1,c+1);
        return u+v<=1?a+(b-a)*u+(d-a)*v:e+(b-e)*(1-v)+(d-e)*(1-u);
      };
      let maxGroundExcessM=-Infinity;
      for(const s of g.track.samples) for(const side of [-.9,0,.9]) {
        const off=side*g.track.halfWidth;
        maxGroundExcessM=Math.max(maxGroundExcessM,displayHeight(s.pos.x+s.normal.x*off,s.pos.z+s.normal.z*off)-s.pos.y);
      }
      return {lengthM:g.track.length,lapMs:g.timer.lastLapMs,maxGroundExcessM,
        terrainVertices:g.terrain.mesh.children[0].geometry.attributes.position.count,
        landmarks:g.scenery.group.userData.interlagos};
    } finally {g.pipeline.render=render;}
  });
  if(report.lapMs==null||report.landmarks?.garages!==23||report.maxGroundExcessM>.05)throw Error(`Runtime incomplete ${JSON.stringify(report)}`);
  report.controls=await page.evaluate(()=>{
    const g=window.__game(),render=g.pipeline.render;g.pipeline.render=()=>{};
    try {
      const sample=g.track.samples[12],heading=Math.atan2(sample.tangent.x,sample.tangent.z);
      g.physics.place(sample.pos,heading);g.locator.reset(12);g.state='running';
      g.input.get=()=>({throttle:1,brake:0,steer:0,reset:false});
      for(let i=0;i<90;i++)g.update(1/60);
      const acceleratedMps=g.physics.forwardSpeed;
      g.input.get=()=>({throttle:0,brake:1,steer:0,reset:false});
      for(let i=0;i<60;i++)g.update(1/60);
      const brakedMps=g.physics.forwardSpeed;
      g.physics.place(sample.pos,heading);g.locator.reset(12);
      g.input.get=()=>({throttle:1,brake:0,steer:.55,reset:false});
      for(let i=0;i<60;i++)g.update(1/60);
      const steeringDelta=Math.abs(g.physics.heading-heading);
      const off=sample.pos.clone().addScaledVector(sample.normal,g.track.halfWidth+4);
      g.physics.place(off,heading);g.locator.reset(12);
      g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});g.update(1/60);
      const offTrackLateral=Math.abs(g.locator.update(g.physics.position).lateral);
      g.input.get=()=>({throttle:0,brake:0,steer:0,reset:true});g.update(1/60);
      const resetLateral=Math.abs(g.locator.update(g.physics.position).lateral);
      g.state='paused';const before=g.physics.position.clone();g.update(1/60);
      const pauseMovementM=before.distanceTo(g.physics.position);
      return {acceleratedMps,brakedMps,steeringDelta,offTrackLateral,resetLateral,pauseMovementM};
    } finally {g.pipeline.render=render;}
  });
  const controls=report.controls;
  if(!(controls.acceleratedMps>10&&controls.brakedMps<controls.acceleratedMps&&controls.steeringDelta>.1&&controls.offTrackLateral>5.5&&controls.resetLateral<.05&&controls.pauseMovementM===0))throw Error(`Control check failed ${JSON.stringify(controls)}`);
  for(const [name,distance] of [['pits',80],['senna-s',360],['opposite-straight',1600],['climb',3650]]) {
    await page.evaluate(distance=>{
      const g=window.__game();const s=g.track.samples.reduce((a,b)=>Math.abs(a.dist-distance)<Math.abs(b.dist-distance)?a:b);
      const heading=Math.atan2(s.tangent.x,s.tangent.z);g.physics.place(s.pos,heading);
      g.locator.reset(g.track.samples.indexOf(s));g.chase.snapTo(g.physics.position,heading);
      g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});g.state='running';g.update(1/60);g.state='paused';g.hud.hideLights();
      for(const el of g.hud.el.querySelectorAll('.hud-toast, .hud-banner, .hud-lights'))el.style.display='none';
    },distance);
    await page.screenshot({path:`scratch/interlagos-2026/${name}-high.png`});
  }
  await page.evaluate(()=>{
    const g=window.__game();g.scene.fog=null;g.hud.el.style.display='none';
    g.camera.near=5;g.camera.updateProjectionMatrix();
    g.camera.position.set(100,1150,400);g.camera.up.set(0,0,-1);g.camera.lookAt(0,0,0);g.pipeline.render(g.scene,g.camera);
  });
  await page.screenshot({path:'scratch/interlagos-2026/overview-high.png'});
  await page.evaluate(()=>{
    const g=window.__game();g.pipeline.setQuality('low');g.setShadowQuality?.('low');
    g.scenery.group.traverse(o=>{if(o.name==='Interlagos seats, glazing and roof detail')o.visible=false;});
    g.pipeline.render(g.scene,g.camera);
  });
  await page.screenshot({path:'scratch/interlagos-2026/overview-low.png'});
  report.errors=errors;report.isolated=isolated;
  if(errors.length)throw Error(errors.join('\n'));
  await writeFile('scratch/interlagos-2026/validation.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
} finally {await browser.close();}
