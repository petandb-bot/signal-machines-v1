import {mkdirSync,writeFileSync} from 'node:fs';import {api} from './lib/phase4-audio.mjs';
const {PRESETS,PLAYABLE_PRESETS}=await api(),dir='public/presets/curated/';mkdirSync(dir,{recursive:true});
for(const p of PRESETS)writeFileSync(dir+p.id+'.json',JSON.stringify(p.create(),null,2)+'\n');
writeFileSync(dir+'index.json',JSON.stringify(PRESETS.map(p=>({id:p.id,name:p.name,description:p.description,file:p.id+'.json'})),null,2)+'\n');console.log('Packaged '+PRESETS.length+' standalone curated patches.');

const featuredDir='public/presets/featured/';mkdirSync(featuredDir,{recursive:true});const featured=PLAYABLE_PRESETS.filter(p=>!PRESETS.some(old=>old.id===p.id));
for(const p of featured)writeFileSync(featuredDir+p.id+'.json',JSON.stringify(p.create(),null,2)+'\n');
writeFileSync(featuredDir+'index.json',JSON.stringify(featured.map(p=>({id:p.id,name:p.name,description:p.description,file:p.id+'.json'})),null,2)+'\n');console.log('Packaged '+featured.length+' featured studies.');
