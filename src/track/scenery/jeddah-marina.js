import * as THREE from 'three';
import reference from '../data/jeddah-surroundings-reference-2026.json';

// Original waterborne boats and floating docks. The operator's berthing map
// establishes a marina by the northern loop; its conflicting location points
// cannot establish a surveyed footprint. Placement follows the estimated coast.
function boatGeometry(){
  const profile=[[-.5,.1],[-.36,.47],[.15,.5],[.38,.34],[.5,0]],positions=[],index=[];
  for(const[z,w]of profile)for(const[x,y]of[[-w,.85],[w,.85],[-w*.75,-.35],[w*.75,-.35]])positions.push(x,y,z);
  for(let i=0;i<profile.length-1;i++){const a=i*4,b=a+4;for(const[u,v]of[[0,1],[1,3],[3,2],[2,0]])index.push(a+u,b+u,a+v,a+v,b+u,b+v);}
  index.push(0,1,2,2,1,3,16,18,17,17,18,19);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(index);geometry.computeVertexNormals();return geometry;
}
function instanced(group,name,list,material,geometry=new THREE.BoxGeometry(1,1,1)){
  if(!list.length)return;const mesh=new THREE.InstancedMesh(geometry,material,list.length),matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  list.forEach((p,i)=>{q.setFromAxisAngle(up,p.angle??0);matrix.compose(new THREE.Vector3(...p.pos),q,new THREE.Vector3(...p.scale));mesh.setMatrixAt(i,matrix);});
  mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);
}
const material=(color,options={})=>new THREE.MeshStandardMaterial({color,roughness:.55,...options});
export function addJeddahMarina(ctx,{coast,waterY,shoreAt,footprintClear,sites}){
  const group=new THREE.Group();group.name='Jeddah — original northern marina boats and floating docks';ctx.group.add(group);
  const high=new THREE.Group();high.name='Jeddah — marina railings, mast and berth detail';high.userData.jeddahTierDetail=true;ctx.group.add(high);high.visible=ctx.quality!=='low';ctx.qualityGroups?.push(high);
  const centerZ=reference.estimatedMarina.center[1],east=Math.min(...[-170,0,170].map(d=>shoreAt(coast,centerZ+d)))-24;
  const docks=[],floats=[],hulls=[],cabins=[],windows=[],decks=[],rails=[],bollards=[],lights=[],radars=[];
  const records=[];
  const waterClear=(x,z,w,d)=>[-1,0,1].every(sx=>[-1,0,1].every(sz=>x+sx*w/2<shoreAt(coast,z+sz*d/2)-3));
  const accept=(x,z,w,d,kind)=>{if(!waterClear(x,z,w,d)||!footprintClear(ctx.samples,x,z,w,d,0,3))return false;const site={x,z,w,d,angle:0,margin:3,kind,estimated:true};records.push(site);sites.push(site);return true;};
  if(accept(east,centerZ,4,360,'estimated floating marina spine')){
    docks.push({pos:[east,waterY+.43,centerZ],scale:[4,.35,360]});floats.push({pos:[east,waterY+.04,centerZ],scale:[3.7,.45,360]});
  }
  for(let finger=0;finger<5;finger++){
    const z=centerZ+(finger-2)*70,x=east-77;
    if(!accept(x,z,150,3.2,'estimated marina finger pontoon'))continue;
    docks.push({pos:[x,waterY+.43,z],scale:[150,.35,3.2]});floats.push({pos:[x,waterY+.04,z],scale:[148,.45,2.8]});
    for(let berth=0;berth<5;berth++)for(const side of[-1,1]){
      const bx=east-18-berth*28,bz=z+side*19,l=19+((finger*7+berth*3+(side+1))%11),w=5.1+((finger+berth)%4)*.5;
      if(!accept(bx,bz,w+1,l+1,'estimated marina yacht'))continue;
      hulls.push({pos:[bx,waterY,bz],scale:[w,1,l]});
      decks.push({pos:[bx,waterY+.91,bz-1.5],scale:[w*.82,.12,l*.75]});
      cabins.push({pos:[bx,waterY+1.98,bz-l*.06],scale:[w*.67,2.1,l*.43]});
      windows.push({pos:[bx,waterY+2.42,bz-l*.055],scale:[w*.69,.63,l*.435]});
      cabins.push({pos:[bx,waterY+3.07,bz-l*.12],scale:[w*.62,.24,l*.35]});
      radars.push({pos:[bx,waterY+4.1,bz-l*.13],scale:[.15,2,.15]},{pos:[bx,waterY+5.1,bz-l*.13],scale:[1.5,.18,.2]});
      for(const s of[-1,1])rails.push({pos:[bx+s*w*.39,waterY+1.35,bz],scale:[.07,.08,l*.76]});
      for(let p=0;p<4;p++)for(const s of[-1,1])rails.push({pos:[bx+s*w*.39,waterY+1.1,bz-l*.3+p*l*.2],scale:[.06,.55,.06]});
      bollards.push({pos:[bx,waterY+.85,z],scale:[.25,.65,.25]});
    }
    for(let bx=east-145;bx<east;bx+=24)lights.push({pos:[bx,waterY+.68,z],scale:[.4,.12,.4]});
  }
  instanced(group,'Marina floating teak dock decks',docks,material(0x9c8a70));instanced(group,'Marina pontoon buoyancy blocks',floats,material(0x404e59));
  instanced(group,'Original tapered marina yacht hulls',hulls,material(0xe3e7e3),boatGeometry());
  instanced(group,'Yacht teak decks',decks,material(0xa69578));instanced(group,'Yacht tiered cabin silhouettes',cabins,material(0xe9ece8));
  instanced(group,'Yacht dark window ribbons',windows,material(0x152b3c,{metalness:.25,roughness:.25}));
  instanced(group,'Small emissive dock edge markers',lights,material(0xb8d8d5,{emissive:0x7ea8ad,emissiveIntensity:.6}));
  instanced(high,'Yacht railings and stanchions',rails,material(0xa4b1b6,{metalness:.55}));instanced(high,'Yacht radar masts',radars,material(0xd8e1df));instanced(high,'Marina mooring bollards',bollards,material(0x5e7077));
  ctx.group.userData.jeddahMarina={yachts:hulls.length,dockFingers:docks.length-1,footprints:records,waterY,source:reference.sources[0].url,estimated:true,locationLimits:reference.locationLimits};
}
