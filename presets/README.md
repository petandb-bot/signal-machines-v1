# Presets

All authored patch JSON belongs here. The menu registry is `src/state/presetLibrary.ts`.

| Directory | Role |
| --- | --- |
| `curated/` | 20 original playable patches. Raw sources; fixed gain calibration is applied on creation. |
| `featured/` | 8 featured playable studies. Independent editable copies; no additional calibration. |
| `research/` | 22 research patches in eight collections, with their original indexes. Not extra menu entries. |
| `studies/` | Three older acoustic studies. |
| Root JSON files | 47 frozen historical compatibility fixtures, retained at their original paths because hash verification and previous scripts depend on them. Do not edit or use for new authoring. |

`npm run dev` and `npm run build` run `scripts/package-curated-presets.mjs`. It derives the public downloads from this directory and the registry. Public preset URLs remain `presets/curated/`, `presets/featured/` and the historical series names plus specimen, relay-lever, address and recurrence. A generated `presets/index.json` lists all playable choices and research collections.

All 28 playable choices receive a final 0.9× OUTPUT trim (about -0.92 dB) when created, after historical calibration if applicable. Generated downloads contain the same levels. JSON imports and saved user patches are not trimmed again.

The source ZIP includes authoring sources, not generated public preset copies. The next build recreates them. Existing exported JSON remains compatible.

Historical audio tests use the original twenty-item `PRESETS` export and the separate `LEGACY_PRESETS` generators. App code uses `PLAYABLE_PRESETS` and `PRESET_GROUPS`. Do not add a new registry or hand-edit generated downloads.
