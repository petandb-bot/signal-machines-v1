import {describe,it} from 'vitest';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Recurrence,recurrenceSeconds,recurrenceGain} from '../src/audio/modules/Recurrence';
import {createModule} from '../src/graph/PatchGraph';
import {validateConnection} from '../src/graph/GraphValidator';
import {parsePatch} from '../src/state/PatchStorage';
import {DSPGraph} from '../src/audio/DSPGraph';
import {builtinFound} from '../src/samples/FoundData';
import type {Builtin} from '../src/samples/FoundData';
import type {Patch} from '../src/graph/types';

const sr=24000,N=sr/8;
function make(mode='ERODE',ret=1,span=0,rate=sr){
 const state=createModule('RECURRENCE',0,0,71,'memory');state.mode=mode;state.params={span,return:ret};
 return new Recurrence(state,rate,123);
}
const signal=(i:number)=>.35*Math.sin(i*.021)+.2*Math.sin(i*1.17)+.09*Math.cos(i*.33);
function capture(m:Recurrence,n=N,fn=signal){
 for(let i=0;i<n;i++){m.inputL[0]=fn(i);m.inputR[0]=0;m.inputL[1]=i===0?1:0;m.process(i);assert.equal(m.outputL[0],0);assert.equal(m.outputL[1],0);}
}
function gather(m:Recurrence,gens:number,n=N,feed=0){
 const arrays:Float32Array[]=[];
 for(let g=0;g<gens;g++){
  const a=new Float32Array(n);arrays.push(a);
  for(let i=0;i<n;i++){
   m.inputL[0]=feed;m.inputR[0]=feed;m.inputL[1]=0;m.process(n*(g+1)+i);
   a[i]=m.outputL[0];assert(Number.isFinite(a[i]));assert.equal(m.outputR[0],0);assert.equal(m.outputL[1],i===0?1:0);
   assert(Math.abs(m.outputL[2]-Math.min(1,g/31))<1e-9);
  }
 }
 return arrays;
}
function peak(a:Float32Array){let max=0;for(let x of a)max=Math.max(max,Math.abs(x));return max;}
function differences(a:Float32Array,b:Float32Array){let s=0;for(let i=0;i<a.length;i++)s+=Math.abs(a[i]-b[i]);return s;}
function texture(a:Float32Array){let sum=0;for(let i=1;i<a.length;i++)sum+=(a[i]-a[i-1])**2;return sum;}

