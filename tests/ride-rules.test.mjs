import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../src/simulation.mjs';
import {CROSSING, SPINNERS, SEESAW, advanceRides, barAngle, hitSpinner, newRideState, rideFloor} from '../src/ride-rules.mjs';

function race(x,z,y) {
  const match=new Match({seed:63});
  match.survivors=[0];
  match.phase='playing';
  Object.assign(match.player,{x,z,y,grounded:true});
  return match;
}

test('the disc carries a grounded bean at its own angular speed and releases it at takeoff',()=>{
  for(const disc of SPINNERS){
    const state=newRideState(),b={x:disc.x+2,z:disc.z,y:disc.y,grounded:true};
    for(let i=0;i<60;i++)advanceRides(state,[b],1/60);
    assert.ok(Math.abs(b.x-disc.x-2*Math.cos(disc.deckSpeed))<1e-7);
    assert.ok(Math.abs(b.z-disc.z+2*Math.sin(disc.deckSpeed))<1e-7);
    const x=b.x,z=b.z;
    b.grounded=false;
    advanceRides(state,[b],1/60);
    assert.equal(b.x,x);assert.equal(b.z,z);
  }
});

test('opposing loads tilt a full-width seesaw and it settles after unloading',()=>{
  const state=newRideState();
  const riders=[-4,5,8].map(x=>({x,z:SEESAW.z,y:SEESAW.y,grounded:true}));
  for(let i=0;i<90;i++)advanceRides(state,riders,1/60);
  assert.ok(state.tilt<-.07 && state.tilt>=-SEESAW.maxTilt);
  assert.ok(riders[0].y>SEESAW.y && riders[1].y<SEESAW.y);
  for(const b of riders)assert.ok(Math.abs(rideFloor(state,b.x,b.z,b.y).y-b.y)<1e-8);
  for(let i=0;i<150;i++)advanceRides(state,[],1/60);
  assert.ok(Math.abs(state.tilt)<.001);
});

for(const disc of SPINNERS){
  test(`lane ${disc.index+1} has a revolving bar that knocks a low runner and clears a high one`,()=>{
    const match=race(disc.x,disc.z,disc.y),b=match.player;
    for(const time of [.24,.9,2.4]){
      match.rides.time=time;
      const angle=barAngle(disc,time);
      Object.assign(b,{x:disc.x+2.5*Math.cos(angle),z:disc.z+2.5*Math.sin(angle),y:disc.y,impactCooldown:0});
      hitSpinner(match,b,.39);
      assert.ok(b.impactCooldown>0 && Math.hypot(b.vx,b.vz)>4);
      b.impactCooldown=0;b.y=disc.y+1.2;
      hitSpinner(match,b,.39);
      assert.equal(b.impactCooldown,0);
    }
  });
  test(`a runner can cross the seesaw, lane ${disc.index+1} and the final gap with regular jumps`,()=>{
    const lane=disc.x+(disc.index===0?1.5:-1.5),start=CROSSING.takeoff-.4;
    const match=race(lane,start,CROSSING.deckHeight),b=match.player;
    b.vz=6.7;
    const touched=new Set();
    for(let i=0;i<340 && b.z<CROSSING.landing+1;i++){
      const floor=match.floorAt(b.x,b.z,b.y);
      if(b.grounded && floor?.kind)touched.add(floor.kind);
      const lip=disc.z+Math.sqrt(Math.max(0,disc.radius**2-(b.x-disc.x)**2));
      const boardEnd=SEESAW.z+SEESAW.halfDepth;
      const jump=i===0 || b.grounded && (floor?.kind==='seesaw' && b.z>boardEnd-.5 ||
        floor?.kind==='spinner' && b.z>lip-.5);
      match.update(1/60,{x:Math.max(-1,Math.min(1,(lane-b.x)*.8)),z:1,jump});
    }
    assert.deepEqual([...touched],['seesaw','spinner']);
    assert.ok(b.z>=CROSSING.landing && b.falls===0);
  });
}

test('outer lanes fall, and going straight off the middle of the seesaw cannot skip the discs',()=>{
  for(const x of [-13.5,0,13.5]){
    const middle=x===0;
    const start=middle?SEESAW.z+SEESAW.halfDepth-.15:CROSSING.takeoff-.15;
    const match=race(x,start,middle?SEESAW.y:CROSSING.deckHeight),b=match.player;
    b.vz=6.7;b.checkpoint=62.5;
    for(let z=start+.3;z<CROSSING.landing;z+=.25)assert.equal(match.floorAt(x,z),null);
    for(let i=0;i<210&&!b.falls;i++)match.update(1/60,{z:1,jump:i===0,dive:i===30});
    assert.equal(b.falls,1);
    assert.equal(b.z,62.5);
  }
});
