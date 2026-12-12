import * as THREE from 'three';
import { treeGeometry, treeMaterial } from './foliage.js';
import geography from '../data/cota-2026.json';

// Original metre-scale interpretation. The 2017 terrain is measured; these
// structures, coloured aprons and vegetation placements are estimates.
const C={red:0xb72131,white:0xe6e4dc,dark:0x34414a,glass:0x365463,
  concrete:0xa7a395,blue:0x294d78,steel:0xa8adaa,grass:0x858964};
const UP=new THREE.Vector3(0,1,0);
const local=(p,x,z)=>({x:p.x+p.tx*x+p.nx*z,z:p.z+p.tz*x+p.nz*z});

// Interior grid checks plus conservative sampling padding against every road
// branch. Large buildings cannot straddle a corner between four safe vertices.
export function footprintClear(ctx,p,length,depth,margin=3) {
  const nx=Math.ceil(length/4),nz=Math.ceil(depth/4);
  for(let a=0;a<=nx;a++)for(let b=0;b<=nz;b++){
    const q=local(p,(a/nx-.5)*length,(b/nz-.5)*depth);
    if(!ctx.isClear(q.x,q.z,margin+3))return false;
  }
  return true;
}
function nearest(ctx,anchor){return ctx.samples.reduce((a,b)=>
  Math.hypot(a.pos.x-anchor[0],a.pos.z-anchor[1])<Math.hypot(b.pos.x-anchor[0],b.pos.z-anchor[1])?a:b);}
