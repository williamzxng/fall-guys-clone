import { mkdir, cp, copyFile, readFile, writeFile } from 'node:fs/promises';
await mkdir('dist/vendor', {recursive: true});
await cp('src', 'dist', {recursive: true});
for (const name of ['three.module.js', 'three.core.js']) await copyFile(`node_modules/three/build/${name}`, `dist/vendor/${name}`);
await copyFile('node_modules/three/LICENSE', 'dist/vendor/THREE-LICENSE.txt');
await writeFile('dist/vendor/RoundedBoxGeometry.js',(await readFile('node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js','utf8')).replace("from 'three'","from './three.module.js'"));
console.log('Built Bean Bash → dist');
