// Small illustrated swatches share one bitmap across every wardrobe refresh.
export function wardrobeIcons(){
  const canvas=document.createElement('canvas'),width=64,height=48,scale=2;
  canvas.width=width*11*scale;
  canvas.height=height*scale;
  const c=canvas.getContext('2d');
  c.scale(scale,scale);
  const indigo=['#a381dc','#6f52a8'],mint=['#93f1dc','#41aeac'];
  const honey=['#ffe798','#edaa39'],rose=['#ffa8d5','#e75a9d'],cream=['#fffbee','#ebd9cf'];
  function shape(outline,[top,bottom]){
    const fill=c.createLinearGradient(16,10,42,38);
    fill.addColorStop(0,top);fill.addColorStop(1,bottom);
    c.fillStyle=fill;c.fill(new Path2D(outline));
  }
  function oval(x,y,rx,ry,colors,angle=0){
    c.save();c.translate(x,y);c.rotate(angle);
    const fill=c.createLinearGradient(0,-ry,0,ry);
    fill.addColorStop(0,colors[0]);fill.addColorStop(1,colors[1]);c.fillStyle=fill;
    c.beginPath();c.ellipse(0,0,rx,ry,0,0,2*Math.PI);c.fill();c.restore();
  }
  function line(outline,color,weight){
    c.lineWidth=weight;c.lineJoin='round';c.lineCap='round';c.strokeStyle=color;c.stroke(new Path2D(outline));
  }
  function cap(color){
    shape('M12 31 Q12 14 23 11 Q39 6 45 21 L48 30 Q34 36 12 31Z',color);
    line('M25 12 Q19 18 19 27','#ffefd280',1.6);
    shape('M13 28 Q31 31 45 25 Q62 28 53 32 Q41 36 21 34 Q14 33 13 28Z',color);
  }
  const tiles=[
    ()=>{c.beginPath();c.ellipse(32,24,12,12,0,0,Math.PI*2);c.strokeStyle='#beaaca';c.lineWidth=3;c.stroke();line('M24 32 L40 16','#beaaca',3);},
    ()=>{cap(honey);oval(27,10,3.4,2.2,rose);},
    ()=>{shape('M13 33 Q13 16 24 11 Q42 2 48 30 L48 33Z',mint);for(const x of [20,27,34,41])line('M'+x+' 29 Q'+(x-2)+' 21 29 12','#5abbb0',1.4);shape('M13 27 Q27 30 47 25 Q51 27 49 33 Q37 39 14 35 Q11 33 13 27Z',indigo);oval(30,9,5.4,4.8,cream);},
    ()=>{shape('M11 16 Q10 11 14 13 L24 21 L28 10 Q31 4 33 10 L38 21 L49 12 Q53 10 51 17 L47 34 Q32 40 16 34Z',honey);line('M16 31 Q30 36 47 30','#fff1a8',3.3);oval(32,28,3,3.5,rose);},
    ()=>{cap(mint);line('M29 13 L29 8','#896398',2);oval(21,6,8.4,2.6,rose,-.23);oval(37,6,8.4,2.6,honey,-.23);oval(29,7,2.7,2.6,cream);},
    ()=>{shape('M15 35 L29 8 Q31 3 33 8 L49 34 Q34 41 15 35Z',rose);line('M22 23 Q32 25 37 19','#ffe7a9',3);line('M17 32 Q32 35 42 28','#ffe7a9',3);oval(31,6,3.8,3.5,cream);},
    ()=>{line('M14 29 C10 0 53 0 50 29','#66457e',5.5);line('M16 22 C21 6 43 7 48 22','#a789d0',2);oval(15,30,6.6,8.2,mint,-.17);oval(49,30,6.6,8.2,mint,.17);},
    ()=>{shape('M19 14 Q28 9 43 13 L47 29 L53 34 Q34 41 12 35 L17 28Z',rose);line('M18 26 Q33 29 45 25','#fff0ba',3);},
    ()=>{shape('M29 20 Q13 6 12 15 Q9 27 14 34 Q19 36 30 27 L35 27 Q50 39 52 31 Q56 17 50 13 Q45 11 35 21Z',rose);shape('M29 23 L24 38 L31 35 L34 38 L37 24Z',rose);oval(32,23,5.5,6.6,honey);},
    ()=>{oval(24,18,5,13,mint,-.22);oval(40,17,5,14,mint,.21);oval(24,16,2,8.7,rose,-.22);oval(40,15,2,9,rose,.21);shape('M15 34 Q15 20 31 19 Q46 18 49 34 Q35 41 15 34Z',mint);line('M15 33 Q28 38 48 33','#fff0d5',3);},
    ()=>{shape('M11 32 Q12 10 27 9 Q47 4 52 26 L51 34 Q48 43 43 34 L41 29 L23 31 L20 38 Q12 41 11 32Z',honey);line('M16 23 Q30 27 48 20','#6e4973',3);oval(25,24,7,6,indigo);oval(40,22,7,6,indigo);oval(25,23,4.8,3.5,mint,-.19);oval(40,21,4.8,3.5,mint,-.19);}
  ];
  for(const draw of tiles){draw();c.translate(width,0);}
  return canvas.toDataURL();
}
