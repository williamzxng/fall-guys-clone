import * as THREE from './vendor/three.module.js';
import {plushStar} from './soft-shapes.mjs';

export function buildCelebration({world,mesh,cylinder,sphere,geometries}){
 cylinder('#b8690c',0,-.69,0,2.75,.35);cylinder('#ffbe18',0,-.43,0,2.8,.35);cylinder('#ffe16b',0,-.19,0,2.68,.16);
 const rim=mesh(geometries.ring,'#fff0ac',0,-.1,0,2.53,2.53,2.53);rim.rotation.x=Math.PI/2;
 const emblem=mesh(plushStar(.3,.08),'#fff1a0',0,-.4,2.79);emblem.rotation.x=-.08;
 const floor=mesh(new THREE.PlaneGeometry(160,160),new THREE.ShadowMaterial({opacity:.28}),0,-.88,0);floor.rotation.x=-Math.PI/2;floor.userData.ownedMaterial=true;
 const arch=mesh(geometries.ring,'#c97aff',0,2.6,-3,3.3,3.3,3.3);arch.castShadow=false;
 const stars=[];
 for(let i=0;i<5;i++){const side=i%2?1:-1,x=side*(3.3+(i%3)*.65),y=1.5+i*.75,z=-2.3;const star=mesh(plushStar(.33+(i%2)*.12,.15),i%2?'#ff49b4':'#ffe23a',x,y,z);star.rotation.set(.1,side*.3,side*.25);stars.push({mesh:star,y,phase:i*1.7});}
 for(const side of [-1,1]){const g=new THREE.Group();g.position.set(side*5.2,2.4,-4);world.add(g);sphere('#1fd4e7',0,1,0,.66,.85,.66,g);sphere('#ff37ac',side*.55,1.9,-.4,.72,.9,.72,g);sphere('#ffd52c',-side*.4,2.4,-.7,.56,.75,.56,g);for(const [x,y,z]of[[0,1,0],[side*.55,1.9,-.4],[-side*.4,2.4,-.7]]){const ribbon=cylinder('#efd6ff',x,y-1.3,z,.016,1.2,g);ribbon.rotation.z=side*.12;}}
 // Curved paper, batched into two draw calls. Pieces drift and flutter independently.
 const colors=['#ff35a7','#ffd42a','#12d5eb','#ae55ff','#fff5e2'];
 const paper=new THREE.PlaneGeometry(.14,.23,2,5),streamer=new THREE.PlaneGeometry(.075,.7,2,14);
 for(const geo of [paper,streamer]){const p=geo.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getY(i)*12)*.04);geo.computeVertexNormals();}
 const material=new THREE.MeshStandardMaterial({color:'#ffffff',side:THREE.DoubleSide,roughness:.48,metalness:0});
 const groups=[{geo:paper,count:100},{geo:streamer,count:24}],pieces=[],dummy=new THREE.Object3D();
 function reset(p,initial=false){p.age=0;p.life=5+Math.random()*3;p.position.set((Math.random()-.5)*13,initial?Math.random()*9:8+Math.random()*3,-1-Math.random()*6);p.velocity.set((Math.random()-.5)*1.5,-.7-Math.random()*.6,(Math.random()-.5)*.4);p.rotation.set(Math.random()*6,Math.random()*6,Math.random()*6);}
 for(const group of groups){const batch=new THREE.InstancedMesh(group.geo,material,group.count);batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);batch.frustumCulled=false;batch.userData.ownedMaterial=true;world.add(batch);group.batch=batch;
  for(let i=0;i<group.count;i++){batch.setColorAt(i,new THREE.Color(colors[i%colors.length]));const p={batch,index:i,age:0,life:6,phase:Math.random()*6.28,scale:.7+Math.random()*.6,position:new THREE.Vector3(),velocity:new THREE.Vector3(),rotation:new THREE.Euler(),spin:new THREE.Vector3(1+Math.random()*3,.5+Math.random(),Math.random()*2-1)};reset(p,true);pieces.push(p);}
 }
 function update(dt,time){
  for(const star of stars){star.mesh.position.y=star.y+Math.sin(time*1.5+star.phase)*.13;star.mesh.rotation.z=Math.sin(time+star.phase)*.14;}
  for(const p of pieces){p.age+=dt;if(p.position.y<-.8||p.age>p.life)reset(p);p.velocity.y=Math.max(-1.8,p.velocity.y-dt*.45);p.position.addScaledVector(p.velocity,dt);p.position.x+=Math.sin(time*2.4+p.phase)*dt*.55;p.rotation.x+=p.spin.x*dt;p.rotation.y+=p.spin.y*dt;p.rotation.z+=p.spin.z*dt;dummy.position.copy(p.position);dummy.rotation.copy(p.rotation);dummy.scale.setScalar(p.scale*Math.min(1,(p.life-p.age)*2,Math.max(0,p.position.y+.8)*2));dummy.updateMatrix();p.batch.setMatrixAt(p.index,dummy.matrix);}
  for(const g of groups)g.batch.instanceMatrix.needsUpdate=true;
 }
 update(0,0);return {update};
}
