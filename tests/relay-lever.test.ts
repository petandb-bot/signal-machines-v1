import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {Relay,relaySpan,relayFadeSeconds} from '../src/audio/modules/Relay';
import {Lever,leverGain,leverOffset} from '../src/audio/modules/Lever';
import {createModule} from '../src/graph/PatchGraph';
import {parsePatch} from '../src/state/PatchStorage';
import {DSPGraph} from '../src/audio/DSPGraph';
import {MODULE_GROUPS} from '../src/graph/catalog';
import {DEFINITIONS,MODULE_TYPES,MODE_OPTIONS} from '../src/graph/definitions';
import type {ModuleState} from '../src/graph/types';

const sr=1000;
const relay=(mode='LOOP',span=0,fade=0)=>{const s=createModule('RELAY',0,0,1,'relay');s.mode=mode;s.params={span,fade};return new Relay(s,sr,11);};
function pulse(m:Relay,port=0,sample=0){m.inputL[port]=1;m.process(sample);const result=Array.from(m.outputL);m.inputL[port]=0;m.process(sample+1);return result;}

describe('RELAY: counted musical form',()=>{
  it('counts rising edges, advances on the selected count, and outputs Gray-coded scenes',()=>{
    const r=relay('LOOP',1/63);
    expect(relaySpan(0)).toBe(1);expect(relaySpan(1)).toBe(64);
    expect(relayFadeSeconds(0)).toBe(0);expect(relayFadeSeconds(1)).toBe(12);
    r.inputL[0]=1;r.process(0);r.process(1);r.process(2);
    expect(Array.from(r.outputL)).toEqual([0,0,0,0]);
    r.inputL[0]=0;r.process(3);
    expect(pulse(r,0,4)).toEqual([1/3,1,0,1]);
    expect(r.outputL[3]).toBe(0);
    expect(pulse(r,0,6)[3]).toBe(0);expect(pulse(r,0,8)).toEqual([2/3,1,1,1]);
    expect(pulse(r,0,10)[3]).toBe(0);expect(pulse(r,0,12)).toEqual([1,0,1,1]);
    expect(pulse(r,0,14)[3]).toBe(0);expect(pulse(r,0,16)).toEqual([0,0,0,1]);
    expect(r.triggerSample).toBe(16);
  });
  it('supports PINGPONG and ONESHOT without spurious terminal events',()=>{
    const p=relay('PINGPONG'),o=relay('ONESHOT');
    expect(Array.from({length:7},(_,i)=>pulse(p,0,i*2)[0])).toEqual([1/3,2/3,1,2/3,1/3,0,1/3]);
    expect(Array.from({length:5},(_,i)=>pulse(o,0,i*2)[3])).toEqual([1,1,1,0,0]);
    expect(o.outputL[0]).toBe(1);expect(pulse(o,1,10)[3]).toBe(0);
    expect(pulse(o,2,12)).toEqual([0,0,0,0]);expect(pulse(o,0,14)[0]).toBe(1/3);
  });
  it('prioritizes reset and manual advance and never counts held gates twice',()=>{
    const r=relay('LOOP',1);
    r.inputL[0]=r.inputL[1]=1;r.process(0);expect(Array.from(r.outputL)).toEqual([1/3,1,0,1]);
    r.process(1);expect(r.outputL[3]).toBe(0);
    r.inputL.fill(0);r.process(2);
    r.inputL.fill(1);r.process(3);expect(Array.from(r.outputL)).toEqual([0,0,0,0]);
    r.process(4);expect(r.outputL[3]).toBe(0);
    r.inputL.fill(0);r.process(5);expect(pulse(r,1,6)).toEqual([1/3,1,0,1]);
  });
  it('fades linearly, retriggers from the interpolated value, and settles exactly',()=>{
    const r=relay('LOOP',0,.5);
    r.inputL[1]=1;r.process(0);expect(r.outputL[1]).toBeCloseTo(1/3000,12);
    r.inputL[1]=0;for(let i=1;i<1500;i++)r.process(i);expect(r.outputL[1]).toBeCloseTo(.5,10);
    r.inputL[1]=1;r.process(1500);expect(r.outputL[1]).toBeCloseTo(.5+.5/3000,10);
    expect(r.outputL[2]).toBeCloseTo(1/3000,12);r.inputL[1]=0;
    for(let i=1501;i<4500;i++)r.process(i);
    expect(Array.from(r.outputL)).toEqual([2/3,1,1,0]);expect(r.telemetry().bands?.[1]).toBe(0);
  });
});

