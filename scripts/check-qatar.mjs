// Isolated preview: temporarily append Qatar to the served track registry via
// request interception. This script never edits shared registry files.
// Start this worktree's Vite server at 5208, then node scripts/check-qatar.mjs.
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";

const base=process.env.QATAR_CHECK_URL??"http://127.0.0.1:5208";
const output=process.env.QATAR_CHECK_OUTPUT??"scratch/qatar-2026-v1";
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:"chrome",headless:true});
const errors=[];
function assert(ok, message) { if(!ok)throw new Error(message); }
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  await page.route("**/src/track/layouts.js*",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:`${await response.text()}\nimport {circuit as qatarPreview} from '/src/track/circuits/qatar.js';\nif(!TRACKS.some(t=>t.id==='qatar'))TRACKS.push(qatarPreview);`});
  });
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error"&&!m.location().url.endsWith("/favicon.ico"))errors.push(m.text());});
  page.on("response",r=>{if(r.status()>=400&&!r.url().endsWith("/favicon.ico"))errors.push(`HTTP ${r.status()} ${r.url()}`);});
  await page.goto(`${base}/?track=qatar&auto=1&gfx=high`,{waitUntil:"networkidle"});
  const lap=await page.evaluate(async()=>{
    const g=window.__game();await g.scenery.ready;g.renderer.setAnimationLoop(null);
    const render=g.pipeline.render;g.pipeline.render=()=>{};
    try {
      for(let step=0;step<36000&&g.timer.lastLapMs==null;step++)g.update(1/60);
      g.state="paused";
      let joinError=0;
      for(const s of g.track.samples)for(const side of [-1,1]) {
        const x=s.pos.x+s.normal.x*g.track.halfWidth*side,z=s.pos.z+s.normal.z*g.track.halfWidth*side;
        joinError=Math.max(joinError,Math.abs(g.terrain.heightAt(x,z)-s.pos.y));
      }
      const footprints=g.scenery.group.children.filter(o=>o.userData.footprint).map(o=>({name:o.name,...o.userData.footprint}));
      return {id:g.layout.id,length:g.track.length,lapMs:g.timer.lastLapMs,samples:g.track.samples.length,
        timingId:g.layout.timingId,bestSaved:localStorage.getItem(`f1kart:best:${g.layout.timingId}`)!=null,
        season:g.layout.targetSeason,precision:g.layout.reconstruction.label,joinError,footprints,
        highGroupCount:g.scenery.group.children.filter(o=>o.name.includes("high-tier")).length};
    }finally{g.pipeline.render=render;}
  });
  assert(lap.id==="qatar"&&lap.lapMs&&lap.bestSaved,`Lap failed: ${JSON.stringify(lap)}`);
  assert(lap.joinError<0.02,"Road/terrain join failed");
  assert(lap.footprints.some(f=>f.width>400),"Missing pit complex");
  const renderedGround=await page.evaluate(async()=>{
    const {Raycaster,Vector3}=await import('/node_modules/three/build/three.module.js');
    const g=window.__game(),ray=new Raycaster(),down=new Vector3(0,-1,0),origin=new Vector3();
    g.terrain.mesh.updateMatrixWorld(true);
    let misses=0,minGap=Infinity,maxGap=-Infinity,checks=0;
    for(let i=0;i<g.track.samples.length;i+=10)for(const side of [-1,0,1]) {
      const s=g.track.samples[i];origin.copy(s.pos).addScaledVector(s.normal,g.track.halfWidth*side);origin.y+=30;
      ray.set(origin,down);const hit=ray.intersectObject(g.terrain.mesh.children[0],false)[0];checks++;
      if(!hit){misses++;continue;}const gap=s.pos.y-hit.point.y;minGap=Math.min(minGap,gap);maxGap=Math.max(maxGap,gap);
    }
    return{checks,misses,minGap,maxGap};
  });
  assert(!renderedGround.misses&&renderedGround.minGap>=-0.001&&renderedGround.maxGap<0.25,"Rendered terrain/road edge join failed");
  for(const [name,distance]of[["pits",30],["turn-one",470],["infield",2700]]) {
    await page.evaluate(distance=>{
      const g=window.__game();const s=g.track.samples.reduce((a,b)=>Math.abs(a.dist-distance)<Math.abs(b.dist-distance)?a:b);
      const i=g.track.samples.indexOf(s),heading=Math.atan2(s.tangent.x,s.tangent.z);
      g.physics.place(s.pos,heading);g.locator.reset(i);g.chase.snapTo(g.physics.position,heading);
      g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});g.state="running";g.update(1/60);g.state="paused";
      g.hud.hideLights();for(const el of g.hud.el.querySelectorAll(".hud-toast,.hud-banner,.hud-lights"))el.style.display="none";
      g.pipeline.render(g.scene,g.camera);
    },distance);
    await page.screenshot({path:`${output}/${name}-high.png`});
  }
  const rendering=await page.evaluate(()=>{
    const g=window.__game(),previous=g.renderer.info.autoReset;
    g.renderer.info.autoReset=false;g.renderer.info.reset();g.pipeline.render(g.scene,g.camera);
    const stats={calls:g.renderer.info.render.calls,triangles:g.renderer.info.render.triangles,
      geometries:g.renderer.info.memory.geometries,textures:g.renderer.info.memory.textures};
    g.renderer.info.autoReset=previous;g.overlay.classList.add("show");return stats;
  });
  await page.locator('[data-act="q-low"]').click();
  const low=await page.evaluate(()=>{
    const g=window.__game();g.overlay.classList.remove("show");g.pipeline.render(g.scene,g.camera);
    return {tier:g.pipeline.quality,detailVisible:g.scenery.group.children.find(o=>o.name.includes("high-tier")).visible};
  });
  assert(low.tier==="low"&&!low.detailVisible,"Live low tier failed");
  await page.screenshot({path:`${output}/infield-low.png`});
  await page.evaluate(()=>window.__game().overlay.classList.add("show"));
  await page.locator('[data-act="q-high"]').click();
  const highRestored=await page.evaluate(()=>{
    const g=window.__game();g.overlay.classList.remove("show");g.pipeline.render(g.scene,g.camera);
    return g.pipeline.quality==="high"&&g.scenery.group.children.find(o=>o.name.includes("high-tier")).visible;
  });
  assert(highRestored,"Live high tier restoration failed");
  await page.evaluate(()=>{
    const g=window.__game(),ss=g.track.samples,xs=ss.map(s=>s.pos.x),zs=ss.map(s=>s.pos.z);
    const cx=(Math.min(...xs)+Math.max(...xs))/2,cz=(Math.min(...zs)+Math.max(...zs))/2;
    const span=Math.max(Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs));
    g.scene.fog=null;g.camera.near=5;g.camera.far=10000;g.camera.updateProjectionMatrix();
    g.camera.position.set(cx,span*1.1,cz);g.camera.up.set(0,0,-1);g.camera.lookAt(cx,0,cz);
    g.hud.el.style.display="none";g.pipeline.render(g.scene,g.camera);
  });
  await page.screenshot({path:`${output}/overview.png`});
  await page.goto(`${base}/?track=qatar&gfx=high`,{waitUntil:"networkidle"});
  await page.evaluate(async()=>{const g=window.__game();await g.scenery.ready;g.renderer.setAnimationLoop(null);g.state="running";g.hud.hideLights();g.pipeline.render=()=>{};});
  await page.keyboard.down("w");
  const speed=await page.evaluate(()=>{const g=window.__game();for(let i=0;i<90;i++)g.update(1/60);return g.physics.fwd;});
  await page.keyboard.up("w");await page.keyboard.down("s");
  const braking=await page.evaluate(()=>{const g=window.__game();for(let i=0;i<20;i++)g.update(1/60);return g.physics.fwd;});
  await page.keyboard.up("s");assert(speed>5&&braking<speed,"Acceleration/braking failed");
  await page.keyboard.down("a");
  const steering=await page.evaluate(()=>{const g=window.__game(),before=g.physics.heading;for(let i=0;i<12;i++)g.update(1/60);return Math.abs(g.physics.heading-before);});
  await page.keyboard.up("a");assert(steering>0.001,"Steering failed");
  await page.keyboard.press("Escape");
  const paused=await page.evaluate(()=>{const g=window.__game(),t=g.timer.currentMs;g.update(1);return g.state==="paused"&&g.timer.currentMs===t;});
  assert(paused,"Pause failed");await page.keyboard.press("Escape");
  const offtrack=await page.evaluate(()=>{const g=window.__game(),s=g.track.samples[g.locator.prev];g.physics.position.copy(s.pos).addScaledVector(s.normal,s.bound+20);g.update(1/60);const at=g.locator.update(g.physics.position);return{lateral:Math.abs(at.lateral),limit:g.track.samples[at.index].bound};});
  assert(offtrack.lateral<=offtrack.limit+0.2,"Off-track boundary failed");
  await page.keyboard.down("r");
  const reset=await page.evaluate(()=>{const g=window.__game();g.update(1/60);return Math.abs(g.locator.update(g.physics.position).lateral);});
  await page.keyboard.up("r");assert(reset<0.2,"Reset failed");assert(errors.length===0,errors.join("\n"));
  const report={...lap,renderedGround,rendering,low,highRestored,controls:{speed,braking,steering,paused,offtrack,reset},errors};
  await writeFile(`${output}/report.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