describe('RECURRENCE bounded closed memory',()=>{
 it('does not oscillate or emit TURN for idle and silent captures; ignores invalid input',()=>{
  const m=make();for(let i=0;i<300;i++){m.inputL[0]=1;m.process(i);assert.deepEqual([...m.outputL],[0,0,0,0]);}
  capture(m,N,()=>NaN);for(let i=0;i<N*3;i++){m.process(i);assert.deepEqual([...m.outputL],[0,0,0,0]);}
 });
 it('captures one region on a rising edge, outputs the same first return and does not admit live input',()=>{
  assert.equal(recurrenceSeconds(0),.125);assert.equal(recurrenceSeconds(1),2);assert.equal(recurrenceGain(1),.98);
  const a=make(),b=make();
  capture(a);capture(b);
  const aa=gather(a,4,N,0),bb=gather(b,4,N,Infinity);
  for(let i=0;i<4;i++)assert.deepEqual(aa[i],bb[i]);
  for(let i=150;i<N-150;i++)assert(Math.abs(aa[0][i]-signal(i))<1e-6);
  assert.equal(aa[0][0],0);assert.equal(aa[0][N-1],0);
 });
 it('implements progressively low-passed, mirrored, and seeded relocated generations',()=>{
  const result=[];
  for(const mode of ['ERODE','FOLD','SCATTER']){
   const m=make(mode);m.inputL[3]=1;capture(m);
   const [first,second,third]=gather(m,3);assert(peak(second)<=peak(first)*.98+1e-6);assert(peak(third)<=peak(second)*.98+1e-6);
   result.push(second);
   if(mode==='ERODE')assert(texture(second)<texture(first)*.35);
   if(mode==='FOLD')for(let i=150;i<N-150;i++)assert(Math.abs(second[i]-first[N-1-i]*.98)<1e-6);
   if(mode==='SCATTER'){const again=make(mode);again.inputL[3]=1;capture(again);assert.deepEqual(gather(again,3)[1],second);}
  }
  for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert(differences(result[i],result[j])>10);
 });
 it('keeps every generation bounded, and zero RETURN plays exactly once',()=>{
  const single=make('ERODE',0);capture(single);gather(single,1);
  for(let i=0;i<N*2;i++){single.process(i);assert.equal(single.outputL[0],0);assert.equal(single.outputL[1],0);}
  for(const mode of ['ERODE','FOLD','SCATTER']){
   const m=make(mode);m.inputL[3]=-1;capture(m,N,()=>4);
   let prior=1;
   for(const a of gather(m,64)){const p=peak(a);assert(p<=prior+1e-6);prior=p*.98;}
   assert(prior<.28);
  }
 });
 it('prioritizes CLEAR over CAPTURE, handles held events and click-safe retriggers',()=>{
  const m=make('ERODE');capture(m);
  for(let i=0;i<250;i++)m.process(i+N);
  const before=m.outputL[0];
  m.inputL[1]=m.inputL[2]=1;m.process(N+250);
  assert.equal(m.outputL[0],before);assert.equal(m.outputL[1],0);
  for(let i=0;i<N*2;i++){m.process(N+251+i);assert.equal(m.outputL[1],0);}
  assert.equal(m.outputL[0],0);
  m.inputL[1]=m.inputL[2]=0;m.process(10000);m.command('capture');
  for(let i=0;i<N;i++){m.inputL[0]=signal(i);m.process(10001+i);}
  m.process(10001+N);assert.equal(m.outputL[1],1);
  m.command('clear');m.process(10002+N);assert.equal(m.outputL[1],0);
 });
 it('does not restart on a held CAP and discards old memory on retrigger',()=>{
  const m=make('SCATTER');m.inputL[1]=1;
  for(let i=0;i<N;i++){m.inputL[0]=signal(i);m.process(i);}
  for(let i=0;i<400;i++){m.process(N+i);assert.equal(m.outputL[1],i===0?1:0);}
  m.inputL[1]=0;m.process(N+400);const before=m.outputL[0];
  m.inputL[0]=m.inputR[0]=0;m.inputL[1]=1;m.process(N+401);assert.equal(m.outputL[0],before);assert.equal(m.outputL[1],0);
  for(let i=1;i<N*3;i++){m.process(N+401+i);assert.equal(m.outputL[1],0);if(i>sr*.006)assert.equal(m.outputL[0],0);}
 });
 it('uses sample-rate independent timing and latches SPAN on CAP, RETURN/mode at boundaries',()=>{
  for(const rate of [16000,44100,48000]){
   const n=Math.round(rate*.125),m=make('FOLD',1,0,rate);m.inputL[3]=-1;
   capture(m,n);m.parameters[0]=1;
   const res=gather(m,2,n);assert(peak(res[1])>0);
  }
  const m=make('FOLD',1);m.inputL[3]=-1;capture(m);
  // A turn in progress must not be altered by a new mode or return control.
  m.process(N);m.parameters[1]=0;m.selectedMode='SCATTER';
  for(let i=1;i<N;i++){m.process(N+i);assert.equal(m.outputL[1],0);}
  for(let i=0;i<N;i++){m.process(2*N+i);assert.equal(m.outputL[0],0);assert.equal(m.outputL[1],0);}
 });
 it('keeps external audio cycles prohibited and JSON reference-only',()=>{
  const a=createModule('RECURRENCE',0,0,1,'a'),b=createModule('RECURRENCE',160,0,2,'b');a.mode='FOLD';b.mode='SCATTER';
  const p:Patch={version:1,layout:2,name:'Closed test',seed:7,bpm:80,master:.65,modules:[a,b],connections:[{id:'ab',from:{module:'a',port:'audio'},to:{module:'b',port:'audio'}}]};
  assert.deepEqual(parsePatch(JSON.stringify(p)),p);
  const back={id:'ba',from:{module:'b',port:'audio'},to:{module:'a',port:'audio'}};
  assert.match(validateConnection(p,back)??'',/Feedback/);
  assert.throws(()=>parsePatch(JSON.stringify({...p,connections:[...p.connections,back]})),/Feedback/);
 });
 for(const file of ['01-the-things-that-come-back-wrong.json','02-a-room-learns-to-repeat.json']){
  it(file+' renders both independently recorded stems with repeated generations',()=>{
   const p=parsePatch(readFileSync('presets/research/recurrence/'+file,'utf8')),g=new DSPGraph(16000);
   const refs=[...new Set(p.modules.filter(m=>m.type==='ADDRESS').map(m=>(m.sample??'builtin:room').slice(8) as Builtin))];
   g.setFoundAssets(refs.map(builtinFound));g.setPatch(p);
   const ids=p.modules.filter(m=>m.type==='OUTPUT').map(m=>m.id);assert.equal(ids.length,2);g.activateStemTaps(ids);
   const meters=p.modules.filter(m=>m.type==='RECURRENCE').map(m=>g.modules.get(m.id)!);
   const turns=meters.map(()=>new Set<number>()),l=new Float32Array(128),r=new Float32Array(128),energy=[0,0];let max=0;
   for(let i=0;i<5000;i++){
    g.process(l,r);meters.forEach((m,j)=>{if(m.triggerSample>=0)turns[j].add(m.triggerSample);});
    for(let j=0;j<128;j++){assert(Number.isFinite(l[j])&&Number.isFinite(r[j]));max=Math.max(max,Math.abs(l[j]),Math.abs(r[j]));}
    for(const [k,t] of g.getStemTaps().entries())for(let j=0;j<128;j++)energy[k]+=t.left[j]**2+t.right[j]**2;
   }
   assert.equal(g.faults,0);assert(max>0&&max<=.630001);assert(energy.every(e=>e>.001));assert(turns.every(t=>t.size>5));assert.equal(g.getStemFault(),null);
  },30000);
 }
});
