import * as THREE from './vendor/three.module.js';
import {createBean,disposeBean} from './characters.mjs';
import {hatParts,hatMaterial} from './crowd-hats.mjs';

// Bake the actual chosen patterns into one sheet. Four texels of duplicated
// edge color around each swatch keep adjacent outfits apart in the mipmaps.
function outfitAtlas(models){
 const maps=[...new Set(models.map(model=>model.userData.body.material.map))];
 const columns=THREE.MathUtils.ceilPowerOfTwo(Math.ceil(Math.sqrt(maps.length)));
 const rows=THREE.MathUtils.ceilPowerOfTwo(Math.ceil(maps.length/columns));
 const cell=256,pad=4,inner=cell-2*pad;
 const canvas=document.createElement('canvas');canvas.width=columns*cell;canvas.height=rows*cell;
 const context=canvas.getContext('2d'),rects=new Map();
 maps.forEach((map,i)=>{
  const x=i%columns*cell,y=Math.floor(i/columns)*cell;
  const image=map.image,w=image.width,h=image.height;
  context.drawImage(image,x+pad,y+pad,inner,inner);
  const srcX=[0,0,w-1],srcY=[0,0,h-1],srcW=[1,w,1],srcH=[1,h,1];
  const dx=[x,x+pad,x+cell-pad],dy=[y,y+pad,y+cell-pad],size=[pad,inner,pad];
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
   if(row===1&&col===1)continue;
   context.drawImage(image,srcX[col],srcY[row],srcW[col],srcH[row],dx[col],dy[row],size[col],size[row]);
  }
  rects.set(map,[(x+pad+.5)/canvas.width,1-(y+cell-pad-.5)/canvas.height,(inner-1)/canvas.width,(inner-1)/canvas.height]);
 });
 const texture=new THREE.CanvasTexture(canvas);
 texture.colorSpace=THREE.SRGBColorSpace;
 texture.anisotropy=Math.min(4,maps[0].anisotropy);
 const material=new THREE.MeshPhongMaterial({map:texture,shininess:32,specular:0x363442});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 crowdUvRect;\n'+shader.vertexShader.replace('#include <uv_vertex>',
   '#include <uv_vertex>\nvMapUv = crowdUvRect.xy + vMapUv * crowdUvRect.zw;');
 };
 return {material,rects};
}

function instanceSet(group,geometry,material,capacity,cast,skin,hat){
 // The instance rectangles are per draw, so the two body draws need their own
 // attribute binding. All other batches use the original shared geometries.
 let rects=null,accents=null;
 if(skin||hat)geometry=geometry.clone();
 if(skin){
  rects=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('crowdUvRect',rects);
 }
 if(hat){
  accents=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('hatAccent',accents);
 }
 const mesh=new THREE.InstancedMesh(geometry,material,capacity);
 mesh.count=0;mesh.frustumCulled=false;mesh.visible=false;
 mesh.castShadow=cast;mesh.receiveShadow=!material.transparent;
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 if(!skin&&!material.transparent){
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
 }
 group.add(mesh);
 return {mesh,rects,accents};
}

