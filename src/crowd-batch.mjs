import * as THREE from './vendor/three.module.js';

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
 const material=new THREE.MeshStandardMaterial({map:texture,roughness:.43});
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec4 crowdUvRect;\n'+shader.vertexShader.replace('#include <uv_vertex>',
   '#include <uv_vertex>\nvMapUv = crowdUvRect.xy + vMapUv * crowdUvRect.zw;');
 };
 return {material,rects};
}

function instanceSet(group,geometry,material,capacity,cast,skin){
 // The instance rectangles are per draw, so the two body draws need their own
 // attribute binding. All other batches use the original shared geometries.
 let rects=null;
 if(skin){
  geometry=geometry.clone();
  rects=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('crowdUvRect',rects);
 }
 const mesh=new THREE.InstancedMesh(geometry,material,capacity);
 mesh.count=0;mesh.frustumCulled=false;mesh.visible=false;
 mesh.castShadow=cast;mesh.receiveShadow=!material.transparent;
 mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
 if(!skin&&!material.transparent){
  mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
 }
 group.add(mesh);
 return {mesh,rects};
}

// Keep each bot's rig as the authoritative pose. Submit its world-space
// transforms together with all other bots that share the same part geometry.
export function batchCrowd(group,models){
 const bots=[...models].filter(model=>!model.userData.silhouetteMaterial);
 if(!bots.length)return null;
 const atlas=outfitAtlas(bots),surface=new THREE.MeshStandardMaterial({roughness:.44});
 const gloss=new THREE.MeshStandardMaterial({roughness:.22});
 const geometryBuckets=new Map(),actors=[];
 for(const model of bots){
  const actor={model,parts:[]};actors.push(actor);
  const {body,shadow,shadowCasters,eyes}=model.userData,casters=new Set(shadowCasters);
  model.traverse(part=>{
   if(!part.isMesh)return;
   const skin=part===body;
   const material=skin?atlas.material:part===shadow?shadow.material:eyes.includes(part)?gloss:surface;
   let materials=geometryBuckets.get(part.geometry);
   if(!materials){materials=new Map();geometryBuckets.set(part.geometry,materials);}
   let bucket=materials.get(material);
   if(!bucket){bucket={geometry:part.geometry,material,capacity:0,casters:0,skin};materials.set(material,bucket);}
   bucket.capacity++;
   if(casters.has(part))bucket.casters++;
   actor.parts.push({part,bucket,rect:skin?atlas.rects.get(part.material.map):null,layer:part.layers.mask});
   part.layers.disableAll();
  });
 }
 const sets=[];
 for(const materials of geometryBuckets.values())for(const bucket of materials.values()){
  bucket.lit=instanceSet(group,bucket.geometry,bucket.material,bucket.capacity,false,bucket.skin);
  sets.push(bucket.lit);
  if(bucket.casters){
   bucket.casting=instanceSet(group,bucket.geometry,bucket.material,bucket.casters,true,bucket.skin);
   sets.push(bucket.casting);
  }
 }
 const frustum=new THREE.Frustum(),sphere=new THREE.Sphere(),projection=new THREE.Matrix4();
 const relative=new THREE.Matrix4(),inverseParent=new THREE.Matrix4();
 function sync(camera){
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
   for(const {part,bucket,rect} of parts){
    if(!part.visible)continue;
    const {mesh,rects}=part.castShadow&&bucket.casting?bucket.casting:bucket.lit;
    const i=mesh.count++;
    mesh.setMatrixAt(i,relative.multiplyMatrices(inverseParent,part.matrixWorld));
    if(mesh.instanceColor)mesh.setColorAt(i,part.material.color);
    if(rects)rects.setXYZW(i,rect[0],rect[1],rect[2],rect[3]);
   }
  }
  for(const {mesh,rects} of sets){
   mesh.visible=mesh.count>0;
   if(!mesh.visible)continue;
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   if(rects)rects.needsUpdate=true;
  }
 }
 function dispose(){
  for(const {parts} of actors)for(const {part,layer} of parts)part.layers.mask=layer;
  for(const {mesh,rects} of sets){group.remove(mesh);mesh.dispose();if(rects)mesh.geometry.dispose();}
  atlas.material.map.dispose();atlas.material.dispose();surface.dispose();gloss.dispose();
 }
 return {sync,dispose};
}
