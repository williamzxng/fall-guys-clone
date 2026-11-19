export const clamp01=v=>Math.max(0,Math.min(1,v));
export const smoothstep=v=>{const t=clamp01(v);return t*t*(3-2*t);};
// One full body roll blends into a damped, planted get-up wobble.
export function tumblePose(remaining,duration,kind='hit',sign=1){
 if(remaining<=0||duration<=0)return {pitch:0,roll:0,lift:0,flail:0};
 const u=clamp01(1-remaining/duration),rolling=clamp01(u/.72),recovery=clamp01((u-.72)/.28);
 if(kind==='bump'){const settle=Math.sin(u*Math.PI);return {pitch:Math.sin(u*Math.PI*2)*.25*sign,roll:settle*.28*sign,lift:0,flail:settle*.45};}
 const turn=2*Math.PI*smoothstep(rolling),wobble=Math.sin(recovery*Math.PI*3)*(1-recovery)*.22;
 return {pitch:sign*turn+(rolling===1?wobble:0),roll:kind==='hit'?Math.sin(turn)*.48*sign+wobble:Math.sin(turn)*.13,lift:-(Math.sin(turn)**2)*.22,flail:1-smoothstep((u-.7)/.3)};
}
// A platform remains full sized until release. Falling debris has no collision.
export function collapsePose(life,seed=0){
 if(!Number.isFinite(life))return {y:0,tiltX:0,tiltZ:0,flash:0,opacity:1,visible:true};
 if(life>0){const warning=1-clamp01(life/1.05),pulse=Math.sin(warning*warning*32);return {y:-.035*smoothstep(warning)+pulse*.015*warning,tiltX:Math.sin(seed+warning*25)*.012*warning,tiltZ:Math.cos(seed+warning*25)*.012*warning,flash:warning*(.45+.55*Math.max(0,pulse)),opacity:1,visible:true};}
 const t=-life;return {y:-.035-t*2-12*t*t,tiltX:Math.sin(seed)*t*.9,tiltZ:Math.cos(seed)*t*.8,flash:0,opacity:1-smoothstep(t/.48),visible:t<.48};
}

// A single color transition gives players time to leave without flashing.
export function hexCollapsePose(life,duration=1.05,seed=0){
 if(life<=0)return {...collapsePose(life,seed),whiten:1};
 const progress=Number.isFinite(life)?clamp01(1-life/duration):0;
 const wobble=Math.sin(progress*Math.PI*3)*Math.sin(progress*Math.PI)**2;
 return {y:-.035*smoothstep(progress),tiltX:.022*wobble*Math.cos(seed),
   tiltZ:.022*wobble*Math.sin(seed),whiten:smoothstep(progress/.8),opacity:1,visible:true};
}
