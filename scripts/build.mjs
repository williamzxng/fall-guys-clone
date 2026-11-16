import { mkdir, cp, copyFile, readFile, writeFile } from 'node:fs/promises';
import {posix as path} from 'node:path';
await mkdir('dist/vendor', {recursive: true});
await cp('src', 'dist', {recursive: true});
for (const name of ['three.module.js', 'three.core.js']) await copyFile(`node_modules/three/build/${name}`, `dist/vendor/${name}`);
await copyFile('node_modules/three/LICENSE', 'dist/vendor/THREE-LICENSE.txt');
await writeFile('dist/vendor/RoundedBoxGeometry.js',(await readFile('node_modules/three/examples/jsm/geometries/RoundedBoxGeometry.js','utf8')).replace("from 'three'","from './three.module.js'"));
const copied=new Set();
async function copyAddon(file){
 if(copied.has(file))return;copied.add(file);
 let source=await readFile(`node_modules/three/examples/jsm/${file}`,'utf8');
 const imports=[...source.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m=>m[1]);
 for(const spec of imports)if(spec.startsWith('.'))await copyAddon(path.normalize(path.join(path.dirname(file),spec)));
 const core=path.relative(path.join('addons',path.dirname(file)),'three.module.js');
 source=source.replace(/from\s+['"]three['"]/g,`from '${core}'`);
 await mkdir(`dist/vendor/addons/${path.dirname(file)}`,{recursive:true});await writeFile(`dist/vendor/addons/${file}`,source);
}
for(const file of ['postprocessing/EffectComposer.js','postprocessing/RenderPass.js','postprocessing/UnrealBloomPass.js','postprocessing/ShaderPass.js','postprocessing/OutputPass.js','shaders/FXAAShader.js'])await copyAddon(file);
console.log('Built Bean Bash → dist');
