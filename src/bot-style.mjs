// Each runner has a stable style; decisions change slowly rather than adding frame noise.
export function botStyle(random){
 return {side:random()<.5?-1:1,spacing:1.15+random()*.65,reaction:.24+random()*.3,
  phase:random()*Math.PI*2,drift:.22+random()*.2,doorOffset:(random()-.5)*2.6,
  pushOffset:(random()-.5)*1.8,tileX:(random()-.5)*.65,tileZ:(random()-.5)*.65,
  pace:.94+random()*.06,patience:random(),startDelay:.04+random()*.35};
}
