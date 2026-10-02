// Integrated driving, collision, timing and camera checks; no module replacement.
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';

const output=process.env.CHECK_OUTPUT??'scratch/monaco-streets-v3';
const base=process.env.CHECK_URL??'http://127.0.0.1:5199';
await mkdir(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('/favicon.ico'))errors.push(m.text());});
page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`HTTP ${r.status()} ${r.url()}`);});
const assert=(ok,message)=>{if(!ok)throw new Error(message);};
try{
  await page.goto(`${base}/?track=monaco&gfx=high`,{waitUntil:'networkidle'});
  await page.evaluate(async()=>{const g=window.__game();await g.scenery.ready;g.renderer.setAnimationLoop(null);g.state='running';g.hud.hideLights();});
  const driving=await page.evaluate(()=>{
    const g=window.__game(),zone=g.track.runoff.zones[0],render=g.pipeline.render;
    g.pipeline.render=()=>{};
    const idle={throttle:0,brake:0,steer:0,reset:false};g.input.get=()=>idle;
    const start=g.track.samples[666];g.physics.place(start.pos,-Math.PI/2);g.locator.reset(666);
    const startsOnRoad=!zone.contains(start.pos.x,start.pos.z);
    g.physics.fwd=35;g.physics.velocity.set(-35,0,0);
    let maxLateral=0,maxFloorError=0,entered=false;
    for(let i=0;i<360;i++){
      g.update(1/60);const at=g.locator.update(g.physics.position);
      if(zone.contains(g.physics.position.x,g.physics.position.z))entered=true;
      maxLateral=Math.max(maxLateral,Math.abs(at.lateral));
      if(zone.contains(g.physics.position.x,g.physics.position.z)&&Math.abs(at.lateral)>g.track.halfWidth+1.4)
        maxFloorError=Math.max(maxFloorError,Math.abs(g.physics.position.y-zone.heightAt(g.physics.position.x,g.physics.position.z)));
    }
    const end=g.physics.position.toArray(),invalid=g.lapInvalid,insideAtEnd=zone.contains(end[0],end[2]);
    g.physics.heading=Math.PI/2;g.physics.fwd=18;g.physics.velocity.set(18,0,0);
    idle.throttle=1;
    for(let i=0;i<420&&g.physics.position.x<55;i++)g.update(1/60);
    const at=g.locator.update(g.physics.position),rejoined=!zone.contains(g.physics.position.x,g.physics.position.z)&&Math.abs(at.lateral)<g.track.samples[at.index].bound;
    // Reproduce a nose crossing the concrete with its centre still inside.
    const a=zone.polygon[3],b=zone.polygon[4],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),normal={x:-dz/length,z:dx/length};
    const position=g.physics.position.clone().set((a[0]+b[0])/2+normal.x,zone.heightAt((a[0]+b[0])/2,(a[2]+b[2])/2),(a[2]+b[2])/2+normal.z);
    g.physics.place(position,Math.atan2(-normal.x,-normal.z));g.locator.reset(680);idle.throttle=0;g.update(1/60);
    const nose={x:g.physics.position.x-normal.x*3,z:g.physics.position.z-normal.z*3};
    const noseInside=zone.contains(nose.x,nose.z);
    // R returns to the retained road while this lap remains invalid.
    idle.reset=true;g.update(1/60);idle.reset=false;
    const resetLateral=Math.abs(g.locator.update(g.physics.position).lateral),invalidAfterReset=g.lapInvalid;
    const key=`f1kart:best:${g.layout.timingId}`,savedBefore=localStorage.getItem(key),bestBefore=g.bestMs;
    g.timer.sectorDone=[true,true];g.timer.prevDist=g.track.length-1;g.timer.currentMs=123456;
    const first=g.track.samples[1];g.physics.place(first.pos,Math.atan2(first.tangent.x,first.tangent.z));g.locator.reset(1);g.update(1/60);
    const invalidLapRejected=localStorage.getItem(key)===savedBefore&&g.bestMs===bestBefore&&g.hud.banner.textContent.startsWith('LAP INVALID');
    const validNextLap=!g.lapInvalid&&g.hud.lapValid;
    g.pipeline.render=render;
    return {startsOnRoad,entered,maxLateral,maxFloorError,end,insideAtEnd,invalid,rejoined,noseInside,resetLateral,invalidAfterReset,invalidLapRejected,validNextLap};
  });
  await writeFile(`${output}/driving.json`,JSON.stringify(driving,null,2));
  assert(driving.startsOnRoad&&driving.entered&&driving.maxLateral>15,'Refuge cannot be driven from the road');
  assert(driving.end[0]<-30&&driving.insideAtEnd&&driving.maxFloorError<.01,'Refuge floor or outer collision failed');
  assert(driving.rejoined&&driving.noseInside&&driving.resetLateral<.2,'Refuge barrier, rejoin or reset failed');
  assert(driving.invalid&&driving.invalidAfterReset&&driving.invalidLapRejected&&driving.validNextLap,'Escape lap validation failed');
  const cameras=await page.evaluate(()=>{
    const g=window.__game(),t=g.scenery.group.userData.monacoTunnel,result=[];
    g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});
    for(const sign of [-1,1]){
      const i=t.entry+45,s=g.track.samples[i];
      const p=s.pos.clone().addScaledVector(s.normal,sign*4.4),heading=Math.atan2(s.tangent.x,s.tangent.z)+sign*Math.PI/6;
      g.physics.place(p,heading);g.locator.reset(i);g.chase.snapTo(p,heading);g.update(1/60);
      const nearest=g.track.samples.reduce((best,q)=>Math.hypot(q.pos.x-g.camera.position.x,q.pos.z-g.camera.position.z)<Math.hypot(best.pos.x-g.camera.position.x,best.pos.z-g.camera.position.z)?q:best);
      const lateral=(g.camera.position.x-nearest.pos.x)*nearest.normal.x+(g.camera.position.z-nearest.pos.z)*nearest.normal.z;
      result.push({lateral,height:g.camera.position.y-nearest.pos.y});
    }
    return result;
  });
  assert(cameras.every(p=>Math.abs(p.lateral)<5.5&&p.height<4.2),'Chase camera clips tunnel walls or roof');
  const metadata=await page.evaluate(()=>{const g=window.__game();return {city:g.scenery.group.userData.monacoCity,tunnel:g.scenery.group.userData.monacoTunnel};});
  await page.evaluate(()=>{for(const el of window.__game().hud.el.querySelectorAll('.hud-toast,.hud-banner'))el.style.display='none';});
  for(const [name,index]of [['entry',metadata.tunnel.entry],['enclosed',metadata.tunnel.entry+28],['gallery',metadata.tunnel.exit-12],['escape-approach',671],['casino',250]]){
    await page.evaluate(index=>{
      const g=window.__game(),s=g.track.samples[index];g.camera.near=.3;g.camera.updateProjectionMatrix();g.camera.up.set(0,1,0);
      g.physics.place(s.pos,Math.atan2(s.tangent.x,s.tangent.z));g.locator.reset(index);g.chase.snapTo(g.physics.position,g.physics.heading);
      g.state='running';g.update(1/60);g.state='paused';g.hud.hideLights();g.pipeline.render(g.scene,g.camera);
    },index);
    await page.screenshot({path:`${output}/${name}-high.png`});
  }
  await page.evaluate(()=>{const g=window.__game();g.scene.fog=null;g.camera.position.set(-15,130,-15);g.camera.near=5;g.camera.updateProjectionMatrix();g.camera.up.set(0,0,-1);g.camera.lookAt(-15,10,-15);g.hud.el.style.display='none';g.pipeline.render(g.scene,g.camera);});
  await page.screenshot({path:`${output}/escape-overhead.png`});
  const report={...metadata,driving,cameras,errors};await writeFile(`${output}/report.json`,JSON.stringify(report,null,2));
  assert(errors.length===0,errors.join('\n'));console.log(JSON.stringify(report));
}finally{await browser.close();}
