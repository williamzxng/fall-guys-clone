// World-space top surfaces are shared by the runway, collisions, and bot navigation.
export const CROSSING = Object.freeze({takeoff:66, landing:90.2, deckHeight:8});
export const SEESAW = Object.freeze({x:0,z:72.4,y:8.55,halfWidth:12.3,halfDepth:4.25,thickness:.53,maxTilt:.15});
export const SPINNERS = [-1,1].map((side,index)=>Object.freeze({
  index, x:side*6.55, z:83.1, y:8.34, radius:4.4, thickness:.57,
  deckSpeed:side*.29, barSpeed:-side*1.48, phase:index===0?.22:1.5,
  barRadius:.24, barHeight:.59, barReach:3.96
}));

const clamp=(x,low,high)=>Math.min(high,Math.max(low,x));
export const barAngle=(spinner,time)=>spinner.phase+spinner.barSpeed*time;
const boardHeight=(x,tilt)=>SEESAW.y+x*Math.tan(tilt);
const spinnerAt=x=>SPINNERS[x<0?0:1];

export function newRideState() {
  return {time:0,tilt:0,tiltVelocity:0};
}

export function rideFloor(state,x,z,ceiling) {
  if(z<CROSSING.takeoff || z>CROSSING.landing)return null;
  if(Math.abs(z-SEESAW.z)<=SEESAW.halfDepth && Math.abs(x)<=SEESAW.halfWidth*Math.cos(state.tilt)){
    const y=boardHeight(x,state.tilt);
    if(y<=ceiling+.05)return {kind:'seesaw',y};
  }
  const disc=spinnerAt(x);
  if((x-disc.x)**2+(z-disc.z)**2<=disc.radius**2 && disc.y<=ceiling+.05){
    return {kind:'spinner',lane:disc.index,y:disc.y};
  }
  return null;
}

export function advanceRides(state,beans,dt) {
  state.time+=dt;
  const riders=[];
  let torque=0;
  for(const bean of beans){
    if(!bean.grounded || bean.mantle || bean.z<CROSSING.takeoff || bean.z>CROSSING.landing)continue;
    const floor=rideFloor(state,bean.x,bean.z,bean.y);
    if(!floor || Math.abs(floor.y-bean.y)>.05)continue;
    if(floor.kind==='seesaw'){
      const localX=bean.x/Math.cos(state.tilt);
      riders.push({bean,localX});
      torque-=localX/SEESAW.halfWidth;
    }else{
      const disc=SPINNERS[floor.lane],spin=disc.deckSpeed*dt;
      const cos=Math.cos(spin),sin=Math.sin(spin),dx=bean.x-disc.x,dz=bean.z-disc.z;
      bean.x=disc.x+dx*cos+dz*sin;
      bean.z=disc.z+dz*cos-dx*sin;
    }
  }
  const target=SEESAW.maxTilt*Math.tanh(1.9*torque);
  state.tiltVelocity+=(28*(target-state.tilt)-8*state.tiltVelocity)*dt;
  state.tilt=clamp(state.tilt+state.tiltVelocity*dt,-SEESAW.maxTilt,SEESAW.maxTilt);
  for(const {bean,localX} of riders){
    bean.x=localX*Math.cos(state.tilt);
    bean.y=SEESAW.y+localX*Math.sin(state.tilt);
  }
}

export function collideRideEdge(state,bean,old,radius) {
  if(bean.z<CROSSING.takeoff || bean.z>CROSSING.landing)return;
  const localZ=bean.z-SEESAW.z,width=SEESAW.halfWidth*Math.cos(state.tilt);
  const overlapX=width+radius-Math.abs(bean.x),overlapZ=SEESAW.halfDepth+radius-Math.abs(localZ);
  if(overlapX>0 && overlapZ>0 && Math.max(bean.y,old.y)<boardHeight(clamp(bean.x,-width,width),state.tilt)-.045){
    if(overlapX<overlapZ)bean.x+=(Math.sign(bean.x)||1)*(overlapX+.002);
    else bean.z+=(Math.sign(localZ)||-1)*(overlapZ+.002);
  }
  const disc=spinnerAt(bean.x),dx=bean.x-disc.x,dz=bean.z-disc.z;
  if(Math.abs(dz)>disc.radius+radius)return;
  const distance=Math.hypot(dx,dz);
  const rim=disc.radius+radius;
  const overlap=distance<rim && Math.max(old.y,bean.y)<disc.y-.045;
  const hubRadius=.49+radius;
  const hub=distance<hubRadius && bean.y<disc.y+.98 && bean.y+1.4>disc.y;
  if(overlap || hub){
    const r=(overlap?rim:hubRadius)+.002;
    bean.x=disc.x+(distance?dx/distance:0)*r;
    bean.z=disc.z+(distance?dz/distance:-1)*r;
  }
}

