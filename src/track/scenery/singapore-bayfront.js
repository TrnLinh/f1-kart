import * as THREE from 'three';
import reference from '../data/singapore-surroundings-reference-2026.json';
const UP=new THREE.Vector3(0,1,0);
const material=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.55,metalness:.12,...extra});
function instances(group,name,items,mat,geometry=new THREE.BoxGeometry(1,1,1)){
  if(!items.length)return;const mesh=new THREE.InstancedMesh(geometry,mat,items.length),m=new THREE.Matrix4(),q=new THREE.Quaternion();
  items.forEach((p,i)=>{q.copy(p.quaternion??new THREE.Quaternion().setFromAxisAngle(UP,p.angle??0));m.compose(new THREE.Vector3(...p.position),q,new THREE.Vector3(...p.scale));mesh.setMatrixAt(i,m);});
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
}
function beam(items,a,b,r){const delta=b.clone().sub(a);items.push({position:a.clone().add(b).multiplyScalar(.5).toArray(),scale:[r*2,delta.length(),r*2],quaternion:new THREE.Quaternion().setFromUnitVectors(UP,delta.normalize())});}
function closedPetal(height){
  const positions=[],indices=[],along=16,across=8;
  for(let layer=0;layer<2;layer++)for(let i=0;i<=along;i++)for(let j=0;j<=across;j++){
    const u=i/along,v=j/across*2-1,width=2+11*Math.sin(u*Math.PI/2);
    positions.push(9+29*u,10+(height-10)*u**1.75+3*(1-v*v)*Math.sin(u*Math.PI/2)-(layer?5-2*u:0),v*width);
  }
  const layerSize=(along+1)*(across+1),quad=(a,b,c,d)=>indices.push(a,b,c,c,b,d);
  for(let layer=0;layer<2;layer++)for(let i=0;i<along;i++)for(let j=0;j<across;j++){
    const a=layer*layerSize+i*(across+1)+j,b=a+across+1;
    if(layer)quad(a,b,a+1,b+1);else quad(a,a+1,b,b+1);
  }
  for(let i=0;i<along;i++)for(let j of[0,across]){const a=i*(across+1)+j,b=a+across+1;quad(a,a+layerSize,b,b+layerSize);}
  for(let i of[0,along])for(let j=0;j<across;j++){const a=i*(across+1)+j;quad(a,a+1,a+layerSize,a+1+layerSize);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
function museum(ctx,core,high){
  const [x,z]=reference.estimatedAnchors.museum.localXZ;
  // Reserve the complete conservative disc, including corners of its plinth.
  for(let ix=-48;ix<=48;ix+=4)for(let iz=-48;iz<=48;iz+=4)if(!ctx.isClear(x+ix,z+iz,4))return null;
  const base=ctx.groundAt(x,z),group=new THREE.Group();group.position.set(x,base,z);group.name='ArtScience Museum — original ten-frond silhouette';core.add(group);
  const white=material(0xd3d7d5,{emissive:0x9ba9b1,emissiveIntensity:.12}),steel=material(0x718491),glass=material(0x183447,{metalness:.35}),pool=material(0x15384b,{roughness:.28,metalness:.35});
  const foundation=new THREE.Mesh(new THREE.CylinderGeometry(45,45,1.8,64),material(0x6e7e89));foundation.position.y=.7;foundation.receiveShadow=true;group.add(foundation);
  const pond=new THREE.Mesh(new THREE.RingGeometry(13,40,64),pool);pond.rotation.x=-Math.PI/2;pond.position.y=1.65;group.add(pond);
  const central=new THREE.Mesh(new THREE.CylinderGeometry(10.5,8,12,24),steel);central.position.y=7.7;group.add(central);
  const oculus=new THREE.Mesh(new THREE.TorusGeometry(5.8,1.6,8,36),white);oculus.rotation.x=Math.PI/2;oculus.position.y=16;group.add(oculus);
  const columns=[],diagrid=[],windows=[],frames=[],seams=[];
  const heights=[48,55,58,50,39,29,27,31,35,40];
  for(let i=0;i<10;i++){
    const angle=i/10*Math.PI*2+.2,petal=new THREE.Mesh(closedPetal(heights[i]),white);petal.rotation.y=-angle;petal.name=`ArtScience original white frond ${i+1}`;petal.castShadow=petal.receiveShadow=true;group.add(petal);
    const c=Math.cos(angle),s=Math.sin(angle),foot=new THREE.Vector3(x+17*c,base+1.6,z+17*s),top=new THREE.Vector3(x+22*c,base+14,z+22*s);
    beam(columns,foot,top,.52);beam(diagrid,new THREE.Vector3(x+8*c,base+2,z+8*s),top,.2);
    const next=angle+Math.PI*2/10;beam(diagrid,top,new THREE.Vector3(x+8*Math.cos(next),base+2,z+8*Math.sin(next)),.2);
    windows.push({position:[x+38.08*c,base+heights[i]-3.4,z+38.08*s],scale:[11,3.2,.28],angle:Math.PI/2-angle});
    frames.push({position:[x+38.25*c,base+heights[i]-5.2,z+38.25*s],scale:[12,.28,.4],angle:Math.PI/2-angle});
    for(let j=1;j<8;j++){const u=j/8,r=9+29*u,w=2+11*Math.sin(u*Math.PI/2),y=base+10+(heights[i]-10)*u**1.75;
      seams.push(new THREE.Vector3(x+r*c-w*s,y,z+r*s+w*c),new THREE.Vector3(x+r*c+w*s,y,z+r*s-w*c));}
  }
  instances(core,'ArtScience ten terrain-reaching columns',columns,steel,new THREE.CylinderGeometry(.5,.5,1,8));
  instances(core,'ArtScience petal picture windows',windows,glass);instances(high,'ArtScience window sill frames',frames,white);
  instances(high,'ArtScience original support diagrid',diagrid,steel,new THREE.CylinderGeometry(.5,.5,1,6));
  const lines=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(seams),new THREE.LineBasicMaterial({color:0x8b9ca7,transparent:true,opacity:.32}));lines.name='ArtScience original shell panel seams';high.add(lines);
  return{name:'ArtScience Museum',center:[x,base,z],radius:48,fronds:10,estimated:true};
}
function helix(ctx,core,high){
  const a=reference.estimatedAnchors.helixNorth.localXZ,b=reference.estimatedAnchors.helixSouth.localXZ;
  const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),nx=-dz/l,nz=dx/l;
  const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0],0,a[1]),new THREE.Vector3((a[0]+b[0])/2+nx*91,0,(a[1]+b[1])/2+nz*91),new THREE.Vector3(b[0],0,b[1]));
  const points=curve.getSpacedPoints(100);
  // Complete walkway and outer tubes stay clear at every metre; no road
  // movement or low-clearance crossing is hidden in this scenery feature.
  if(points.some(p=>!ctx.isClear(p.x,p.z,7)))return null;
  const base=Math.max(...points.map(p=>ctx.groundAt(p.x,p.z)))+4.3;
  const walkway=[],tubes=[],braces=[],supports=[],lights=[],pods=[],canopies=[];
  const frame=(i,angle,radius)=>{const p=points[i],t=curve.getTangentAt(i/100),normal=new THREE.Vector3(-t.z,0,t.x).normalize();return new THREE.Vector3(p.x+normal.x*Math.cos(angle)*radius,base+3.5+Math.sin(angle)*radius,p.z+normal.z*Math.cos(angle)*radius);};
  for(let i=0;i<100;i++){
    const p=points[i],q=points[i+1],angle=Math.atan2(-(q.z-p.z),q.x-p.x);
    walkway.push({position:[(p.x+q.x)/2,base,(p.z+q.z)/2],scale:[p.distanceTo(q)+.03,.5,4.2],angle});
    for(const direction of[-1,1]){const phase=direction*i/100*Math.PI*2*8;beam(tubes,frame(i,phase,direction===1?4.25:3.65),frame(i+1,direction*(i+1)/100*Math.PI*2*8,direction===1?4.25:3.65),.16);}
    if(i%2===0)beam(braces,frame(i,i/100*Math.PI*16,4.25),frame(i,-i/100*Math.PI*16,4.25),.065);
    if(i%4===0){for(const side of[-1,1])lights.push({position:frame(i,side*Math.PI/4,4.25).toArray(),scale:[.28,.28,.28]});}
    if(i%20===0||i===99)beam(supports,new THREE.Vector3(p.x,ctx.groundAt(p.x,p.z)-.25,p.z),new THREE.Vector3(p.x,base-.25,p.z),.55);
    if(i%10===2){const t=curve.getTangentAt(i/100),normal=new THREE.Vector3(-t.z,0,t.x);canopies.push({position:[p.x,base+7.3,p.z],scale:[6,.16,4],angle});}
    if([22,40,60,78].includes(i)){const t=curve.getTangentAt(i/100),normal=new THREE.Vector3(-t.z,0,t.x);pods.push({position:[p.x+normal.x*4.6,base-.1,p.z+normal.z*4.6],scale:[7,.45,5.8],angle});}
  }
  const group=new THREE.Group();group.name='Helix Bridge — original curved illuminated double spiral';core.add(group);
  instances(group,'Helix continuous pedestrian deck',walkway,material(0x7c8b9b));instances(group,'Helix inner and outer steel spirals',tubes,material(0xa1b6c8),new THREE.CylinderGeometry(.5,.5,1,6));
  instances(group,'Helix terrain-reaching pier supports',supports,material(0x798795),new THREE.CylinderGeometry(.5,.5,1,8));
  instances(group,'Helix four bay viewing platforms',pods,material(0x8a98a8));instances(group,'Helix emissive structure markers',lights,material(0xadc1ef,{emissive:0x576eec,emissiveIntensity:1.15}));
  instances(high,'Helix small diagonal cross-braces',braces,material(0x8197a9),new THREE.CylinderGeometry(.5,.5,1,5));instances(high,'Helix glass canopy panels',canopies,material(0x244359,{transparent:true,opacity:.72,roughness:.26}));
  return{name:'Helix Bridge',path:points.map(p=>[p.x,base,p.z]),deckWidth:4.2,outerRadius:4.25,length:curve.getLength(),estimated:true};
}
export function addSingaporeBayfront(ctx,core,high){
  const features=[museum(ctx,core,high),helix(ctx,core,high)].filter(Boolean);
  ctx.group.userData.singaporeBayfront={features,sources:reference.sources.map(s=>s.url),estimated:true};
  return features;
}
