/** Stable compatibility entry point for historic test/render scripts.
 * The app's complete, grouped library lives in presetLibrary.ts.
 * Legacy generators live in legacyPresets.ts, not in the active registry.
 */
export {CURATED_PRESETS as PRESETS} from './curatedPresets';
export {PLAYABLE_PRESETS,PRESET_GROUPS} from './presetLibrary';
export * from './legacyPresets';