function poseAt(ctx,anchor,side,length,depth,offset=50){
  const s=nearest(ctx,geography.referenceAnchors[anchor]);
  for(let d=offset;d<=offset+100;d+=10){
    const p={x:s.pos.x+s.normal.x*side*d,z:s.pos.z+s.normal.z*side*d,
      tx:s.tangent.x,tz:s.tangent.z,nx:-s.tangent.z,nz:s.tangent.x,side};
    if(footprintClear(ctx,p,length,depth)){p.y=ctx.groundAt(p.x,p.z);return p;}
  }
  return null;
}
function record(ctx,name,p,length,depth){ctx.group.userData.cota.landmarks.push({name,pose:p,length,depth});}
function box(items,p,x,y,z,w,h,d,color,ground=false,role=null){
  const q=local(p,x,z);
  items.push({x:q.x,y:(ground?ctxGround(p,q):p.y)+y,z:q.z,w,h,d,
    angle:Math.atan2(-p.tz,p.tx),color,shape:'box',role});
}
// Per-bay foundations are terrain-conforming. p.ground is only an original
// placement callback; the recorded public pose contains scalar geometry.
function ctxGround(p,q){return p.ground?.(q.x,q.z)??p.y;}
function beam(items,a,b,r,color,shape='cylinder'){
  const av=new THREE.Vector3(...a),bv=new THREE.Vector3(...b),v=bv.clone().sub(av);
  items.push({position:av.add(bv).multiplyScalar(.5),quaternion:new THREE.Quaternion().setFromUnitVectors(UP,v.clone().normalize()),
    w:r*2,h:v.length(),d:r*2,color,shape});
}
function flush(group,items,name,leaves){
  const buckets=new Map();
  for(const p of items){const key=`${Math.floor((p.x??p.position.x)/256)},${Math.floor((p.z??p.position.z)/256)},${p.shape}`;
    if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);}
  const geos={box:new THREE.BoxGeometry(1,1,1),cylinder:new THREE.CylinderGeometry(.5,.5,1,6),
    crown:treeGeometry()};
  const mat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.8});
  const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),color=new THREE.Color();
  for(const [key,list]of buckets){const mesh=new THREE.InstancedMesh(geos[list[0].shape],list[0].shape==='crown'?leaves:mat,list.length);
    mesh.name=`${name} ${key}`;mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.userData.cotaRoles=list.map(p=>p.role??null);
    list.forEach((p,i)=>{q.copy(p.quaternion??new THREE.Quaternion().setFromAxisAngle(UP,p.angle??0));
      matrix.compose(p.position??new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.w,p.h,p.d));
      mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.set(p.color));});
    mesh.computeBoundingSphere();group.add(mesh);}
}
function surface(ctx,p,length,depth,color,name,pattern=false){
  const arrays=new Map();
  for(let x=-length/2;x<length/2;x+=4)for(let z=-depth/2;z<depth/2;z+=4){
    const w=Math.min(4,length/2-x),d=Math.min(4,depth/2-z);
    const corners=[[x,z],[x+w,z],[x,z+d],[x+w,z+d]].map(([a,b])=>local(p,a,b));
    if(!corners.every(c=>ctx.isClear(c.x,c.z,6)))continue;
    const col=pattern?(Math.floor((z+depth/2)/4)%7<2?C.red:color):color;
    if(!arrays.has(col))arrays.set(col,{positions:[],indices:[]});
    const a=arrays.get(col),k=a.positions.length/3;
    for(const c of corners)a.positions.push(c.x,ctx.groundAt(c.x,c.z)+.05,c.z);
    a.indices.push(k,k+2,k+1,k+1,k+2,k+3);
  }
  for(const[col,a]of arrays){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(a.positions,3));
    geo.setIndex(a.indices);geo.computeVertexNormals();const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:col,roughness:1}));
    mesh.name=name;mesh.receiveShadow=true;ctx.group.add(mesh);}
}
function pit(ctx,main,detail){
  const p=poseAt(ctx,'start',-1,340,38,65);if(!p)return;
  record(ctx,'Pit facade',p,340,38);p.ground=ctx.groundAt;
  // Separate bays follow the rising main straight; no long floating slab.
  for(let i=0;i<34;i++){
    const x=-165+i*10;
    box(main,p,x,5.5,0,10,11,33,C.white,true);
    box(main,p,x,3,16.7,8.3,5.2,.35,C.dark,true);
    box(main,p,x,8.5,16.8,9.5,3,.35,C.glass,true);
    box(main,p,x,11.25,0,10.25,.5,36,C.steel,true);
    box(main,p,x,6,18,10,.4,2.8,C.red,true);
    box(detail,p,x+4.5,6,17.2,.18,10,.2,C.white,true);
    for(let y=.6;y<5.5;y+=.5)box(detail,p,x,y,16.94,8.1,.05,.08,C.steel,true);
    for(let col=-3;col<=3;col+=2)box(detail,p,x+col,8.5,17,.1,2.9,.08,C.white,true);
    box(detail,p,x,9.8,17,9.5,.15,.15,C.white,true);
  }
  const apron={...p};const q=local(p,0,29);apron.x=q.x;apron.z=q.z;
  surface(ctx,apron,340,18,0x626465,'COTA visual pit apron');
}
// The displayed raster consists of triangles. Near the road blend its height
// can differ from the continuous ground query, so foundations sample the same
// grid/diagonal rather than hovering above a lower display triangle.
function displayedGroundAt(ctx){
  const field=ctx.layout?.geography?.terrain??geography.terrain,options=ctx.layout?.terrainOptions??{};
  const refinement=options.refinement??(options.displayCellSize?Math.max(1,Math.ceil(field.cellSize/options.displayCellSize)):2);
  const cell=field.cellSize/refinement,maxC=(field.columns-1)*refinement,maxR=(field.rows-1)*refinement,cache=new Map();
  const vertex=(c,r)=>{const key=`${c},${r}`;if(!cache.has(key))cache.set(key,ctx.groundAt(field.minX+c*cell,field.minZ+r*cell)-.15);return cache.get(key);};
  return(x,z)=>{
    const cx=THREE.MathUtils.clamp((x-field.minX)/cell,0,maxC),rz=THREE.MathUtils.clamp((z-field.minZ)/cell,0,maxR);
    const c=Math.min(maxC-1,Math.floor(cx)),r=Math.min(maxR-1,Math.floor(rz)),u=cx-c,v=rz-r;
    const a=vertex(c,r),b=vertex(c,r+1),d=vertex(c+1,r),e=vertex(c+1,r+1);
    return u+v<=1?(1-u-v)*a+u*d+v*b:(1-u)*b+(1-v)*d+(u+v-1)*e;
  };
}
// Short local terrace bays follow the hillside. One global maximum across a
// 250m stand would put the downhill end on giant stilts. Adjacent bays share
// profile endpoints, so the concrete treads and canopy remain continuous.
function stand(ctx,anchor,side,length,main,detail){
  const rows=12,rise=.78,depth=42,p=poseAt(ctx,anchor,side,length+4,depth,58);if(!p)return;
  const groundAt=displayedGroundAt(ctx);
  const divisions=Math.ceil(length/10),profile=[];
  for(let i=0;i<=divisions;i++){
    const x=-length/2+i*length/divisions;
    let base=-Infinity;
    for(let row=0;row<rows;row++)for(const dz of[-1.1,0,1.1]){
      const q=local(p,x,side*(-13+row*2.2+dz));
      base=Math.max(base,groundAt(q.x,q.z)-row*rise);
    }
    profile.push({x,y:base+.9});
  }
  const baseAt=x=>{
    const f=THREE.MathUtils.clamp((x+length/2)/length*divisions,0,divisions),i=Math.min(divisions-1,Math.floor(f));
    return THREE.MathUtils.lerp(profile[i].y,profile[i+1].y,f-i);
  };
  p.y=baseAt(0);record(ctx,`${anchor} supported stand`,p,length+4,depth);
  const terraces={positions:[],indices:[],firstRow:[]},roof={positions:[],indices:[]},fascia={positions:[],indices:[]};
  const vertex=(x,y,z)=>{const q=local(p,x,z);return[q.x,y,q.z];};
  const quad=(data,a,b,c,d)=>{const k=data.positions.length/3;data.positions.push(...a,...b,...c,...d);data.indices.push(k,k+1,k+2,k+2,k+1,k+3);return[k,k+1,k+2,k+3];};
  for(let row=0;row<rows;row++){
    const z=side*(-13+row*2.2),front=z-side*1.1,rear=z+side*1.1;
    for(let i=0;i<divisions;i++){
      const a=profile[i],b=profile[i+1],ay=a.y+row*rise,by=b.y+row*rise;
      const ids=quad(terraces,vertex(a.x,ay,front),vertex(a.x,ay,rear),vertex(b.x,by,front),vertex(b.x,by,rear));
      if(row===0)terraces.firstRow.push(...ids);
      quad(terraces,vertex(a.x,ay-.28,rear),vertex(a.x,ay-.28,front),vertex(b.x,by-.28,rear),vertex(b.x,by-.28,front));
      // Continuous vertical risers; the front foundation reaches the ground.
      const af=local(p,a.x,front),bf=local(p,b.x,front);
      const lowerA=row===0?groundAt(af.x,af.z)-.1:ay-rise-.28;
      const lowerB=row===0?groundAt(bf.x,bf.z)-.1:by-rise-.28;
      quad(terraces,vertex(a.x,lowerA,front),vertex(a.x,ay,front),vertex(b.x,lowerB,front),vertex(b.x,by,front));
      if(i===0||i===divisions-1){
        const edge=i===0?a:b,qf=local(p,edge.x,front),qr=local(p,edge.x,rear),top=edge.y+row*rise;
        quad(terraces,vertex(edge.x,groundAt(qf.x,qf.z)-.1,front),vertex(edge.x,top,front),
          vertex(edge.x,groundAt(qr.x,qr.z)-.1,rear),vertex(edge.x,top,rear));
      }
      if(row%3===0||row===rows-1){
        const x=(a.x+b.x)/2,q=local(p,x,z),foot=groundAt(q.x,q.z)-.1,top=baseAt(x)+row*rise-.14;
        main.push({x:q.x,y:(foot+top)/2,z:q.z,w:.32,h:top-foot,d:.36,angle:Math.atan2(-p.tz,p.tx),color:C.steel,shape:'box',role:{stand:anchor,kind:'terracePost'}});
      }
    }
    for(let x=-length/2+1;x<length/2-1;x+=.9){
      if(Math.abs(x)%24<1.7)continue;
      const seatPose={...p,y:baseAt(x)},col=Math.abs(Math.floor(x/12))%3===0?C.red:row%5===0?C.white:C.blue;
      box(detail,seatPose,x,row*rise+.2,z,.6,.3,.65,col);
      box(detail,seatPose,x,row*rise+.53,z+side*.3,.6,.42,.12,col);
    }
  }
  for(let i=0;i<divisions;i++){
    const a=profile[i],b=profile[i+1],front=-side*14.5,rear=side*20.5;
    quad(roof,vertex(a.x,a.y+12.8,front),vertex(a.x,a.y+12.8,rear),vertex(b.x,b.y+12.8,front),vertex(b.x,b.y+12.8,rear));
    quad(roof,vertex(a.x,a.y+12.4,rear),vertex(a.x,a.y+12.4,front),vertex(b.x,b.y+12.4,rear),vertex(b.x,b.y+12.4,front));
    quad(fascia,vertex(a.x,a.y+12.15,front),vertex(a.x,a.y+12.8,front),vertex(b.x,b.y+12.15,front),vertex(b.x,b.y+12.8,front));
    for(const z of[-side*14,side*16])beam(main,vertex(a.x,a.y+12.25,z),vertex(b.x,b.y+12.25,z),.14,C.steel);
  }
  for(const frame of profile){
    const framePose={...p,y:frame.y};
    box(main,framePose,frame.x,12.25,side*3,.38,.35,35,C.steel,false,{stand:anchor,kind:'roofBeam'});
    for(const z of[-side*14,side*16]){
      const q=local(p,frame.x,z),foot=groundAt(q.x,q.z)-.1,top=frame.y+12.25;
      main.push({x:q.x,y:(foot+top)/2,z:q.z,w:.3,h:top-foot,d:.3,angle:Math.atan2(-p.tz,p.tx),color:C.steel,shape:'box',role:{stand:anchor,kind:'roofPost'}});
    }
  }
  const addMesh=(data,color,component)=>{
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(data.positions,3));geo.setIndex(data.indices);geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,roughness:.83,side:THREE.DoubleSide}));
    mesh.name=`COTA ${anchor} ${component}`;mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.userData.cotaStand={anchor,component,firstRow:data.firstRow??[]};ctx.group.add(mesh);
  };
  addMesh(terraces,C.concrete,'terraces');addMesh(roof,C.white,'canopy');addMesh(fascia,C.red,'canopy fascia');
  // Speakers hang from real canopy cross beams rather than floating in space.
  for(const i of[0,Math.floor(divisions/2),divisions]){
    const frame=profile[i],framePose={...p,y:frame.y},z=-side*12;
    box(main,framePose,frame.x,10,z,1.2,1.8,.8,C.dark);
    box(main,framePose,frame.x,11.575,z,.09,1.35,.09,C.steel);
  }
}
function tower(ctx,main,detail){
  const [x,z]=geography.referenceAnchors.tower;
  let p=null;
  // Keep the distinctive tower near the estimated amphitheatre plaza while
  // checking its entire swept canopy footprint against the whole circuit.
  for(const offset of [0,30,-30,60,-60,90,-90]){
    const candidate={x:x+offset,z:z-24,tx:1,tz:0,nx:0,nz:1};
    if(footprintClear(ctx,candidate,104,58)){candidate.y=ctx.groundAt(candidate.x,candidate.z);p=candidate;break;}}
  if(!p)return;
  record(ctx,'Observation tower and red stage canopy',p,104,58);
  const world=(x,y,z)=>{const q=local(p,x,z);return[q.x,p.y+y,q.z];};
  // Core and filigree piers, then a deck at architect's 230ft elevation.
  box(main,p,27,35,0,4,70,4,C.dark);
  box(main,p,27,70.25,0,19,.9,14,C.white);
  box(main,p,27,71.2,-6.7,19,1.6,.18,C.glass);
  box(main,p,27,71.2,6.7,19,1.6,.18,C.glass);
  box(main,p,18,71.2,0,.18,1.6,14,C.glass);
  box(main,p,36,71.2,0,.18,1.6,14,C.glass);
  for(const sx of [-4.1,4.1])for(const sz of [-4.1,4.1])
    beam(main,world(27+sx,0,sz),world(27+sx,70,sz),.18,C.white);
  for(let h=2;h<68;h+=4){
    for(const sx of [-4.1,4.1])beam(detail,world(27+sx,h,-4.1),world(27+sx,h+4,4.1),.07,C.steel);
    for(const sz of [-4.1,4.1])beam(detail,world(22.9,h,sz),world(31.1,h+4,sz),.07,C.steel);
  }
  // Two original helical stair ribbons with horizontal treads and edge rails.
  for(let k=0;k<2;k++)for(let i=0;i<240;i++){
    const angle=i*.13+k*Math.PI,h=i*70/240,q=world(27+5*Math.cos(angle),h,5*Math.sin(angle));
    detail.push({x:q[0],y:q[1],z:q[2],w:1.4,h:.09,d:1.4,angle:-angle,color:C.white,shape:'box'});
    if(i%6===0)beam(detail,[q[0],q[1],q[2]],[q[0],q[1]+1,q[2]],.04,C.steel);
  }
  // Red veil: 18 narrow tubes sweep up, over the roof and fan over the stage.
  // Every tube is original piecewise geometry, not a copied architect mesh.
  for(let rib=0;rib<18;rib++){
    const across=(rib-8.5),path=[];
    for(let i=0;i<=30;i++){
      const u=i/30;
      let xx,yy,zz;
      if(u<.55){const t=u/.55;xx=33+10*Math.sin(t*Math.PI/2);yy=76.5-(76.5-14)*t;zz=across*.44;}
      else{const t=(u-.55)/.45;xx=43-87*t;yy=14+1.5*Math.sin(t*Math.PI);zz=across*(.44+2.3*t);}
      path.push(world(xx,yy,zz));
    }
    for(let i=0;i<path.length-1;i++)beam(main,path[i],path[i+1],.105,C.red);
  }
  box(main,p,-25,1,0,36,2,42,C.concrete);
  for(const x of[-42,-7])for(const z of[-21,21])box(main,p,x,7,z,.45,14,.45,C.white);
  // The tower stands behind the stage: the backdrop spans across its axis,
  // with the audience looking east toward the tower instead of sideways.
  box(main,p,-6,6,0,1,10,38,C.dark);
  for(let i=0;i<10;i++)box(detail,p,-38+i*2.8,2.7,-14,.45,1.4,.45,C.dark);
  surface(ctx,p,100,55,0xa29a87,'COTA estimated amphitheatre plaza');
  amphitheatre(ctx,p,main,detail);
}
// The architect's aerial photographs show a fan of permanent red seats at
// the foot of the tower, with radial aisles and a lawn beyond it. This original
// interpretation follows displayed terrain and clips each patch to all roads;
// it does not digitise the photo or assert a surveyed bowl footprint.
function amphitheatre(ctx,p,main,detail){
  const groundAt=displayedGroundAt(ctx),positions=[],indices=[];
  const stageX=-43,rows=22,sectors=48,spread=1.12;
  let accepted=0,seats=0;
  const point=(radius,angle)=>local(p,stageX-radius*Math.cos(angle),radius*Math.sin(angle));
  const top=(q,row)=>groundAt(q.x,q.z)+.48+row*.22;
  const quad=(a,b,c,d)=>{const k=positions.length/3;positions.push(...a,...b,...c,...d);indices.push(k,k+1,k+2,k+2,k+1,k+3);};
  for(let row=0;row<rows;row++){
    const r=15+row*2.1;
    for(let sector=0;sector<sectors;sector++){
      const a=-spread+sector*spread*2/sectors,b=a+spread*2/sectors;
      const corners=[point(r,a),point(r+2.1,a),point(r,b),point(r+2.1,b)];
      if(!corners.every(q=>ctx.isClear(q.x,q.z,6)))continue;
      const vertices=corners.map(q=>[q.x,top(q,row),q.z]);
      quad(...vertices);accepted++;
      // A continuous concrete skirt reaches the same displayed ground at
      // both radial edges. Essential terraces remain at low graphics.
      for(const[i,j]of[[0,2],[1,3]])quad(
        [corners[i].x,groundAt(corners[i].x,corners[i].z)-.1,corners[i].z],vertices[i],
        [corners[j].x,groundAt(corners[j].x,corners[j].z)-.1,corners[j].z],vertices[j]);
      const theta=(a+b)/2;
      // Four radial aisles leave the fan readable from the track and tower.
      if([-.84,-.28,.28,.84].some(aisle=>Math.abs(theta-aisle)<.045))continue;
      const count=Math.max(1,Math.floor((r+1)*(b-a)/.72));
      for(let i=0;i<count;i++){
        const angle=a+(i+.5)/count*(b-a),q=point(r+.95,angle),y=top(q,row);
        detail.push({x:q.x,y:y+.18,z:q.z,w:.56,h:.28,d:.6,angle:angle-Math.PI/2,color:C.red,shape:'box',role:{kind:'amphitheatreSeat'}});
        detail.push({x:q.x-Math.cos(angle)*.28,y:y+.49,z:q.z+Math.sin(angle)*.28,w:.56,h:.4,d:.1,angle:angle-Math.PI/2,color:C.red,shape:'box'});seats++;
      }
    }
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:C.concrete,roughness:.9,side:THREE.DoubleSide}));
  mesh.name='COTA original amphitheatre fan terraces';mesh.receiveShadow=true;mesh.castShadow=true;ctx.group.add(mesh);
  // Low-tier stage speaker arrays are supported beside the audience-facing
  // opening, rather than floating around the observation deck.
  for(const z of[-21,21]){box(main,p,-42,5,z,2.1,7,2.1,C.dark);box(main,p,-42,.7,z,3.2,1.4,3.2,C.concrete);}
  ctx.group.userData.cota.amphitheatre={terracePatches:accepted,seats,stage:[p.x+stageX,p.z],maxRadius:15+rows*2.1,spread,estimated:true,source:'https://www.mirorivera.com/austin360-amphitheater'};
}
function runoff(ctx){
  for(const[anchor,side,length,depth]of[['turn1',1,95,45],['esses',1,110,38],
    ['turn9',1,85,45],['turn11',1,85,48],['turn12',1,100,44],['stadium',1,120,32],['turn20',1,90,42]]){
    const p=poseAt(ctx,anchor,side,length,depth,52);if(p)surface(ctx,p,length,depth,0xb9b4a7,`${anchor} estimated striped runoff`,true);}
}
function vegetation(ctx,main,detail){
  const{rand,samples,groundAt}=ctx;
  for(let i=0;i<400;i++){
    const s=samples[Math.floor(rand()*samples.length)],side=rand()<.5?-1:1,offset=80+rand()*160;
    const x=s.pos.x+s.normal.x*side*offset+(rand()-.5)*35,z=s.pos.z+s.normal.z*side*offset+(rand()-.5)*35;
    if(!ctx.isClear(x,z,9))continue;
    const fan=ctx.group.userData.cota.amphitheatre;
    if(fan){const dx=x-fan.stage[0],dz=z-fan.stage[1];if(Math.hypot(dx,dz)<fan.maxRadius+7&&Math.abs(Math.atan2(dz,-dx))<fan.spread+.12)continue;}
    // Avoid scattering through all accepted landmark footprints.
    if(ctx.group.userData.cota.landmarks.some(l=>{const p=l.pose,dx=x-p.x,dz=z-p.z;
      return Math.abs(dx*p.tx+dz*p.tz)<l.length/2+7&&Math.abs(dx*p.nx+dz*p.nz)<l.depth/2+7;}))continue;
    const p={x,z,y:groundAt(x,z),tx:1,tz:0,nx:0,nz:1},h=3+rand()*6;
    box(main,p,0,0,0,5+rand()*4,h,5+rand()*3,rand()<.5?0xffedbc:0xe6e2c4);
    main[main.length-1].shape='crown';
    box(detail,p,1.4,-.2,.6,4,h*.68,3.6,0xe8d6b4);detail[detail.length-1].shape='crown';
    for(let j=0;j<3;j++){
      box(detail,p,(rand()-.5)*7,-.6,(rand()-.5)*7,2,1.4,2,0xeee2bf);detail[detail.length-1].shape='crown';}
  }
}
export function cotaDetail(ctx){
  ctx.group.name='COTA original metric detail';ctx.group.userData.cota={landmarks:[],precision:'estimated parametric scenery / 2017 measured terrain'};
  const high=new THREE.Group();high.name='COTA high detail';ctx.group.add(high);
  high.visible=ctx.quality!=='low';ctx.qualityGroups?.push(high);
  const main=[],detail=[];
  pit(ctx,main,detail);tower(ctx,main,detail);
  for(const[anchor,side,length]of[['start',1,250],['turn1',1,135],['esses',1,100],
    ['turn11',1,110],['turn12',1,130],['stadium',-1,100]])stand(ctx,anchor,side,length,main,detail);
  runoff(ctx);vegetation(ctx,main,detail);
  const leaves=treeMaterial(ctx);
  flush(ctx.group,main,'COTA persistent structures / Texas oaks',leaves);flush(high,detail,'COTA seats / lattice / foliage',leaves);
  ctx.group.userData.cota.instanceCounts={main:main.length,high:detail.length};
}
