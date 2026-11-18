import * as THREE from './vendor/three.module.js';

const templates=new Map();

// Bake rigid hat pieces relative to their socket, preserving per-vertex
// normal and dye ownership. One template serves every palette of that hat.
function bake(parts,socket,look){
 const vertices=[],normals=[],colors=[],dyes=[],indices=[];
 const inverse=socket.matrixWorld.clone().invert(),matrix=new THREE.Matrix4(),normal=new THREE.Matrix3();
 const p=new THREE.Vector3(),n=new THREE.Vector3(),primary=new THREE.Color(look.color),accent=new THREE.Color(look.accent);
 for(const part of parts){
  matrix.multiplyMatrices(inverse,part.matrixWorld);normal.getNormalMatrix(matrix);
  const source=part.geometry,position=source.getAttribute('position'),direction=source.getAttribute('normal');
  const offset=vertices.length/3,color=part.material.color,dye=color.equals(primary)?1:color.equals(accent)?2:0;
  for(let i=0;i<position.count;i++){
   p.fromBufferAttribute(position,i).applyMatrix4(matrix);n.fromBufferAttribute(direction,i).applyNormalMatrix(normal);
   vertices.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);colors.push(color.r,color.g,color.b);dyes.push(dye);
  }
  const list=source.index?.array,count=list?.length??position.count;
  for(let i=0;i<count;i++)indices.push(offset+(list?list[i]:i));
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setAttribute('hatDye',new THREE.Float32BufferAttribute(dyes,1));
 g.setIndex(indices);return g;
}

export function hatParts(model){
 const d=model.userData,parts=[],restore=[];
 if(!d.accessory.children.length)return {parts,restore};
 d.accessory.updateWorldMatrix(true,true);
 const bundles=[[d.accessory,'shell'],[d.propeller,'rotor']];
 for(const [socket,kind] of bundles){
  if(!socket)continue;
  const children=socket.children.filter(o=>o!==d.propeller),meshes=[];
  for(const child of children)child.traverse(o=>{if(o.isMesh)meshes.push(o);});
  if(!meshes.length)continue;
  const key=d.look.hat+':'+kind;
  if(!templates.has(key))templates.set(key,bake(meshes,socket,d.look));
  parts.push({part:socket,geometry:templates.get(key)});
  for(const child of children){socket.remove(child);restore.push([socket,child]);}
 }
 return {parts,restore};
}

export function hatMaterial(){
 const m=new THREE.MeshPhongMaterial({vertexColors:true,shininess:28,specular:0x363442});
 m.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float hatDye;\nattribute vec3 hatAccent;\n'+shader.vertexShader.replace('#include <color_vertex>',
   '#include <color_vertex>\nvColor.rgb = hatDye < .5 ? color.rgb : (hatDye < 1.5 ? instanceColor : hatAccent);');
 };
 return m;
}
