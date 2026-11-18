import * as THREE from './vendor/three.module.js';

// A closed gold shell, with five scooped points and jewels cut into the belt.
export function createCrownTrophy(){
  const segments=100,points=[],colors=[],indices=[];
  const tint=new THREE.Color();
  function vertex(x,y,z,color){
    points.push(x,y,z);
    tint.set(color);colors.push(tint.r,tint.g,tint.b);
    return points.length/3-1;
  }
  let rings;
  for(let i=0;i<segments;i++){
    const angle=i*2*Math.PI/segments,sin=Math.sin(angle),cos=Math.cos(angle);
    const lobe=((1+Math.cos(angle*5))/2)**2.2;
    const crest=.52+1.03*lobe,rimRadius=1.095+.16*lobe;
    // The dished underside has a gold star stamped into its raised medallion.
    const starRadius=.36+.32*((1+Math.cos(angle*5))/2)**1.65;
    const profile=[
      [.008,-.265,'#ffe092'],[starRadius*.91,-.265,'#ffd66a'],[starRadius,-.234,'#e2a52e'],
      [starRadius+.035,-.215,'#995628'],[.84,-.215,'#bf7d30'],[.91,-.25,'#ffe28b'],
      [1.015,-.26,'#e9a434'],[1.073,-.22,'#ffce64'],[1.09,-.155,'#ffe891'],
      [1.072,-.105,'#f0ac42'],[1.025,-.075,'#b66c26'],[1.038,.08,'#efad3f'],
      [1.06,.23,'#ffce5a'],[1.086,.255,'#ffe590'],[1.085,.30,'#ffda6c'],
      [1.054,.32,'#edab37'],[rimRadius-.038,crest-.105,'#ffd24e'],
      [rimRadius,crest-.045,'#ffdf65'],[rimRadius-.01,crest,'#fff09b'],
      [rimRadius-.068,crest+.018,'#ffe786'],[rimRadius-.12,crest-.032,'#e8a238'],
      [.93,.24,'#c77c26'],[.89,-.005,'#b46825'],[.75,-.075,'#cc8e33'],
      [.008,-.075,'#f7b745']
    ];
    rings=profile.length;
    for(const [r,y,color] of profile)vertex(sin*r,y,cos*r,color);
  }
  const bottom=vertex(0,-.265,0,'#ffe092'),inside=vertex(0,-.075,0,'#f7b745');
  for(let i=0;i<segments;i++){
    const row=i*rings,next=((i+1)%segments)*rings;
    for(let j=0;j<rings-1;j++){
      indices.push(row+j,next+j,row+j+1,next+j,next+j+1,row+j+1);
    }
    indices.push(bottom,next,row,inside,row+rings-1,next+rings-1);
  }

  // Five faceted cabochons sit in broad gold bezels. All share the shell's draw.
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5,sin=Math.sin(a),cos=Math.cos(a);
    const jewelPoint=(p,scale,r)=>[
      sin*r+cos*Math.cos(p)*.165*scale,
      .092+Math.sin(p)*.137*scale,
      cos*r-sin*Math.cos(p)*.165*scale
    ];
    const garnet=i%2===0;
    const facets=garnet?['#ff669d','#ff9ab1','#f24283','#bc396c']:['#59dbd2','#a8f7e3','#30babc','#218f9d'];
    for(let j=0;j<8;j++){
      const p=j*Math.PI/4,q=(j+1)*Math.PI/4;
      for(const [wide,narrow,from,to,color] of [
        [1.22,1.13,1.027,1.077,'#d38b2e'],[1.13,.88,1.077,1.09,'#ffe7a3'],
        [.88,.52,1.09,1.14,facets[Math.floor(j/2)]]
      ]){
        const outer=vertex(...jewelPoint(p,wide,from),color);
        vertex(...jewelPoint(q,wide,from),color);vertex(...jewelPoint(q,narrow,to),color);vertex(...jewelPoint(p,narrow,to),color);
        indices.push(outer,outer+1,outer+2,outer,outer+2,outer+3);
      }
      const table=vertex(sin*1.14,.092,cos*1.14,facets[0]);
      vertex(...jewelPoint(p,.52,1.14),facets[0]);vertex(...jewelPoint(q,.52,1.14),facets[0]);
      indices.push(table,table+1,table+2);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=new THREE.MeshPhongMaterial({vertexColors:true,specular:'#ffe4a1',shininess:56});
  const crown=new THREE.Mesh(geometry,material);
  crown.name='crown';
  crown.userData.ownedMaterial=true;
  return crown;
}