// Keep each bot's rig as the authoritative pose. Submit its world-space
// transforms together with all other bots that share the same part geometry.
export function batchCrowd(group,models){
 const bots=[...models].filter(model=>!model.userData.silhouetteMaterial);
 if(!bots.length)return null;
 const atlas=outfitAtlas(bots),surface=new THREE.MeshPhongMaterial({shininess:30,specular:0x353344});
 const gloss=new THREE.MeshPhongMaterial({shininess:58,specular:0x625c68}),hats=hatMaterial();
 const geometryBuckets=new Map(),actors=[];
 for(const model of bots){
  const d=model.userData,{body,shadow,shadowCasters,eyes}=d,casters=new Set(shadowCasters);
  const headwear=hatParts(model);
  const actor={model,parts:[],restore:headwear.restore,originalCasters:shadowCasters};
  actors.push(actor);d.shadowCasters=[];
  function register(part,geometry,material,cast,rect=null,color=part.material?.color,accent=null){
   let materials=geometryBuckets.get(geometry);
   if(!materials){materials=new Map();geometryBuckets.set(geometry,materials);}
   let bucket=materials.get(material);
   if(!bucket){bucket={geometry,material,capacity:0,casters:0,skin:!!rect,hat:!!accent};materials.set(material,bucket);}
   bucket.capacity++;
   if(cast){bucket.casters++;d.shadowCasters.push(part);}
   actor.parts.push({part,bucket,rect,color,accent,layer:part.layers.mask});
   part.layers.disableAll();
  }
  model.traverse(part=>{
   if(!part.isMesh)return;
   const skin=part===body;
   const material=skin?atlas.material:part===shadow?shadow.material:eyes.includes(part)?gloss:surface;
   register(part,part.geometry,material,casters.has(part),skin?atlas.rects.get(part.material.map):null);
  });
  for(const {part,geometry} of headwear.parts)register(part,geometry,hats,true,null,new THREE.Color(d.look.color),new THREE.Color(d.look.accent));
 }
 const sets=[];
 for(const materials of geometryBuckets.values())for(const bucket of materials.values()){
  bucket.lit=instanceSet(group,bucket.geometry,bucket.material,bucket.capacity,false,bucket.skin,bucket.hat);
  sets.push(bucket.lit);
  if(bucket.casters){
   bucket.casting=instanceSet(group,bucket.geometry,bucket.material,bucket.capacity,true,bucket.skin,bucket.hat);
   sets.push(bucket.casting);
  }
 }
 const frustum=new THREE.Frustum(),sphere=new THREE.Sphere(),projection=new THREE.Matrix4();
 const relative=new THREE.Matrix4(),inverseParent=new THREE.Matrix4();
 let focus=null,portrait=null;
 function setFocus(model){
  const desired=model?.userData.silhouetteMaterial?null:model??null;
  if(desired===focus)return;
  if(portrait){portrait.userData.pivot.removeFromParent();disposeBean(portrait);portrait=null;}
  focus=desired;
  if(!focus)return;
  portrait=createBean(focus.userData.look,true);
  focus.userData.pivot.add(portrait.userData.pivot);
 }
 function posePortrait(){
  const from=focus.userData,to=portrait.userData;
  for(let i=0;i<2;i++){
   to.arms[i].quaternion.copy(from.arms[i].quaternion);
   to.legs[i].quaternion.copy(from.legs[i].quaternion);
   to.eyes[i].quaternion.copy(from.eyes[i].quaternion);
   to.eyes[i].scale.copy(from.eyes[i].scale);
  }
  to.accessory.quaternion.copy(from.accessory.quaternion);
  if(to.propeller)to.propeller.quaternion.copy(from.propeller.quaternion);
  for(const mesh of to.shadowCasters)mesh.castShadow=from.body.castShadow;
 }
 function sync(camera,followedModel=null){
  setFocus(followedModel);
  if(portrait)posePortrait();
  group.updateWorldMatrix(true,false);
  inverseParent.copy(group.matrixWorld).invert();
  camera.updateWorldMatrix(true,false);
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),camera.coordinateSystem);
  for(const {mesh} of sets)mesh.count=0;
  for(const {model,parts} of actors){
   if(!model.visible)continue;
   model.updateWorldMatrix(false,false);
   sphere.center.set(0,1.2,0).applyMatrix4(model.matrixWorld);
   // Leave a margin around the view for a nearby bean's cast shadow.
   sphere.radius=4*model.matrixWorld.getMaxScaleOnAxis();
   if(!frustum.intersectsSphere(sphere))continue;
   model.updateWorldMatrix(false,true);
   for(const {part,bucket,rect,color,accent} of parts){
    if(!part.visible||(model===focus&&part!==model.userData.shadow))continue;
    const {mesh,rects,accents}=part.castShadow&&bucket.casting?bucket.casting:bucket.lit;
    const i=mesh.count++;
    mesh.setMatrixAt(i,relative.multiplyMatrices(inverseParent,part.matrixWorld));
    if(mesh.instanceColor)mesh.setColorAt(i,color);
    if(rects)rects.setXYZW(i,rect[0],rect[1],rect[2],rect[3]);
    if(accents)accents.setXYZ(i,accent.r,accent.g,accent.b);
   }
  }
  for(const {mesh,rects,accents} of sets){
   mesh.visible=mesh.count>0;
   if(!mesh.visible)continue;
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   if(rects)rects.needsUpdate=true;
   if(accents)accents.needsUpdate=true;
  }
 }
 function dispose(){
  setFocus(null);
  for(const {model,parts,restore,originalCasters} of actors){
   for(const {part,layer} of parts)part.layers.mask=layer;
   for(const [socket,child] of restore)socket.add(child);
   model.userData.shadowCasters=originalCasters;
  }
  for(const {mesh,rects,accents} of sets){group.remove(mesh);mesh.dispose();if(rects||accents)mesh.geometry.dispose();}
  atlas.material.map.dispose();atlas.material.dispose();surface.dispose();gloss.dispose();hats.dispose();
 }
 return {sync,dispose};
}
