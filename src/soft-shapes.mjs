import * as THREE from './vendor/three.module.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';

const cache=new Map();
function shared(key,create){if(!cache.has(key)){const g=create();g.userData.shared=true;cache.set(key,g);}return cache.get(key);}
export function softBox(w,h,d,r=Math.min(w,h,d)*.24){
 return shared(`b:${w}:${h}:${d}:${r}`,()=>new RoundedBoxGeometry(w,h,d,2,Math.min(r,Math.min(w,h,d)*.49)));
}
export function softCylinder(r,h){
 return shared(`c:${r}:${h}`,()=>{
  const b=Math.min(r*.2,h*.3,.22),p=[new THREE.Vector2(0,-h/2),new THREE.Vector2(r-b,-h/2)];
  for(let i=1;i<=4;i++){const a=-Math.PI/2+i*Math.PI/8;p.push(new THREE.Vector2(r-b+Math.cos(a)*b,-h/2+b+Math.sin(a)*b));}
  p.push(new THREE.Vector2(r,h/2-b));
  for(let i=1;i<=4;i++){const a=i*Math.PI/8;p.push(new THREE.Vector2(r-b+Math.cos(a)*b,h/2-b+Math.sin(a)*b));}
  p.push(new THREE.Vector2(0,h/2));return new THREE.LatheGeometry(p,r>2?48:28);
 });
}
// Shapes sit with their softly rounded upper surface at y=0.
export function softExtrude(shape,depth=.6,bevel=.12){
 const g=new THREE.ExtrudeGeometry(shape,{depth:depth-bevel*2,steps:1,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:4,curveSegments:24});g.rotateX(Math.PI/2);g.translate(0,-bevel,0);return g;
}
export function honeyGeometry(){return shared('honey',()=>{const s=new THREE.Shape();for(let i=0;i<6;i++){const a=i*Math.PI/3;const x=Math.sin(a)*1.19,z=Math.cos(a)*1.19;i?s.lineTo(x,z):s.moveTo(x,z);}s.closePath();return softExtrude(s,.52,.1);});}

// A continuously curved inflated star, including its front and back faces.
export function plushStar(radius=.5,depth=.18){return shared(`star:${radius}:${depth}`,()=>{
 const points=Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,r=radius*(i%2?.58:1);return new THREE.Vector3(Math.sin(a)*r,Math.cos(a)*r,0);});
 const outline=new THREE.CatmullRomCurve3(points,true,'catmullrom',.4),segments=80,rings=20,vertices=[],indices=[];
 for(let ring=0;ring<=rings;ring++){const a=Math.PI*ring/rings,s=Math.sin(a);for(let i=0;i<=segments;i++){const p=outline.getPoint(i/segments);vertices.push(p.x*s,p.y*s,Math.cos(a)*depth);}}
 for(let r=0;r<rings;r++)for(let i=0;i<segments;i++){const a=r*(segments+1)+i,b=a+segments+1;indices.push(a,a+1,b,a+1,b+1,b);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
});}
