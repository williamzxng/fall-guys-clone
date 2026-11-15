const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// The camera starts behind +Z. Its screen-right direction is world -X.
export function cameraRelativeInput(right,forward,yaw){return {x:-Math.sin(yaw)*forward-Math.cos(yaw)*right,z:Math.cos(yaw)*forward-Math.sin(yaw)*right};}
export function tankInput(turn,forward,heading,dt){
 const angle=heading-clamp(turn,-1,1)*2.45*dt;
 return {x:Math.sin(angle)*forward,z:Math.cos(angle)*forward,heading:angle};
}
export function mouseOrbit(yaw,pitch,dx,dy,sensitivity=1){
 return {yaw:yaw+clamp(dx,-250,250)*.0028*sensitivity,pitch:clamp(pitch+clamp(dy,-200,200)*.0026*sensitivity,.08,1.12)};
}
export function orbitPosition(target,yaw,pitch,distance){const radius=Math.cos(pitch)*distance;return {x:target.x+Math.sin(yaw)*radius,y:target.y+.95+Math.sin(pitch)*distance,z:target.z-Math.cos(yaw)*radius};}
export function edgeOrbit(x,width){const edge=width*.06;if(x<edge)return -(1-Math.max(0,x)/edge)*1.6;if(x>width-edge)return (1-Math.max(0,width-x)/edge)*1.6;return 0;}
