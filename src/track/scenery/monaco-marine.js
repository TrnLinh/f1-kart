import * as THREE from 'three';
import marine from '../data/monaco-ocean-2026-v2.json';

// Original visual coastline estimates. No Google or port image pixels are used.
export function waterEdgeX(z, edge=marine.waterEdge) {
  if(z<=edge[0][1])return edge[0][0];
  for(let i=1;i<edge.length;i++)if(z<=edge[i][1]){
    const a=edge[i-1],b=edge[i],t=(z-a[1])/(b[1]-a[1]);return a[0]+(b[0]-a[0])*t;
  }
  return edge[edge.length-1][0];
}
export const isMarineWater=(x,z)=>x>waterEdgeX(z);
export function waterFootprint(x,z,w,d,angle,margin=0) {
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const u of [-w/2-margin,0,w/2+margin])for(const v of [-d/2-margin,0,d/2+margin])
    if(!isMarineWater(x+u*c+v*s,z-u*s+v*c))return false;
  return true;
}

function ocean(ctx) {
  const contour=[...marine.waterEdge,[10000,4500],[10000,-4500]];
  const shape=new THREE.Shape(contour.map(([x,z])=>new THREE.Vector2(x,-z)));
  const geometry=new THREE.ShapeGeometry(shape);geometry.rotateX(-Math.PI/2);
  const time={value:0};
  const mat=new THREE.ShaderMaterial({fog:true,uniforms:{...THREE.UniformsLib.fog,marineTime:time,seaLevel:{value:marine.waterY}},
    vertexShader:`
      varying vec3 vMarineWorld;
      #include <fog_pars_vertex>
      void main(){
        vec4 world=modelMatrix*vec4(position,1.0);
        vMarineWorld=world.xyz;
        vec4 mvPosition=viewMatrix*world;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform float marineTime;
      varying vec3 vMarineWorld;
      #include <fog_pars_fragment>
      float wave(vec2 p){
        return sin(dot(p,vec2(.34,.19))+marineTime*.83)*.55
          +sin(dot(p,vec2(-.17,.53))-marineTime*1.07)*.26
          +sin(dot(p,vec2(.73,-.34))+marineTime*1.43)*.19;
      }
      void main(){
        vec2 p=vMarineWorld.xz;
        float dist=length(cameraPosition-vMarineWorld);
        float nearWave=wave(p);
        float hdx=(wave(p+vec2(.1,0.0))-nearWave)*1.4;
        float hdz=(wave(p+vec2(0.0,.1))-nearWave)*1.4;
        float calm=1.0-smoothstep(150.0,700.0,dist);
        vec3 n=normalize(vec3(-hdx*calm,1.0,-hdz*calm));
        vec3 view=normalize(cameraPosition-vMarineWorld);
        float fresnel=pow(1.0-max(dot(view,n),0.0),3.2);
        float ripple=.94+.065*nearWave*calm;
        vec3 deep=vec3(.012,.081,.126),shallow=vec3(.023,.181,.222);
        float basin=1.0-smoothstep(140.0,620.0,p.x);
        vec3 color=mix(deep,shallow,basin)*ripple;
        color=mix(color,vec3(.21,.38,.48),fresnel*.58);
        vec3 light=normalize(vec3(-.45,.83,.26));
        float glint=pow(max(dot(n,normalize(light+view)),0.0),190.0)*calm;
        color+=vec3(.78,.85,.82)*glint*.6;
        gl_FragColor=vec4(color,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`});
  const mesh=new THREE.Mesh(geometry,mat);mesh.position.y=marine.waterY;
  mesh.name='Mediterranean Sea and Port Hercule — animated original water';mesh.renderOrder=1;ctx.group.add(mesh);
  ctx.updaters.push(dt=>{time.value+=dt;ctx.group.userData.monacoMarineTime=time.value;});
  return mesh;
}

const unitBox=new THREE.BoxGeometry(1,1,1);
const white=new THREE.MeshStandardMaterial({color:0xf2f0e6,roughness:.32,metalness:.1});
const teak=new THREE.MeshStandardMaterial({color:0xb59361,roughness:.78});
const glass=new THREE.MeshStandardMaterial({color:0x183642,roughness:.16,metalness:.35});
const chrome=new THREE.MeshStandardMaterial({color:0xc6cecd,roughness:.24,metalness:.65});
const navy=new THREE.MeshStandardMaterial({color:0x243a46,roughness:.32,metalness:.1});

