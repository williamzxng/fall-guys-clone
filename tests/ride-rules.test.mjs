import test from 'node:test';
import assert from 'node:assert/strict';
import {Match, trackHeight} from '../src/simulation.mjs';
import {CROSSING, WHEEL, SEESAW, advanceRides, newRideState, rideFloor} from '../src/ride-rules.mjs';

function race(x, z, y) {
  const match = new Match({seed:63});
  match.survivors = [0];
  match.phase = 'playing';
  Object.assign(match.player, {x,z,y,grounded:true});
  return match;
}

test('a grounded bean rides the wheel, keeps its radius, and detaches at takeoff', () => {
  const match = race(WHEEL.x + 2, WHEEL.z, WHEEL.y);
  const b = match.player;
  for (let i=0; i<60; i++) match.update(1/60);
  assert.ok(Math.abs(b.x - WHEEL.x - 2 * Math.cos(WHEEL.speed)) < 1e-7);
  assert.ok(Math.abs(b.z - WHEEL.z + 2 * Math.sin(WHEEL.speed)) < 1e-7);
  match.update(1/60, {jump:true});
  const x = b.x, z = b.z;
  for (let i=0; i<10; i++) match.update(1/60);
  assert.ok(b.y > WHEEL.y + .5);
  assert.equal(b.x,x);
  assert.equal(b.z,z);
});

test('seesaw lowers the loaded end, supports both feet, and recenters after unloading', () => {
  const state = newRideState();
  const riders = [-3, 3, 4].map(dx=>({x:SEESAW.x+dx,z:SEESAW.z,y:SEESAW.y,grounded:true}));
  for (let i=0;i<90;i++) advanceRides(state,riders,1/60);
  assert.ok(state.tilt < -.07 && state.tilt >= -SEESAW.maxTilt);
  assert.ok(riders[0].y>SEESAW.y && riders[1].y<SEESAW.y);
  for(const b of riders) assert.ok(Math.abs(rideFloor(state,b.x,b.z,b.y).y-b.y)<1e-8);
  for (let i=0;i<150;i++) advanceRides(state,[],1/60);
  assert.ok(Math.abs(state.tilt)<.001);
});

for (const ride of [WHEEL,SEESAW]) {
  test(`the ${ride===WHEEL?'wheel':'seesaw'} route supports jumps from takeoff through to the far bank`, () => {
    const start = CROSSING.takeoff-.75;
    const match = race(ride.x, start, trackHeight(start));
    const b = match.player;
    b.vz=6.7;
    match.update(1/60,{jump:true,z:1});
    let landed = false;
    for(let i=0;i<180;i++) {
      if(b.grounded && match.floorAt(b.x,b.z,b.y)?.kind) landed=true;
      const jump=landed && b.grounded && b.z>ride.z+(ride.radius??ride.halfDepth)-1 && b.z<CROSSING.landing;
      match.update(1/60,{z:1,x:Math.max(-1,Math.min(1,(ride.x-b.x)*.7)),jump});
    }
    assert.ok(landed);
    assert.ok(b.z>CROSSING.landing && b.grounded && b.falls===0);
  });
}

test('the central and outside lanes have no bridging floor, even with a running jump-dive', () => {
  for(const x of [-13,0,13]) {
    for(const diveFrame of [8,24,39]) {
      const match=race(x,CROSSING.takeoff-.15,CROSSING.deckHeight),b=match.player;
      b.vz=6.7;b.checkpoint=62.5;
      for(let z=CROSSING.takeoff+.1;z<CROSSING.landing;z+=.25)assert.equal(match.floorAt(x,z),null);
      for(let i=0;i<210&&!b.falls;i++)match.update(1/60,{z:1,jump:i===0,dive:i===diveFrame});
      assert.equal(b.falls,1);
      assert.equal(b.z,62.5);
    }
  }
});
