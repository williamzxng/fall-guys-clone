export const clamp01=v=>Math.max(0,Math.min(1,v));
export const smoothstep=v=>{const t=clamp01(v);return t*t*(3-2*t);};
// A platform remains full sized until release. Falling debris has no collision.
export function collapsePose(life,seed=0){
 if(!Number.isFinite(life))return {y:0,tiltX:0,tiltZ:0,flash:0,opacity:1,visible:true};
 if(life>0){const warning=1-clamp01(life/1.05),pulse=Math.sin(warning*warning*32);return {y:-.035*smoothstep(warning)+pulse*.015*warning,tiltX:Math.sin(seed+warning*25)*.012*warning,tiltZ:Math.cos(seed+warning*25)*.012*warning,flash:warning*(.45+.55*Math.max(0,pulse)),opacity:1,visible:true};}
 const t=-life;return {y:-.035-t*1.2-7.5*t*t,tiltX:Math.sin(seed)*t*.9,tiltZ:Math.cos(seed)*t*.8,flash:0,opacity:1-smoothstep((t-.5)/.65),visible:t<1.15};
}