// Flared hull with a curved sheer, fine bow and rounded chine. One shared mesh
// geometry is instanced at actual model lengths rather than using white boxes.
export function yachtHull() {
  const sections=[[-.5,.76],[-.42,.91],[-.24,1],[-.04,1],[.19,.9],[.36,.62],[.46,.28],[.5,.015]];
  const rings=[[-.45,.32],[-.27,.75],[.13,1],[.43,1.04]];
  const pos=[],indices=[];
  for(const [z,beam] of sections)for(const [y,flare] of rings)for(const side of [-1,1])
    pos.push(side*beam*flare*.5,y+Math.max(0,z)*.24,z);
  const per=rings.length*2;
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<rings.length-1;j++)for(let side=0;side<2;side++){
    const a=i*per+j*2+side,b=a+per,c=b+2,d=a+2;if(side===0)indices.push(a,b,d,b,c,d);else indices.push(a,d,b,b,d,c);
  }
  for(let i=0;i<sections.length-1;i++)for(const row of [0,rings.length-1]){
    const a=i*per+row*2,b=a+1,c=a+per,d=c+1;
    if(row===0)indices.push(a,b,c,b,d,c);else indices.push(a,c,b,b,c,d);
  }
  for(const i of [0,sections.length-1])for(let j=0;j<rings.length-1;j++){
    const a=i*per+j*2;
    if(i===0)indices.push(a,a+2,a+1,a+1,a+2,a+3);else indices.push(a,a+1,a+2,a+1,a+3,a+2);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

function staticBatch(ctx,placements,mat,name,clearance,geometry=unitBox) {
  geometry.computeBoundingBox();
  const size=new THREE.Vector3();geometry.boundingBox.getSize(size);
  placements=placements.filter(p=>clearance(ctx.samples,p.x,p.z,p.w*size.x,p.d*size.z,p.angle??0,2));
  ctx.group.userData.monacoMarineStructures??=[];
  for(const p of placements)ctx.group.userData.monacoMarineStructures.push({name,x:p.x,z:p.z,w:p.w*size.x,d:p.d*size.z,angle:p.angle??0,margin:2});
  if(!placements.length)return;
  const mesh=new THREE.InstancedMesh(geometry,mat,placements.length),m=new THREE.Matrix4(),q=new THREE.Quaternion();
  for(let i=0;i<placements.length;i++){const p=placements[i];q.setFromAxisAngle(new THREE.Vector3(0,1,0),p.angle??0);m.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.w,p.h,p.d));mesh.setMatrixAt(i,m);}
  mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;ctx.group.add(mesh);return mesh;
}

function piers(ctx,clearance) {
  const docks=[],stone=[],caps=[],bollards=[],rocks=[];
  const y=marine.waterY;
  function quay(a,b,w,h=1.25){
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
    if(!clearance(ctx.samples,(a[0]+b[0])/2,(a[1]+b[1])/2,w+.2,length,angle,2))return;
    stone.push({x:(a[0]+b[0])/2,y:y+h/2-.15,z:(a[1]+b[1])/2,w,h:h+.3,d:length,angle});
    caps.push({x:(a[0]+b[0])/2,y:y+h+.08,z:(a[1]+b[1])/2,w:w+.2,h:.2,d:length,angle});
    for(let distance=5;distance<length;distance+=12){const t=distance/length;
      bollards.push({x:a[0]+(b[0]-a[0])*t,y:y+h+.35,z:a[1]+(b[1]-a[1])*t,w:.42,h:.55,d:.42});}
  }
  for(let i=1;i<marine.waterEdge.length;i++){
    const a=marine.waterEdge[i-1],b=marine.waterEdge[i];
    if(a[1]>=40&&b[1]<=478)quay(a,b,3.2);
  }
  for(const z of [142,246,350]){
    let start=waterEdgeX(z)+7;
    for(let i=0;i<20&&!clearance(ctx.samples,start+85,z,3.2,170,Math.PI/2,3);i++)start+=5;
    if(!clearance(ctx.samples,start+85,z,3.2,170,Math.PI/2,3))continue;
    docks.push({x:start+85,y:y+.9,z,w:3.2,h:.6,d:170,angle:Math.PI/2});
    for(let x=start+5;x<start+165;x+=22)bollards.push({x,y:y+1.5,z,w:.35,h:.5,d:.35});
  }
  for(const b of marine.breakwaters){
    quay(b.start,b.end,b.width,b.deckHeight);
    const length=Math.hypot(b.end[0]-b.start[0],b.end[1]-b.start[1]),angle=Math.atan2(b.end[0]-b.start[0],b.end[1]-b.start[1]);
    for(let i=0;i<length;i+=7){const t=i/length;
      const x=b.start[0]+(b.end[0]-b.start[0])*t+Math.cos(angle)*b.width*.64,z=b.start[1]+(b.end[1]-b.start[1])*t-Math.sin(angle)*b.width*.64;
      rocks.push({x,y:y+.3,z,w:4,h:2.6,d:4,angle:i*.73});
    }
    const lightMat=new THREE.MeshStandardMaterial({color:b.name==='main'?0xdd493b:0x35957a,roughness:.7});
    const light=new THREE.Mesh(new THREE.CylinderGeometry(.7,1.15,6,10),lightMat);
    light.position.set(b.end[0],y+b.deckHeight+3,b.end[1]);light.name='Estimated harbour entrance beacon';
    if(clearance(ctx.samples,b.end[0],b.end[1],2.3,2.3,0,2)){
      ctx.group.add(light);ctx.group.userData.monacoMarineStructures??=[];
      ctx.group.userData.monacoMarineStructures.push({name:light.name,x:b.end[0],z:b.end[1],w:2.3,d:2.3,angle:0,margin:2});
    }
  }
  staticBatch(ctx,stone,new THREE.MeshStandardMaterial({color:0x807e72,roughness:.95}),'Stone quays and source-reference breakwaters',clearance);
  staticBatch(ctx,caps,new THREE.MeshStandardMaterial({color:0xbcb5a4,roughness:.91}),'Quay walkway caps',clearance);
  staticBatch(ctx,docks,teak,'Three marina finger piers',clearance);
  staticBatch(ctx,bollards,chrome,'Quay and pier mooring bollards',clearance);
  const rockGeo=new THREE.DodecahedronGeometry(.65,0);
  staticBatch(ctx,rocks,new THREE.MeshStandardMaterial({color:0x95988d,roughness:1}),'Breakwater rock armour',clearance,rockGeo);
}