describe('LEVER: signed arithmetic',()=>{
  const make=(mode:string,gain=.75,offset=.5)=>{const s=createModule('LEVER',0,0,1,'lever');s.mode=mode;s.params={gain,offset};return new Lever(s,sr,11);};
  const val=(m:Lever,a:number,b=0,sample=0)=>{m.inputL[0]=a;m.inputL[1]=b;m.process(sample);return Array.from(m.outputL);};
  it('provides the five arithmetic modes and exact inverse; clamps only the final CV',()=>{
    for(const [mode,expected] of [['SCALE',.7],['SUM',.3],['PRODUCT',-.28],['MIN',-.4],['MAX',.7]] as const){
      const m=make(mode);const [v,inv]=val(m,.7,-.4);expect(v).toBeCloseTo(expected,12);expect(inv).toBe(-v);
    }
    expect(val(make('SUM',.625),.9,.9)[0]).toBeCloseTo(.9,12);
    expect(val(make('SUM',1),1,1)[0]).toBe(1);
    expect(val(make('SCALE',.25,1),.75)[0]).toBe(.25);
    expect(leverGain(0)).toBe(-2);expect(leverGain(1)).toBe(2);
    expect(leverOffset(0)).toBe(-1);expect(leverOffset(1)).toBe(1);
  });
  it('emits one hysteretic rising event, with no startup event or chatter',()=>{
    const m=make('SCALE');
    expect([.8,.1,-.01,.1,-.03,.019,.021,.8,-.01,.05,-.03,.03].map((a,i)=>val(m,a,0,i)[2])).toEqual([0,0,0,0,0,0,1,0,0,0,0,1]);
    expect(m.triggerSample).toBe(11);
    const n=make('SCALE');expect(val(n,-.5)[2]).toBe(0);expect(val(n,.5,0,1)[2]).toBe(1);
    const neutral=make('SCALE');expect(val(neutral,-.01)[2]).toBe(0);expect(val(neutral,.1,0,1)[2]).toBe(0);
  });
});

describe('Phase 2 patch integration',()=>{
  it('registers both modules and each mode in the existing JSON schema',()=>{
    expect(MODULE_TYPES).toContain('RELAY');expect(MODULE_TYPES).toContain('LEVER');
    for(const type of ['RELAY','LEVER'] as const){
      expect(MODULE_GROUPS.flatMap(g=>g.types).filter(t=>t===type)).toHaveLength(1);
      expect(DEFINITIONS[type].parameters).toHaveLength(2);
      for(const mode of MODE_OPTIONS[type]!){
        const m:ModuleState={...createModule(type,0,0,1,type.toLowerCase()),mode};
        const p={version:1,layout:2,name:'control',bpm:80,master:.6,seed:1,modules:[m],connections:[]};
        expect(parsePatch(JSON.stringify(p)).modules[0]).toEqual(m);
      }
    }
  });
  const root='presets/research/relay-lever/';
  const entries=JSON.parse(readFileSync(root+'index.json','utf8')) as Array<{file:string;outputs:number}>;
  it.each(entries)('$file renders finite independent stems and musical control',entry=>{
    const p=parsePatch(readFileSync(root+entry.file,'utf8')),g=new DSPGraph(16000);g.setPatch(p);
    const ids=p.modules.filter(m=>m.type==='OUTPUT').map(m=>m.id);expect(ids).toHaveLength(entry.outputs);
    g.activateStemTaps(ids);
    const l=new Float32Array(128),r=new Float32Array(128),energies=ids.map(()=>0);let peak=0;
    const machine=g.modules.get(p.modules.find(m=>m.type==='RELAY'||m.type==='LEVER')!.id)!;
    const stages=new Set<number>();
    for(let at=0;at<16000*50;at+=128){
      g.process(l,r);stages.add(machine.phase);
      for(let i=0;i<128;i++){const v=Math.max(Math.abs(l[i]),Math.abs(r[i]));if(!Number.isFinite(v)||v>.630001)throw Error('Invalid master');peak=Math.max(peak,v);}
      for(const [j,t] of g.getStemTaps().entries())for(let k=0;k<128;k++){if(!Number.isFinite(t.left[k])||!Number.isFinite(t.right[k]))throw Error('Invalid stem');energies[j]+=t.left[k]**2+t.right[k]**2;}
    }
    expect(g.faults).toBe(0);expect(peak).toBeLessThan(.6);for(const energy of energies)expect(energy).toBeGreaterThan(.000001);
    expect(stages.size).toBe(machine.state.type==='RELAY'?4:2);
    expect(machine.triggerSample).toBeGreaterThan(0);
  },30000);
});
