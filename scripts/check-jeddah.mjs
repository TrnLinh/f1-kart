// npm run dev -- --host 127.0.0.1 --port 5217
// node scripts/check-jeddah.mjs --isolated
// The route appends this NEW full layout without editing shared integration.
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';
const base=process.env.JEDDAH_URL??'http://127.0.0.1:5217';
const isolated=process.argv.includes('--isolated'),output='scratch/jeddah-2026';
await mkdir(output,{recursive:true});
const assert=(ok,message)=>{if(!ok)throw new Error(message);};
const browser=await chromium.launch({channel:'chrome',headless:true});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('favicon.ico'))errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(`HTTP ${r.status()} ${r.url()}`);});
  if(isolated)await page.route('**/src/track/layouts.js',async route=>{
    const response=await route.fetch();await route.fulfill({response,body:await response.text()+"\nimport {circuit as JEDDAH} from '/src/track/circuits/jeddah.js'; TRACKS.push(JEDDAH);"});
  });
  const report={isolated,tiers:{},errors};
  for(const quality of ['high','low']) {
    await page.goto(`${base}/?track=jeddah&auto=1&gfx=${quality}`,{waitUntil:'networkidle'});
    await page.evaluate(async()=>{const g=window.__game();await g.scenery.ready;g.renderer.setAnimationLoop(null);g.overlay.querySelector('[data-act="restart"]').click();});
    const lap=await page.evaluate(()=>{
      const g=window.__game(),render=g.pipeline.render;g.pipeline.render=()=>{};
      try {
        for(let step=0;step<36000&&g.timer.lastLapMs==null;step++)g.update(1/60);
        g.state='paused';
        const terrain=g.terrain.mesh.children[0],geo=terrain.geometry,p=geo.parameters,vertices=geo.attributes.position;
        const meshHeight=(x,z)=>{
          const col=(x-terrain.position.x+p.width/2)/p.width*p.widthSegments,row=(z-terrain.position.z+p.height/2)/p.height*p.heightSegments;
          if(col<0||row<0||col>=p.widthSegments||row>=p.heightSegments)return null;
          const c=Math.floor(col),r=Math.floor(row),u=col-c,v=row-r,a=r*(p.widthSegments+1)+c,b=a+p.widthSegments+1,d=a+1,cc=b+1;
          return terrain.position.y+(u+v<=1?vertices.getY(a)*(1-u-v)+vertices.getY(b)*v+vertices.getY(d)*u:
            vertices.getY(b)*(1-u)+vertices.getY(cc)*(u+v-1)+vertices.getY(d)*(1-v));
        };
        const edgeIntrusions={'-1':-Infinity,'1':-Infinity};
        for(const s of g.track.samples)for(const side of [-1,1]){
          const height=meshHeight(s.pos.x+s.normal.x*g.track.halfWidth*side,s.pos.z+s.normal.z*g.track.halfWidth*side);
          if(height!=null)edgeIntrusions[side]=Math.max(edgeIntrusions[side],height-s.pos.y);
        }
        let meshes=0,instances=0,visibleDetailGroups=0;
        g.scenery.group.traverse(o=>{if(o.isMesh)meshes++;if(o.isInstancedMesh)instances+=o.count;if(o.userData.jeddahTierDetail&&o.visible)visibleDetailGroups++;});
        const meta=g.scenery.group.userData;
        return {length:g.track.length,lapMs:g.timer.lastLapMs,timingId:g.layout.timingId,bestSaved:localStorage.getItem(`f1kart:best:${g.layout.timingId}`)!=null,
          id:g.layout.id,season:g.layout.targetSeason,eventStatus:g.layout.reconstruction.eventStatus,meshes,instances,visibleDetailGroups,edgeIntrusions,
          terrainVertices:vertices.count,scenery:{pitComplex:meta.pitComplex,grandstands:meta.grandstands,skylineTowers:meta.skylineTowers,palms:meta.palms,floodlights:meta.floodlights,fencePanels:meta.fencePanels,dynamicLights:meta.dynamicLights},
          minimap:!!g.hud.el.querySelector('canvas'),roadElevationRange:Math.max(...g.track.samples.map(s=>s.pos.y))-Math.min(...g.track.samples.map(s=>s.pos.y))};
      }finally{g.pipeline.render=render;}
    });
    assert(lap.id==='jeddah'&&lap.lapMs!=null&&lap.bestSaved,'Jeddah full-lap/timing integration failed');
    assert(lap.scenery.pitComplex&&lap.scenery.skylineTowers===28&&lap.scenery.dynamicLights===0,'Jeddah scenery integration failed');
    assert(Object.values(lap.edgeIntrusions).every(h=>h<.02),'Rendered terrain intrudes above outer asphalt edge');
    report.tiers[quality]=lap;
    for(const [name,distance] of [['pits',120],['first-corners',500],['coast',2900],['return',4800]]) {
      await page.evaluate(distance=>{
        const g=window.__game(),s=g.track.samples.reduce((a,b)=>Math.abs(a.dist-distance)<Math.abs(b.dist-distance)?a:b),i=g.track.samples.indexOf(s);
        const heading=Math.atan2(s.tangent.x,s.tangent.z);g.physics.place(s.pos,heading);g.locator.reset(i);g.chase.snapTo(g.physics.position,heading);
        g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});g.state='running';g.update(1/60);g.state='paused';g.hud.hideLights();
        for(const el of g.hud.el.querySelectorAll('.hud-toast,.hud-banner,.hud-lights'))el.style.display='none';g.pipeline.render(g.scene,g.camera);
      },distance);
      await page.screenshot({path:`${output}/${quality}-${name}.png`});
    }
    report.tiers[quality].rendering=await page.evaluate(()=>{
      const g=window.__game(),previous=g.renderer.info.autoReset;g.renderer.info.autoReset=false;g.renderer.info.reset();g.pipeline.render(g.scene,g.camera);
      const stats={calls:g.renderer.info.render.calls,triangles:g.renderer.info.render.triangles,geometries:g.renderer.info.memory.geometries,textures:g.renderer.info.memory.textures};g.renderer.info.autoReset=previous;return stats;
    });
    if(quality==='high') {
      const tiers=await page.evaluate(()=>{
        const g=window.__game(),groups=[];g.scenery.group.traverse(o=>{if(o.userData.jeddahTierDetail)groups.push(o);});
        g.overlay.querySelector('[data-act="q-low"]').click();const low=groups.map(o=>o.visible);g.overlay.querySelector('[data-act="q-high"]').click();const restored=groups.map(o=>o.visible);
        return {low,restored,quality:g.pipeline.quality};
      });
      assert(tiers.low.every(v=>!v)&&tiers.restored.every(Boolean),'Live detail restoration failed');report.liveTiers=tiers;
      await page.screenshot({path:`${output}/restored-high-return.png`});
    }
    await page.evaluate(()=>{
      const g=window.__game(),ss=g.track.samples,xs=ss.map(s=>s.pos.x),zs=ss.map(s=>s.pos.z),cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
      const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs));g.scene.fog=null;g.camera.near=5;g.camera.far=10000;g.camera.updateProjectionMatrix();
      g.camera.position.set(cx,span*.92,cz);g.camera.up.set(0,0,-1);g.camera.lookAt(cx,0,cz);g.hud.el.style.display='none';g.pipeline.render(g.scene,g.camera);
    });
    await page.screenshot({path:`${output}/${quality}-overview.png`});
  }
  // Fresh session: exercise real keyboard bindings instead of autopilot input.
  await page.goto(`${base}/?track=jeddah&gfx=high`,{waitUntil:'networkidle'});
  await page.evaluate(async()=>{const g=window.__game();await g.scenery.ready;g.renderer.setAnimationLoop(null);g.state='running';g.hud.hideLights();g.pipeline.render=()=>{};});
  await page.keyboard.down('w');const speed=await page.evaluate(()=>{const g=window.__game();for(let i=0;i<90;i++)g.update(1/60);return g.physics.fwd;});
  await page.keyboard.up('w');await page.keyboard.down('s');const braking=await page.evaluate(()=>{const g=window.__game();for(let i=0;i<20;i++)g.update(1/60);return g.physics.fwd;});
  await page.keyboard.up('s');assert(speed>5&&braking<speed,'Acceleration/braking failed');
  await page.keyboard.down('a');const steering=await page.evaluate(()=>{const g=window.__game(),before=g.physics.heading;for(let i=0;i<12;i++)g.update(1/60);return Math.abs(g.physics.heading-before);});
  await page.keyboard.up('a');assert(steering>.001,'Steering failed');
  await page.keyboard.press('Escape');const paused=await page.evaluate(()=>{const g=window.__game(),t=g.timer.currentMs;g.update(1);return g.state==='paused'&&g.timer.currentMs===t;});
  assert(paused,'Pause failed');await page.keyboard.press('Escape');
  const offtrack=await page.evaluate(()=>{const g=window.__game(),s=g.track.samples[g.locator.prev];g.physics.position.copy(s.pos).addScaledVector(s.normal,s.bound+20);g.update(1/60);const at=g.locator.update(g.physics.position);return {lateral:Math.abs(at.lateral),limit:g.track.samples[at.index].bound};});
  assert(offtrack.lateral<=offtrack.limit+.2,'Wall clamp failed');
  await page.keyboard.down('r');const reset=await page.evaluate(()=>{const g=window.__game();g.update(1/60);return Math.abs(g.locator.update(g.physics.position).lateral);});
  await page.keyboard.up('r');assert(reset<.2,'Reset failed');
  report.controls={speed,braking,steering,paused,offtrack,reset};assert(!errors.length,errors.join('\n'));
  await writeFile(`${output}/validation.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
