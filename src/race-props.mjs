import * as THREE from './vendor/three.module.js';
import {DOOR_ROWS,STACK_ZONE,BLOCK_SIZE,BLOCK_HEIGHT,BUILD_LANES,pushCandidate,BLOCK_DOCK} from './race-toys.mjs';
import {smoothstep} from './motion.mjs';
export function buildRaceProps(c,match){
 const {world,box,cylinder,sphere,mesh,material,makeText,geometries}=c,panels=[],blocks=[];
 function fabric(color,accent,kind){const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,512,512);ctx.strokeStyle=accent;ctx.lineWidth=35;for(let y=-200;y<750;y+=112){ctx.beginPath();if(kind==='door'){ctx.moveTo(0,y);ctx.lineTo(256,y+135);ctx.lineTo(512,y);}else{ctx.moveTo(0,y);ctx.lineTo(512,y);}ctx.stroke();}ctx.strokeStyle='#ffffff8a';ctx.lineWidth=3;ctx.setLineDash([8,8]);ctx.strokeRect(17,17,478,478);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;const m=material(color).clone();m.color.set('#ffffff');m.map=map;return m;}
 for(const [row,z] of DOOR_ROWS.entries()){const y=match.groundAt(0,z).y;for(const x of [-15,-9,-3,3,9,15]){cylinder('#8be4d0',x,y+1.9,z,.2,3.8);sphere('#c7ffe7',x,y+3.83,z,.26,.24,.26);}box('#a36bdc',0,y+3.65,z,30,.35,.65);
  for(const d of match.doors.filter(d=>d.row===row)){const g=new THREE.Group();g.position.set(d.x,d.y,d.z);world.add(g);const m=box(fabric(row?'#9765d8':'#f26da6',row?'#e2c9ff':'#ffdbed','door'),0,d.height/2,0,d.width,d.height,.46,g);m.userData.ownedMaterial=true;m.castShadow=true;m.material.transparent=true;
   const badge=mesh(new THREE.PlaneGeometry(.9,.9),makeText('×','#fff6dc','#dc447c',256,256),0,2,-.26,1,1,1,g);badge.rotation.y=Math.PI;badge.visible=false;
   for(const x of [-1,1]){sphere('#ffeec6',d.x+x,d.y+4.04,z,.28,.28,.28);sphere('#765494',d.x+x,d.y+4.04,z-.245,.13,.13,.07);}
   panels.push({d,g,m,badge});
  }
 }
 const base=match.groundAt(0,STACK_ZONE.front).y,depth=STACK_ZONE.back-STACK_ZONE.front,wallCenter=(STACK_ZONE.front+STACK_ZONE.back)/2;
 const plinth=box('#ab8be5',0,base+STACK_ZONE.height/2,(STACK_ZONE.front+STACK_ZONE.back)/2,STACK_ZONE.halfWidth*2,STACK_ZONE.height,depth);plinth.castShadow=true;
 // One continuous top surface. A second coplanar lid caused the striped flicker.
 for(const x of BUILD_LANES){const arrow=mesh(new THREE.PlaneGeometry(1.2,1.2),makeText('↑','#fff9d7',null,512,512),x,base+STACK_ZONE.height+.025,wallCenter);arrow.rotation.x=-Math.PI/2;
  const badge=mesh(new THREE.PlaneGeometry(1.6,1.6),makeText('↑','#fff9d7',null,512,512),x,base+2.8,STACK_ZONE.front-.035);badge.rotation.y=Math.PI;
  box('#d5b5f6',x,base+STACK_ZONE.height-.2,STACK_ZONE.front-.03,3.4,.4,.3);
 }
 for(const x of [-16.1,16.1]){const top=base+STACK_ZONE.height;cylinder('#ffd979',x,top+.32,wallCenter,.38,.7);sphere('#fff1b7',x,top+.68,wallCenter,.42,.32,.42);}
 for(const p of match.blocks){
  const g=new THREE.Group();world.add(g);const colors=['#ffd563','#7bdcc8','#ff98bb','#81bfee'];
  const m=box(fabric(colors[p.id],'#ffffff44','block'),0,BLOCK_HEIGHT/2,0,BLOCK_SIZE,BLOCK_HEIGHT,BLOCK_SIZE,g);m.userData.ownedMaterial=true;m.castShadow=true;
  // Broad padded push panels and chunky feet make their weight and purpose legible.
  box('#fff2cf',0,.9,-BLOCK_SIZE/2-.035,2.7,.95,.15,g);
  for(const x of [-1,0,1]){const grip=box(colors[p.id],x*.65,.9,-BLOCK_SIZE/2-.13,.18,.6,.13,g);}
  for(const x of [-1.35,1.35])for(const z of [-1.35,1.35])box('#67708b',x,.1,z,.45,.2,.5,g);
  const up=mesh(new THREE.PlaneGeometry(1.4,1.4),makeText('↑','#fff9df',null,512,512),0,BLOCK_HEIGHT+.028,0,1,1,1,g);up.rotation.x=-Math.PI/2;
  // Shallow guide strips sit outside the block collision face, with a clear docking socket.
  for(const side of [-1,1])box('#fff3da',p.x+side*2.25,base+.035,(p.home.z+BLOCK_DOCK)/2,.12,.06,10.3);
  box(colors[p.id],p.x,base+.04,BLOCK_DOCK,3.8,.06,3.8);
  const lamp=sphere('#fff5d9',p.x,base+3.1,STACK_ZONE.front-.13,.22,.22,.12);
  blocks.push({p,g,m,lamp});g.position.set(p.x,p.y,p.z);
 }
 return {moving:[plinth,...panels.flatMap(p=>[p.g,p.m,p.badge]),...blocks.flatMap(b=>[b.g,b.m,b.lamp])],update(time,dt){for(const {d,g,m,badge} of panels){if(d.broken){const age=time-d.brokenAt;g.visible=age<1.5;g.rotation.x=smoothstep(age/.35)*1.3;g.position.y=d.y-Math.max(0,age-.25)**2*3;m.material.opacity=1-smoothstep((age-.5)/.8);badge.visible=false;}else{g.rotation.z=0;badge.visible=d.revealed;}}
  const player=match.player,near=pushCandidate(match,player);
  for(const {p,g,m,lamp} of blocks){
   // Position exactly on the physical top; lagging the whole block caused foot clipping.
   g.position.set(p.x,p.y,p.z);const squash=Math.sin(p.settled*18)*p.settled*.035;
   m.scale.set(1+squash*.25,1-squash,1+squash*.25);m.position.y=BLOCK_HEIGHT/2*(1-squash);
   m.material.emissive.set('#fff6c6');m.material.emissiveIntensity=near?.id===p.id&&!p.docked?.08:0;
   lamp.material=material(p.docked?'#92efb6':'#fff5d9');lamp.scale.setScalar(p.docked?1.15:1);
  }
 }};
}
