import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {Absence,DistantRelatives} from '../src/audio/modules/SecretTime';
import {createModule} from '../src/graph/PatchGraph';
import {parsePatch} from '../src/state/PatchStorage';
import {DSPGraph} from '../src/audio/DSPGraph';
import {builtinFound} from '../src/samples/FoundData';
const rate=24000;
describe('secret time',()=>{
  it('learns a pulse, reacts to missing events, returns once and does not flood during prolonged silence',()=>{
    const m=createModule('ABSENCE',0,0,17,'a');m.params={expectation:.95,tolerance:.2};
    const a=new Absence(m,rate,77),events:number[]=[],returns:number[]=[];
    const input=new Set([0,12000,24000,36000,48000,72000,84000,96000]);
    for(let i=0;i<rate*9;i++){
      a.inputL[0]=input.has(i)?1:0;a.process(i);
      if(a.outputL[0])events.push(i);if(a.outputL[1])returns.push(i);
    }
    expect(events.filter(n=>n<60000)).toEqual([]);
    expect(events.filter(n=>n>60000&&n<72000)).toHaveLength(1);
    expect(returns).toEqual([72000]);expect(events.filter(n=>n>96000)).toHaveLength(3);
    a.inputL[1]=1;a.process(rate*9);expect(a.outputL.every(n=>n===0)).toBe(true);
  });
  it('does not react before a consistent rhythm, and accepts an event inside its tolerance',()=>{
    const m=createModule('ABSENCE',0,0,19,'a');m.params={expectation:0,tolerance:.8};
    const a=new Absence(m,rate,77);
    for(let i=0;i<rate*4;i++){a.inputL[0]=i===0||i===17000?1:0;a.process(i);if(a.outputL[0])throw Error('Premature expectation');}
  });
  it('produces two reproducible, separated clocks and bounded distance, without double triggers',()=>{
    const m=createModule('DISTANT RELATIVES',0,0,19,'d');m.params={affinity:.72,freedom:.75};
    const a=new DistantRelatives(m,rate,77),b=new DistantRelatives(m,rate,77),counts=[0,0],last=[-100000,-100000];let far=false,nearAgain=false;
    for(let i=0;i<rate*75;i++){
      a.process(i,100);b.process(i,100);
      if(a.outputL.some((v,j)=>v!==b.outputL[j]||!Number.isFinite(v)||v<0||v>1))throw Error('Invalid clock');
      for(let j=0;j<2;j++)if(a.outputL[j]){if(i-last[j]<2)throw Error('Duplicate event');last[j]=i;counts[j]++;}
      if(a.outputL[2]>.2)far=true;
      if(far&&a.outputL[2]<.05)nearAgain=true;
    }
    expect(counts.every(n=>n>80&&n<180)).toBe(true);expect(far).toBe(true);expect(nearAgain).toBe(true);
  },20000);
  const index=JSON.parse(readFileSync('presets/research/secret-time/index.json','utf8')) as Array<{file:string;outputs:number}>;
  it.each(index)('$file renders all independent stems',entry=>{
    const patch=parsePatch(readFileSync('presets/research/secret-time/'+entry.file,'utf8')),g=new DSPGraph(rate);
    if(patch.modules.some(m=>m.type==='CUTS'))g.setFoundAssets([builtinFound('glass')]);
    g.setPatch(patch);const ids=patch.modules.filter(m=>m.type==='OUTPUT').map(m=>m.id);expect(ids).toHaveLength(entry.outputs);g.activateStemTaps(ids);
    const l=new Float32Array(128),r=new Float32Array(128),energy=ids.map(()=>0);
    for(let i=0;i<rate*35;i+=128){
      g.process(l,r);
      if(l.some((v,j)=>!Number.isFinite(v)||!Number.isFinite(r[j])||Math.abs(v)>.630001||Math.abs(r[j])>.630001))throw Error('Invalid master');
      for(const [j,t] of g.getStemTaps().entries())for(let k=0;k<128;k++){if(!Number.isFinite(t.left[k])||!Number.isFinite(t.right[k]))throw Error('Invalid stem');energy[j]+=t.left[k]**2+t.right[k]**2;}
    }
    expect(g.faults).toBe(0);for(const e of energy)expect(e).toBeGreaterThan(.000001);
  },30000);
});
