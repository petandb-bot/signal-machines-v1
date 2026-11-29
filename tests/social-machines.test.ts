import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {Contagion} from '../src/audio/modules/Contagion';
import {createModule} from '../src/graph/PatchGraph';
import {parsePatch} from '../src/state/PatchStorage';
import {DSPGraph} from '../src/audio/DSPGraph';
import {builtinFound} from '../src/samples/FoundData';

const make=(exposure=1,immunity=.5)=>{
 const m=createModule('CONTAGION',0,0,17,'c');m.params={exposure,immunity};return new Contagion(m,1000,77);
};
const donor=new Map([[0,0],[200,.2],[600,-.2],[800,0],[1200,.2],[1400,-.2],[1800,0],[2000,.2]]);
function drive(x:Contagion,i:number){
 x.inputL[0]=donor.get(i)??0;x.inputL[1]=donor.has(i)?1:0;
 x.inputL[2]=-.1;x.inputL[3]=i%700===0?1:0;x.process(i);
}
describe('social machines: acquired timing and contour',()=>{
 it('is transparent at zero exposure and without a donor',()=>{
  for(const x of [make(0),make(1)]){
   const events:number[]=[];
   for(let i=0;i<5000;i++){
    if(x.parameters[0]===0)drive(x,i);else{x.inputL[2]=-.1;x.inputL[3]=i%700===0?1:0;x.process(i);}
    if(x.outputL[1]){events.push(i);expect(x.outputL[0]).toBe(-.1);}
    expect(x.outputL[2]).toBe(0);
   }
   expect(events).toEqual([0,700,1400,2100,2800,3500,4200,4900]);
  }
 });
 it('persists after donor silence, reproduces learned intervals, then recovers and needs fresh exposure',()=>{
  const a=make(),b=make();const borrowed:number[]=[];let start=-1,end=-1,changed=false;
  for(let i=0;i<20000;i++){
   drive(a,i);drive(b,i);
   if(a.outputL.some((v,j)=>v!==b.outputL[j]||!Number.isFinite(v)||Math.abs(v)>1))throw Error('Invalid deterministic state');
   if(a.outputL[2]>0&&start<0)start=i;
   if(start>=0&&end<0&&a.outputL[1]){borrowed.push(i);if(i>2000&&a.outputL[0]!==-.1)changed=true;}
   if(start>=0&&end<0&&a.outputL[2]===0)end=i;
   if(end>=0&&i>end){expect(a.outputL[2]).toBe(0);if(a.outputL[1])expect(i%700).toBe(0);}
  }
  expect(start).toBeGreaterThanOrEqual(0);expect(end).toBeGreaterThan(2000);
  expect(borrowed.filter(i=>i>2000).length).toBeGreaterThan(1);
  const gaps=borrowed.slice(1).map((n,i)=>n-borrowed[i]);
  expect(gaps).toContain(200);expect(gaps).toContain(400);expect(changed).toBe(true);
 });
 it('reset interrupts a borrowed episode and erases its history',()=>{
  const a=make();let found=false;
  for(let i=0;i<5000;i++){
   drive(a,i);
   if(a.outputL[2]>0){
    found=true;a.inputL.fill(0);a.inputL[4]=1;a.process(i+1);
    expect(Array.from(a.outputL)).toEqual([0,0,0]);
    a.inputL[4]=0;
    for(let j=2;j<500;j++){a.process(i+j);expect(a.outputL[1]).toBe(0);}
    break;
   }
  }expect(found).toBe(true);
 });
 const index=JSON.parse(readFileSync('presets/research/social-machines/index.json','utf8')) as Array<{file:string;outputs:number}>;
 it.each(index)('$file parses, acquires a habit and renders all independent stems',entry=>{
  const rate=24000,p=parsePatch(readFileSync('presets/research/social-machines/'+entry.file,'utf8')),g=new DSPGraph(rate);
  if(p.modules.some(m=>m.type==='FOUND'||m.type==='CUTS'))g.setFoundAssets([builtinFound('glass'),builtinFound('wire')]);
  g.setPatch(p);const ids=p.modules.filter(m=>m.type==='OUTPUT').map(m=>m.id);expect(ids).toHaveLength(entry.outputs);g.activateStemTaps(ids);
  const l=new Float32Array(128),r=new Float32Array(128),energy=ids.map(()=>0);let acquired=false;
  const contagions=p.modules.filter(m=>m.type==='CONTAGION').map(m=>m.id);
  for(let i=0;i<rate*40;i+=128){
   g.process(l,r);
   if(contagions.some(id=>(g.modules.get(id)?.outputL[2]??0)>0))acquired=true;
   if(l.some((v,j)=>!Number.isFinite(v)||!Number.isFinite(r[j])||Math.abs(v)>.630001||Math.abs(r[j])>.630001))throw Error('Invalid master');
   for(const [j,t] of g.getStemTaps().entries())for(let k=0;k<128;k++){if(!Number.isFinite(t.left[k])||!Number.isFinite(t.right[k]))throw Error('Invalid stem');energy[j]+=t.left[k]**2+t.right[k]**2;}
  }
  expect(acquired).toBe(true);expect(g.faults).toBe(0);for(const e of energy)expect(e).toBeGreaterThan(.000001);
 },30000);
});
