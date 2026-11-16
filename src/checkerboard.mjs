import * as THREE from './vendor/three.module.js';

// Actual colored faces remain crisp at any resolution; no lettering or texture atlas.
export function checkerGeometry(width,height,columns=24,rows=2){
 const positions=[],colors=[],indices=[],a=new THREE.Color('#fff9e9'),b=new THREE.Color('#38334e');
 for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
  const left=-width/2+x*width/columns,bottom=-height/2+y*height/rows,first=positions.length/3,color=(x+y)%2?a:b;
  positions.push(left,bottom,0,left+width/columns,bottom,0,left+width/columns,bottom+height/rows,0,left,bottom+height/rows,0);
  for(let i=0;i<4;i++)colors.push(color.r,color.g,color.b);
  indices.push(first,first+1,first+2,first,first+2,first+3);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
