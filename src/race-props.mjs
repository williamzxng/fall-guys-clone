import * as THREE from './vendor/three.module.js';
import {DOOR_ROWS,STACK_ZONE,BLOCK_SIZE,BLOCK_HEIGHT} from './race-toys.mjs';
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
 const base=match.groundAt(0,STACK_ZONE.front).y,depth=STACK_ZONE.back-STACK_ZONE.front;
 const plinth=box('#ab8be5',0,base+STACK_ZONE.height/2,(STACK_ZONE.front+STACK_ZONE.back)/2,STACK_ZONE.halfWidth*2,STACK_ZONE.height,depth);plinth.castShadow=true;
 const upper=box('#d9bcff',0,base+STACK_ZONE.height-.1,(STACK_ZONE.front+STACK_ZONE.back)/2,STACK_ZONE.halfWidth*2-.25,.2,depth-.25);
 for(const x of [-6,-2,2,6]){const arrow=mesh(new THREE.PlaneGeometry(1.2,1.2),makeText('↑','#fff9d7',null,256,256),x,base+STACK_ZONE.height+.025,99);arrow.rotation.x=-Math.PI/2;}
 for(const p of match.blocks){const g=new THREE.Group();world.add(g);const colors=['#ffd563','#7bdcc8','#ff98bb','#81bfee'];const m=box(fabric(colors[p.id%4],'#ffffff55','block'),0,BLOCK_HEIGHT/2,0,BLOCK_SIZE,BLOCK_HEIGHT,BLOCK_SIZE,g);m.userData.ownedMaterial=true;m.castShadow=true;
  for(const side of [-1,1]){const h=mesh(geometries.ring,'#fff2d6',0,.65,side*(BLOCK_SIZE/2+.025),.26,.16,.26,g);h.castShadow=true;}
  blocks.push({p,g,m});g.position.set(p.x,p.y,p.z);
 }
 return {update(time,dt){for(const {d,g,m,badge} of panels){if(d.broken){const age=time-d.brokenAt;g.visible=age<1.5;g.rotation.x=smoothstep(age/.35)*1.3;g.position.y=d.y-Math.max(0,age-.25)**2*3;m.material.opacity=1-smoothstep((age-.5)/.8);badge.visible=false;}else{const age=time-d.hitAt;g.rotation.z=Math.sin(age*24)*Math.exp(-age*8)*.09;badge.visible=d.revealed;}}
  for(const {p,g,m} of blocks){g.position.lerp(new THREE.Vector3(p.x,p.y,p.z),1-Math.exp(-dt*25));const squash=Math.sin(p.settled*18)*p.settled*.1;m.scale.set(1+squash*.5,1-squash,1+squash*.5);m.position.y=BLOCK_HEIGHT/2*(1-squash);g.rotation.z=p.heldBy!==null?Math.sin(time*6+p.id)*.025:0;}
 }};
}
