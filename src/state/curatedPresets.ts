/** Compatibility exports for original-preset regression tests and rendering scripts. */
import {CURATED_PRESETS} from './presetLibrary';
export {CURATED_PRESETS,type CuratedPreset} from './presetLibrary';
export const DEFAULT_PRESET_ID='pixel-dust';
export function startupPatch(){return CURATED_PRESETS.find(p=>p.id===DEFAULT_PRESET_ID)!.create();}
