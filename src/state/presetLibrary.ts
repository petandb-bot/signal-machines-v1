import {parsePatch} from './PatchStorage';
import {calibratePreset,trimPresetOutput} from './presetLevels';
import type {Patch} from '../graph/types';
import still from '../../presets/curated/still-almost-moving-ii.json';
import pixel from '../../presets/curated/pixel-dust.json';
import room from '../../presets/curated/room-air.json';
import hours from '../../presets/curated/small-hours.json';
import bodies from '../../presets/curated/exchanging-bodies.json';
import metal from '../../presets/curated/dissolving-metal.json';
import binary from '../../presets/curated/binary-fever.json';
import tape from '../../presets/curated/tape-garden.json';
import light from '../../presets/curated/late-light.json';
import grid from '../../presets/curated/off-grid.json';
import extra0 from '../../presets/curated/soft-circuit.json';
import extra1 from '../../presets/curated/paper-windows.json';
import extra2 from '../../presets/curated/borrowed-light.json';
import extra3 from '../../presets/curated/velvet-engine.json';
import extra4 from '../../presets/curated/deferred-signal.json';
import extra5 from '../../presets/curated/threads-cross.json';
import extra6 from '../../presets/curated/shattered-clock.json';
import extra7 from '../../presets/curated/dissent-in-glass.json';
import extra8 from '../../presets/curated/broken-radio.json';
import extra9 from '../../presets/curated/passing-shadows.json';
import patch0 from '../../presets/featured/the-same-distance.json';
import patch1 from '../../presets/featured/things-that-did-not-happen.json';
import patch2 from '../../presets/featured/the-cabinet-of-small-things.json';
import patch3 from '../../presets/featured/an-old-interpretation.json';
import patch4 from '../../presets/featured/the-sound-of-a-familiar-place.json';
import patch5 from '../../presets/featured/a-habit-borrowed.json';
import patch6 from '../../presets/featured/open-agreements.json';
import patch7 from '../../presets/featured/cut-return.json';
export interface CuratedPreset {id:string;name:string;description:string;create:()=>Patch}
function preset(id:string,data:{name:string},description:string):CuratedPreset{return{id,name:data.name,description,create:()=>trimPresetOutput(calibratePreset(id,parsePatch(JSON.stringify(data))))};}
/** Original curated identities; fixed historical gain calibration is preserved. */
export const CURATED_PRESETS:readonly CuratedPreset[]=[
  preset('still-almost-moving-ii',still,'Fixed harmonic layers slowly change their inner relationships.'),
  preset('pixel-dust',pixel,'A small repeating melody with a clear dry pulse.'),
  preset('room-air',room,'Small changes in an apparently empty room, brought gently forward.'),
  preset('small-hours',hours,'Irregular rain fragments return through long quiet spaces.'),
  preset('exchanging-bodies',bodies,'A ringing body excites a shorter answering material.'),
  preset('dissolving-metal',metal,'Imperfect intervals meet an independent striking clock.'),
  preset('binary-fever',binary,'Interlocking counters construct a displaced digital rhythm.'),
  preset('tape-garden',tape,'Two tonal fragments leave worn, delayed memories.'),
  preset('late-light',light,'Four open pitch relationships meet through overlapping tails.'),
  preset('off-grid',grid,'Moving coordinates settle briefly onto an asymmetric nineteen-step grid.'),
  preset('soft-circuit',extra0,"A softly coupled pair of phase-modulated tones."),
  preset('paper-windows',extra1,"Paper-like noise taps find a small resonant space."),
  preset('borrowed-light',extra2,"A rubbing surface lends its spectrum to a held harmonic voice."),
  preset('velvet-engine',extra3,"A fuzzy pulse rhythm loses its expected accents."),
  preset('deferred-signal',extra4,"Remembered chances arrive late as small ringing objects."),
  preset('threads-cross',extra5,"A small moving swarm changes another voice from within."),
  preset('shattered-clock',extra6,"A simple chip tone trips its own small digital failures."),
  preset('dissent-in-glass',extra7,"Three motions disagree about which glass tone should remain."),
  preset('broken-radio',extra8,"A tuned band of electrical noise briefly loses contact."),
  preset('passing-shadows',extra9,"A little machine passes between the present and a granular shadow.")
];

export const FEATURED_PRESETS:readonly CuratedPreset[]=[
  {id:"the-same-distance",name:patch0.name,description:"Two clocks gradually separate. Listen for 20–30 seconds, then change FREEDOM.",create:()=>trimPresetOutput(parsePatch(JSON.stringify(patch0)))},
  {id:"things-that-did-not-happen",name:patch1.name,description:"A second instrument answers only missing notes. Try ABSENCE TOLERANCE.",create:()=>trimPresetOutput(parsePatch(JSON.stringify(patch1)))},
  {id:"the-cabinet-of-small-things",name:patch2.name,description:"A remembered pitch brings back an earlier drifting value. Try ATTACHMENT.",create:()=>trimPresetOutput(parsePatch(JSON.stringify(patch2)))},
  {id:"an-old-interpretation",name:patch3.name,description:"Two voices; the second holds an older interpretation. Try FIDELITY.",create:()=>trimPresetOutput(parsePatch(JSON.stringify(patch3)))},
  {id:"the-sound-of-a-familiar-place",name:patch4.name,description:"A melodic circuit triggers old memories and glass fragments. Try CADENCE sensitivity.",create:()=>trimPresetOutput(parsePatch(JSON.stringify(patch4)))},
  {id:"a-habit-borrowed",name:patch5.name,description:"A slow voice temporarily acquires a faster rhythm. Try EXPOSURE.",create:()=>trimPresetOutput(parsePatch(JSON.stringify(patch5)))},
  {id:"open-agreements",name:patch6.name,description:"Sustained electronic harmonies and phase modulation. Try OPERATOR DEPTH or HARMONY LINGER.",create:()=>trimPresetOutput(parsePatch(JSON.stringify(patch6)))},
  {id:"cut-return",name:patch7.name,description:"Sharp spectral changes and reversed fragments. Try JUMP EDGE or REVERSE SPAN.",create:()=>trimPresetOutput(parsePatch(JSON.stringify(patch7)))}
];

/** Historical identities and fixed gains remain available without reinterpretation. */
export const PLAYABLE_PRESETS:readonly CuratedPreset[]=[...FEATURED_PRESETS,...CURATED_PRESETS];
const byId=new Map(PLAYABLE_PRESETS.map(p=>[p.id,p]));
const groups=[["Start here",["the-same-distance","pixel-dust","open-agreements","soft-circuit"]],["Memory & behavior",["things-that-did-not-happen","the-cabinet-of-small-things","an-old-interpretation","a-habit-borrowed","deferred-signal","dissent-in-glass","exchanging-bodies"]],["Rhythm & fracture",["cut-return","binary-fever","off-grid","velvet-engine","shattered-clock","broken-radio","dissolving-metal"]],["Samples & material",["the-sound-of-a-familiar-place","room-air","small-hours","passing-shadows","paper-windows","borrowed-light"]],["Tone & space",["still-almost-moving-ii","tape-garden","late-light","threads-cross"]]] as const;
export const PRESET_GROUPS=groups.map(([name,ids])=>({name,presets:ids.map(id=>{
 const preset=byId.get(id);if(!preset)throw Error('Unknown preset '+id);return preset;
})}));
export const DEFAULT_PLAYABLE_PRESET_ID='the-same-distance';
export function startupPlayablePatch(){return byId.get(DEFAULT_PLAYABLE_PRESET_ID)!.create();}
