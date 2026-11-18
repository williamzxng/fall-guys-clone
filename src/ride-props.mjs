import * as THREE from './vendor/three.module.js';
import {WHEEL, SEESAW} from './ride-rules.mjs';

function printedMat(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 768;
  const ink = canvas.getContext('2d');
  ink.scale(768, 768);
  draw(ink);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({map, roughness: .52});
}

function wheelPrint(ink) {
  ink.translate(.5,.5);
  for (let i = 0; i < 12; i++) {
    ink.rotate(Math.PI / 6);
    ink.fillStyle = i % 2 ? '#ff559c' : '#fff0cd';
    ink.beginPath();
    ink.moveTo(0,0);
    ink.quadraticCurveTo(.28,-.09,.51,0);
    ink.arc(0,0,.51,0,Math.PI/6);
    ink.quadraticCurveTo(.288,.062,0,0);
    ink.fill();
  }
  ink.strokeStyle = '#fff5df';
  ink.lineWidth = .014;
  ink.beginPath();
  ink.arc(0,0,.476,0,Math.PI*2);
  ink.stroke();
  ink.fillStyle = '#ffce3b';
  ink.beginPath();
  ink.arc(0,0,.107,0,Math.PI*2);
  ink.fill();
  ink.stroke();
}

function seesawPrint(ink) {
  for (const [side,color] of [[0,'#22c2ce'],[1,'#a270ec']]) {
    const x = side * .5;
    ink.fillStyle = color;
    ink.fillRect(x,0,.5,1);
    ink.save();
    ink.translate(side ? .75 : .25,.5);
    ink.scale(side ? 1 : -1,1);
    ink.fillStyle = '#fff4c8';
    for (const offset of [-.06,.04]) {
      ink.beginPath();
      ink.moveTo(offset-.03,-.11);
      ink.lineTo(offset+.025,-.11);
      ink.lineTo(offset+.075,0);
      ink.lineTo(offset+.025,.11);
      ink.lineTo(offset-.03,.11);
      ink.lineTo(offset+.015,0);
      ink.fill();
    }
    ink.restore();
  }
  ink.fillStyle = '#fff2b3';
  ink.fillRect(.492,0,.016,1);
  ink.strokeStyle = 'rgba(255,255,255,.65)';
  ink.lineWidth = .005;
  ink.setLineDash([.017,.012]);
  ink.strokeRect(.018,.032,.964,.936);
}

export function buildRaceRides({world,mesh,cylinder,box}, match) {
  const wheel = new THREE.Group();
  wheel.position.set(WHEEL.x,WHEEL.y,WHEEL.z);
  world.add(wheel);
  const deck = match.groundAt(WHEEL.x,WHEEL.z).y;
  const postHeight = WHEEL.y - WHEEL.thickness - deck;
  cylinder('#783d98',WHEEL.x,deck+postHeight/2,WHEEL.z,WHEEL.radius*.68,postHeight+.06);
  cylinder('#ee458e',0,-WHEEL.thickness/2,0,WHEEL.radius,WHEEL.thickness,wheel);
  const face = mesh(new THREE.CircleGeometry(WHEEL.radius-.15,80),printedMat(wheelPrint),0,.006,0,1,1,1,wheel);
  face.rotation.x = -Math.PI/2;
  face.userData.ownedMaterial = true;
  face.castShadow = false;

  const board = new THREE.Group();
  board.position.set(SEESAW.x,SEESAW.y,SEESAW.z);
  world.add(board);
  const baseY = match.groundAt(SEESAW.x,SEESAW.z).y;
  const axleY = SEESAW.y - SEESAW.thickness;
  box('#f6a839',SEESAW.x,(baseY+axleY)/2,SEESAW.z,1.25,axleY-baseY,SEESAW.halfDepth*2+.3);
  const axle = cylinder('#ffe39b',SEESAW.x,axleY,SEESAW.z,.36,SEESAW.halfDepth*2+.55);
  axle.rotation.x = Math.PI/2;
  box('#6260ae',0,-SEESAW.thickness/2,0,SEESAW.halfWidth*2,SEESAW.thickness,SEESAW.halfDepth*2,board);
  const mat = mesh(new THREE.PlaneGeometry(SEESAW.halfWidth*2-.23,SEESAW.halfDepth*2-.23),printedMat(seesawPrint),0,.006,0,1,1,1,board);
  mat.rotation.x = -Math.PI/2;
  mat.userData.ownedMaterial = true;
  mat.castShadow = false;
  return function update() {
    wheel.rotation.y = match.rides.wheelAngle;
    board.rotation.z = match.rides.tilt;
  };
}
