import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';

const EPSILON = 1e-7;
function polygonContains(polygon,x,z) {
  if(closestEdge(polygon,x,z).distance2<EPSILON)return true;
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];
    if((a[2]>z)!==(b[2]>z)&&x<(b[0]-a[0])*(z-a[2])/(b[2]-a[2])+a[0])inside=!inside;
  }
  return inside;
}
function closestEdge(polygon, x, z) {
  let result = null;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    const dx = b[0] - a[0], dz = b[2] - a[2], length2 = dx * dx + dz * dz;
    const t = length2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / length2)) : 0;
    const px = a[0] + dx * t, pz = a[2] + dz * t, distance2 = (x - px) ** 2 + (z - pz) ** 2;
    if (!result || distance2 < result.distance2) result = { x: px, y: a[1] + (b[1] - a[1]) * t, z: pz, distance2 };
  }
  return result;
}

export function createRunoffZones(definitions = []) {
  const zones = definitions.map(definition => {
    const polygon = definition.polygon;
    if (!polygon || polygon.length < 3 || polygon.some(p => p.length !== 3 || !p.every(Number.isFinite)))
      throw new Error('Runoff requires at least three finite [x,y,z] vertices');
    const triangles = ShapeUtils.triangulateShape(polygon.map(p => new Vector2(p[0], p[2])), []);
    if (!triangles.length) throw new Error('Runoff polygon has no area');
    const contains = (x,z) => polygonContains(polygon,x,z);
    const planeHeightAt = (x, z) => {
      for (const [ai, bi, ci] of triangles) {
        const a = polygon[ai], b = polygon[bi], c = polygon[ci];
        const den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
        if (Math.abs(den) < EPSILON) continue;
        const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / den;
        const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / den;
        if (u >= -EPSILON && v >= -EPSILON && u + v <= 1 + EPSILON) return a[1] * u + b[1] * v + c[1] * (1 - u - v);
      }
      return closestEdge(polygon, x, z).y;
    };
    const heightAt = (x,z) => definition.surfaceHeight?.(x,z,planeHeightAt(x,z)) ?? planeHeightAt(x,z);
    const clamp = (x, z, padding = 0.9) => {
      // Intersect inward-offset edges of this convex refuge. A normal offset
      // gives the stated clearance even at corners; centroid pushes do not.
      const area=polygon.reduce((sum,a,i)=>{const b=polygon[(i+1)%polygon.length];return sum+a[0]*b[2]-b[0]*a[2];},0);
      const sign=area>0?1:-1;
      const edges=polygon.map((a,i)=>{
        const b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
        const normal={x:-dz/length*sign,z:dx/length*sign};
        const gap=definition.outerBarrierEdges&&!definition.outerBarrierEdges.includes(i)?0:
          typeof padding==='function'?padding(normal):padding;
        return {x:a[0]+normal.x*gap,z:a[2]+normal.z*gap,dx,dz};
      });
      const inset=edges.map((b,i)=>{
        const a=edges[(i+edges.length-1)%edges.length],det=a.dx*b.dz-a.dz*b.dx;
        if(Math.abs(det)<EPSILON)return [b.x,0,b.z];
        const t=((b.x-a.x)*b.dz-(b.z-a.z)*b.dx)/det;
        return [a.x+t*a.dx,0,a.z+t*a.dz];
      });
      if(polygonContains(inset,x,z))return {x,z};
      const edge=closestEdge(inset,x,z);
      return {x:edge.x,z:edge.z};
    };
    return { ...definition, polygon, triangles, contains, heightAt, clamp };
  });
  return {
    zones,
    at: (x, z) => zones.find(zone => zone.contains(x, z)),
    opening: (dist, side) => zones.some(zone => (zone.openings ?? []).some(o => o.side === side &&
      (o.fromDist <= o.toDist ? dist >= o.fromDist && dist <= o.toDist : dist >= o.fromDist || dist <= o.toDist))),
    intersects: (a,b) => zones.some(zone => {
      if(zone.contains(a.x,a.z)||zone.contains(b.x,b.z))return true;
      const dx=b.x-a.x,dz=b.z-a.z;
      return zone.polygon.some((c,i)=>{
        const e=zone.polygon[(i+1)%zone.polygon.length],ex=e[0]-c[0],ez=e[2]-c[2],det=dx*ez-dz*ex;
        if(Math.abs(det)<EPSILON)return false;
        const px=c[0]-a.x,pz=c[2]-a.z,t=(px*ez-pz*ex)/det,u=(px*dz-pz*dx)/det;
        return t>=0&&t<=1&&u>=0&&u<=1;
      });
    }),
  };
}

// Fine triangles let the escape meet the curved/sloped road at the same height
// used by physics, rather than draping a single flat slab across the join.
export function runoffGeometry(zone, spacing=1.5) {
  const positions=[];
  const emit=(a,b,c)=>{
    const length=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]);
    if(Math.max(length(a,b),length(b,c),length(c,a))<=spacing){
      for(const p of [a,b,c])positions.push(p[0],zone.heightAt(p[0],p[2]),p[2]);
      return;
    }
    const mid=(p,q)=>p.map((v,i)=>(v+q[i])/2),ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
    emit(a,ab,ca);emit(ab,b,bc);emit(ca,bc,c);emit(ab,bc,ca);
  };
  for(const [a,b,c]of zone.triangles)emit(zone.polygon[a],zone.polygon[b],zone.polygon[c]);
  const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
  return geometry;
}

// Cut synthetic ground underneath the added paved footprint without lifting the
// original road. Other tracks keep their original height-query function.
export function runoffGroundHeight(baseHeight, runoff) {
  if (!runoff?.zones.length) return baseHeight;
  return (x, z) => {
    let height = baseHeight(x, z);
    for (const zone of runoff.zones) {
      if (zone.contains(x, z) || closestEdge(zone.polygon, x, z).distance2 < 16)
        height = Math.min(height, zone.heightAt(x, z));
    }
    return height;
  };
}
