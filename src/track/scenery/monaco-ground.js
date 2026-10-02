// The inherited off-road raster is synthetic. A local urban terrace removes
// its artificial cliff beside the chicane while retaining the road profile.
// The apron and its surroundings are estimates checked against reference photos.
export function monacoTerraceHeight(baseHeight, track) {
  const zone=track.runoff?.zones.find(z=>z.id==='nouvelle-chicane-escape');
  if(!zone)return baseHeight;
  return (x,z)=>{
    const dx=Math.max(-85-x,0,x-160),dz=Math.max(-65-z,0,z-25);
    const distance=Math.hypot(dx,dz);
    if(distance>=26)return baseHeight(x,z);
    const t=distance/26,weight=1-t*t*(3-2*t);
    const base=baseHeight(x,z),level=zone.heightAt(x,z);
    return base-(Math.max(0,base-level)*weight);
  };
}

export function monacoApronGround(corridorHeight,track,baseHeight) {
  const samples=track.samples.filter(s=>s.pos.x>-145&&s.pos.x<220&&s.pos.z>-130&&s.pos.z<90);
  return (x,z)=>{
    const dx=Math.max(-85-x,0,x-160),dz=Math.max(-65-z,0,z-25),distance=Math.hypot(dx,dz);
    if(distance>=26)return corridorHeight(x,z);
    let nearest=Infinity,y=0;
    for(let i=0;i<samples.length-1;i++){
      const a=samples[i],b=samples[i+1];
      if(b.dist-a.dist>4)continue;
      const vx=b.pos.x-a.pos.x,vz=b.pos.z-a.pos.z;
      const t=Math.max(0,Math.min(1,((x-a.pos.x)*vx+(z-a.pos.z)*vz)/(vx*vx+vz*vz)));
      const d=Math.hypot(x-a.pos.x-vx*t,z-a.pos.z-vz*t);
      if(d<nearest){nearest=d;y=a.pos.y+(b.pos.y-a.pos.y)*t;}
    }
    // Keep asphalt and the full kerb at their original elevation; the synthetic
    // hillside starts beyond the shoulder instead of rising across the apron.
    const t=Math.max(0,Math.min(1,(nearest-track.halfWidth-1.8)/3));
    const local=y+(baseHeight(x,z)-y)*t*t*(3-2*t);
    const fade=distance/26,weight=1-fade*fade*(3-2*fade);
    return corridorHeight(x,z)*(1-weight)+local*weight;
  };
}
