export const TOUR_DURATION=8.5;
const paths=[
 [[-22,28,185,0,12,212],[24,35,176,0,19,165],[-22,24,108,0,10,100],[18,22,62,0,8,81],[-15,19,44,0,7,36],[0,8,-23,0,1,-10]],
 [[25,18,-28,0,0,0],[-23,12,-17,0,1,0],[-17,8,20,0,1,0],[0,5,-20,0,1,0]],
 [[28,25,-32,0,6,0],[-27,13,-19,0,4,0],[-22,6,24,0,3,0],[18,23,15,0,9,0]],
];
const catmull=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
export function courseShot(round,progress,finish){
 const frames=paths[round].map(p=>[...p]);if(finish)frames[frames.length-1]=finish;
 const u=Math.max(0,Math.min(1,progress))*(frames.length-1),i=Math.min(frames.length-2,Math.floor(u)),t=u-i;
 return frames[i].map((_,axis)=>catmull(frames[Math.max(0,i-1)][axis],frames[i][axis],frames[i+1][axis],frames[Math.min(frames.length-1,i+2)][axis],t));
}
