# RECURRENCE — closed-loop memory

RECURRENCE captures one finite stereo region on a rising CAP event (or Capture in the editor). It then closes its input and plays the original fragment once. Each subsequent generation is derived solely from the preceding generation — not from the continuing source. Connect a separate dry route if needed.

| Interface | Meaning |
| --- | --- |
| SPAN | 125 ms–2 s (exponential). Latched at CAP. |
| RETURN | Per-generation retention, 0–0.98. Zero plays the captured region once. |
| MORPH | Signed CV: -1 = no transform, 0 = half transformation, +1 = full. |
| CAP / CLEAR | Replace or release memory, rising edges; CLEAR takes priority. |
| TURN | One-sample pulse at each audible-memory generation's start. |
| AGE | 0 at first generation, advances by 1/31 per generation, saturates at 1. |
| ACT | Smoothed output activity. |

Modes act on successive generations with no extra input: **ERODE** applies cumulative low-pass filtering; **FOLD** progressively mixes forward and reversed time (quadratic morph; full morph alternates direction); **SCATTER** redistributes content with two seeded circular offsets (one offset pair per generation). Modes, MORPH and RETURN are latched at generation boundaries; changes during capture take effect on the next generation. Input capture and transformed writes use short edge ramps; interrupted playback decays from the last output sample over 6 ms.

The internal feedback uses convex combinations and a maximum gain of 0.98. Input is limited to ±1; every subsequent generation is bounded by the preceding generation's peak times its return gain. A fully silent capture stays idle; when the previous peak reaches the numerical floor the loop stops. No external audio cycle is permitted. No autonomous oscillator, random noise injection, normalized gain or automatic regeneration.

The four preallocated Float32 buffers hold at most 2 seconds each (1,536,000 bytes total per instance at 48 kHz). Processing is constant time per sample; no allocation or full buffer rewrites during capture/clear. Memory is runtime only, never embedded in JSON; the usual patch parameters and routes are saved.

## Studies

- **THE THINGS THAT COME BACK WRONG** — an ADDRESS voice is recalled according to RELAY scenes; SCATTER passes progressively rearrange the fragment. Dry and recursive stems.
- **A ROOM LEARNS TO REPEAT** — an ALLOY voice is captured in ERODE; every three TURN events capture a shorter FOLD memory. Two independent recursive stems.

Existing menu presets and DSP modules remain unchanged.
