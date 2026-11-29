import {parsePatch} from './PatchStorage';
import type {CuratedPreset} from './curatedPresets';
import patch0 from '../../presets/featured/the-same-distance.json';
import patch1 from '../../presets/featured/things-that-did-not-happen.json';
import patch2 from '../../presets/featured/the-cabinet-of-small-things.json';
import patch3 from '../../presets/featured/an-old-interpretation.json';
import patch4 from '../../presets/featured/the-sound-of-a-familiar-place.json';
import patch5 from '../../presets/featured/a-habit-borrowed.json';
import patch6 from '../../presets/featured/open-agreements.json';
import patch7 from '../../presets/featured/cut-return.json';
export const FEATURED_PRESETS:readonly CuratedPreset[]=[
  {id:"the-same-distance",name:patch0.name,description:"Two clocks gradually separate. Listen for 20–30 seconds, then change FREEDOM.",create:()=>parsePatch(JSON.stringify(patch0))},
  {id:"things-that-did-not-happen",name:patch1.name,description:"A second instrument answers only missing notes. Try ABSENCE TOLERANCE.",create:()=>parsePatch(JSON.stringify(patch1))},
  {id:"the-cabinet-of-small-things",name:patch2.name,description:"A remembered pitch brings back an earlier drifting value. Try ATTACHMENT.",create:()=>parsePatch(JSON.stringify(patch2))},
  {id:"an-old-interpretation",name:patch3.name,description:"Two voices; the second holds an older interpretation. Try FIDELITY.",create:()=>parsePatch(JSON.stringify(patch3))},
  {id:"the-sound-of-a-familiar-place",name:patch4.name,description:"A melodic circuit triggers old memories and glass fragments. Try CADENCE sensitivity.",create:()=>parsePatch(JSON.stringify(patch4))},
  {id:"a-habit-borrowed",name:patch5.name,description:"A slow voice temporarily acquires a faster rhythm. Try EXPOSURE.",create:()=>parsePatch(JSON.stringify(patch5))},
  {id:"open-agreements",name:patch6.name,description:"Sustained electronic harmonies and phase modulation. Try OPERATOR DEPTH or HARMONY LINGER.",create:()=>parsePatch(JSON.stringify(patch6))},
  {id:"cut-return",name:patch7.name,description:"Sharp spectral changes and reversed fragments. Try JUMP EDGE or REVERSE SPAN.",create:()=>parsePatch(JSON.stringify(patch7))}
];
