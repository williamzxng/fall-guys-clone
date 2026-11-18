import * as THREE from './vendor/three.module.js';

const prints = new Map();
function print(key, draw) {
  if (prints.has(key)) return prints.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#ffffff';
  ink.fillRect(0, 0, 512, 512);
  draw(ink);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.userData.shared = true;
  prints.set(key, texture);
  return texture;
}

export function honeyPrint(kind) {
  return print('honey-' + kind, ink => {
    ink.translate(256, 256);
    ink.lineJoin = 'round';
    ink.lineCap = 'round';
    ink.lineWidth = 4;
    ink.strokeStyle = '#e1cdc3';
    ink.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      const x = Math.sin(a) * 213, y = Math.cos(a) * 213;
      if (i === 0) ink.moveTo(x, y);
      else ink.lineTo(x, y);
    }
    ink.closePath();
    ink.stroke();
    // Screen-printed emblems stay attached as the foam tilts and drops.
    const icons = {
      spring: 'M-53 32 L0 -19 L53 32 M-53 -10 L0 -61 L53 -10',
      brittle: 'M15 -67 L-27 3 L4 3 L-15 65 L45 -17 L8 -17 Z',
      cushion: 'M-48 5 Q-52 -25 -21 -27 Q0 -68 28 -30 Q64 -27 58 7 Q55 33 29 33 L-26 33 Q-50 33 -48 5 Z'
    };
    if (icons[kind]) {
      ink.strokeStyle = '#806c94';
      ink.lineWidth = 12;
      ink.stroke(new Path2D(icons[kind]));
    }
  });
}

export function setHoneyUVs(geometry) {
  const {position, normal, uv} = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    if (normal.getY(i) > 0.7) uv.setXY(i, 0.5 + position.getX(i) / 2.7, 0.5 - position.getZ(i) / 2.7);
    else uv.setXY(i, 0, 0);
  }
}

export function sectorPrint() {
  return print('speedway', ink => {
    ink.fillStyle = '#e9def2';
    ink.fillRect(0, 12, 512, 10);
    ink.fillRect(0, 480, 512, 10);
    ink.fillStyle = '#eee5f5';
    for (let i = 0; i < 7; i++) ink.fillRect(i * 77, 448, 44, 7);
    ink.fillStyle = '#f0e6f6';
    for (const x of [130, 335]) {
      ink.save();
      ink.translate(x, 280);
      ink.fill(new Path2D('M-32 -31 L0 -31 L39 0 L0 31 L-32 31 L7 0 Z'));
      ink.restore();
    }
  });
}

export function setSectorUVs(geometry, start, end) {
  const {position, normal, uv} = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    let angle = Math.atan2(z, x);
    angle += Math.round(((start + end) / 2 - angle) / (2 * Math.PI)) * 2 * Math.PI;
    if (normal.getY(i) > 0.7) uv.setXY(i, (angle - start) / (end - start), (Math.hypot(x, z) - 3.12) / 10.73);
    else uv.setXY(i, 0, 0);
  }
}

export function drumPrint() {
  return print('podium', ink => {
    ink.fillStyle = '#e0b8ff';
    ink.fillRect(0, 0, 512, 512);
    ink.fillStyle = '#aa73e5';
    for (let x = -64; x < 560; x += 64) {
      ink.beginPath();
      ink.moveTo(x, 0);
      ink.lineTo(x + 32, 0);
      ink.lineTo(x + 64, 512);
      ink.lineTo(x + 32, 512);
      ink.fill();
    }
  });
}
