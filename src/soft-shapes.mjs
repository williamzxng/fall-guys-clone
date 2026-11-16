import * as THREE from './vendor/three.module.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';

const cache=new Map();
function shared(key,create){if(!cache.has(key)){const g=create();g.userData.shared=true;cache.set(key,g);}return cache.get(key);}
export function softBox(w,h,d,r=Math.min(w,h,d)*.24){
 return shared(`b:${w}:${h}:${d}:${r}`,()=>new RoundedBoxGeometry(w,h,d,3,Math.min(r,Math.min(w,h,d)*.49)));
}
export function softCylinder(r,h){
 return shared(`c:${r}:${h}`,()=>{
  const b=Math.min(r*.2,h*.3,.22),p=[new THREE.Vector2(0,-h/2),new THREE.Vector2(r-b,-h/2)];
  for(let i=1;i<=5;i++){const a=-Math.PI/2+i*Math.PI/10;p.push(new THREE.Vector2(r-b+Math.cos(a)*b,-h/2+b+Math.sin(a)*b));}
  p.push(new THREE.Vector2(r,h/2-b));
  for(let i=1;i<=5;i++){const a=i*Math.PI/10;p.push(new THREE.Vector2(r-b+Math.cos(a)*b,h/2-b+Math.sin(a)*b));}
  p.push(new THREE.Vector2(0,h/2));return new THREE.LatheGeometry(p,32);
 });
}
// Shapes sit with their softly rounded upper surface at y=0.
export function softExtrude(shape,depth=.6,bevel=.12){
 const g=new THREE.ExtrudeGeometry(shape,{depth:depth-bevel*2,steps:1,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:4,curveSegments:24});g.rotateX(Math.PI/2);g.translate(0,-bevel,0);return g;
}
export function honeyGeometry(){return shared('honey',()=>{const s=new THREE.Shape();for(let i=0;i<6;i++){const a=i*Math.PI/3;const x=Math.sin(a)*1.19,z=Math.cos(a)*1.19;i?s.lineTo(x,z):s.moveTo(x,z);}s.closePath();return softExtrude(s,.52,.1);});}
