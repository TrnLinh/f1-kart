import * as THREE from 'three';

// Primary operator photos establish silhouettes/site relationships. Coordinates,
// dimensions and historic bridge deck clearance are authored estimates.
export const monzaPhotoSources={
  reviewed:'2026-10-02',
  operatorPhotos:'https://www.monzanet.it/wp-content/uploads/2026/01/Brochure_Hospitality_GP_2026F1.pdf',
  spectatorMap:'https://milano.aci.it/fileadmin/Media/ac_milano/Notizie_e_informazioni/Notizie_appuntamenti/primopiano/2026/GP26_Prezzi_biglietti.pdf',
  suspendedPodium:'https://www.monzanet.it/evento/monza-circuit-experience-6/2026-06-29/',
  historicBridge:'https://www.formula1.com/en/racing/2026/italy',
};
const UP=new THREE.Vector3(0,1,0),BOX=new THREE.BoxGeometry(1,1,1);
function pointSegment(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/den)):0;return (p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dz)**2;}
export function monzaFootprintClear(samples,p,margin=1){
  const cos=Math.cos(p.angle),sin=Math.sin(p.angle),rad=Math.hypot(p.w,p.d)/2+margin;
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[p.x+u*p.w/2*cos+v*p.d/2*sin,p.z-u*p.w/2*sin+v*p.d/2*cos]);
  const within=q=>{const x=q[0]-p.x,z=q[1]-p.z;return Math.abs(x*cos-z*sin)<=p.w/2&&Math.abs(x*sin+z*cos)<=p.d/2;};
  function crosses(a,b,c,d){const x=b[0]-a[0],z=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],det=x*v-z*u;if(Math.abs(det)<1e-10)return false;const dx=c[0]-a[0],dz=c[1]-a[1],t=(dx*v-dz*u)/det,q=(dx*z-dz*x)/det;return t>=0&&t<=1&&q>=0&&q<=1;}
  for(let i=0;i<samples.length;i++){
    const s=samples[i],q=samples[(i+1)%samples.length],a=[s.pos.x,s.pos.z],b=[q.pos.x,q.pos.z],r=Math.max(s.bound,q.bound)+margin;
    if(Math.hypot(p.x-a[0],p.z-a[1])>rad+r+Math.hypot(b[0]-a[0],b[1]-a[1]))continue;
    if(within(a)||within(b))return false;
    for(let k=0;k<4;k++){const c=corners[k],d=corners[(k+1)%4];if(crosses(a,b,c,d)||Math.min(pointSegment(c,a,b),pointSegment(d,a,b),pointSegment(a,c,d),pointSegment(b,c,d))<r*r)return false;}
  }return true;
}
const mat=(color,other={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...other});
function instances(group,list,name,material,geo=BOX){if(!list.length)return;const mesh=new THREE.InstancedMesh(geo,material,list.length),m=new THREE.Matrix4(),q=new THREE.Quaternion();list.forEach((p,i)=>{q.setFromAxisAngle(UP,p.angle??0);m.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.w,p.h,p.d));mesh.setMatrixAt(i,m)});mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);}
function poseAt(ctx,distance,side,offset){const s=ctx.samples.reduce((a,b)=>Math.abs(a.dist-distance)<Math.abs(b.dist-distance)?a:b);return {x:s.pos.x+s.normal.x*side*offset,z:s.pos.z+s.normal.z*side*offset,y:ctx.groundAt(s.pos.x+s.normal.x*side*offset,s.pos.z+s.normal.z*side*offset),angle:Math.atan2(s.tangent.x,s.tangent.z)+Math.PI/2,s};}
function local(p,x,y,z,w,h,d){const c=Math.cos(p.angle),s=Math.sin(p.angle);return {x:p.x+x*c+z*s,y:p.y+y,z:p.z-x*s+z*c,w,h,d,angle:p.angle};}
export function monzaPhotoLandmarks(ctx,reservations){
  const data={sources:monzaPhotoSources,footprints:[],supports:[],overhead:[],estimated:true};
  const core=new THREE.Group();core.name='Monza source reviewed control tower podium and historic flyover';ctx.group.add(core);
  const high=new THREE.Group();high.name='Monza photo landmark mullions and bridge joints';high.visible=ctx.quality!=='low';ctx.group.add(high);ctx.qualityGroups?.push(high);
  const stone=[],steel=[],glass=[],fine=[],rails=[];
  function solid(p,name){if(!monzaFootprintClear(ctx.samples,p,1.2))throw new Error('Monza landmark intersects road: '+name);data.footprints.push({...p,name,margin:1.2});reservations.push({x:p.x,z:p.z,radius:Math.hypot(p.w,p.d)/2+8});}
  function post(x,z,top,w,d,angle,name){const p={x,z,w,d,angle};solid(p,name);const ground=ctx.groundAt(x,z);steel.push({...p,y:(ground+top)/2,h:top-ground});data.supports.push({...p,bottom:ground,ground,top,name});}
  // The glass-fronted Tower stands opposite the pit building at the finish.
  // Operator hospitality photo p12 shows its elevated base and glazed floors.
  const finishApproach=ctx.samples.at(-1).dist-20;
  let tower=poseAt(ctx,finishApproach,-1,30);for(let o=30;o<=48;o+=3){const p=poseAt(ctx,finishApproach,-1,o);if(monzaFootprintClear(ctx.samples,{...p,w:13,d:12},1.2)){tower=p;break;}}
  tower.angle+=Math.PI; // Rounded glazing faces east across the track to the pits.
  solid({...tower,w:13,d:12},'Finish-line control tower');
  const tg=new THREE.Group();tg.position.set(tower.x,tower.y,tower.z);tg.rotation.y=tower.angle;tg.name='Monza glazed rounded control tower';core.add(tg);
  const cylinder=new THREE.CylinderGeometry(5.1,5.1,12.1,20,1,false,-Math.PI/2,Math.PI);
  const glazing=new THREE.Mesh(cylinder,mat(0x365967,{roughness:.35,metalness:.1}));glazing.position.set(0,10.8,0);glazing.name='Control tower curved track-facing glazing';tg.add(glazing);
  for(const y of [4.65,6.7,10.8,14.3,16.85]){const ring=new THREE.Mesh(new THREE.CylinderGeometry(5.35,5.35,.22,20,1,false,-Math.PI/2,Math.PI),mat(0xb8bdb9));ring.position.set(0,y,0);ring.name='Control tower curved floor and parapet band';tg.add(ring);}
  stone.push(local(tower,0,8.8,-2.2,10.2,15.8,4.4));
  for(let k=0;k<=12;k++){const a=-Math.PI/2+k*Math.PI/12;fine.push(local(tower,Math.sin(a)*5.16,10.8,Math.cos(a)*5.16,.13,12,.13));}
  for(const x of [-4,4])for(const z of [-2.5,3.2]){const p=local(tower,x,0,z,.45,1,.45);post(p.x,p.z,tower.y+4.7,.45,.45,tower.angle,'Tower foundation column');}
  // A podium cantilevers out of the pit-building frontage over the decorative
  // apron. It remains entirely outside the playable road/continuous Armco.
  const podium=poseAt(ctx,72,1,31);solid({...podium,w:18,d:11},'Suspended podium envelope');
  steel.push(local(podium,0,7.85,0,17.5,.6,10));stone.push(local(podium,0,8.85,-4.4,17.5,1.4,.28));glass.push(local(podium,0,8.8,4.65,17.3,1.5,.16));
  for(const x of [-8.2,8.2])rails.push(local(podium,x,8.8,0,.17,1.5,9.7));
  for(const x of [-4.8,0,4.8])stone.push(local(podium,x,8.5,1.2,2.4,.45,2.3));
  // Service access links the podium back to the existing garage frontage.
  const access=local(podium,0,7.75,-11,4.8,.7,13);solid(access,'Podium access envelope');steel.push(access);
  for(const x of [-2,2]){const p=local(podium,x,0,-16,.55,1,.55);post(p.x,p.z,podium.y+7.5,.55,.55,podium.angle,'Podium rear cantilever support');}
  // Actual historic oval crosses the current GP route on the approach to
  // Ascari. Its exact portal coordinates/width/clearance are not surveyed.
  const total=ctx.samples.at(-1).dist,bridge=poseAt(ctx,total*.573,0,0),ss=bridge.s;
  const crossAngle=Math.atan2(ss.normal.x,ss.normal.z)+Math.PI/2,halfSpan=Math.max(31,ss.bound+13),length=halfSpan*2;
  const p={...bridge,angle:crossAngle,w:length,d:14};
  const close=ctx.samples.filter(s=>Math.hypot(s.pos.x-p.x,s.pos.z-p.z)<halfSpan+10),ceiling=Math.max(...close.map(s=>s.pos.y))+6.6;
  p.y=ceiling;stone.push(local(p,0,.65,0,length,1.3,14));stone.push(local(p,0,1.38,-7.25,length,1.0,.4));stone.push(local(p,0,1.38,7.25,length,1.0,.4));
  data.overhead.push({name:'Historic oval flyover before Ascari',x:p.x,z:p.z,w:length,d:15,angle:p.angle,minY:ceiling,estimated:true});
  for(const side of [-1,1])for(const z of [-5.6,5.6]){const foot=local(p,side*(halfSpan-2),0,z,1.9,1,1.9);post(foot.x,foot.z,ceiling,1.9,1.9,p.angle,'Historic flyover concrete pier');}
  for(let x=-halfSpan+4;x<halfSpan;x+=4.5)for(const side of [-1,1])fine.push(local(p,x,1.5,side*7.3,.18,1.25,.18));
  // Reserve the entire deck footprint from mature crowns, not merely pillars.
  reservations.push({x:p.x,z:p.z,radius:halfSpan+12});
  instances(core,stone,'Monza photo landmark pale concrete and podium',mat(0xc3c4bc));instances(core,steel,'Monza tower and podium steel foundations',mat(0x666f70));instances(core,glass,'Monza podium glazed balustrade',mat(0x4d6771,{roughness:.38}));instances(core,rails,'Monza podium side safety rails',mat(0xbabfb9));instances(high,fine,'Monza control tower mullions and flyover railing detail',mat(0xd3d7ce));
  ctx.group.userData.monzaPhotoReview=data;return data;
}
