import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {DSPGraph} from '../src/audio/DSPGraph';
import {Afterthought,Indifference,Misunderstanding} from '../src/audio/modules/SecretMechanisms';
import {createModule} from '../src/graph/PatchGraph';
import {parsePatch} from '../src/state/PatchStorage';
import {builtinFound} from '../src/samples/FoundData';

const rate=24000;
const makeA=()=>{const m=createModule('AFTERTHOUGHT',0,0,13,'a');m.params.distance=0;return new Afterthought(m,rate,42);};
describe('bounded, seeded secret mechanisms',()=>{
  it('recalls an earlier value rather than the current input, on a one-sample event, reproducibly',()=>{
    const a=makeA(),b=makeA();let seen=0,last=-2;
    for(let i=0;i<rate*3;i++){
      for(const x of [a,b]){x.inputL[0]=i===0?.25:-.5;x.inputL[1]=i===0?1:0;x.process(i);}
      if(a.outputL[1]){expect(a.outputL[0]).toBe(.25);expect(i).toBeGreaterThan(rate*.1);seen++;}
      if(a.outputL.some((v,j)=>v!==b.outputL[j]))throw Error('Seed mismatch');
      if(a.outputL[1]){expect(i-last).toBeGreaterThan(1);last=i;}
    }
    expect(seen).toBeGreaterThan(0);
    a.inputL[2]=1;a.process(rate*3);expect(a.outputL[0]).toBe(0);expect(a.outputL[1]).toBe(0);
  });
  it('habituates to a familiar family but responds to a novel value and recovers after silence',()=>{
    const m=createModule('INDIFFERENCE',0,0,7,'i');m.params={patience:.5,sensitivity:.45};
    const x=new Indifference(m,rate,42);let first=0,last=1;
    for(let n=0;n<16;n++){x.inputL[0]=-.75;x.inputL[1]=1;x.process(n*1200);if(!n)first=x.outputL[1];last=x.outputL[1];x.inputL[1]=0;x.process(n*1200+1);}
    expect(first).toBe(1);expect(last).toBe(0);
    x.inputL[0]=.75;x.inputL[1]=1;x.process(16*1200);expect(x.outputL[1]).toBe(1);
    x.inputL[1]=0;x.process(16*1200+1);
    x.inputL[0]=-.75;x.inputL[1]=1;x.process(rate*180);expect(x.outputL[1]).toBe(1);
  });
  it('learns and recalls a sequence in order at full fidelity; reset clears learned data',()=>{
    const m=createModule('MISUNDERSTANDING',0,0,7,'m');m.params={fidelity:1,distortion:1};const x=new Misunderstanding(m,rate,42);x.inputConnected[2]=1;
    const notes=[0,3/24,7/24,-2/24];
    for(let i=0;i<notes.length;i++){x.inputL[0]=notes[i];x.inputL[1]=1;x.process(i*2);x.inputL[1]=0;x.process(i*2+1);}
    for(let i=0;i<notes.length;i++){x.inputL[2]=1;x.process(10+i*2);expect(x.outputL[0]).toBe(notes[i]);expect(x.outputL[1]).toBe(1);x.inputL[2]=0;x.process(11+i*2);}
    x.inputL[3]=1;x.process(20);expect(x.outputL[0]).toBe(0);expect(x.outputL[1]).toBe(0);
  });
  it('retains bounded deterministic interpretations that depart from the original phrase',()=>{
    const m=createModule('MISUNDERSTANDING',0,0,99,'m');m.params={fidelity:0,distortion:1};
    const a=new Misunderstanding(m,rate,42),b=new Misunderstanding(m,rate,42);let changed=false,events=0;
    for(const x of [a,b]){x.inputConnected[2]=1;for(let i=0;i<8;i++){x.inputL[0]=0;x.inputL[1]=1;x.process(i*2);x.inputL[1]=0;x.process(i*2+1);}}
    for(let i=0;i<160;i++){for(const x of [a,b]){x.inputL[2]=1;x.process(100+i*2);}expect(a.outputL).toEqual(b.outputL);expect(Math.abs(a.outputL[0])).toBeLessThanOrEqual(1);changed||=a.outputL[0]!==0;events+=a.outputL[1];for(const x of [a,b]){x.inputL[2]=0;x.process(101+i*2);}}
    expect(changed).toBe(true);expect(events).toBeGreaterThan(0);expect(events).toBeLessThan(160);
  });
  const index=JSON.parse(readFileSync('presets/research/secret-mechanisms/index.json','utf8')) as Array<{file:string;outputs:number}>;
  it.each(index)('$file parses and produces finite, independent stems',entry=>{
    const patch=parsePatch(readFileSync('presets/research/secret-mechanisms/'+entry.file,'utf8')),g=new DSPGraph(rate);
    if(patch.modules.some(m=>m.type==='CUTS'))g.setFoundAssets([builtinFound('glass')]);
    g.setPatch(patch);const ids=patch.modules.filter(m=>m.type==='OUTPUT').map(m=>m.id);expect(ids).toHaveLength(entry.outputs);g.activateStemTaps(ids);
    const energy=ids.map(()=>0),l=new Float32Array(128),r=new Float32Array(128);
    for(let at=0;at<rate*30;at+=128){g.process(l,r);for(let i=0;i<128;i++){if(!Number.isFinite(l[i])||!Number.isFinite(r[i])||Math.abs(l[i])>.630001||Math.abs(r[i])>.630001)throw Error('Invalid master');}g.getStemTaps().forEach((t,j)=>{for(let i=0;i<128;i++){if(!Number.isFinite(t.left[i])||!Number.isFinite(t.right[i]))throw Error('Invalid stem');energy[j]+=t.left[i]**2+t.right[i]**2;}});}
    expect(g.faults).toBe(0);for(const e of energy)expect(e).toBeGreaterThan(.000001);
  },30000);
});
