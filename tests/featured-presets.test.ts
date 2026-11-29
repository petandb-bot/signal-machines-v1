import {describe,it,expect} from 'vitest';
import {FEATURED_PRESETS} from '../src/state/featuredPresets';
import {CURATED_PRESETS} from '../src/state/curatedPresets';
import {PLAYABLE_PRESETS,PRESET_GROUPS,DEFAULT_PLAYABLE_PRESET_ID} from '../src/state/presetLibrary';
import {parsePatch} from '../src/state/PatchStorage';
import {DSPGraph} from '../src/audio/DSPGraph';
import {builtinFound,type Builtin} from '../src/samples/FoundData';
describe('patch studies curation',()=>{
 it('keeps the complete original library and presents each choice once',()=>{
  expect(PLAYABLE_PRESETS).toHaveLength(28);
  expect(new Set(PLAYABLE_PRESETS.map(p=>p.id)).size).toBe(28);
  expect(PRESET_GROUPS.flatMap(g=>g.presets).map(p=>p.id).sort()).toEqual(PLAYABLE_PRESETS.map(p=>p.id).sort());
  expect(PRESET_GROUPS[0].presets[0].id).toBe(DEFAULT_PLAYABLE_PRESET_ID);
  for(const p of CURATED_PRESETS)expect(PLAYABLE_PRESETS.find(x=>x.id===p.id)).toBe(p);
  const types=new Set(FEATURED_PRESETS.flatMap(p=>p.create().modules.map(m=>m.type)));
  for(const t of ['AFTERTHOUGHT','INDIFFERENCE','MISUNDERSTANDING','ABSENCE','DISTANT RELATIVES','PRIVATE COLLECTION','CONTAGION','PHRASE','HARMONY','REVERSE','JUMP','CUTS'])expect(types.has(t as never)).toBe(true);
 });
 it.each(FEATURED_PRESETS.map(p=>[p.id,p] as const))('%s is a compact, audible and safe multitrack patch',(_,entry)=>{
  const p=entry.create();expect(parsePatch(JSON.stringify(p))).toEqual(p);expect(p.modules.length).toBeLessThanOrEqual(12);
  for(const m of p.modules){
   expect(p.modules.filter(n=>n.id!==m.id&&Math.abs(m.x-n.x)<128&&Math.abs(m.y-n.y)<132)).toHaveLength(0);
   const visited=new Set<string>(),q=[m.id];let reaches=false;
   while(q.length){const id=q.pop()!;if(visited.has(id))continue;visited.add(id);if(p.modules.find(n=>n.id===id)?.type==='OUTPUT'){reaches=true;break;}q.push(...p.connections.filter(c=>c.from.module===id).map(c=>c.to.module));}
   expect(reaches,m.id).toBe(true);
  }
  const rate=24000,g=new DSPGraph(rate),refs=[...new Set(p.modules.filter(m=>m.type==='FOUND'||m.type==='CUTS').map(m=>(m.sample??'builtin:room').slice(8) as Builtin))];g.setFoundAssets(refs.map(builtinFound));g.setPatch(p);
  const ids=p.modules.filter(m=>m.type==='OUTPUT').map(m=>m.id);expect(ids.length).toBeGreaterThanOrEqual(2);expect(ids.length).toBeLessThanOrEqual(4);g.activateStemTaps(ids);
  const l=new Float32Array(128),r=new Float32Array(128),energy=ids.map(()=>0),peak=ids.map(()=>0);let first=-1,masterPeak=0,masterEnergy=0;
  for(let at=0;at<rate*30;at+=128){
   g.process(l,r);
   for(let i=0;i<128;i++){const v=Math.max(Math.abs(l[i]),Math.abs(r[i]));if(!Number.isFinite(v)||v>.630001)throw Error('Invalid master');masterPeak=Math.max(masterPeak,v);masterEnergy+=l[i]**2+r[i]**2;if(first<0&&v>.001)first=(at+i)/rate;}
   for(const [j,t] of g.getStemTaps().entries())for(let i=0;i<128;i++){const v=Math.max(Math.abs(t.left[i]),Math.abs(t.right[i]));if(!Number.isFinite(v))throw Error('Invalid stem');peak[j]=Math.max(peak[j],v);energy[j]+=t.left[i]**2+t.right[i]**2;}
  }
  expect(first).toBeGreaterThanOrEqual(0);expect(first).toBeLessThan(3);expect(g.faults).toBe(0);
  expect(Math.sqrt(masterEnergy/(rate*30*2))).toBeGreaterThan(.001);expect(masterPeak).toBeLessThan(.6);
  for(let j=0;j<ids.length;j++){expect(energy[j],ids[j]).toBeGreaterThan(.000001);expect(peak[j],ids[j]).toBeLessThan(.9);}
  console.info(entry.id,JSON.stringify({first,masterPeak,rms:Math.sqrt(masterEnergy/(rate*30*2)),stemPeak:peak,stemRms:energy.map(e=>Math.sqrt(e/(rate*30*2)))}));
 },30000);
});
