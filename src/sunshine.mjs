import * as THREE from './vendor/three.module.js';
import {EffectComposer} from './vendor/addons/postprocessing/EffectComposer.js';
import {RenderPass} from './vendor/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from './vendor/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from './vendor/addons/postprocessing/ShaderPass.js';
import {OutputPass} from './vendor/addons/postprocessing/OutputPass.js';
import {FXAAShader} from './vendor/addons/shaders/FXAAShader.js';

export function createSunshine(renderer,scene,camera){
 const size=renderer.getSize(new THREE.Vector2());
 // Canvas antialiasing does not apply to offscreen composer buffers.
 const target=new THREE.WebGLRenderTarget(size.x,size.y,{type:THREE.HalfFloatType,samples:Math.min(4,renderer.capabilities.maxSamples)});
 const composer=new EffectComposer(renderer,target);composer.addPass(new RenderPass(scene,camera));
 const bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.075,.28,1.15);composer.addPass(bloom);
 // Tone map once, then restore restrained display-space chroma instead of
 // letting highlight compression wash out the color adjustment again.
 composer.addPass(new OutputPass());
 const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},saturation:{value:1.14}},vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`uniform sampler2D tDiffuse;uniform float saturation;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float y=dot(c.rgb,vec3(.2126,.7152,.0722));c.rgb=mix(vec3(y),c.rgb,saturation);c.rgb=(c.rgb-.5)*1.025+.5;gl_FragColor=vec4(clamp(c.rgb,0.,1.),c.a);}`});composer.addPass(grade);
 const aa=new ShaderPass(FXAAShader);composer.addPass(aa);
 let highQuality=true;
 function resize(width=innerWidth,height=innerHeight){
  const ratio=renderer.getPixelRatio();
  // Supersampling already covers fine edges on large screens. Limit extra MSAA
  // storage there so a high-density menu does not allocate four huge samples.
  const samples=highQuality?Math.min(width*height*ratio*ratio>4000000?2:4,renderer.capabilities.maxSamples):0;
  for(const buffer of [composer.renderTarget1,composer.renderTarget2])if(buffer.samples!==samples){buffer.samples=samples;buffer.dispose();}
  aa.enabled=!highQuality||samples===0;composer.setPixelRatio(ratio);composer.setSize(width,height);aa.uniforms.resolution.value.set(1/(width*ratio),1/(height*ratio));
 }
 resize();return {render:()=>composer.render(),resize,mode:studio=>{grade.uniforms.saturation.value=studio?1.07:1.17;},quality:high=>{highQuality=high;bloom.enabled=high;resize();}};
}
