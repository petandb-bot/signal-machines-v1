import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createModule} from '../src/graph/PatchGraph';
import {Specimen} from '../src/audio/modules/Specimen';
import {SPECIMEN_MODES,SPECIMEN_FRAMES,SPECIMEN_LENGTHS,specimenBanks,readSpecimenFrame} from '../src/audio/SpecimenTables';
import {DSPGraph} from '../src/audio/DSPGraph';
import {parsePatch} from '../src/state/PatchStorage';
import {builtinFound} from '../src/samples/FoundData';
const rate=48000;
describe('SPECIMEN',()=>{
 it('shares finite, DC-rejected, octave-limited tables; keeps six distinct families',()=>{
  const banks=specimenBanks();expect(specimenBanks()).toBe(banks);expect(banks).toHaveLength(6);
  for(const bank of banks)for(let f=0;f<SPECIMEN_FRAMES;f++)for(let band=0;band<SPECIMEN_LENGTHS.length;band++){
   const n=SPECIMEN_LENGTHS[band],values=Array.from({length:n},(_,i)=>readSpecimenFrame(bank,f,band,i/n));
   expect(values.every(v=>Number.isFinite(v)&&Math.abs(v)<=.921)).toBe(true);
   expect(Math.abs(values.reduce((a,b)=>a+b,0)/n)).toBeLessThan(.00004);
   for(const h of [n/8+1,n/4]){
    let re=0,im=0;for(let i=0;i<n;i++){re+=values[i]*Math.cos(2*Math.PI*h*i/n);im+=values[i]*Math.sin(2*Math.PI*h*i/n);}
    expect(Math.hypot(re,im)/n).toBeLessThan(.00004);
   }
  }
  for(let i=0;i<banks.length;i++)for(let j=i+1;j<banks.length;j++){
    let diff=0;for(let k=0;k<512;k++)diff+=(readSpecimenFrame(banks[i],8,0,k/512)-readSpecimenFrame(banks[j],8,0,k/512))**2;
    expect(diff/512).toBeGreaterThan(.001);
  }
 });
 it.each(SPECIMEN_MODES)('%s produces bounded deterministic audio and TRACE under scanning and reset',mode=>{
  const state=createModule('SPECIMEN',0,0,17,'s');state.mode=mode;
  const a=new Specimen(state,rate,77),b=new Specimen(state,rate,77);let energy=0;
  for(let i=0;i<rate;i++){
   for(const x of [a,b]){x.inputL[0]=Math.sin(i*.0004);x.inputL[1]=Math.sin(i*.00017);x.inputL[2]=i%7013===0?1:0;x.smooth();x.process(i);}
   const v=a.outputL[0];if(!Number.isFinite(v)||Math.abs(v)>.185||Math.abs(a.outputL[1])>.921||v!==b.outputL[0]||a.outputL[1]!==b.outputL[1])throw Error('Nonfinite, unsafe or nondeterministic sample');
   energy+=v*v;
  }expect(energy).toBeGreaterThan(.01);expect(a.telemetry().curve).toHaveLength(96);
 });
 it('crossfades rapid mode edits, supports wide control frequencies and exact scan endpoints',()=>{
  const state=createModule('SPECIMEN',0,0,7,'s');state.params={tune:0,scan:0};state.wide=true;
  const a=new Specimen(state,rate,10);let last=0,maxStep=0;
  for(let i=0;i<rate*2;i++){
   if(i%1000===0)a.update({...state,mode:SPECIMEN_MODES[Math.floor(i/1000)%6]});
   a.smooth();a.process(i);if(i>0)maxStep=Math.max(maxStep,Math.abs(a.outputL[0]-last));last=a.outputL[0];
   expect(a.a).toBe(0);
  }expect(maxStep).toBeLessThan(.01);
  a.update({...state,params:{tune:0,scan:1}});a.parameters[1]=1;a.process(rate*2);expect(a.a).toBe(1);
 });
 const index=JSON.parse(readFileSync('presets/research/specimen/index.json','utf8')) as Array<{file:string;outputs:number}>;
 it.each(index)('$file renders finite independent stems',entry=>{
  const p=parsePatch(readFileSync('presets/research/specimen/'+entry.file,'utf8')),g=new DSPGraph(24000);
  if(p.modules.some(m=>m.type==='CUTS'))g.setFoundAssets([builtinFound('wire')]);
  g.setPatch(p);const ids=p.modules.filter(m=>m.type==='OUTPUT').map(m=>m.id);expect(ids).toHaveLength(entry.outputs);g.activateStemTaps(ids);
  const l=new Float32Array(128),r=new Float32Array(128),energy=ids.map(()=>0);let peak=0;
  for(let at=0;at<24000*30;at+=128){
    g.process(l,r);
    for(let i=0;i<128;i++){const v=Math.max(Math.abs(l[i]),Math.abs(r[i]));if(!Number.isFinite(v)||v>.630001)throw Error('Invalid master');peak=Math.max(peak,v);}
    for(const [j,t] of g.getStemTaps().entries())for(let k=0;k<128;k++){if(!Number.isFinite(t.left[k])||!Number.isFinite(t.right[k]))throw Error('Invalid stem');energy[j]+=t.left[k]**2+t.right[k]**2;}
  }expect(g.faults).toBe(0);expect(peak).toBeLessThan(.6);for(const e of energy)expect(e).toBeGreaterThan(.000001);
 },30000);
});
