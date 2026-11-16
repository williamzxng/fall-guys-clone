import * as THREE from './vendor/three.module.js';
import {EffectComposer} from './vendor/addons/postprocessing/EffectComposer.js';
import {RenderPass} from './vendor/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from './vendor/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from './vendor/addons/postprocessing/ShaderPass.js';
import {OutputPass} from './vendor/addons/postprocessing/OutputPass.js';
import {FXAAShader} from './vendor/addons/shaders/FXAAShader.js';

export function createSunshine(renderer,scene,camera){
 const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));
 const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.16,.35,1.05);composer.addPass(bloom);
 const grade=new ShaderPass({uniforms:{tDiffuse:{value:null}},vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`uniform sampler2D tDiffuse;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float y=dot(c.rgb,vec3(.2126,.7152,.0722));c.rgb=mix(vec3(y),c.rgb,1.09);gl_FragColor=vec4(max(c.rgb,vec3(0.0)),c.a);}`});composer.addPass(grade);
 // OutputPass is the sole tone mapping / sRGB conversion. FXAA follows it.
 composer.addPass(new OutputPass());const aa=new ShaderPass(FXAAShader);composer.addPass(aa);
 function resize(width=innerWidth,height=innerHeight){const ratio=renderer.getPixelRatio();composer.setPixelRatio(ratio);composer.setSize(width,height);aa.uniforms.resolution.value.set(1/(width*ratio),1/(height*ratio));}
 resize();return {render:()=>composer.render(),resize,quality:high=>{bloom.enabled=high;resize();}};
}
