export function cameraRelativeInput(right,forward,yaw){return {x:-Math.sin(yaw)*forward-Math.cos(yaw)*right,z:Math.cos(yaw)*forward-Math.sin(yaw)*right};}
export function orbitPosition(target,yaw,pitch,distance){const radius=Math.cos(pitch)*distance;return {x:target.x+Math.sin(yaw)*radius,y:target.y+1.15+Math.sin(pitch)*distance,z:target.z-Math.cos(yaw)*radius};}
export function edgeOrbit(x,width){const edge=width*.09;if(x<edge)return (1-Math.max(0,x)/edge)*2;if(x>width-edge)return -(1-Math.max(0,width-x)/edge)*2;return 0;}
