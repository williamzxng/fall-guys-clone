import * as THREE from './vendor/three.module.js';

const materials=new Map();
let surfaceMaps;
let studioFinish=true;
export function setStudioFinish(enabled){studioFinish=enabled;}

function paddedSurfaceMaps(){
 if(surfaceMaps)return surfaceMaps;
 const size=256,bump=new Uint8Array(size*size*4),rough=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=(y*size+x)*4,grain=((x*73+y*151+(x*y)%97)%31)/30-.5;
  const weave=Math.sin(x*Math.PI/2)*Math.sin(y*Math.PI/2),edge=Math.min(x,y,size-1-x,size-1-y);
  // A shallow welded seam and tiny stitches. Geometry stays smooth and rounded.
  const seam=Math.exp(-(((edge-7)/1.6)**2)),stitch=(x+y)%11<5?Math.exp(-(((edge-11)/1.1)**2)):0;
  const height=Math.round(128+grain*7+weave*2-seam*28+stitch*19),sheen=Math.round(245+grain*7-seam*9);
  bump[i]=bump[i+1]=bump[i+2]=height;bump[i+3]=255;
  rough[i]=rough[i+1]=rough[i+2]=sheen;rough[i+3]=255;
 }
 function texture(data,name){
  const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);map.name=name;
  map.colorSpace=THREE.NoColorSpace;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.generateMipmaps=true;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.needsUpdate=true;map.userData.shared=true;return map;
 }
 surfaceMaps={bump:texture(bump,'Padded fabric · stitched relief'),rough:texture(rough,'Padded fabric · soft sheen')};return surfaceMaps;
}

export function foamMaterial(color,roughness=.72){
 const tint=new THREE.Color(color),softness=Math.max(.34,Math.min(.8,(Number.isFinite(roughness)?roughness:.72)-.2)),key=`${studioFinish}:${tint.getHexString()}:${softness.toFixed(3)}`;
 if(!materials.has(key)){
  const maps=paddedSurfaceMaps();
  const material=studioFinish?new THREE.MeshPhysicalMaterial({color:tint,roughness:softness,metalness:0,bumpMap:maps.bump,bumpScale:.009,roughnessMap:maps.rough,envMapIntensity:.65,clearcoat:.28,clearcoatRoughness:.35,sheen:.08,sheenColor:tint.clone().lerp(new THREE.Color('#ffffff'),.2),sheenRoughness:.82}):new THREE.MeshPhongMaterial({color:tint,shininess:Math.round(32*(1-softness)+8),specular:0x222337});
  material.name='Squishy satin foam';material.userData.shared=true;materials.set(key,material);
 }
 return materials.get(key);
}
