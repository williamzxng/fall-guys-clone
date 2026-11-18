import * as THREE from './vendor/three.module.js';

// Deliberately model these in local coordinates. Each artwork has the same
// attachment points at both resolutions, including the turning rotor blades.
function cushion(change){
 function sculpt(sides,rings){
  const g=new THREE.SphereGeometry(1,sides,rings),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const [x,y,z]=change(p.getX(i),p.getY(i),p.getZ(i));p.setXYZ(i,x,y,z);
  }
  g.computeVertexNormals();return g;
 }
 const g=sculpt(32,20);g.userData.lowDetail=sculpt(12,8);return g;
}

export const pom=cushion((x,y,z)=>{
 const folds=1+.067*(Math.sin(9*x+2*y)*Math.cos(8*y-2*z)*Math.sin(8*z+x));
 return [x*folds,y*folds,z*folds];
});
export const bowLoop=cushion((x,y,z)=>{
 const tether=.67+.37*x,fold=Math.cos(y*5)*.12*(1-x*x);
 return [x,y*tether+.12*x,z*(.78+.26*x)+fold];
});
export const earPanel=cushion((x,y,z)=>{
 const tip=1-.25*Math.max(0,y);
 return [x*tip+.14*y*y,y,z*(.82-.14*y)-.21*y*y];
});
export const paddle=cushion((x,y,z)=>{
 const width=.71+.43*x;
 return [x,y*.77+.16*(1-x*x)-z*.2,z*width+.32*x*x];
});

// A continuous stuffed five-point crown with a rolled crest and a lined inside.
// Vary the top few rings along the circumference, keeping the lower fit fixed.
function makeCoronet(segments){
 const rows=[[.50,.00,0],[.58,.00,0],[.59,.08,.04],[.60,.21,.49],
  [.59,.27,.86],[.575,.29,1],[.55,.284,1],[.526,.26,.94],[.51,.18,.5],[.50,0,0]];
 const positions=[],indices=[];
 for(let j=0;j<rows.length;j++){
  const [radius,y,rise]=rows[j];
  for(let i=0;i<segments;i++){
   const angle=i*2*Math.PI/segments,lobe=(1+Math.cos(5*angle))*.5;
   const peak=lobe*lobe*(3-2*lobe);
   positions.push(Math.sin(angle)*radius,y+rise*peak*.23,Math.cos(angle)*radius);
   if(j===rows.length-1)continue;
   const a=j*segments+i,b=j*segments+(i+1)%segments;
   indices.push(a,b,a+segments,b,b+segments,a+segments);
  }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 g.setIndex(indices);g.computeVertexNormals();return g;
}
export const coronet=makeCoronet(100);coronet.userData.lowDetail=makeCoronet(40);