function yachts(ctx,detail,clearance) {
  const boats=[];
  function place(x,z,length,type,angle=Math.PI/2){
    const beam=length*(type==='sail'?.19:.225),height=type==='mega'?3.9:type==='super'?2.7:1.65;
    if(!waterFootprint(x,z,beam,length,angle,2)||!clearance(ctx.samples,x,z,beam,length,angle,12))return false;
    if(boats.some(b=>{
      const axes=[[Math.cos(angle),-Math.sin(angle)],[Math.sin(angle),Math.cos(angle)],[Math.cos(b.angle),-Math.sin(b.angle)],[Math.sin(b.angle),Math.cos(b.angle)]];
      return axes.every(([ax,az])=>{
        const span=beam/2*Math.abs(ax*Math.cos(angle)-az*Math.sin(angle))+length/2*Math.abs(ax*Math.sin(angle)+az*Math.cos(angle))
          +b.beam/2*Math.abs(ax*Math.cos(b.angle)-az*Math.sin(b.angle))+b.length/2*Math.abs(ax*Math.sin(b.angle)+az*Math.cos(b.angle));
        return Math.abs((b.x-x)*ax+(b.z-z)*az)<span+3;
      });
    }))return false;
    boats.push({x,z,length,beam,height,type,angle,phase:boats.length*1.73});return true;
  }
  // Stern-to-quay/finger-pier berth rows, referenced to port orientation. Fleet
  // count, exact berths and all vessel designs are artistic estimates.
  for(const z of [115,170,220,275,325,380,425]){
    const big=z===220||z===325;
    for(let x=-218;x<=-140;x+=13)if(place(x,z,big?57:46,big?'mega':'super'))break;
  }
  for(const z of [120,180,220,285,325,385,420])place(-145,z,26+(z%3)*3,'motor');
  for(const z of [118,174,217,279,320,380,425])place(-83,z,34,'super');
  for(let row=0;row<3;row++)for(let col=0;col<9;col++)place(20+row*80,120+col*34,19+(col%3)*5,col%4===0?'sail':'motor',col%2?-.15:Math.PI/2);
  for(let i=0;i<14;i++)place(315+(i%2)*86,230+Math.floor(i/2)*31,28+i%4*5,i%5===0?'super':'motor',Math.PI);
  place(175,455,65,'mega',Math.PI/2);place(700,220,58,'super',.8);place(850,-70,45,'super',1.4);
  const hulls=[],trim=[],decks=[],cabins=[],glazing=[],roofs=[],rails=[],antennae=[],masts=[],seats=[],sails=[];
  const add=(list,b,lx,ly,lz,w,h,d,extra=0)=>list.push({boat:b,lx,ly,lz,w,h,d,extra});
  for(let b=0;b<boats.length;b++){
    const boat=boats[b],{beam:B,length:L,height:H,type}=boat;
    add(hulls,b,0,0,0,B,H,L);
    add(trim,b,0,H*.07,0,B*1.014,.17,L*.965);
    add(decks,b,0,H*.46,0,B*.87,.2,L*.84);
    const floors=type==='mega'?3:type==='super'?2:1;
    for(let f=0;f<floors;f++){
      const base=H*.5+f*2.1,w=B*(.79-f*.12),d=L*(.53-f*.08),z=-L*.07;
      add(cabins,b,0,base+.95,z,w,1.85,d);
      for(const side of [-1,1])add(glazing,b,side*(w/2+.025),base+1.2,z,.11,.85,d*.89);
      add(glazing,b,0,base+1.2,z+d*.49,w*.89,.85,.12);
      add(roofs,b,0,base+2.03,z,w*1.08,.22,d*1.045);
    }
    // Rounded bow deck stays visible ahead of the superstructure.
    for(const side of [-1,1]){
      add(rails,b,side*B*.45,H*.5+.78,0,.065,.065,L*.68);
      for(let k=0;k<7;k++)add(rails,b,side*B*.45,H*.5+.4,-L*.3+k*L*.105,.055,.8,.055);
    }
    const top=H*.5+floors*2.1;
    add(antennae,b,0,top+1.1,-L*.12,.18,2.4,.18);
    add(antennae,b,0,top+1.5,-L*.12,B*.36,.18,.3);
    for(const side of [-1,1])add(seats,b,side*B*.2,H*.6+.2,L*.28,B*.19,.3,L*.1);
    if(type==='sail'){
      add(masts,b,0,H*.5+L*.32,L*.06,.18,L*.64,.18);
      add(masts,b,0,H*.5+L*.32,L*.07,.16,.16,L*.39);
      add(sails,b,.12,H*.5+L*.15,L*.055,.1,L*.47,L*.31);
    }
  }
  const batches=[];
  function batch(group,parts,mat,name,geo=unitBox){
    if(!parts.length)return;
    const mesh=new THREE.InstancedMesh(geo,mat,parts.length);
    mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
    const local=parts.map(p=>new THREE.Matrix4().compose(new THREE.Vector3(p.lx,p.ly,p.lz),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),p.extra),new THREE.Vector3(p.w,p.h,p.d)));
    batches.push({mesh,parts,local});group.add(mesh);
  }
  const hullGeometry=yachtHull();
  batch(ctx.group,hulls,white,'Curved varied motor, super and sailing yacht hulls',hullGeometry);
  batch(ctx.group,trim,navy,'Yacht dark waterline trim',hullGeometry);
  batch(ctx.group,decks,teak,'Yacht teak decks',hullGeometry);batch(ctx.group,cabins,white,'Tiered luxury yacht cabins');
  batch(ctx.group,glazing,glass,'Yacht wraparound panoramic glazing');batch(ctx.group,roofs,white,'Yacht overhanging flybridge roofs');
  batch(ctx.group,masts,chrome,'Sailing yacht masts and booms');
  const sailGeometry=new THREE.BufferGeometry();
  sailGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,1,0,0,0,-1],3));sailGeometry.computeVertexNormals();
  batch(ctx.group,sails,new THREE.MeshStandardMaterial({color:0xe8e8df,roughness:.8,side:THREE.DoubleSide}),'Original triangular sailing yacht mainsails',sailGeometry);
  batch(detail,rails,chrome,'Yacht safety rails and stanchions');batch(detail,antennae,white,'Yacht radar arches and antennae');batch(detail,seats,white,'Yacht bow sun loungers');
  let time=0;const matrices=boats.map(()=>new THREE.Matrix4()),m=new THREE.Matrix4(),q=new THREE.Quaternion(),rotation=new THREE.Euler(),position=new THREE.Vector3(),scale=new THREE.Vector3(1,1,1);
  function update(dt){
    time+=dt;
    for(let i=0;i<boats.length;i++){
      const b=boats[i],bob=Math.sin(time*.7+b.phase)*.07;
      rotation.set(Math.sin(time*.55+b.phase)*.0035,b.angle,Math.cos(time*.6+b.phase)*.003);q.setFromEuler(rotation);
      position.set(b.x,marine.waterY+b.height*.2+.2+bob,b.z);matrices[i].compose(position,q,scale);
    }
    for(const batch of batches){for(let i=0;i<batch.parts.length;i++){m.multiplyMatrices(matrices[batch.parts[i].boat],batch.local[i]);batch.mesh.setMatrixAt(i,m);}batch.mesh.instanceMatrix.needsUpdate=true;}
  }
  update(0);ctx.updaters.push(update);
  ctx.group.userData.monacoHarbour={yachts:boats.length,types:boats.reduce((a,b)=>(a[b.type]=(a[b.type]??0)+1,a),{}),estimated:true};
  ctx.group.userData.monacoYachts=boats;
}

export function monacoMarine(ctx,detail,clearance) {
  ocean(ctx);piers(ctx,clearance);yachts(ctx,detail,clearance);
  ctx.group.userData.monacoOcean={revision:marine.revision,waterY:marine.waterY,openSea:true,animated:true};
}
