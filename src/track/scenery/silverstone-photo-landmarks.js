import * as THREE from 'three';

export const silverstonePhotoSources={reviewed:'2026-10-02',
  venueMap:'https://www.silverstone.co.uk/sites/default/files/pdf/British%20GT%20Entertainment%20Guide%202026.pdf',
  hotelPhoto:'https://stories.hilton.com/releases/hilton-garden-inn-silverstone-debuts-on-the-famous-racetrack',
  bridge:'https://www.silverstone.co.uk/news/silverstone-bridges-gap-connect-trackside-hotel-international-conference-and-exhibition-centre',
  resortMap:'https://escapade.silverstone.co.uk/sites/default/files/2026-02/Escapade%20Resort%20Map%20British%20Grand%20Prix%202026.pdf',
  residencePhotos:'https://escapade.silverstone.co.uk/stay',
};
const BOX=new THREE.BoxGeometry(1,1,1),UP=new THREE.Vector3(0,1,0);
function pointSegment(p,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],den=dx*dx+dz*dz,t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/den)):0;return (p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dz)**2;}
function corners(p){const c=Math.cos(p.angle),s=Math.sin(p.angle);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[p.x+u*p.w/2*c+v*p.d/2*s,p.z-u*p.w/2*s+v*p.d/2*c]);}
export function silverstoneParcelContains(p,x,z,margin=0){const c=Math.cos(p.angle),s=Math.sin(p.angle),dx=x-p.x,dz=z-p.z;return Math.abs(dx*c-dz*s)<=p.w/2+margin&&Math.abs(dx*s+dz*c)<=p.d/2+margin;}
export function silverstoneParcelsOverlap(a,b,padding=0){
  const A=corners(a),B=corners(b);
  for(const angle of [a.angle,b.angle])for(const axis of [[Math.cos(angle),-Math.sin(angle)],[Math.sin(angle),Math.cos(angle)]]){
    const p=A.map(q=>q[0]*axis[0]+q[1]*axis[1]),q=B.map(q=>q[0]*axis[0]+q[1]*axis[1]);
    if(Math.max(...p)+padding<=Math.min(...q)||Math.max(...q)+padding<=Math.min(...p))return false;
  }return true;
}
// Complete rectangular footprints against the continuous capsule corridor.
export function silverstoneParcelClear(samples,p,margin=1.5){
  const polygon=corners(p),rad=Math.hypot(p.w,p.d)/2+margin;
  function crosses(a,b,c,d){const x=b[0]-a[0],z=b[1]-a[1],u=d[0]-c[0],v=d[1]-c[1],det=x*v-z*u;if(Math.abs(det)<1e-10)return false;const dx=c[0]-a[0],dz=c[1]-a[1],t=(dx*v-dz*u)/det,q=(dx*z-dz*x)/det;return t>=0&&t<=1&&q>=0&&q<=1;}
  for(let i=0;i<samples.length;i++){
    const s=samples[i],q=samples[(i+1)%samples.length],a=[s.pos.x,s.pos.z],b=[q.pos.x,q.pos.z],r=Math.max(s.bound,q.bound)+margin;
    if(Math.hypot(p.x-a[0],p.z-a[1])>rad+r+Math.hypot(b[0]-a[0],b[1]-a[1]))continue;
    if(silverstoneParcelContains(p,...a)||silverstoneParcelContains(p,...b))return false;
    for(let k=0;k<4;k++){const c=polygon[k],d=polygon[(k+1)%4];if(crosses(a,b,c,d)||Math.min(pointSegment(c,a,b),pointSegment(d,a,b),pointSegment(a,c,d),pointSegment(b,c,d))<r*r)return false;}
  }return true;
}
function local(p,x,z){const c=Math.cos(p.angle),s=Math.sin(p.angle);return {x:p.x+x*c+z*s,z:p.z-x*s+z*c};}

