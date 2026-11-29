import {CURATED_PRESETS,type CuratedPreset} from './curatedPresets';
import {FEATURED_PRESETS} from './featuredPresets';
/** Historical identities and fixed gains remain available without reinterpretation. */
export const PLAYABLE_PRESETS:readonly CuratedPreset[]=[...FEATURED_PRESETS,...CURATED_PRESETS];
const byId=new Map(PLAYABLE_PRESETS.map(p=>[p.id,p]));
const groups=[["Start here",["the-same-distance","pixel-dust","open-agreements","soft-circuit"]],["Memory & behavior",["things-that-did-not-happen","the-cabinet-of-small-things","an-old-interpretation","a-habit-borrowed","deferred-signal","dissent-in-glass","exchanging-bodies"]],["Rhythm & fracture",["cut-return","binary-fever","off-grid","velvet-engine","shattered-clock","broken-radio","dissolving-metal"]],["Samples & material",["the-sound-of-a-familiar-place","room-air","small-hours","passing-shadows","paper-windows","borrowed-light"]],["Tone & space",["still-almost-moving-ii","tape-garden","late-light","threads-cross"]]] as const;
export const PRESET_GROUPS=groups.map(([name,ids])=>({name,presets:ids.map(id=>{
 const preset=byId.get(id);if(!preset)throw Error('Unknown preset '+id);return preset;
})}));
export const DEFAULT_PLAYABLE_PRESET_ID='the-same-distance';
export function startupPlayablePatch(){return byId.get(DEFAULT_PLAYABLE_PRESET_ID)!.create();}
