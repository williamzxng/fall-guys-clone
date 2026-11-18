import * as THREE from './vendor/three.module.js';
import {CROSSING, SEESAW, SPINNERS, barAngle} from './ride-rules.mjs';

function printedMat(draw) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.scale(canvas.width,canvas.height);
  draw(ctx);
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  return new THREE.MeshStandardMaterial({map,roughness:.52});
}

function discPrint(ctx){
  ctx.fillStyle='#1cacf5';
  ctx.fillRect(0,0,1,1);
  ctx.translate(.5,.5);
  for(let i=0;i<12;i++){
    ctx.rotate(Math.PI/6);
    ctx.fillStyle=i%2?'#25b9fc':'#168ee8';
    ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,.51,0,Math.PI/6);ctx.fill();
    ctx.strokeStyle='#bef6ff';ctx.lineWidth=.022;
    ctx.beginPath();ctx.arc(0,0,.45,.04,.35);ctx.stroke();
    ctx.strokeStyle='#63d8ff';ctx.lineWidth=.009;
    ctx.beginPath();ctx.arc(0,0,.34,.06,.46);ctx.stroke();
  }
}

function boardPrint(ctx){
  ctx.fillStyle='#ffc12a';ctx.fillRect(0,0,.5,1);
  ctx.fillStyle='#ff9871';ctx.fillRect(.5,0,.5,1);
  ctx.fillStyle='#fff6db';ctx.fillRect(.491,0,.018,1);
  for(const x of [.23,.77]){
    for(const y of [.22,.42,.62]){
      ctx.beginPath();ctx.moveTo(x-.065,y);ctx.lineTo(x,y+.1);ctx.lineTo(x+.065,y);
      ctx.lineTo(x+.065,y+.085);ctx.lineTo(x,y+.185);ctx.lineTo(x-.065,y+.085);ctx.closePath();ctx.fill();
    }
  }
  ctx.strokeStyle='#fff4c7';ctx.lineWidth=.008;ctx.setLineDash([.023,.013]);
  ctx.strokeRect(.014,.04,.972,.92);
}

export function buildRaceRides({world,mesh,cylinder,box},match){
  const foundation=-11;
  const topFace=(geometry,ink,x,y,z,parent)=>{
    const face=mesh(geometry,ink,x,y,z,1,1,1,parent);
    face.rotation.x=-Math.PI/2;face.castShadow=false;face.userData.ownedMaterial=true;
  };
  const board=new THREE.Group();
  board.position.set(0,SEESAW.y,SEESAW.z);
  world.add(board);
  const axleY=SEESAW.y-SEESAW.thickness;
  for(const dz of [-SEESAW.halfDepth+.55,SEESAW.halfDepth-.55]){
    cylinder('#eca73c',0,(foundation+axleY)/2,SEESAW.z+dz,.68,axleY-foundation);
  }
  const axle=cylinder('#fcdf97',0,axleY,SEESAW.z,.49,2*SEESAW.halfDepth+1.2);
  axle.rotation.x=Math.PI/2;
  box('#ff8b29',0,-SEESAW.thickness/2,0,2*SEESAW.halfWidth,SEESAW.thickness,2*SEESAW.halfDepth,board);
  topFace(new THREE.PlaneGeometry(2*SEESAW.halfWidth-.35,2*SEESAW.halfDepth-.32),printedMat(boardPrint),0,.008,0,board);

  const discInk=printedMat(discPrint);
  const wheels=SPINNERS.map(disc=>{
    const bearingY=disc.y-disc.thickness-.22;
    cylinder('#688ccc',disc.x,(foundation+bearingY)/2,disc.z,.92,bearingY-foundation);
    cylinder('#4758a6',disc.x,bearingY,disc.z,2,.5);
    const wheel=new THREE.Group(),arm=new THREE.Group();
    wheel.position.set(disc.x,disc.y,disc.z);
    arm.position.set(disc.x,disc.y+disc.barHeight,disc.z);
    world.add(wheel,arm);
    cylinder('#157ccf',0,-disc.thickness/2,0,disc.radius,disc.thickness,wheel);
    topFace(new THREE.CircleGeometry(disc.radius-.15,48),discInk,0,.008,0,wheel);
    const barLength=disc.barReach*2;
    const padded=mesh(new THREE.CapsuleGeometry(disc.barRadius,barLength,4,12),'#fa3985',0,0,0,1,1,1,arm);
    padded.rotation.z=Math.PI/2;
    for(const side of [-1,1]){
      for(const r of [2.65,3.24]){
        const cuff=cylinder('#fff1bb',r*side,0,0,disc.barRadius+.016,.17,arm);
        cuff.rotation.z=Math.PI/2;
      }
    }
    cylinder('#ffa62b',disc.x,disc.y+.46,disc.z,.49,.92);
    cylinder('#ffdd5e',disc.x,disc.y+.94,disc.z,.49,.12);
    for(const z of [CROSSING.takeoff-.68,CROSSING.landing+.75]){
      box('#0ba8ef',disc.x,CROSSING.deckHeight+.022,z,5.3,.045,.34);
    }
    return {disc,wheel,arm};
  });
  return ()=>{
    board.rotation.z=match.rides.tilt;
    for(const {disc,wheel,arm} of wheels){
      wheel.rotation.y=disc.deckSpeed*match.rides.time;
      arm.rotation.y=-barAngle(disc,match.rides.time);
    }
  };
}
