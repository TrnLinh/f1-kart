// Start worker Vite on 5204; isolates circuit injection without editing layouts.js.
import { chromium } from 'playwright-core';
import { readFile, writeFile } from 'node:fs/promises';
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[]; const report=[];
try{
 for(const tier of ['high','low']){
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!m.location().url.endsWith('favicon.ico'))errors.push(m.text());});
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico'))errors.push(`${r.status()} ${r.url()}`);});
  await page.route('**/src/track/layouts.js',async route=>{const response=await route.fetch();let body=await response.text();body+="\nimport { circuit as suzukaUpgrade } from '/src/track/circuits/suzuka.js'; Object.assign(TRACKS.find(t=>t.id==='suzuka'),suzukaUpgrade);\n";await route.fulfill({response,body});});
  await page.goto(`http://127.0.0.1:5204/?track=suzuka&auto=1&gfx=${tier}`,{waitUntil:'networkidle'});
  const result=await page.evaluate(async()=>{
   const g=window.__game();await g.scenery.ready;const render=g.pipeline.render;g.pipeline.render=()=>{};
   try{for(let step=0;step<36000;step++){g.update(1/60);if(g.timer.lastLapMs!=null)break;}
    const names=g.scenery.group.children.map(o=>o.name).filter(n=>!n.includes('trunks')&&!n.includes('canopy'));const s=g.track.samples;
    let crossing=null;
    for(let i=0;i<s.length&&!crossing;i++)for(let j=i+40;j<s.length;j++){
     const a=s[i].pos,b=s[(i+1)%s.length].pos,c=s[j].pos,d=s[(j+1)%s.length].pos;
     const dx=b.x-a.x,dz=b.z-a.z,ex=d.x-c.x,ez=d.z-c.z,den=dx*ez-dz*ex;if(Math.abs(den)<1e-8)continue;
     const t=((c.x-a.x)*ez-(c.z-a.z)*ex)/den,u=((c.x-a.x)*dz-(c.z-a.z)*dx)/den;
     if(t>0&&t<1&&u>0&&u<1){const lower=a.y+(b.y-a.y)*t,upper=c.y+(d.y-c.y)*u;const x=a.x+dx*t,z=a.z+dz*t;
      g.locator.reset(i);const low=g.locator.update({x,y:lower,z});g.locator.reset(j);const high=g.locator.update({x,y:upper,z});
      const terrainMesh=g.terrain.mesh.children[0],p=terrainMesh.geometry.attributes.position,field=g.layout.geography.terrain,C=(field.columns-1)*2+1,spacing=field.cellSize/2;
      const meshHeight=(x,z)=>{const u=(x-field.minX)/spacing,v=(z-field.minZ)/spacing,c=Math.floor(u),r=Math.floor(v),fx=u-c,fz=v-r;const a=p.getY(r*C+c),b=p.getY((r+1)*C+c),cc=p.getY((r+1)*C+c+1),d=p.getY(r*C+c+1);return fx+fz<=1?a*(1-fx-fz)+b*fz+d*fx:cc*(fx+fz-1)+b*(1-fx)+d*(1-fz);};
      const normal=s[i].normal;const renderedTerrain=[-g.track.halfWidth,0,g.track.halfWidth].map(off=>meshHeight(x+normal.x*off,z+normal.z*off));
      crossing={i,j,x,z,lower,upper,renderedTerrain,deckClearance:upper-lower-1.1,ground:g.terrain.heightAt(x,z),lowIndex:low.index,highIndex:high.index};break;}
    }
    let maxRoadJoin=0;for(const a of s){if(a.lift>0.2)continue;maxRoadJoin=Math.max(maxRoadJoin,Math.abs(g.terrain.heightAt(a.pos.x,a.pos.z)-a.pos.y));}
    return {tier:g.pipeline.quality,length:g.track.length,lapMs:g.timer.lastLapMs,crossing,maxRoadJoin,names,terrainVertices:g.terrain.mesh.children[0].geometry.attributes.position.count};
   }finally{g.pipeline.render=render;g.state='paused';}
  });
  if(!result.lapMs||result.crossing.deckClearance<5||Math.abs(result.crossing.ground-result.crossing.lower)>1||result.maxRoadJoin>0.4||Math.max(...result.crossing.renderedTerrain)>result.crossing.lower+0.05)throw Error(JSON.stringify(result));
  for(const name of ['estimated permanent pit complex','estimated main grandstand','Circuit Wheel'])if(!result.names.some(n=>n.includes(name)))throw Error(`Missing ${name}`);
  // Both groups exist even when initially low; live switching is reversible.
  result.toggle=await page.evaluate(()=>{const g=window.__game();g.scenery.setQuality('high');const h=g.scenery.group.children.find(o=>o.name.includes('seat, facade'));const high=h.visible;g.scenery.setQuality('low');const low=h.visible;g.scenery.setQuality(g.pipeline.quality);return {high,low};});
  for(const [name,distance] of [['pits',70],['control-tower',205],['underpass',2320],['bridge',4690],['esses',1050]]){
   await page.evaluate(distance=>{const g=window.__game();const s=g.track.samples.reduce((a,b)=>Math.abs(b.dist-distance)<Math.abs(a.dist-distance)?b:a);const heading=Math.atan2(s.tangent.x,s.tangent.z);g.physics.place(s.pos,heading);g.locator.reset(g.track.samples.indexOf(s));g.chase.snapTo(g.physics.position,heading);g.state='running';g.input.get=()=>({throttle:0,brake:0,steer:0,reset:false});g.update(1/60);g.state='paused';g.hud.el.style.display='none';},distance);
   await page.screenshot({path:`scratch/suzuka-2026-${tier}-${name}.png`});
  }
  await page.evaluate(()=>{const g=window.__game(),p=g.scenery.group.userData.suzukaPhotoReview.footprints.find(p=>p.name.includes('Center House'));g.scene.fog=null;g.camera.near=2;g.camera.updateProjectionMatrix();g.camera.up.set(0,1,0);g.camera.position.set(p.x+120,p.y+100,p.z+65);g.camera.lookAt(p.x,p.y+3,p.z);g.pipeline.render(g.scene,g.camera);});
  await page.screenshot({path:`scratch/suzuka-2026-${tier}-paddock-photo-review.png`});
  await page.evaluate(()=>{const g=window.__game();g.scene.fog=null;g.camera.near=5;g.camera.far=10000;g.camera.updateProjectionMatrix();g.camera.position.set(100,2200,900);g.camera.up.set(0,0,-1);g.camera.lookAt(100,0,50);g.pipeline.render(g.scene,g.camera);});
  await page.screenshot({path:`scratch/suzuka-2026-${tier}-overview.png`});report.push(result);await page.close();
 }
 const page=await browser.newPage();await page.route('**/src/track/layouts.js',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:(await r.text())+"\nimport { circuit as c } from '/src/track/circuits/suzuka.js'; Object.assign(TRACKS.find(t=>t.id==='suzuka'),c);"});});await page.goto('http://127.0.0.1:5204/?track=suzuka&gfx=low',{waitUntil:'networkidle'});
 const manual=await page.evaluate(()=>{
  const g=window.__game(),render=g.pipeline.render;g.pipeline.render=()=>{};g.state='running';
  const key=(type,key)=>window.dispatchEvent(new KeyboardEvent(type,{key}));key('keydown','w');for(let i=0;i<120;i++)g.update(1/60);const accelerated=g.physics.speed;key('keyup','w');key('keydown','s');for(let i=0;i<60;i++)g.update(1/60);const braked=g.physics.speed;key('keyup','s');key('keydown','a');const steering=g.input.get().steer;key('keyup','a');
  const at=g.locator.update(g.physics.position);g.physics.position.x+=at.normal.x*9;g.physics.position.z+=at.normal.z*9;g.update(1/60);const offtrack=Math.abs(g.locator.update(g.physics.position).lateral);key('keydown','r');g.update(1/60);key('keyup','r');const reset=Math.abs(g.locator.update(g.physics.position).lateral);key('keydown','Escape');key('keyup','Escape');const paused=g.state==='paused';g.pipeline.render=render;return {accelerated,braked,steering,offtrack,reset,paused};
 });if(manual.accelerated<=manual.braked||manual.steering!==1||manual.reset>0.5||!manual.paused)throw Error(`Manual: ${JSON.stringify(manual)}`);
 if(errors.length)throw Error(errors.join('\n'));await writeFile('scratch/suzuka-2026-validation.json',JSON.stringify({report,manual,errors},null,2));console.log(JSON.stringify({report,manual,errors},null,2));
}finally{await browser.close();}
