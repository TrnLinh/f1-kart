import * as THREE from 'three';

export const suzukaPhotoSources={
  reviewed:'2026-10-02',
  operatorFacilities:'https://www.suzukacircuit.jp/gp-office/pdf/suzuka_circuit_Facilities_Paddock.pdf',
  courseGuide:'https://www.suzukacircuit.jp/eng/course_s/',
  fiaMap:'https://www.fia.com/system/files/decision-document/2026_japanese_grand_prix_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_battery_containment_area_and_red_zone.pdf',
};
const BOX=new THREE.BoxGeometry(1,1,1),UP=new THREE.Vector3(0,1,0);
function pointSegment(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/den)):0;return (p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dz)**2;}
// Exact rectangle/capsule test, not a few sampled building corners. The
// figure-eight includes all branches regardless of their differing heights.
export function suzukaFootprintClear(samples,p,margin=1){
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
function local(p,x,z){const c=Math.cos(p.angle),s=Math.sin(p.angle);return {x:p.x+x*c+z*s,z:p.z-x*s+z*c};}

// Photo p5: tower at the first-corner end of the pit building; oval Center
// House and long single-storey team offices behind the pits. These are site
// relationships, not surveyed coordinates or a reconstruction of race tents.
export function suzukaPhotoLandmarks(ctx,anchors,detail){
  const data={sources:suzukaPhotoSources,footprints:[],supports:[],overhead:[],paddockSurfaceFootprints:[],estimated:true};
  const group=new THREE.Group();group.name='Suzuka source reviewed control tower Center House and paddock';ctx.group.add(group);
  const main=[],fine=[],materials=new Map();
  const mat=c=>{if(!materials.has(c))materials.set(c,new THREE.MeshStandardMaterial({color:c,roughness:.75}));return materials.get(c);};
  function site(distance,offset,w,d,name){
    const length=ctx.samples.at(-1).dist;distance=(distance+length)%length;
    const s=ctx.samples.reduce((a,b)=>Math.abs(a.dist-distance)<Math.abs(b.dist-distance)?a:b);
    for(let off=offset;off<=offset+20;off+=4){
      const p={x:s.pos.x+s.normal.x*off,z:s.pos.z+s.normal.z*off,w,d,angle:Math.atan2(s.tangent.x,s.tangent.z),name};
      if(!suzukaFootprintClear(ctx.samples,p,2))continue;
      const grounds=[[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2],[0,0]].map(([x,z])=>{const q=local(p,x,z);return ctx.groundAt(q.x,q.z);});
      p.y=Math.max(...grounds)+.08;data.footprints.push({...p,margin:2});anchors.push({x:p.x,z:p.z,r:Math.hypot(w,d)/2+5});return p;
    }return null;
  }
  function box(list,p,x,y,z,w,h,d,color){const q=local(p,x,z);list.push({...q,y:p.y+y,w,h,d,angle:p.angle,color});}
  function support(p,x,z,top,w=.6,d=.6){const q=local(p,x,z),bottom=ctx.groundAt(q.x,q.z);main.push({...q,y:(bottom+top)/2,w,h:top-bottom,d,angle:p.angle,color:0x818d90});data.supports.push({...q,bottom,ground:bottom,top,w,d,angle:p.angle,name:p.name});}
  const tower=site(235,48,24,26,'Suzuka pit-exit control tower');
  if(tower){
    box(main,tower,0,3.6,0,21,7.2,23,0xe3e6df);
    box(main,tower,-2.6,9.35,0,15.8,4.3,23,0xc8d0cc);
    box(main,tower,5.9,9.35,0,1.3,3.9,22.4,0x3f606c);
    box(main,tower,0,7.3,0,24,.35,26,0xbec7c3);box(main,tower,0,11.9,0,24,.4,26,0xe4e8e2);
    box(main,tower,0,12.4,1,20,.25,20,0xaebbb6);
    for(let z=-10;z<=10;z+=2.5)box(fine,tower,6.65,9.4,z,.16,4.0,.14,0xe6e9e0);
    for(const x of [-9,9])for(const z of [-10,10])support(tower,x,z,tower.y+.15);
    box(main,tower,7,14.4,-7,.25,5,.25,0x737c7c);
    const glass=new THREE.Mesh(new THREE.CylinderGeometry(5.4,5.4,4.3,20,1,false,0,Math.PI),mat(0x3f606c));
    // Curved control-room end, like the glazed rounded end shown in the photo.
    glass.position.set(tower.x,tower.y+9.35,tower.z);glass.rotation.y=tower.angle;
    const gp=local(tower,5.0,0);glass.position.x=gp.x;glass.position.z=gp.z;glass.name='Suzuka rounded control-room glazing';group.add(glass);
  }
  const house=site(60,100,29,43,'Suzuka oval Center House');
  if(house){
    const hg=new THREE.Group();hg.name=house.name;hg.position.set(house.x,house.y,house.z);hg.rotation.y=house.angle;group.add(hg);
    for(const [y,h,color,scale] of [[2.4,4.8,0xd7dbd3,1],[6.4,2.8,0x466671,.96],[8.0,.35,0xe5e8df,1.04]]){
      const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,h,40),mat(color));m.position.y=y;m.scale.set(13.7*scale,1,20*scale);m.name='Center House oval floor or glass band';hg.add(m);
    }
    for(const z of [-15,15])for(const x of [-8,8])support(house,x,z,house.y+.2);
    // Operator section p6 gives 4.5m clearance under the paddock connector.
    const s=ctx.samples.reduce((a,b)=>Math.abs(a.dist-60)<Math.abs(b.dist-60)?a:b),span=28;
    const bridge={x:s.pos.x+s.normal.x*72.5,z:s.pos.z+s.normal.z*72.5,angle:house.angle,w:span,d:6,name:'Suzuka Center House elevated paddock connector'};
    if(suzukaFootprintClear(ctx.samples,bridge,2)){
      const points=[local(bridge,-span/2,0),local(bridge,span/2,0)],bottom=Math.max(...points.map(p=>ctx.groundAt(p.x,p.z)))+4.5;
      bridge.y=bottom;box(main,bridge,0,.25,0,span,.5,6,0xbcc7c3);box(main,bridge,0,1.45,-2.9,span,2.4,.2,0x486672);box(main,bridge,0,1.45,2.9,span,2.4,.2,0x486672);box(main,bridge,0,2.75,0,span,.2,6.3,0xd9dfd6);
      for(let x=-13;x<14;x+=3.25)for(const z of [-3,3])box(fine,bridge,x,1.5,z,.13,2.7,.12,0xd7e0d8);
      for(const x of [-10,10])for(const z of [-2.3,2.3])support(bridge,x,z,bottom);
      data.overhead.push({...bridge,minY:bottom,estimated:true});anchors.push({x:bridge.x,z:bridge.z,r:18});
    }
  }
  for(const distance of [-45,0,145])for(const offset of [81,96]){
    const p=site(distance,offset,7.8,30,'Suzuka permanent paddock team offices');if(!p)continue;
    box(main,p,0,1.65,0,7,3.3,29,0xd7dad2);box(main,p,0,3.42,0,7.8,.24,30,0xb6bfba);
    for(let z=-12;z<14;z+=4.5){box(main,p,3.57,1.4,z,.14,2.6,1.8,0x4b6266);box(fine,p,3.68,2,z,.08,.55,1.7,0x98afb1);}
    for(const x of [-3,3])for(const z of [-13,13])support(p,x,z,p.y+.1,.45,.45);
  }
  // Photo p5 shows paved paddock rather than woodland/grass directly behind
  // the garages. Small terrain-following cells stop at every road branch.
  const paving=[],indices=[],length=ctx.samples.at(-1).dist;
  for(let distance=-90;distance<=210;distance+=10){
    const dist=(distance+length)%length,s=ctx.samples.reduce((a,b)=>Math.abs(a.dist-dist)<Math.abs(b.dist-dist)?a:b);
    for(let offset=63;offset<=139;offset+=8){
      const p={x:s.pos.x+s.normal.x*offset,z:s.pos.z+s.normal.z*offset,w:8.3,d:12.4,angle:Math.atan2(s.tangent.x,s.tangent.z)};
      if(!suzukaFootprintClear(ctx.samples,p,2))continue;
      const start=paving.length/3,columns=3,rows=4;
      // Subdivide below the display terrain spacing so a flat cell cannot
      // cut through the curved GSI ground and expose grass within the apron.
      for(let row=0;row<=rows;row++)for(let column=0;column<=columns;column++){const q=local(p,(column/columns-.5)*p.w,(row/rows-.5)*p.d);paving.push(q.x,ctx.groundAt(q.x,q.z)+.24,q.z);}
      for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){const a=start+row*(columns+1)+column,b=a+columns+1;indices.push(a,b,a+1,a+1,b,b+1);}
      data.paddockSurfaceFootprints.push({...p,margin:2});
      if(offset>112&&distance%30===0){p.y=ctx.groundAt(p.x,p.z)+.27;box(fine,p,0,0,0,7,.018,.07,0xd3d6c8);}
      anchors.push({x:p.x,z:p.z,r:6});
    }
  }
  const surface=new THREE.BufferGeometry();surface.setAttribute('position',new THREE.Float32BufferAttribute(paving,3));surface.setIndex(indices);surface.computeVertexNormals();
  const apron=new THREE.Mesh(surface,mat(0x707571));apron.name='Suzuka terrain-following paved paddock behind garages';apron.receiveShadow=true;group.add(apron);
  function flush(list,parent,name){const bins=new Map();for(const p of list){const key=`${Math.floor(p.x/160)},${Math.floor(p.z/160)}`;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(p);}const matrix=new THREE.Matrix4(),quat=new THREE.Quaternion(),color=new THREE.Color();for(const [key,items]of bins){const mesh=new THREE.InstancedMesh(BOX,mat(0xffffff),items.length);items.forEach((p,i)=>{quat.setFromAxisAngle(UP,p.angle);matrix.compose(new THREE.Vector3(p.x,p.y,p.z),quat,new THREE.Vector3(p.w,p.h,p.d));mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(p.color));});mesh.name=`${name} ${key}`;mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();parent.add(mesh);}}
  flush(main,group,'Suzuka photo landmark architecture');flush(fine,detail,'Suzuka landmark facade detail');ctx.group.userData.suzukaPhotoReview=data;return data;
}
