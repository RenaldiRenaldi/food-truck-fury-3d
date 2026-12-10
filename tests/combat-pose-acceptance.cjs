// Symptom checks against measured world-space joints, including known-bad control.
const fs=require('fs'),assert=require('assert');
const assess=rows=>rows.flatMap(r=>r.clips.flatMap(c=>{
 const faults=[];if(['punch','cross','launch'].includes(c.name)&&c.samples.some(s=>s.lean>30))faults.push(`${r.fighter}/${c.name}: torso exceeds 30 degrees`);
 if(['punch','cross'].includes(c.name)){
  const side=c.name==='punch'?0:1,phase=c.name==='punch'?.42:.5,s=c.samples[Math.round(phase*30)];
  if(s.elbows[side]<150)faults.push(`${r.fighter}/${c.name}: contact arm below 150 degrees`);
  if(c.samples.at(-1).handBelowHead.some(d=>d>.16))faults.push(`${r.fighter}/${c.name}: does not return to guard`);
 }
 if(c.name==='dash'){
  const idle=r.clips.find(c=>c.name==='idle'),floor=Math.min(...idle.samples.map(s=>s.hip[1]))-.08;
  if(c.samples.some(s=>s.hip[1]<floor))faults.push(`${r.fighter}/dash: deep squat`);
 }return faults;
}));
const baseline=JSON.parse(fs.readFileSync('shots/sign-fix/baseline/combat-poses.json')),final=JSON.parse(fs.readFileSync('shots/sign-fix/movement/combat-poses.json'));
const knownBad=assess(baseline),faults=assess(final);assert(knownBad.length>0,'instrument must reject baseline');assert.equal(final.length,6);assert.deepEqual(faults,[]);
fs.writeFileSync('shots/sign-fix/movement/acceptance.json',JSON.stringify({knownBadRejected:knownBad,rigs:final.length,clipSamples:final.reduce((n,r)=>n+r.clips.reduce((n,c)=>n+c.samples.length,0),0),faults},null,2));console.log('POSE PASS',final.length,'rigs; baseline rejected',knownBad.length,'faults; final faults',faults.length);
