import {describe,it,expect} from 'vitest';
import {readFileSync,readdirSync} from 'node:fs';
import {parsePatch} from '../src/state/PatchStorage';
import {PLAYABLE_PRESETS,PRESET_GROUPS} from '../src/state/presetLibrary';
describe('preset sources',()=>{
 it('contains only the intended authored research entries and parses each patch',()=>{
  const series=['secret-mechanisms','secret-time','selective-memory','social-machines','specimen','relay-lever','address','recurrence'];
  let count=0;
  for(const name of series){
   const root='presets/research/'+name+'/';
   const index=JSON.parse(readFileSync(root+'index.json','utf8')) as Array<{file:string;name:string;outputs:number}>;
   expect(readdirSync(root).filter(f=>f.endsWith('.json')&&f!=='index.json').sort()).toEqual(index.map(p=>p.file).sort());
   for(const entry of index){const p=parsePatch(readFileSync(root+entry.file,'utf8'));expect(p.name).toBe(entry.name);expect(p.modules.filter(m=>m.type==='OUTPUT')).toHaveLength(entry.outputs);count++;}
  }expect(count).toBe(22);
 });
 it('keeps every playable patch once in the same grouped registry',()=>{
  const ids=PRESET_GROUPS.flatMap(g=>g.presets.map(p=>p.id));
  expect(ids).toHaveLength(PLAYABLE_PRESETS.length);expect(new Set(ids).size).toBe(ids.length);
 });
});
