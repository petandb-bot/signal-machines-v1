import {describe,it,expect} from 'vitest';
import {createModule} from '../src/graph/PatchGraph';
import {compilePatch} from '../src/audio/PatchCompiler';
import type {DSPModule} from '../src/audio/DSPModule';
import type {ModuleType} from '../src/graph/types';
import {Nerve} from '../src/audio/modules/Nerve';
import {NerveOptimized} from '../src/audio/modules/NerveOptimized';
import {Tide} from '../src/audio/modules/Tide';
import {TideOptimized} from '../src/audio/modules/TideOptimized';
import {Feral} from '../src/audio/modules/Feral';
import {FeralOptimized} from '../src/audio/modules/FeralOptimized';
import {Level} from '../src/audio/modules/Level';
import {LevelOptimized} from '../src/audio/modules/LevelOptimized';
import {Jump} from '../src/audio/modules/Jump';
import {JumpOptimized} from '../src/audio/modules/JumpOptimized';

type Ctor=new (...args:ConstructorParameters<typeof DSPModule>)=>DSPModule;
const cases:Array<[ModuleType,Ctor,Ctor]>=[['NERVE',Nerve,NerveOptimized],['TIDE',Tide,TideOptimized],['FERAL',Feral,FeralOptimized],['LEVEL',Level,LevelOptimized],['JUMP',Jump,JumpOptimized]];
describe('invisible optimization — frozen reference equivalence',()=>{
  for(const [type,Original,Optimized] of cases)for(const rate of [44100,48000,96000])it(type+' at '+rate+' Hz has identical samples, events and display state',()=>{
    const state=createModule(type,0,0,121,'subject'),original=new Original(structuredClone(state),rate,723),candidate=new Optimized(structuredClone(state),rate,723);
    const graph=compilePatch({version:1,layout:2,name:'comparison',bpm:82,master:.7,seed:723,modules:[state],connections:[]},rate);
    expect(graph.modules.get('subject')).toBeInstanceOf(Optimized);
    const total=rate*2;
    for(let i=0;i<total;i++){
      // Fixed sections, continuous CV and parameter edits, resets and isolated/held triggers.
      if(i===rate/2||i===rate){
        const updated=structuredClone(state);Object.keys(updated.params).forEach((key,j)=>updated.params[key]=i===rate?.83: .12+j*.19);
        if(type==='JUMP')updated.mode=i===rate?'SAMPLE':'RANDOM';
        for(const m of [original,candidate])m.update(updated);
      }
      const signal=Math.sin(i*.027)*.39,control=Math.sin(i*.0007)*.9,pulse=i%7919<3?1:0,reset=i%20011===0?1:0;
      for(const m of [original,candidate]){
        m.inputL.fill(0);m.inputR.fill(0);m.inputConnected.fill(1);
        if(type==='NERVE'){m.inputL[0]=Math.abs(control);m.inputL[1]=pulse;m.inputL[2]=reset;}
        else if(type==='TIDE'){m.inputL[0]=control;m.inputL[1]=signal;m.inputL[2]=reset;}
        else if(type==='FERAL'){m.inputL[0]=signal;m.inputR[0]=-signal*.7;m.inputL[1]=control;m.inputL[2]=signal;m.inputL[3]=pulse;}
        else if(type==='LEVEL'){m.inputL[0]=signal;m.inputR[0]=control;}
        else {m.inputL[0]=control;m.inputL[1]=pulse;m.inputL[2]=reset;}
        m.smooth();m.process(i,82);
        if(i%32===0)m.capture();
      }
      if(original.outputL.some((x,j)=>!Object.is(x,candidate.outputL[j])||!Object.is(original.outputR[j],candidate.outputR[j])||!Number.isFinite(x))||
        original.triggerSample!==candidate.triggerSample)throw Error(type+' differs at frame '+i);
      if(i%4096===0)expect(candidate.telemetry()).toEqual(original.telemetry());
    }
    expect(candidate.telemetry()).toEqual(original.telemetry());
  },20000);
});
