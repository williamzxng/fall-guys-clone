import * as THREE from './vendor/three.module.js';
import {RoundedBoxGeometry} from './vendor/RoundedBoxGeometry.js';

// Bake opaque, untextured pieces into spatially grouped vertex-colored meshes.
// Each moving group keeps its own coordinate system, so wheels and pennants
// still animate independently. Printed surfaces retain their original materials.
const finish = new THREE.MeshPhongMaterial({vertexColors:true,shininess:22,specular:0x242435});
const reducedSphere = new THREE.SphereGeometry(1,14,8);
const reducedRings = new WeakMap();
const reducedBoxes = new WeakMap();
const slimLathe = new WeakMap();

function fixtureGeometry(source) {
  if(source.type==='SphereGeometry' && source.parameters.radius===1)return reducedSphere;
  if(source instanceof RoundedBoxGeometry){
    if(!reducedBoxes.has(source)){
      const {width,height,depth,radius}=source.parameters;
      reducedBoxes.set(source,new RoundedBoxGeometry(width,height,depth,1,radius));
    }
    return reducedBoxes.get(source);
  }
  if(source.type==='TorusGeometry' && source.parameters.tubularSegments>36){
    if(!reducedRings.has(source)){
      const {radius,tube,arc}=source.parameters;
      reducedRings.set(source,new THREE.TorusGeometry(radius,tube,8,36,arc));
    }
    return reducedRings.get(source);
  }
  if(source.type==='LatheGeometry' && source.parameters.segments>=28 && source.parameters.points.length<=12){
    if(!slimLathe.has(source)){
      const points=source.parameters.points;
      const profile=points.length===12?[0,1,3,5,6,8,10,11].map(i=>points[i]):points;
      const radius=Math.max(...profile.map(p=>p.x));
      slimLathe.set(source,new THREE.LatheGeometry(profile,radius<.4?12:20));
    }
    return slimLathe.get(source);
  }
  return source;
}

export function combineFixtures(world, roots, moving = new Set()) {
  world.updateMatrixWorld(true);
  const buckets=new Map();
  const inverse=new THREE.Matrix4(),origin=new THREE.Vector3();
  function visit(node,anchor){
    if(moving.has(node))anchor=node;
    const material=node.material;
    if(node.isMesh && node!==anchor && !node.isInstancedMesh && !node.children.length && node.visible &&
       material?.userData.shared && !material.map && !material.transparent && !material.vertexColors &&
       !node.userData.ownedMaterial && !node.geometry.attributes.color && material.side===THREE.FrontSide){
      origin.setFromMatrixPosition(node.matrixWorld);
      const key=[anchor.id,Math.floor(origin.x/36),Math.floor(origin.z/32),node.castShadow,node.receiveShadow].join('/');
      if(!buckets.has(key))buckets.set(key,{anchor,items:[]});
      buckets.get(key).items.push(node);
    }
    for(const child of node.children)visit(child,anchor);
  }
  for(const root of roots)visit(root,world);
  for(const {anchor,items} of buckets.values()){
    if(items.length<2)continue;
    const geometries=items.map(o=>fixtureGeometry(o.geometry));
    const count=geometries.reduce((n,g)=>n+g.attributes.position.count,0);
    const indexCount=geometries.reduce((n,g)=>n+(g.index?.count??g.attributes.position.count),0);
    const positions=new Float32Array(count*3),normals=new Float32Array(count*3),colors=new Uint8Array(count*3);
    const indices=count<65536?new Uint16Array(indexCount):new Uint32Array(indexCount);
    const matrix=new THREE.Matrix4(),normal=new THREE.Matrix3(),v=new THREE.Vector3();
    inverse.copy(anchor.matrixWorld).invert();
    let vertex=0,index=0;
    for(const [i,item] of items.entries()){
      const geo=geometries[i],p=geo.attributes.position,n=geo.attributes.normal,col=item.material.color;
      matrix.multiplyMatrices(inverse,item.matrixWorld);normal.getNormalMatrix(matrix);
      for(let j=0;j<p.count;j++){
        const at=(vertex+j)*3;
        v.fromBufferAttribute(p,j).applyMatrix4(matrix).toArray(positions,at);
        v.fromBufferAttribute(n,j).applyNormalMatrix(normal).toArray(normals,at);
        colors[at]=Math.round(col.r*255);colors[at+1]=Math.round(col.g*255);colors[at+2]=Math.round(col.b*255);
      }
      const length=geo.index?.count??p.count;
      for(let j=0;j<length;j++)indices[index++]=vertex+(geo.index?geo.index.getX(j):j);
      vertex+=p.count;
      item.removeFromParent();
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(positions,3));
    geo.setAttribute('normal',new THREE.BufferAttribute(normals,3));
    geo.setAttribute('color',new THREE.BufferAttribute(colors,3,true));
    geo.setIndex(new THREE.BufferAttribute(indices,1));geo.computeBoundingSphere();
    const batch=new THREE.Mesh(geo,finish);
    batch.castShadow=items[0].castShadow;batch.receiveShadow=items[0].receiveShadow;
    batch.userData.fixtureBatch=true;
    anchor.add(batch);
  }
}
