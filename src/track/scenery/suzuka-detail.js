import * as THREE from 'three';

// Original metre-scale landmark approximations. Positions/footprints are estimates,
// not surveyed buildings. GSI ground is sampled separately from the elevated road.
export function suzukaDetail(ctx) {
  const detail = new THREE.Group(); detail.name = 'Suzuka — seat, facade and undergrowth detail';
  ctx.qualityGroups.push(detail); ctx.group.add(detail);
  const materials = new Map();
  const mat = color => { if (!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color,roughness:0.85})); return materials.get(color); };
  const boxGeo=new THREE.BoxGeometry(1,1,1);
  const box=(parent,x,y,z,w,h,d,color)=>{const m=new THREE.Mesh(boxGeo,mat(color));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=m.receiveShadow=true;parent.add(m);return m;};
  const anchors=[];
  function landmark(distance,side,offset,width,depth,name) {
    const s=ctx.samples.reduce((a,b)=>Math.abs(b.dist-distance)<Math.abs(a.dist-distance)?b:a);
    const x=s.pos.x+s.normal.x*side*offset,z=s.pos.z+s.normal.z*side*offset;
    const heading=Math.atan2(s.tangent.x,s.tangent.z);
    // Test the full footprint, including roof overhang, in the local road frame.
    for(const u of [-depth/2,0,depth/2]) for(const v of [-width/2,0,width/2]) {
      if(!ctx.isClear(x+s.normal.x*u+s.tangent.x*v,z+s.normal.z*u+s.tangent.z*v,4)) return null;
    }
    const group=new THREE.Group();group.name=name;group.position.set(x,ctx.groundAt(x,z),z);group.rotation.y=heading;
    const high=new THREE.Group();high.position.copy(group.position);high.rotation.copy(group.rotation);detail.add(high);
    ctx.group.add(group);anchors.push({x,z,r:Math.hypot(width,depth)/2});return {group,high};
  }
  // A visual pit apron follows the published bare earth; race pit access is
  // not implemented, and its width/extent are estimates.
  const apronSamples=ctx.samples.filter(s=>s.dist<340||s.dist>ctx.samples.at(-1).dist-110);
  apronSamples.sort((a,b)=>(a.dist<340?a.dist:a.dist-ctx.samples.at(-1).dist)-(b.dist<340?b.dist:b.dist-ctx.samples.at(-1).dist));
  const apronPositions=[],apronIndices=[];
  apronSamples.forEach((s,i)=>{for(const offset of [23,32]){const x=s.pos.x+s.normal.x*offset,z=s.pos.z+s.normal.z*offset;apronPositions.push(x,ctx.groundAt(x,z)+0.08,z);}if(i){const a=(i-1)*2;apronIndices.push(a,a+1,a+2,a+1,a+3,a+2);}});
  const apronGeometry=new THREE.BufferGeometry();apronGeometry.setAttribute('position',new THREE.Float32BufferAttribute(apronPositions,3));apronGeometry.setIndex(apronIndices);apronGeometry.computeVertexNormals();const apron=new THREE.Mesh(apronGeometry,mat(0x747572));apron.name='Suzuka — estimated visual pit apron';ctx.group.add(apron);
  const pit=landmark(60,1,45,260,22,'Suzuka — estimated permanent pit complex');
  if(pit){const {group,high}=pit;
    box(group,0,5.5,0,22,11,260,0xd9dbd7);box(group,0,11.5,0,27,1.3,270,0xe7e5df);
    for(let i=0;i<32;i++){const z=-125+i*8;
      box(high,11.1,2.7,z,0.18,4.7,6.8,0x53616c);box(high,11.3,7.9,z,0.2,2.3,6.8,0x354e60);
      box(high,12.5,5.6,z,3.2,0.3,7.8,0xb9c2c5);box(high,11.4,5.9,z,0.22,0.3,6.6,i%2?0xe6e6de:0xcd382c);
    }
  }
  const stand=landmark(80,-1,52,290,30,'Suzuka — estimated main grandstand');
  if(stand){const {group,high}=stand;
    const seats=new THREE.InstancedMesh(boxGeo,mat(0xffffff),12*230);const seatDummy=new THREE.Object3D();high.add(seats);
    for(let row=0;row<12;row++){box(group,-12+row*2,1+row*0.7,0,2.2,0.9,290,0xc7c8c5);
      for(let seat=0;seat<230;seat++){seatDummy.position.set(-12+row*2,1.75+row*0.7,-143+seat*1.25);seatDummy.scale.set(0.8,0.5,0.85);seatDummy.updateMatrix();seats.setMatrixAt(row*230+seat,seatDummy.matrix);seats.setColorAt(row*230+seat,new THREE.Color((Math.floor(seat/20)+row)%3===0?0xd53c35:0xe8ece8));}}
    box(group,0,13,0,35,0.7,300,0xe3e5e3);
    for(let z=-140;z<=140;z+=20){box(group,15,6.4,z,0.7,13,0.7,0x858b8d);box(high,-14,6.4,z,0.6,13,0.6,0x858b8d);}
  }
  // Fixed attraction coordinates outside the main straight, never a random spot.
  const [wx,wz]=ctx.layout.geography.landmarks.wheel;
  anchors.push({x:wx,z:wz,r:43});
  if(ctx.isClear(wx,wz,30)) {
    const hub=new THREE.Group();hub.name='Suzuka — Circuit Wheel (estimated placement)';
    hub.position.set(wx,ctx.groundAt(wx,wz)+27,wz);hub.rotation.y=-0.7;ctx.group.add(hub);
    const rotor=new THREE.Group();hub.add(rotor);const R=22;
    for(const side of [-1,1]){const rim=new THREE.Mesh(new THREE.TorusGeometry(R,0.45,8,64),mat(0xc3322c));rim.position.z=side*1.5;rotor.add(rim);
      for(const direction of [-1,1]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.65,1.1,29,8),mat(0xc4cccb));leg.position.set(direction*6,-13,side*4);leg.rotation.z=direction*0.43;hub.add(leg);}
    }
    const cabs=[];
    for(let i=0;i<24;i++){const a=i*Math.PI/12;const spoke=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.12,44,5),mat(0xdddeda));spoke.rotation.z=a;rotor.add(spoke);
      const cab=new THREE.Group();box(cab,0,0,0,2.5,2.3,2,i%3===0?0xe5b639:0xca3b2f);box(cab,0,0.5,0,2.6,1.3,2.05,0x66858b);box(cab,0,1.3,0,2.7,0.3,2.2,0xdfe5df);rotor.add(cab);cabs.push(cab);
    }
    const update=dt=>{rotor.rotation.z+=dt*Math.PI/360;for(let i=0;i<cabs.length;i++){const a=i*Math.PI/12;cabs[i].position.set(Math.cos(a)*R,Math.sin(a)*R-1.6,0);cabs[i].rotation.z=-rotor.rotation.z;}};
    update(0);ctx.updaters.push(update);
    const sign=box(ctx.group,wx,ctx.groundAt(wx,wz)+0.12,wz,60,0.15,45,0xb2aaa0);sign.name='Circuit Wheel estimated plaza';
  }
  const bins=new Map();
  for(let attempt=0,accepted=0;attempt<10000&&accepted<1600;attempt++){
    const x=ctx.bounds.minX+ctx.rand()*(ctx.bounds.maxX-ctx.bounds.minX),z=ctx.bounds.minZ+ctx.rand()*(ctx.bounds.maxZ-ctx.bounds.minZ);
    // Forest is a setting approximation; avoid asphalt and complete landmark footprints.
    if(!ctx.isClear(x,z,14)||anchors.some(a=>Math.hypot(a.x-x,a.z-z)<a.r+8))continue;
    const key=`${Math.floor(x/160)},${Math.floor(z/160)}`;
    if(!bins.has(key))bins.set(key,[]);bins.get(key).push({x,z,y:ctx.groundAt(x,z),h:7+ctx.rand()*8,r:3+ctx.rand()*3,a:ctx.rand()*6.28});accepted++;
  }
  const trunkGeo=new THREE.CylinderGeometry(0.23,0.45,1,6),crownGeo=new THREE.IcosahedronGeometry(1,1),shrubGeo=new THREE.IcosahedronGeometry(1,0);
  const dummy=new THREE.Object3D();
  for(const [key,trees] of bins){
    const trunks=new THREE.InstancedMesh(trunkGeo,mat(0x6e5945),trees.length),crowns=new THREE.InstancedMesh(crownGeo,mat(0x426b3c),trees.length),shrubs=new THREE.InstancedMesh(shrubGeo,mat(0x657944),trees.length*2);
    trunks.name=`Suzuka trunks ${key}`;crowns.name=`Suzuka mixed canopy ${key}`;shrubs.name=`Suzuka undergrowth ${key}`;
    trees.forEach((t,i)=>{
      dummy.position.set(t.x,t.y+t.h*0.3,t.z);dummy.rotation.set(0,t.a,0);dummy.scale.set(1,t.h*0.6,1);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
      dummy.position.y=t.y+t.h*0.72;dummy.scale.set(t.r,t.h*0.4,t.r*0.85);dummy.updateMatrix();crowns.setMatrixAt(i,dummy.matrix);crowns.setColorAt(i,new THREE.Color().setHSL(0.25+ctx.rand()*0.08,0.28,0.23+ctx.rand()*0.12));
      for(let j=0;j<2;j++){const x=t.x+Math.cos(t.a+j*2)*4,z=t.z+Math.sin(t.a+j*2)*4;dummy.position.set(x,ctx.groundAt(x,z)+0.8,z);dummy.scale.set(1.7,1.2,1.6);dummy.updateMatrix();shrubs.setMatrixAt(i*2+j,dummy.matrix);}
    });
    trunks.castShadow=crowns.castShadow=true;crowns.receiveShadow=true;ctx.group.add(trunks,crowns);detail.add(shrubs);
  }
}
