import {mkdirSync,writeFileSync,readFileSync,readdirSync,copyFileSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {api} from './lib/phase4-audio.mjs';

// All public/presets subdirectories listed below are generated, never authoring sources.
// Keep old browser URLs stable. Do not touch any other public files.
const {PRESETS,PLAYABLE_PRESETS,PRESET_GROUPS}=await api();
const publicRoot='public/presets';
function resetOutput(dir){rmSync(dir,{recursive:true,force:true});mkdirSync(dir,{recursive:true});}
function packageList(name,entries){
  const dir=join(publicRoot,name);resetOutput(dir);
  for(const p of entries)writeFileSync(join(dir,p.id+'.json'),JSON.stringify(p.create(),null,2)+'\n');
  writeFileSync(join(dir,'index.json'),JSON.stringify(entries.map(p=>({id:p.id,name:p.name,description:p.description,file:p.id+'.json'})),null,2)+'\n');
}
packageList('curated',PRESETS);
packageList('featured',PLAYABLE_PRESETS.filter(p=>!PRESETS.some(old=>old.id===p.id)));
const researchRoot='presets/research';
const series=['secret-mechanisms','secret-time','selective-memory','social-machines','specimen','relay-lever','address','recurrence'];
for(const name of series){
  const source=join(researchRoot,name),target=join(publicRoot,name);
  const index=JSON.parse(readFileSync(join(source,'index.json'),'utf8'));
  const names=readdirSync(source).filter(file=>file.endsWith('.json')&&file!=='index.json').sort();
  if(index.map(p=>p.file).sort().join('\n')!==names.join('\n'))throw Error('Research index mismatch: '+name);
  resetOutput(target);
  for(const file of ['index.json',...names])copyFileSync(join(source,file),join(target,file));
}
writeFileSync(join(publicRoot,'index.json'),JSON.stringify({
  groups:PRESET_GROUPS.map(g=>({name:g.name,presets:g.presets.map(p=>({id:p.id,name:p.name,description:p.description,file:(PRESETS.some(old=>old.id===p.id)?'curated/':'featured/')+p.id+'.json'}))})),
  research:series.map(name=>({name,index:name+'/index.json'}))
},null,2)+'\n');
console.log('Packaged '+PLAYABLE_PRESETS.length+' playable presets and '+series.length+' research collections.');
