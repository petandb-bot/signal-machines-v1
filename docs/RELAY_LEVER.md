# RELAY & LEVER — compositional control

Two control-only machines, added without changing the original signal router or the 28 playable menu patches.

## RELAY

Connect a trigger clock (for example PULSE). SPAN counts 1–64 rising edges per scene. ADVANCE skips the count, and RESET returns to scene 1 without a CHANGE pulse. Simultaneous events have priority RESET > ADVANCE > CLOCK. There is no internal clock, and held triggers count only once. CHANGE marks the actual stage transition, not the end of the fade. ONESHOT holds scene 4 until reset; PINGPONG returns through 3, 2, 1; LOOP repeats.

| Scene | STAGE | A | B |
|---|---:|---:|---:|
| 1 | 0 | 0 | 0 |
| 2 | 1/3 | 1 | 0 |
| 3 | 2/3 | 1 | 1 |
| 4 | 1 | 0 | 1 |

FADE is a linear 0–12 second transition for all three CV outputs, beginning at the current interpolated values if interrupted. A/B use Gray-code order so only one lane changes at a time during normal adjacent transitions. RESET also respects FADE. SPAN changes apply on the next clock event; FADE changes apply on the next scene transition.

At 84 BPM with 16 events per scene and a one-beat PULSE, the scenes last approximately 11.4 seconds. Slower clocks or longer SPAN values make multi-minute structures.

## LEVER

A and B are signed control inputs. Unconnected inputs are zero. SCALE uses A, SUM adds A+B, PRODUCT multiplies A×B, MIN/MAX select respectively. GAIN maps to −2…+2 (0.75 is unity), OFFSET adds −1…+1. Only the final output is clipped to [-1,1]. INV is the exact negative of VALUE. CROSS is a one-sample trigger when VALUE rises to +0.02 after being at or below −0.02; no startup trigger is synthesized. Parameter smoothing is inherited from the engine.

Use gain −1 and offset +1 for the complement of a unipolar scene lane. Connect VALUE to pitch, gates or an effect's control input; use CROSS to trigger resonant events.

## Optional patches

Download and import JSON from [the research collection](../presets/research/relay-lever/index.json). Both are two-stem patches.

- **THE ROOM CHANGES ITS RULES:** four scenes introduce and overlap two contrasting melodic materials. Change RELAY SPAN to move from quick sections to extended form.
- **THE LINE BETWEEN TWO SIGNALS:** two editable CURVE lanes multiply into a signed trajectory. Positive crossings excite RESON, while the inverse trajectory affects a SPECIMEN voice.

These examples do not replace or modify existing presets. The original stable version remains on the `stable/v0.27.0-completed` branch.