// Distance to the finite sweep segment; the same angle and caps render on screen.
function beamContact(disc,x,z,time,margin){
  const angle=barAngle(disc,time),lx=Math.cos(angle),lz=Math.sin(angle);
  const dx=x-disc.x,dz=z-disc.z;
  const along=clamp(dx*lx+dz*lz,-disc.barReach,disc.barReach);
  return (dx-along*lx)**2+(dz-along*lz)**2<margin*margin ? {lx,lz,along} : null;
}

export function hitSpinner(match,bean,radius){
  const disc=spinnerAt(bean.x);
  if(Math.abs(bean.z-disc.z)>disc.radius+.5 || bean.impactCooldown>0 ||
    bean.y>disc.y+disc.barHeight+disc.barRadius || bean.y+1.4<disc.y+disc.barHeight-disc.barRadius)return;
  const hit=beamContact(disc,bean.x,bean.z,match.rides.time,disc.barRadius+radius);
  if(hit){
    const sign=Math.sign(hit.along*disc.barSpeed)||1;
    match.knock(bean,-hit.lz*sign,hit.lx*sign,4.5+Math.abs(hit.along)*.52);
  }
}

function pickLane(bean,crowd){
  const costs=SPINNERS.map(disc=>Math.abs(bean.x-disc.x)*.35-(Math.sign(disc.x)===bean.style.side?1.9:0));
  for(const rival of crowd){
    if(rival!==bean && rival.crossingRoute!=null && rival.z>61 && rival.z<CROSSING.landing)costs[rival.crossingRoute]+=.8;
  }
  return costs[0]<costs[1]?0:1;
}

export function crossingInput(match,bean,crowd){
  if(bean.z<61.2 || bean.z>CROSSING.landing+.55)return null;
  if(bean.crossingRoute==null)bean.crossingRoute=pickLane(bean,crowd);
  const disc=SPINNERS[bean.crossingRoute];
  // Pass to one side of the spindle while keeping enough runway at both circular rims.
  const laneX=disc.x+bean.style.side*(1.12+.78*Math.abs(bean.style.pushOffset));
  const steer=clamp((laneX-bean.x)*.84,-1,1);
  const boardEnd=SEESAW.z+SEESAW.halfDepth;
  if(bean.z<boardEnd && Math.abs(laneX-bean.x)>1.7){
    const nextEdge=bean.z<=CROSSING.takeoff?CROSSING.takeoff:boardEnd;
    return {x:steer,z:clamp((nextEdge-.95-bean.z)*.65,.02,.9)};
  }
  const discLip=disc.z+Math.sqrt(Math.max(0,disc.radius**2-(disc.x-bean.x)**2));
  if(bean.grounded){
    if((bean.z>=CROSSING.takeoff-.7 && bean.z<=CROSSING.takeoff) ||
       (bean.z>=boardEnd-.62 && bean.z<=boardEnd+.12) ||
       (bean.z>=discLip-.46 && bean.z<CROSSING.landing)){
      match.jump(bean);
    }else if(Math.abs(bean.z-disc.z)<disc.radius && bean.z<disc.z+.85){
      const lead=.16+bean.style.reaction*.15;
      if(beamContact(disc,bean.x+bean.vx*lead,bean.z+bean.vz*lead,match.rides.time+lead,.79))match.jump(bean);
    }
  }else if(bean.z>discLip-.3 && bean.z<CROSSING.landing && bean.vy<-1.2 && bean.y>disc.y+.15 && bean.cooldown<=0){
    // Extend a mid-disc bar jump if its natural landing would fall into the last gap.
    match.dive(bean,steer*.18,1);
  }
  return {x:steer,z:bean.style.pace};
}
