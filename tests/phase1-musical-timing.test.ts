import {describe,it,expect} from 'vitest';
import {Phrase} from '../src/audio/modules/Phrase';
import {Harmony} from '../src/audio/modules/Harmony';
import {CHORD_INTERVALS,defaultPhrase,defaultHarmony} from '../src/graph/MusicalData';
import type {ModuleState,ChordQuality} from '../src/graph/types';

const sr=8000,bpm=120;
const phraseState=():ModuleState=>({id:'phrase',type:'PHRASE',x:0,y:0,seed:7,character:'METAL',params:{rate:.5,variation:0},phrase:defaultPhrase()});
const harmonyState=():ModuleState=>({id:'harmony',type:'HARMONY',x:0,y:0,seed:7,character:'METAL',params:{rate:.28,linger:0},harmony:defaultHarmony()});

describe('Phase 1 — PHRASE gate timing',()=>{
  it('uses the nominal period for the first external tick and the measured interval thereafter, including RESET',()=>{
    const state=phraseState();state.phrase!.steps[0].length=.5;state.phrase!.steps[1].length=.25;
    const p=new Phrase(state,sr,1);p.inputConnected[0]=1;
    const at=(sample:number,clock=0,reset=0)=>{p.inputL[0]=clock;p.inputL[2]=reset;p.process(sample,bpm);return p.outputL[2];};
    expect(at(100,1)).toBe(1);expect(p.outputL[1]).toBe(1);
    expect(at(101)).toBe(1);expect(p.outputL[1]).toBe(0);
    expect(at(2099)).toBe(1);expect(at(2100)).toBe(0);
    expect(at(3100,1)).toBe(1);expect(at(3849)).toBe(1);expect(at(3850)).toBe(0);
    expect(at(5000,0,1)).toBe(0);
    expect(at(5200,1)).toBe(1);expect(at(6699)).toBe(1);expect(at(6700)).toBe(0);
  });
  it('preserves internal timing and gives rests no gate or trigger',()=>{
    const state=phraseState();state.phrase!.steps[0].length=.5;state.phrase!.steps[1].rest=true;
    const p=new Phrase(state,sr,1);
    for(let i=0;i<=4000;i++){
      p.process(i,bpm);
      expect(p.outputL[2]).toBe(i<2000?1:0);
      expect(p.outputL[1]).toBe(i===0?1:0);
    }
    expect(p.outputL[3]).toBe(0);
  });
  it('does not create an external trigger while waiting for the first clock',()=>{
    const p=new Phrase(phraseState(),sr,1);p.inputConnected[0]=1;
    for(let i=0;i<200;i++){p.process(i,bpm);expect(p.outputL[1]).toBe(0);expect(p.outputL[2]).toBe(0);}
  });
});

const voiceTargets=(h:Harmony)=>Array.from((h as unknown as {target:Float64Array}).target);
const ordered=(values:number[])=>values.every((v,i)=>Number.isFinite(v)&&v>=-24&&v<=24&&(i===0||v>values[i-1]));
const legacy=(root:number,quality:ChordQuality,previous?:number[])=>{
  const target:number[]=[];
  for(const [i,interval] of CHORD_INTERVALS[quality].entries()){
    const raw=root+interval;let best=Math.min(24,Math.max(-24,raw)),cost=Infinity;
    for(let oct=-2;oct<=2;oct++){
      const candidate=raw+oct*12;
      if(candidate< -24||candidate>24||(i&&candidate<=target[i-1]))continue;
      const distance=Math.abs(candidate-(previous?.[i]??raw))+Math.abs(candidate-raw)*.07;
      if(distance<cost){cost=distance;best=candidate;}
    }
    target.push(best);
  }
  return target;
};
describe('Phase 1 — HARMONY voice allocation',()=>{
  it('revoices the crossing sus4 → sus2 case and settles to the ordered chord',()=>{
    const state=harmonyState();state.harmony!.chords[0]={root:5,quality:'sus4'};state.harmony!.chords[1]={root:-11,quality:'sus2'};
    const h=new Harmony(state,sr,1);h.inputConnected[0]=1;
    h.inputL[0]=1;h.process(0,bpm);expect(voiceTargets(h)).toEqual([5,10,12,17]);
    h.inputL[0]=0;h.process(1,bpm);
    h.inputL[0]=1;h.process(4000,bpm);const target=voiceTargets(h);
    expect(ordered(target)).toBe(true);expect(target.every((v,i)=>(v-(-11+CHORD_INTERVALS.sus2[i]))%12===0)).toBe(true);
    h.inputL[0]=0;for(let i=4001;i<=7000;i++)h.process(i,bpm);
    for(let i=0;i<4;i++){expect(h.outputL[i]*24).toBeCloseTo(target[i],7);expect(h.outputR[i]).toBe(h.outputL[i]);}
  });
  it('preserves valid legacy target choices and keeps every legal two-chord transition ordered',()=>{
    const chords:Array<{root:number;quality:ChordQuality}>=[];
    for(let root=-12;root<=12;root++)for(const quality of Object.keys(CHORD_INTERVALS) as ChordQuality[])chords.push({root,quality});
    for(const first of chords)for(const second of chords){
      const state=harmonyState();state.harmony!.chords[0]=first;state.harmony!.chords[1]=second;
      const h=new Harmony(state,sr,1);h.inputConnected[0]=1;
      h.inputL[0]=1;h.process(0,bpm);const prior=voiceTargets(h);
      const originalFirst=legacy(first.root,first.quality);
      if(!ordered(prior)||prior.some((v,i)=>v!==originalFirst[i]))throw Error('First chord changed: '+JSON.stringify(first));
      h.inputL[0]=0;h.process(1,bpm);h.inputL[0]=1;h.process(4000,bpm);const actual=voiceTargets(h);
      const expected=legacy(second.root,second.quality,prior);
      if(!ordered(actual)||actual.some((v,i)=>(v-second.root-CHORD_INTERVALS[second.quality][i])%12!==0))throw Error('Invalid chord: '+JSON.stringify({first,second,actual}));
      if(ordered(expected)&&actual.some((v,i)=>v!==expected[i]))throw Error('Valid legacy voicing changed: '+JSON.stringify({first,second,expected,actual}));
    }
  },25000);
});
