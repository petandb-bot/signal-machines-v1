# ADDRESS — playable sample regions

ADDRESS is a deterministic, stereo sample player. Unlike FOUND (autonomous regions) or CUTS (selected short gestures), it does not pick locations or fire its own events. Connect TRIG or press Play in the editor.

| Interface | Meaning |
| --- | --- |
| POS knob / POS CV | Sum and limit to 0–1; select the start of a valid region, from beginning to last full region. |
| LEN | Source duration: 20 ms–4 s on an exponential scale. Short files limit the region to the available PCM. |
| PITCH CV | Signed, 0 = original speed; +0.5 = one octave up, −0.5 = one octave down; −1…1 = −2…+2 octaves. |
| FWD / REV | Read the selected region in either direction. |
| EVENT | One sample at accepted start. |
| END | One sample on natural completion; interrupted playback does not emit END. |
| BUSY | High while playing, low at completion. |

All position, length, direction and pitch values are latched at the trigger; moving a control during playback affects the next event. There is no time stretching: pitch changes playback speed and hence playing time. The region never wraps or reads outside the file. Linear stereo interpolation, short 6 ms edge ramps (shorter for very short slices), and a bounded decaying previous-output contribution on retrigger suppress discontinuities without voice allocation. No audio is emitted without a sample or a trigger. Held TRIG plays only once.

## Source management

The existing FOUND/CUTS library supplies built-in synthetic sounds and supported local files (60 s / 32 MB maximum). ADDRESS uses the same reference-only JSON format, sharing PCM buffers in the worklet. The previous memory budget remains: at most four sample modules total, at most two of each of FOUND, CUTS and ADDRESS. Existing legal combinations remain legal. Local files remain on the browser/device; reloading their JSON on another device requires the original sample.

## Optional research patches

- **A MAP OF MISSING ROOMS** — PHRASE controls pitches and triggers; RELAY traces the glass and wire material in four scenes.
- **THE SAME MEMORY TWICE** — END drives the reverse response of a second reader sharing the same tape PCM. CURVE changes the position and pitch.

Both have two independently recordable OUTPUT modules. They are not additions to the existing 28 menu presets.