// Operator photographs/maps support identities, facades and relative site
// placement; dimensions and coordinates remain authored metric estimates.
export function silverstonePhotoLandmarks(ctx,detail){
  const data={sources:silverstonePhotoSources,footprints:[],supports:[],overhead:[],residenceUnits:[],estimated:true};
  const group=new THREE.Group();group.name='Silverstone source reviewed hotel bridge and Escapade';ctx.group.add(group);
  const main=[],fine=[];
  const total=ctx.samples.reduce((sum,s,i)=>sum+s.pos.distanceTo(ctx.samples[(i+1)%ctx.samples.length].pos),0);
  const sampleAt=distance=>{const dist=((distance%total)+total)%total;let best=ctx.samples[0],error=Infinity;ctx.samples.forEach((s,i)=>{const d=Math.abs((s.dist??i/ctx.samples.length*total)-dist);if(d<error){error=d;best=s;}});return best;};
  const existing=(ctx.group.userData.silverstone?.landmarks??[]).map(l=>({x:l.pose.x,z:l.pose.z,w:l.length+6,d:Math.max(l.depth,35),angle:Math.atan2(-l.pose.tz,l.pose.tx)}));
  function solid(p){if(!silverstoneParcelClear(ctx.samples,p,1.5)||existing.some(q=>silverstoneParcelsOverlap(p,q,1))||data.footprints.some(q=>silverstoneParcelsOverlap(p,q,1)))return false;data.footprints.push({...p,margin:1.5});return true;}
  function site(distance,side,offset,w,d,name){const s=sampleAt(distance);for(let off=offset;off<=offset+24;off+=4){const p={x:s.pos.x+s.normal.x*side*off,z:s.pos.z+s.normal.z*side*off,w,d,angle:Math.atan2(-s.tangent.z,s.tangent.x),name,distance};if(!solid(p))continue;p.y=Math.max(...corners(p).map(([x,z])=>ctx.groundAt(x,z)),ctx.groundAt(p.x,p.z))+.08;return p;}return null;}
  function box(list,p,x,y,z,w,h,d,color){const scale=p.modelScaleX??1,q=local(p,x*scale,z);list.push({...q,y:p.y+y,w:w*scale,h,d,angle:p.angle,color});}
  function foundation(p,x,z,top,w=.7,d=.7){const q=local(p,x*(p.modelScaleX??1),z),bottom=ctx.groundAt(q.x,q.z);if(top<=bottom)return;main.push({...q,y:(bottom+top)/2,w,h:top-bottom,d,angle:p.angle,color:0x919a96});data.supports.push({...q,bottom,ground:bottom,top,w,d,angle:p.angle,name:p.name});}
  // Club end of the straight; the retained Hamilton stand occupies its Abbey
  // end. Silverstone's bridge photo shows hotel glazing and a rooftop lounge.
  const hotel=site(5690,-1,40,105,30,'Hilton Garden Inn Silverstone');
  if(hotel){
    hotel.modelScaleX=.7; // Estimated frontage fits the retained stand parcels.
    box(main,hotel,0,2.0,0,146,4,26,0x313c42);box(main,hotel,0,2.0,13.16,144,3.8,.22,0x456671);
    box(main,hotel,0,9.3,0,146,10.6,26,0xc6c4b6);
    for(const y of [5.5,8.8,12.1])for(let i=0;i<30;i++){
      const x=-70.5+i*4.85;box(main,hotel,x,y,13.17,3.6,2.25,.25,0x456671);
      box(main,hotel,x+.15,y-1.32,13.8,4.85,.16,1.9,0xe5e6dc);
      box(fine,hotel,x,y-.55,14.64,4.5,1.2,.1,0x879c9c);
      box(fine,hotel,x+2.1,y,13.4,.13,2.5,.2,0xf0eee3);
    }
    for(const x of [-49,0,49])box(main,hotel,x,8.8,13.22,4,13,.33,0x334e5e);
    box(main,hotel,0,15,0,150,.45,30,0xdfe0d6);
    box(main,hotel,0,17.2,-3,124,4,18,0x293a42);box(main,hotel,0,17.2,6.13,120,3.8,.18,0x45616c);
    box(main,hotel,0,19.5,-3,128,.4,20,0xd7dcd6);
    box(main,hotel,0,15.5,12.6,146,1.0,.2,0x8d9f9f);
    for(let x=-65;x<=65;x+=13){foundation(hotel,x,-11,hotel.y+.15);foundation(hotel,x,11,hotel.y+.15);for(const z of [-2,6])box(fine,hotel,x,17.3,z,.12,4.6,10,0x7e8b8b);}
    // Exact documented deck length, estimated width/height/portal position.
    // Tie its inner end to the retained Wing frontage rather than shortening
    // or moving the existing pit building to fit a new asset.
    const wing=ctx.group.userData.silverstone?.landmarks.find(l=>l.name==='Wing');
    if(wing){
      const s=sampleAt(5710),normal=s.normal,angle=Math.atan2(-normal.z,normal.x);
      const wingFront=(wing.pose.x-s.pos.x)*normal.x+(wing.pose.z-s.pos.z)*normal.z-wing.depth/2;
      const b={x:s.pos.x+normal.x*(wingFront-40),z:s.pos.z+normal.z*(wingFront-40),w:80,d:5.8,angle,name:'Hamilton Straight 80m glazed hotel bridge'};
      const near=ctx.samples.filter(q=>Math.hypot(q.pos.x-b.x,q.pos.z-b.z)<52),bottom=Math.max(...near.map(q=>q.pos.y))+7.2;b.y=bottom;
      box(main,b,0,.28,0,80,.56,5.8,0xb8c2c0);box(main,b,0,1.85,-2.86,80,2.6,.18,0x7798a3);box(main,b,0,1.85,2.86,80,2.6,.18,0x7798a3);box(main,b,0,3.45,0,80,.28,6,0xcfd7d1);
      for(let x=-39;x<40;x+=4){box(fine,b,x,1.85,-2.99,.13,2.9,.14,0xd4ddd6);box(fine,b,x,1.85,2.99,.13,2.9,.14,0xd4ddd6);}
      for(const side of [-1,1]){
        const off=side<0?-25:31,p={x:s.pos.x+normal.x*off,z:s.pos.z+normal.z*off,w:10,d:3,angle,name:'Hotel bridge V pier envelope'};
        if(!silverstoneParcelClear(ctx.samples,p,1.5))throw Error('Silverstone hotel bridge pier intersects road');
        data.footprints.push({...p,margin:1.5});
        const foot=ctx.groundAt(p.x,p.z);foundation(p,0,0,bottom,1.6,2.1);
        for(const arm of [-1,1]){
          const a=new THREE.Vector3(p.x,foot+.25,p.z),q=local(p,arm*4,0),end=new THREE.Vector3(q.x,bottom,q.z),dir=end.clone().sub(a);
          const mesh=new THREE.Mesh(new THREE.CylinderGeometry(.28,.4,dir.length(),7),new THREE.MeshStandardMaterial({color:0xd1d8d0,roughness:.7}));mesh.position.copy(a).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(UP,dir.normalize());mesh.name='Silverstone grounded hotel bridge V arm';mesh.castShadow=true;group.add(mesh);
        }
      }
      data.overhead.push({...b,minY:bottom,documentedLength:80,estimated:true});
    }
  }
  function residence(distance,offset,units,front){
    const p=site(distance,-1,offset,front?22:17,front?22:19,`Escapade residence ${units.join('/')}`);if(!p)return;
    data.residenceUnits.push(...units);
    box(main,p,0,1.7,-1,12,3.4,10,0xdddcd0);
    box(main,p,0,5.6,2,front?18:14,4.5,12,0x777167);
    box(main,p,0,7.95,2,front?19:15,.28,12.8,0x535b56);
    for(const x of front?[-4.3,4.3]:[0]){
      box(main,p,x,5.65,8.13,front?7.4:10,3.9,.2,0x446774);
      box(main,p,x,5.65,8.3,.15,4.2,.24,0xb3b2a0);
    }
    box(main,p,0,3.47,8.9,front?18:14,.22,2.1,0xaaa491);box(main,p,0,4.05,9.8,front?18:14,1.1,.12,0x8aa2a2);
    for(let x=-7;x<=7;x+=1.25)box(fine,p,x,5.6,-4.08,.09,4.5,.14,0x938b7d);
    for(const x of [-5,5])for(const z of [-4.3,4.3])foundation(p,x,z,p.y+.15);
  }
  residence(3015,56,[1],true);
  for(let i=1;i<15;i++)residence(3015+i*29,56,[i*2,i*2+1],true);
  for(let i=0;i<20;i++)residence(3050+i*19.5,104+(i%2)*10,[30+i],false);
  for(let i=0;i<11;i++)residence(3110+i*25,156+(i%3)*8,[50+i],false);
  const gallery=site(3480,-1,90,40,30,'Escapade The Gallery at Becketts');
  if(gallery){box(main,gallery,0,3.5,0,38,7,28,0x77746b);box(main,gallery,0,3.7,14.13,35,5.7,.2,0x486975);box(main,gallery,0,7.15,0,40,.3,30,0xc3bca8);box(main,gallery,0,7.8,14.3,39,1.1,.17,0x8da3a0);for(const x of [-16,0,16])for(const z of [-11,11])foundation(gallery,x,z,gallery.y+.15);}
  // A continuous service road behind the front row, using shared vertices
  // rather than nearest-sample cells that could leave visible lawn seams.
  const positions=[],indices=[];
  for(let i=0;i<ctx.samples.length;i++){
    const s=ctx.samples[i],dist=s.dist??i/ctx.samples.length*total;if(dist<2980||dist>3490)continue;
    const next=ctx.samples[(i+1)%ctx.samples.length],mid=s.pos.clone().add(next.pos).multiplyScalar(.5);
    const p={x:mid.x-s.normal.x*86,z:mid.z-s.normal.z*86,w:7,d:s.pos.distanceTo(next.pos)+.2,angle:Math.atan2(s.tangent.x,s.tangent.z)};
    if(!silverstoneParcelClear(ctx.samples,p,1.5))continue;
    const start=positions.length/3;
    for(const sample of [s,next])for(const offset of [82.5,89.5]){const x=sample.pos.x-sample.normal.x*offset,z=sample.pos.z-sample.normal.z*offset;positions.push(x,ctx.groundAt(x,z)+.16,z);}
    indices.push(start,start+2,start+1,start+1,start+2,start+3);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();const road=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x73756b,roughness:1,side:THREE.DoubleSide}));road.name='Escapade estimated terrain-following service road';road.receiveShadow=true;group.add(road);
  function flush(list,parent,name){const bins=new Map();for(const p of list){const key=`${Math.floor(p.x/180)},${Math.floor(p.z/180)}`;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(p);}const matrix=new THREE.Matrix4(),quat=new THREE.Quaternion(),color=new THREE.Color(),material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.76});for(const[key,items]of bins){const mesh=new THREE.InstancedMesh(BOX,material,items.length);items.forEach((p,i)=>{quat.setFromAxisAngle(UP,p.angle);matrix.compose(new THREE.Vector3(p.x,p.y,p.z),quat,new THREE.Vector3(p.w,p.h,p.d));mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(p.color));});mesh.name=`${name} ${key}`;mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();parent.add(mesh);}}
  flush(main,group,'Silverstone photo landmarks core');flush(fine,detail,'Silverstone photo landmarks optional facade detail');ctx.group.userData.silverstonePhotoReview=data;return data;
}
