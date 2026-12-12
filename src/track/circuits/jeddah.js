import geography from '../data/jeddah-2026.json';
import { jeddahDetail } from '../scenery/jeddah-detail.js';
export const circuit = {
  id:'jeddah',name:'Jeddah Corniche',country:'Saudi Arabia',flag:'🇸🇦',roadWidth:12,boundary:3.5,
  theme:{name:'nightcity',sky:0x0c1423,skyTop:0x050a15,skyHorizon:0x283a50,grass:0x575b60,wall:0xdadfdc,accent:0x44b9a4,fog:0x1c2b3f,fogDensity:0.00065,
    light:{hemiSky:0xc7dcf2,hemiGround:0x49545c,hemiIntensity:1.25,sunColor:0xd4e6ff,sunIntensity:1.75}},
  targetSeason:2026,reconstruction:{...geography.reconstruction,precision:'Pinned unsurveyed MIT centerline in metres; original flat coastal setting and architectural estimates'},
  credits:{label:'bacinger / MIT · estimated coastal scenery',url:'https://github.com/bacinger/f1-circuits',attributionUrl:'./track-data-attribution.txt'},
  points:geography.points,geography,timingId:geography.revision,detailScenery:jeddahDetail,surfaceDetail:true,kerbColors:['#168857','#f0efe7'],
  terrainOptions:{refinement:2,tint:0x686c6c,name:'Jeddah — synthetic coastal ground (no measured DEM)',detailTileSize:4},
};
