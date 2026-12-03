import {describe,it} from 'vitest';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Address,addressSeconds} from '../src/audio/modules/Address';
import {createModule} from '../src/graph/PatchGraph';
import {parsePatch} from '../src/state/PatchStorage';
import {compilePatch} from '../src/audio/PatchCompiler';
import {DSPGraph} from '../src/audio/DSPGraph';
import {analyzeFound,builtinFound,FOUND_RATE,MAX_SAMPLE_ASSETS,sampleModuleLimitError} from '../src/samples/FoundData';
import type {Builtin} from '../src/samples/FoundData';
import type {Patch} from '../src/graph/types';

const rate=FOUND_RATE;
const size=2400;
const left=Float32Array.from({length:size},(_,i)=>i/(size-1)-.5);
const right=Float32Array.from(left,x=>-x*.5);
const asset=analyzeFound('local:address-test','ramp',left,right);
function make(mode='FWD',position=0,length=0,sr=rate){
  const state=createModule('ADDRESS',0,0,7,'address');state.mode=mode;state.params={position,length};
  const m=new Address(state,sr,11);m.attach(asset);return m;
}
function trigger(m:Address,i=0){m.inputL[0]=1;m.process(i);m.inputL[0]=0;}
function close(a:number,b:number,e=1e-6){assert(Math.abs(a-b)<=e,`${a} != ${b}`);}
function finish(m:Address,limit=300000){for(let i=1;i<limit;i++){m.process(i);if(m.outputL[2])return i;}throw Error('No END');}
const patch=(mods:Patch['modules']):Patch=>({version:1,layout:2,name:'Address test',seed:7,bpm:84,master:.6,modules:mods,connections:[]});

