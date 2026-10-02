// Original estimated support geometry; no measured building footprints.
import * as THREE from 'three';
// Exact horizontal rectangle/capsule clearance, including every sampled branch.
export function footprintClear(ctx, x, z, tangent, normal, halfLength, halfDepth, margin = 4) {
  const corners=[[-halfLength,-halfDepth],[halfLength,-halfDepth],[halfLength,halfDepth],[-halfLength,halfDepth]];
  const distance=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);};
  for(let i=0;i<ctx.samples.length;i++){
    const sa=ctx.samples[i],sb=ctx.samples[(i+1)%ctx.samples.length];
    const local=p=>[(p.x-x)*tangent.x+(p.z-z)*tangent.z,(p.x-x)*normal.x+(p.z-z)*normal.z];
    const a=local(sa.pos),b=local(sb.pos),radius=Math.max(sa.bound,sb.bound)+margin;
    if(Math.min(a[0],b[0])>halfLength+radius||Math.max(a[0],b[0])<-halfLength-radius||Math.min(a[1],b[1])>halfDepth+radius||Math.max(a[1],b[1])<-halfDepth-radius)continue;
    // Slab clipping catches a segment whose endpoints lie outside opposite edges.
    let lo=0,hi=1;
    for(let k=0;k<2;k++){const h=k?halfDepth:halfLength,d=b[k]-a[k];if(Math.abs(d)<1e-10){if(Math.abs(a[k])>h){lo=2;break;}}else{const t1=(-h-a[k])/d,t2=(h-a[k])/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));}}
    if(lo<=hi)return false;
    const pointBox=p=>Math.hypot(Math.max(0,Math.abs(p[0])-halfLength),Math.max(0,Math.abs(p[1])-halfDepth));
    if(Math.min(pointBox(a),pointBox(b),...corners.map(p=>distance(p,a,b)))<radius)return false;
  }
  return true;
}
// A level platform with a closed, terrain-following foundation, not floating legs.
export function foundation(ctx,g){
  const f=g.userData.footprint,nx=Math.ceil(f.halfLength*2/5),nz=Math.ceil(f.halfDepth*2/5),positions=[],indices=[],contacts=[];
  g.updateMatrix();const world=new THREE.Vector3();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=-f.halfLength+i/nx*f.halfLength*2,z=-f.halfDepth+j/nz*f.halfDepth*2;
    world.set(x,0,z).applyMatrix4(g.matrix);const bottom=ctx.groundAt(world.x,world.z)-.18-g.position.y;
    positions.push(x,-.02,z,x,bottom,z);contacts.push([world.x,bottom+g.position.y,world.z]);
  }
  const stride=nx+1;
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const a=(j*stride+i)*2,b=a+2,c=a+stride*2,d=c+2;
    indices.push(a,c,b,b,c,d,a+1,b+1,c+1,b+1,d+1,c+1);
  }
  const edge=[];for(let i=0;i<=nx;i++)edge.push(i*2);for(let j=1;j<=nz;j++)edge.push((j*stride+nx)*2);for(let i=nx-1;i>=0;i--)edge.push((nz*stride+i)*2);for(let j=nz-1;j>0;j--)edge.push(j*stride*2);
  for(let i=0;i<edge.length;i++){const a=edge[i],b=edge[(i+1)%edge.length];indices.push(a,b,a+1,b,b+1,a+1);}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xa79d88,roughness:.94}));mesh.name='Terrain-following estimated foundation';mesh.receiveShadow=true;g.add(mesh);g.userData.foundationContacts=contacts;
}
