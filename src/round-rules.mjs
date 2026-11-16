// Shared by the simulation and renderer so warnings match the actual hazards.
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
export const POP_BUMPERS=[{x:-5,z:-5,id:0},{x:5,z:-5,id:1},{x:5,z:5,id:2},{x:-5,z:5,id:3}];
export function carouselAngle(time){return time*(.9+time*.018);}
export function popBumperState(time,id){
 const elapsed=time-6-id*1.7;if(elapsed<0)return {rise:0,warning:false,active:false};
 const phase=elapsed%10,warning=phase<1.25;
 const pop=phase<1.25?0:phase<1.7?ease((phase-1.25)/.45):phase<3.5?1:1-ease((phase-3.5)/.7);
 // Tuck beneath an approaching low sweeper rather than intersecting its padded arm.
 const p=POP_BUMPERS[id],a=carouselAngle(time),across=Math.abs(-Math.sin(a)*p.x+Math.cos(a)*p.z);
 const rise=pop*ease((across-1.25)/1.3);
 return {rise,warning,active:rise>.18};
}
export function hexKind(q,r,layer){const n=((q*19+r*31+layer*13)%29+29)%29;return n===0?'spring':n<4?'brittle':n<6?'cushion':'honey';}
export const HEX_LIFE={honey:1.05,brittle:.66,cushion:1.8,spring:1.45};
export function hexDeadline(tile){return 26+tile.layer*18+(8-Math.max(Math.abs(tile.q),Math.abs(tile.r),Math.abs(tile.q+tile.r)))*3;}