describe('ADDRESS: deterministic sample performance',()=>{
  it('is silent before a trigger and when a reference is missing, including manual play',()=>{
    const m=make();for(let i=0;i<500;i++){m.process(i);assert.deepEqual([...m.outputL],[0,0,0,0]);}
    m.attach(undefined);trigger(m,501);assert.deepEqual([...m.outputL],[0,0,0,0]);
    assert.throws(()=>m.command('play'),/not loaded/);
    m.attach(asset);m.command('play');m.process(502);assert.equal(m.outputL[1],1);m.process(503);assert.equal(m.outputL[1],0);
    m.attach(undefined);m.process(504);assert.deepEqual([...m.outputL],[0,0,0,0]);
  });
  it('selects exact valid regions at both endpoints and reverses without wrapping',()=>{
    const a=make(),b=make('REV',1);
    trigger(a);trigger(b);
    close(a.a,0);close(a.b,479/(size-1));close(a.phase,0);
    close(b.a,(size-480)/(size-1));close(b.b,1);close(b.phase,1);
    for(let i=1;i<=200;i++){a.process(i);b.process(i);}
    close(a.outputL[0],left[200]);close(a.outputR[0],right[200]);
    close(b.outputL[0],left[size-1-200]);close(b.outputR[0],right[size-1-200]);
    for(let i=201;i<480;i++){a.process(i);b.process(i);}
    assert.equal(a.outputL[0],0);assert.equal(b.outputL[0],0);
    assert.equal(a.outputL[2],1);assert.equal(b.outputL[2],1);
    a.process(480);assert.deepEqual([...a.outputL],[0,0,0,0]);
  });
  it('uses PHRASE-compatible pitch ratios and correct source/render rate conversion',()=>{
    assert.equal(addressSeconds(0),.02);assert.equal(addressSeconds(1),4);
    for(const sr of [24000,44100,48000])for(const pitch of [-1,-.5,0,.5,1]){
      const m=make('FWD',0,0,sr);m.inputL[2]=pitch;trigger(m);
      const last=Math.floor(479/(2**(2*pitch)*rate/sr));
      assert.equal(finish(m),last);
      assert.equal(m.outputL[0],0);assert.equal(m.outputR[0],0);assert.equal(m.outputL[3],0);
    }
  });
  it('latches position and pitch per event, does not repeat held gates, and reprioritizes on retrigger',()=>{
    const m=make();m.inputL[0]=1;m.process(0);close(m.a,0);
    m.inputL[1]=1;m.inputL[2]=1;
    for(let i=1;i<200;i++){m.process(i);assert.equal(m.outputL[1],0);}
    close(m.phase,199/(size-1));close(m.a,0);
    m.inputL[0]=0;m.process(200);const previous=m.outputL[0];
    m.inputL[0]=1;m.process(201);close(m.a,(size-480)/(size-1));close(m.outputL[0],previous);assert.equal(m.outputL[2],0);
    m.inputL[0]=0;m.process(202);assert.equal(m.outputL[1],0);
  });
  it('keeps rapid retriggers finite, stereo and bounded, with no orphan END events',()=>{
    const m=make('FWD',.4,0);let last=0;
    for(let i=0;i<20000;i++){
      const fire=i%13===0;m.inputL[0]=fire?1:0;m.inputL[1]=i%26===0?.6:-.4;m.inputL[2]=i%26===0?1:-1;m.process(i);
      assert.equal(m.outputL[1],fire?1:0);assert.equal(m.outputL[2],0);
      assert(Number.isFinite(m.outputL[0])&&Math.abs(m.outputL[0])<=1);
      close(m.outputR[0],-m.outputL[0]*.5);
      if(fire)close(m.outputL[0],last);last=m.outputL[0];
    }
  });
  it('preserves sample references, mode and the four-reader memory budget',()=>{
    const a=createModule('ADDRESS',0,0,1,'a');a.sample='local:address-test';a.mode='REV';
    const b=createModule('ADDRESS',160,0,2,'b'),c=createModule('FOUND',320,0,3,'c'),d=createModule('CUTS',480,0,4,'d');
    assert.equal(MAX_SAMPLE_ASSETS,4);assert.equal(sampleModuleLimitError([a,b,c,d]),null);
    const p=patch([a,b,c,d]);assert.deepEqual(parsePatch(JSON.stringify(p)),p);assert(compilePatch(p,rate).modules.get('a') instanceof Address);
    const third=createModule('ADDRESS',640,0,5,'e');assert.throws(()=>parsePatch(JSON.stringify(patch([a,b,third]))),/at most 2 ADDRESS/);
    const fifth=createModule('CUTS',640,0,6,'f');assert.throws(()=>compilePatch(patch([a,b,c,d,fifth]),rate),/at most 4 sample/);
    assert.throws(()=>parsePatch(JSON.stringify(patch([a,b,c,d,fifth]))),/at most 4 sample/);
  });
  for(const file of ['01-a-map-of-missing-rooms.json','02-the-same-memory-twice.json']){
    it(file+' attaches sample PCM and produces two bounded, nonzero stems',()=>{
      const p=parsePatch(readFileSync('presets/research/address/'+file,'utf8'));
      const g=new DSPGraph(rate);
      const refs=[...new Set(p.modules.filter(m=>m.type==='ADDRESS').map(m=>(m.sample??'builtin:room').slice(8) as Builtin))];
      g.setFoundAssets(refs.map(builtinFound));g.setPatch(p);
      const outs=p.modules.filter(m=>m.type==='OUTPUT');g.activateStemTaps(outs.map(m=>m.id),128);
      const l=new Float32Array(128),r=new Float32Array(128),energy=[0,0];let peak=0;
      for(let i=0;i<6000;i++){
        g.process(l,r);
        for(let j=0;j<128;j++){assert(Number.isFinite(l[j])&&Number.isFinite(r[j]));peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]));}
        g.getStemTaps().forEach((tap,k)=>{for(let j=0;j<128;j++)energy[k]+=tap.left[j]**2+tap.right[j]**2;});
      }
      assert.equal(g.faults,0);assert(peak>0&&peak<=.630001);assert(energy.every(e=>e>.001));assert.equal(g.getStemFault(),null);
    },30000);
  }
});
