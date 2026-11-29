import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {PrivateCollection} from '../src/audio/modules/PrivateCollection';
import {Afterthought,Indifference,Misunderstanding} from '../src/audio/modules/SecretMechanisms';
import {createModule} from '../src/graph/PatchGraph';
import {parsePatch} from '../src/state/PatchStorage';
import {DSPGraph} from '../src/audio/DSPGraph';
import {builtinFound} from '../src/samples/FoundData';
import type {DSPModule} from '../src/audio/DSPModule';
const rate=24000;
describe('selective memory',()=>{
  it('recalls the old associated value before learning; novel keys stay silent; reset clears all',()=>{
    const state=createModule('PRIVATE COLLECTION',0,0,17,'c');state.params={taste:.8,attachment:.7};
    const a=new PrivateCollection(state,rate,77),b=new PrivateCollection(state,rate,77);
    const strike=(key:number,value:number,at:number)=>{
      for(const x of [a,b]){x.inputConnected[1]=1;x.inputL[0]=key;x.inputL[1]=value;x.inputL[2]=1;x.process(at);}
      expect(a.outputL).toEqual(b.outputL);
      const result=Array.from(a.outputL);
      for(const x of [a,b]){x.inputL[2]=0;x.process(at+1);}
      return result;
    };
    expect(strike(-.8,.4,0)[1]).toBe(0);
    expect(strike(.8,-.6,100)[1]).toBe(0);
    expect(strike(-.8,-.5,200).slice(0,2)).toEqual([.4,1]);
    expect(strike(.8,.1,300).slice(0,2)).toEqual([-.6,1]);
    for(let i=0;i<1000;i++){const v=strike(Math.sin(i),Math.cos(i),400+i*2);expect(v.every(n=>Number.isFinite(n)&&Math.abs(n)<=1)).toBe(true);}
    expect(a.a).toBeLessThanOrEqual(1);
    a.inputL[3]=1;a.process(3000);expect(a.outputL.every(n=>n===0)).toBe(true);
  });
  it('KEEP preserves at least the earliest reserved traces through dense inputs',()=>{
    const state=createModule('AFTERTHOUGHT',0,0,13,'a');state.params={distance:.25,retention:.7};state.mode='KEEP';
    const a=new Afterthought(state,rate,42);const recalled:number[]=[];
    for(let i=0;i<rate*10;i++){
      a.inputL[0]=i===0?-.97:i===120?.95:0;
      a.inputL[1]=i%120===0&&i<rate*2?1:0;a.process(i);
      if(a.outputL[1])recalled.push(a.outputL[0]);
    }
    expect(recalled).toContain(-.97);expect(recalled).toContain(.95);
  });
  it('CADENCE habituates to timing and responds to a changed interval',()=>{
    const m=createModule('INDIFFERENCE',0,0,7,'i');m.params={patience:.5,sensitivity:.45};m.mode='CADENCE';
    const a=new Indifference(m,rate,42);
    const fire=(at:number)=>{a.inputL[1]=1;a.process(at);const v=a.outputL[1];a.inputL[1]=0;a.process(at+1);return v;};
    expect(fire(0)).toBe(1);let last=1;for(let i=1;i<=20;i++)last=fire(i*1200);expect(last).toBe(0);
    expect(fire(26000)).toBe(1);
  });
  it('FIXATION preserves the learned phrase despite subsequent input at full fidelity',()=>{
    const m=createModule('MISUNDERSTANDING',0,0,7,'m');m.params={fidelity:1,distortion:.8};m.mode='FIXATION';
    const a=new Misunderstanding(m,rate,42);a.inputConnected[2]=1;
    const notes=Array.from({length:8},(_,i)=>i/24);
    for(let i=0;i<8;i++){a.inputL[0]=notes[i];a.inputL[1]=1;a.process(i*2);a.inputL[1]=0;a.process(i*2+1);}
    for(let i=0;i<8;i++){
      a.inputL[0]=-.9;a.inputL[1]=a.inputL[2]=1;a.process(100+i*2);
      expect(a.outputL[0]).toBe(notes[i]);expect(a.outputL[1]).toBe(1);
      a.inputL[1]=a.inputL[2]=0;a.process(101+i*2);
    }
    a.inputL[3]=1;a.process(200);expect(a.outputL[0]).toBe(0);
  });
  it('explicit ORIGINAL is sample-identical to the default mode',()=>{
    const classes=[['AFTERTHOUGHT',Afterthought],['INDIFFERENCE',Indifference],['MISUNDERSTANDING',Misunderstanding]] as const;
    for(const [type,C] of classes){
      const m=createModule(type,0,0,7,'m'),a:DSPModule=new C(m,rate,42),b:DSPModule=new C({...m,mode:'ORIGINAL'},rate,42);
      for(let i=0;i<rate*5;i++){
        for(const x of [a,b]){x.inputL[0]=Math.sin(i*.003);x.inputL[1]=i%1700===0?1:0;x.inputL[2]=i%2300===0?1:0;x.process(i,84);}
        if(a.outputL.some((v,j)=>v!==b.outputL[j]))throw Error('Default mode changed');
      }
    }
  });
  const index=JSON.parse(readFileSync('presets/research/selective-memory/index.json','utf8')) as Array<{file:string;outputs:number}>;
  it.each(index)('$file parses and renders finite, nonempty independent stems',entry=>{
    const patch=parsePatch(readFileSync('presets/research/selective-memory/'+entry.file,'utf8')),g=new DSPGraph(rate);
    if(patch.modules.some(m=>m.type==='CUTS'))g.setFoundAssets([builtinFound('glass')]);
    g.setPatch(patch);const ids=patch.modules.filter(m=>m.type==='OUTPUT').map(m=>m.id);expect(ids).toHaveLength(entry.outputs);g.activateStemTaps(ids);
    const l=new Float32Array(128),r=new Float32Array(128),energy=ids.map(()=>0);
    for(let i=0;i<rate*40;i+=128){
      g.process(l,r);
      if(l.some((v,j)=>!Number.isFinite(v)||!Number.isFinite(r[j])||Math.abs(v)>.630001||Math.abs(r[j])>.630001))throw Error('Invalid master');
      for(const [j,t] of g.getStemTaps().entries())for(let k=0;k<128;k++){if(!Number.isFinite(t.left[k])||!Number.isFinite(t.right[k]))throw Error('Invalid stem');energy[j]+=t.left[k]**2+t.right[k]**2;}
    }
    expect(g.faults).toBe(0);for(const e of energy)expect(e).toBeGreaterThan(.000001);
  },30000);
});
