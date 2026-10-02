import * as THREE from 'three';

// Original simplified Belle Époque architecture, referenced to SBM's exterior
// photographs. Dimensions are authored estimates, never a surveyed facade.
// The entrance faces local -z. All details fit w+6 by d+16 including steps.
export const casinoReferenceUrls = [
  'https://www.montecarlosbm.com/en/casino-monaco/casino-monte-carlo',
  'https://www.montecarlosbm-corporate.com/the-company/history/',
  'https://monte-carlo.com/SBM-Collection-N2/',
];
const BOX = new THREE.BoxGeometry(1,1,1), PLANE = new THREE.PlaneGeometry(1,1);
const UP = new THREE.Vector3(0,1,0);
const material = (color,options={}) => new THREE.MeshStandardMaterial({color,roughness:.76,...options});
function batch(group,name,placements,geometry,mat) {
  if(!placements.length)return null;
  const mesh=new THREE.InstancedMesh(geometry,mat,placements.length);
  const matrix=new THREE.Matrix4(),q=new THREE.Quaternion();
  placements.forEach((p,i)=>{q.setFromAxisAngle(UP,p.angle??0);matrix.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.w??1,p.h??1,p.d??1));mesh.setMatrixAt(i,matrix);if(p.color!==undefined)mesh.setColorAt(i,new THREE.Color(p.color));});
  mesh.name=name;mesh.castShadow=geometry!==PLANE;mesh.receiveShadow=true;mesh.computeBoundingSphere();group.add(mesh);return mesh;
}
function archGeometry() {
  const shape=new THREE.Shape();shape.moveTo(-1,0);shape.lineTo(1,0);shape.lineTo(1,2.8);shape.absarc(0,2.8,1,0,Math.PI,false);shape.closePath();return new THREE.ShapeGeometry(shape,10);
}
function pedimentGeometry() {
  const shape=new THREE.Shape();shape.moveTo(-8,0);shape.lineTo(8,0);shape.bezierCurveTo(7.4,1.8,4.6,3,2.7,3.4);shape.bezierCurveTo(1.3,5.6,-1.3,5.6,-2.7,3.4);shape.bezierCurveTo(-4.6,3,-7.4,1.8,-8,0);shape.closePath();
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:1.3,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.12,bevelThickness:.12,curveSegments:9});return geometry;
}
function domeGeometry() {
  const points=[[0,0],[2.7,0],[3.7,.35],[4.3,1.25],[4.35,2.2],[3.9,3.25],[2.75,4.35],[1.4,5.2],[.45,5.8],[0,6.05]].map(([x,y])=>new THREE.Vector2(x,y));
  const geometry=new THREE.LatheGeometry(points,32),position=geometry.attributes.position,colours=[];
  const shades=[new THREE.Color(0xb4a575),new THREE.Color(0xd9ccb0),new THREE.Color(0x8d8a70),new THREE.Color(0xc4ac74)];
  for(let i=0;i<position.count;i++){const a=Math.atan2(position.getX(i),position.getZ(i)),y=position.getY(i),panel=Math.floor((a+Math.PI)/Math.PI*16),colour=shades[((panel+Math.floor(y*2))%4+4)%4];colours.push(colour.r,colour.g,colour.b);}
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));return geometry;
}
// Compact original stroke lettering is also the Node-safe fallback for the
// browser's own serif text. It carries no downloaded fonts or external artwork.
const GLYPHS={
  A:[[0,0,.32,1],[.32,1,.64,0],[.14,.43,.5,.43]],
  C:[[.6,.9,.4,1],[.4,1,.1,.86],[.1,.86,0,.5],[0,.5,.1,.13],[.1,.13,.4,0],[.4,0,.6,.1]],
  S:[[.6,.9,.35,1],[.35,1,.08,.85],[.08,.85,.05,.62],[.05,.62,.55,.4],[.55,.4,.58,.16],[.58,.16,.32,0],[.32,0,0,.1]],
  I:[[.1,1,.55,1],[.325,1,.325,0],[.1,0,.55,0]],
  N:[[0,0,0,1],[0,1,.6,0],[.6,0,.6,1]],
  O:[[.15,0,0,.2],[0,.2,0,.8],[0,.8,.15,1],[.15,1,.45,1],[.45,1,.6,.8],[.6,.8,.6,.2],[.6,.2,.45,0],[.45,0,.15,0]],
  M:[[0,0,0,1],[0,1,.3,.45],[.3,.45,.6,1],[.6,1,.6,0]],
  T:[[0,1,.65,1],[.325,1,.325,0]],
  E:[[.6,1,0,1],[0,1,0,0],[0,0,.6,0],[0,.5,.48,.5]],
  R:[[0,0,0,1],[0,1,.48,1],[.48,1,.6,.8],[.6,.8,.48,.56],[.48,.56,0,.56],[.3,.56,.64,0]],
  L:[[0,1,0,0],[0,0,.6,0]],
  '-':[[.1,.5,.5,.5]],
};
function sign(group,text,x,y,z,width,height,name) {
  let ctx=null,canvas=null;
  if(typeof document!=='undefined'){
    canvas=document.createElement('canvas');canvas.width=1536;canvas.height=160;ctx=canvas.getContext?.('2d');
  }
  if(typeof ctx?.fillText==='function'){
    ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#e1c788';ctx.font='bold 93px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,canvas.width/2,canvas.height/2,canvas.width-70);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
    const mesh=new THREE.Mesh(PLANE,new THREE.MeshStandardMaterial({color:0xffffff,map:texture,alphaTest:.2,roughness:.6,side:THREE.DoubleSide,emissive:0xbba166,emissiveIntensity:.12}));
    mesh.name=name;mesh.position.set(x,y,z);mesh.rotation.y=Math.PI;mesh.scale.set(width,height,1);group.add(mesh);return;
  }
  const vertices=[],step=.82,full=text.length*step,scale=width/full;
  for(let i=0;i<text.length;i++)for(const [ax,ay,bx,by] of GLYPHS[text[i]]??[]){vertices.push(x+((i*step+ax)-full/2)*scale,y+(ay-.5)*height,z,x+((i*step+bx)-full/2)*scale,y+(by-.5)*height,z);}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));const lines=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0xe1c788}));lines.name=name;group.add(lines);
}
export function casinoLandmark(ctx,p,detail) {
  const group=new THREE.Group();group.name='Casino de Monte-Carlo — ornate Belle Époque landmark';group.position.set(p.x,p.y,p.z);group.rotation.y=p.angle??0;
  group.scale.set(p.w/82,p.verticalScale??1,p.d/46);ctx.group.add(group);
  const fine=new THREE.Group();fine.name='Casino high graphics carved finials and ironwork';fine.position.copy(group.position);fine.rotation.copy(group.rotation);fine.scale.copy(group.scale);detail.add(fine);
  const limestone=material(0xe7dbc4),highlight=material(0xf4ecdb),shade=material(0xccbea6),glass=material(0x294651,{roughness:.35,metalness:.16}),bronze=material(0x5d6958,{roughness:.5,metalness:.32}),gold=material(0xb8a26a,{roughness:.44,metalness:.25}),roof=material(0x596c66);
  const masses=[],stone=[],bright=[],dark=[],roofParts=[],metal=[],fineStone=[],fineMetal=[];
  const put=(a,x,y,z,w,h,d,angle=0)=>a.push({x,y,z,w,h,d,angle});
  const mesh=(name,geometry,mat,x,y,z,angle=0,scale=null,target=group)=>{const o=new THREE.Mesh(geometry,mat);o.name=name;o.position.set(x,y,z);o.rotation.y=angle;if(scale)o.scale.set(...scale);o.castShadow=true;o.receiveShadow=true;target.add(o);return o;};
  const front=-23;
  // Recessed wings and paired projecting pavilions produce the recognizable
  // silhouette instead of a single enormous box with a blank exposed side.
  put(masses,0,6.6,1.5,82,13.2,43);
  put(masses,0,7.4,-18,35,14.8,10);
  for(const side of [-1,1]){
    put(masses,side*24,11.25,-20.7,13.5,22.5,12.6);
    put(masses,side*35,7,-10,12,14,23);
    for(const y of [.45,2.1,10.8,13.3])put(stone,side*35,y,-10,12.9,.35,24);
  }
  put(stone,0,.55,0,83.2,1.1,44.2);
  // Continuous cornices wrap every side. The seaward and Massenet faces remain
  // decorated even before the entrance rotates into the driver's view.
  for(const y of [2.2,8.6,12.9,14.2]){
    put(bright,0,y,1.5,84,.35,44.4);
    for(const side of [-1,1])put(bright,side*24,y,-20.7,14.7,.38,13.8);
  }
  put(roofParts,0,15.2,6,80,2.5,31);put(roofParts,0,16.9,5,72,.45,25);
  put(roofParts,0,17.5,-11,32,.4,11);
  // The front clock has a sculpted curved pediment and winged bronze figures.
  mesh('Casino carved central clock pediment',pedimentGeometry(),limestone,0,14.9,front-.4,Math.PI);
  put(bright,0,15.1,front-.7,17.1,.5,1.3);
  mesh('Casino clock face',new THREE.CircleGeometry(1.42,32),material(0xf3e5bd,{roughness:.6}),0,18.9,front-1.86,Math.PI);
  mesh('Casino clock moulded stone surround',new THREE.TorusGeometry(1.53,.24,6,28),highlight,0,18.9,front-1.9,Math.PI);
  const ticks=[];for(let i=0;i<12;i++){const a=i*Math.PI/6;ticks.push(Math.sin(a)*1.12,18.9+Math.cos(a)*1.12,front-1.925,Math.sin(a)*1.26,18.9+Math.cos(a)*1.26,front-1.925);}
  const tickGeo=new THREE.BufferGeometry();tickGeo.setAttribute('position',new THREE.Float32BufferAttribute(ticks,3));const tickLines=new THREE.LineSegments(tickGeo,new THREE.LineBasicMaterial({color:0x4f594b}));tickLines.name='Casino clock hour marks';group.add(tickLines);
  put(metal,0,19.2,front-1.955,.095,.82,.07);put(metal,.34,18.9,front-1.96,.77,.10,.07);
  // Relief silhouettes intentionally suggest the paired winged genii without
  // relying on downloaded sculptures, photographic textures or brand artwork.
  for(const side of [-1,1]){
    mesh('Casino bronze clock guardian head',new THREE.SphereGeometry(.34,7,5),bronze,side*3.3,19.45,front-1.42);
    put(metal,side*3.15,18.62,front-1.35,.8,1.6,.7);
    put(metal,side*3.85,18.0,front-1.23,2.2,.55,.75);
    const wing=new THREE.Shape();wing.moveTo(0,0);wing.lineTo(side*2.8,.6);wing.lineTo(side*1.5,2.6);wing.lineTo(0,1.5);wing.closePath();mesh('Casino bronze winged pediment relief',new THREE.ExtrudeGeometry(wing,{depth:.22,bevelEnabled:false}),bronze,side*3.1,18.25,front-1.8);
    mesh('Casino pediment scroll',new THREE.TorusGeometry(.65,.16,5,13,Math.PI*1.7),highlight,side*6.2,16.3,front-1.1,Math.PI);
  }
  // Front glazing is placed outside the actual stone surface, including each
  // projecting pavilion. Side arches use their corresponding outward face.
  const arches=[],archFrames=[],arch=archGeometry(),frameGeo=new THREE.TorusGeometry(1,.12,5,14,Math.PI);
  const opening=(x,y,z,w,h,angle=0)=>{
    arches.push({x,y,z,w:w/2,h:h/3.8,d:1,angle});
    const rise=h*2.8/3.8,top=h/3.8;
    archFrames.push({x,y:y+rise,z,w:w/2+.13,h:top+.13,d:1,angle});
    const c=Math.cos(angle),s=Math.sin(angle);
    for(const side of [-1,1])put(bright,x+side*(w/2+.12)*c,y+rise/2,z-side*(w/2+.12)*s,.25,rise,.22,angle);
    put(bright,x,y-.15,z,w+.7,.3,.6,angle);
    put(dark,x+.07*s,y+rise*.47,z+.07*c,.12,rise*.92,.09,angle);
  };
  for(const x of [-12,-6,0,6,12])opening(x,1.2,front-.075,3.2,8.7,Math.PI);
  for(const side of [-1,1]){
    const pavilionFace=-27.075;
    for(const dx of [-3.4,0,3.4])opening(side*24+dx,1.4,pavilionFace,2.3,8.8,Math.PI);
    for(const z of [-13,-5,3,11,18]){
      opening(side*41.075,1.5,z,3.8,7.4,side*Math.PI/2);
      put(stone,side*41.3,11,z,4.6,.35,.5,side*Math.PI/2);
      put(dark,side*41.065,10.6,z,2.6,1.8,.12,side*Math.PI/2);
    }
    if(side===1)for(const x of [-35,-24,-12,0,12,24,35])opening(x,1.4,23.075,3.8,7.4);
    // Pavilion circular upper windows and an articulated, lightly carved attic.
    mesh('Casino pavilion round oculus',new THREE.CircleGeometry(1.4,24),glass,side*24,17.4,-27.085,Math.PI);
    mesh('Casino pavilion oculus stone frame',new THREE.TorusGeometry(1.6,.22,6,20),highlight,side*24,17.4,-27.15,Math.PI);
    // The approaching driver sees the outer pavilion side before the front.
    // Give that side the same round window, frame and raised corner pilasters.
    mesh('Casino pavilion side oculus',new THREE.CircleGeometry(1.4,24),glass,side*30.84,17.4,-20.7,side*Math.PI/2);
    mesh('Casino pavilion side oculus stone frame',new THREE.TorusGeometry(1.6,.22,6,20),highlight,side*30.91,17.4,-20.7,side*Math.PI/2);
    for(const z of [-26.1,-15.3])put(bright,side*30.95,11.7,z,.65,18.1,.62);
    mesh('Casino pavilion rear oculus',new THREE.CircleGeometry(1.4,24),glass,side*24,18,-14.32);
    mesh('Casino pavilion rear oculus stone frame',new THREE.TorusGeometry(1.6,.22,6,20),highlight,side*24,18,-14.25);
    put(bright,side*24,20.4,-27.3,12.8,.45,.9);
    for(const x of [-5.5,5.5]){
      put(bright,side*24+x,11.2,-27.23,.62,18.8,.62);
      put(bright,side*24+x,20.5,-27.24,1.3,.38,1.2);
    }
  }
  batch(group,'Casino tall arched glazing on every facade',arches,arch,glass);
  batch(group,'Casino sculpted curved arch mouldings',archFrames,frameGeo,highlight);
  // Full-height fluted columns and Ionic capitals give the front a distinctive
  // rhythm. Essential columns and cornices remain visible on low graphics.
  const shafts=[],capitals=[];
  for(const x of [-16,-9,-3,3,9,16]){
    shafts.push({x,y:6,z:front-.54,w:.47,h:9.4,d:.47});
    put(bright,x,1.2,front-.54,1.2,.38,1.1);put(bright,x,10.9,front-.54,1.4,.42,1.1);
    for(const side of [-1,1])capitals.push({x:x+side*.48,y:10.55,z:front-.9,w:.30,h:.30,d:1,angle:Math.PI});
  }
  batch(group,'Casino stone column shafts',shafts,new THREE.CylinderGeometry(1,1,1,10),highlight);
  batch(group,'Casino Ionic capital volutes',capitals,new THREE.TorusGeometry(1,.3,5,12,Math.PI*1.75),highlight);
  // Paired mosaic cupolas, raised drums and finials reproduce a richer profile
  // than the former two green hemispheres, with no historic texture copying.
  const dome=domeGeometry();
  for(const side of [-1,1]){
    for(const y of [21.8,22.7,23.4])put(bright,side*24,y,-20.7,14.2,.35,13.2);
    mesh('Casino paired mosaic dome drum',new THREE.CylinderGeometry(4.35,4.6,1.5,20),highlight,side*24,23.1,-20.7);
    mesh('Casino paired mosaic dome',dome,material(0xffffff,{vertexColors:true,metalness:.16,roughness:.58}),side*24,23.7,-20.7);
    mesh('Casino dome finial',new THREE.ConeGeometry(.27,1.9,7),gold,side*24,30.75,-20.7);
    mesh('Casino dome finial orb',new THREE.SphereGeometry(.38,8,5),gold,side*24,30,-20.7);
    for(let k=0;k<6;k++){const a=k*Math.PI/3;fineStone.push({x:side*24+Math.sin(a)*5.2,y:24.1,z:-20.7+Math.cos(a)*5.2,w:.35,h:1.2,d:.35});}
  }
  // Balustraded roofline, parapet pedestals and ornamental entrance marquee.
  
  for(let x=-39;x<=39;x+=2){put(bright,x,14.8,-18.6,.32,1.1,.32);put(bright,x,14.8,20.6,.32,1.1,.32);}
  for(const z of [-17,-12,-7,-2,3,8,13,18])for(const side of [-1,1])put(bright,side*41.2,14.8,z,.32,1.1,.32);
  for(const z of [-18.6,20.6])put(bright,0,15.4,z,82.5,.28,.6);
  for(const side of [-1,1])put(bright,side*41.2,15.4,1.2,.6,.28,40);
  for(let k=0;k<4;k++)put(stone,0,.12+k*.17,-26.6+k*.35,21.4-k*.7,.24,7.2-k*.7);
  put(metal,0,5.8,-26.5,20,.28,7);put(metal,0,6.1,-29.6,20,.7,.24);
  // The original lettering is always in the persistent silhouette group.
  sign(group,'CASINO MONTE-CARLO',0,6.18,-29.755,18.6,.72,'Casino Monte-Carlo entrance lettering');
  for(const x of [-8.5,8.5]){
    put(metal,x,3.15,-28.5,.21,5.3,.21);
    const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x,5.1,-28.5),new THREE.Vector3(x-1.5*Math.sign(x),5.55,-28.8),new THREE.Vector3(x-2.2*Math.sign(x),5.9,-29.4)]);
    mesh('Casino marquee curved iron bracket',new THREE.TubeGeometry(curve,8,.08,5,false),bronze,0,0,0);
  }
  for(let x=-8;x<=8;x+=2)put(fineMetal,x,5.9,-26.5,.075,.15,6.4);
  for(const side of [-1,1]){
    put(metal,side*12.4,2.6,-29,.16,4.9,.16);
    mesh('Casino entrance amber lantern',new THREE.SphereGeometry(.44,6,5),material(0xe6d7aa,{emissive:0xe6c287,emissiveIntensity:.25}),side*12.4,5.2,-29);
  }
  batch(group,'Casino articulated pale limestone masses',masses,BOX,limestone);
  batch(group,'Casino deep cornices and sculpted sill courses',stone,BOX,shade);
  batch(group,'Casino columns pilasters balustrades and white stone relief',bright,BOX,highlight);
  batch(group,'Casino upper facade windows and mullions',dark,BOX,glass);
  batch(group,'Casino patinated stepped hall roofs',roofParts,BOX,roof);
  batch(group,'Casino entrance canopy clock hands and bronze relief',metal,BOX,bronze);
  batch(fine,'Casino high graphics crown ornaments',fineStone,BOX,highlight);
  batch(fine,'Casino high graphics marquee glazing ribs',fineMetal,BOX,gold);
  group.userData.monacoCasino={revision:'monaco-casino-architecture-2026-v4',estimated:true,front:'local -z',localBounds:{minX:-42,maxX:42,minY:0,maxY:31.7,minZ:-30.2,maxZ:23.71},references:casinoReferenceUrls};
  // The actual bound is exposed for root clearance QA, independent of placement.
  ctx.group.userData.monacoCasino=group.userData.monacoCasino;
  return group;
}
