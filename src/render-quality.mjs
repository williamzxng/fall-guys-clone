export function renderScale(quality,studio,width,height,dpr=1){
 if(quality!=='high')return 1;
 const desired=Math.min(2,Math.max(dpr,studio?1.5:1.25));
 // Supersample the small studio scenes, while retaining native pixels on large screens.
 const budget=Math.sqrt((studio?9000000:6500000)/Math.max(1,width*height));
 return Math.max(1,Math.min(desired,budget));
}
