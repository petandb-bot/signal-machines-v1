<img src="public/icons/icon-192.png" width="96" height="96" alt="Signal Machines icon">

# SIGNAL MACHINES

A tiny modular playground for sound, chance and happy accidents.

85 small machines. 28 starting patches. Connect sound, time, memory and chance in a browser.

[Open Signal Machines](https://petandb-bot.github.io/signal-machines-v1/)

## Play

- Choose a preset and press **▶**. Start with **The Same Distance**, **Pixel Dust**, **Open Agreements** or **Soft Circuit**.
- Tap a chip to edit; use **+** to add a module. Tap an output, then an input to connect. Drag chips or the background; pinch to zoom.
- The Patch menu includes **Module help**, **Snapshots**, **Save JSON**, **Load JSON**, and **Visuals: quiet**.
- FOUND and CUTS explore recorded sounds; ADDRESS performs explicit regions; LOOP records and reuses audio. WAV, PCM AIFF and browser-decodable formats such as MP3/M4A are supported.
- MASTER records stereo WAV/AIFF (up to 10 min, 128 MiB). STEMS records 2–4 independent OUTPUTs as 24-bit WAVs (up to 5 min, 384 MiB total; higher sample rates can shorten these limits).

## Presets

28 playable presets are grouped by musical behavior. The original 20 retain their relative calibrated gains and identities, with a gentle 0.9× final OUTPUT trim applied to all 28 choices. Eight featured studies add evolving melody, selective memory, transmission and reverse textures. Saved user patches take precedence over the default.

The [preset directory guide](presets/README.md) describes the authoring sources, research archives and generated downloads. Published JSON downloads retain their previous URLs.

## Small machines

AFTERTHOUGHT, INDIFFERENCE, MISUNDERSTANDING, ABSENCE, DISTANT RELATIVES, PRIVATE COLLECTION and CONTAGION generate behavior rather than audio. Their seeded internal state is deliberately only partly visible. Combine them with sound sources, sample players and effects.

For module behavior, parameters and ports, use the in-app **Module help**. The [full guide](docs/GUIDE.md), [sample notes](docs/FOUND_LEVEL.md), [portrait overview](docs/PORTRAIT_OVERVIEW.md), and [development history](docs/DEVELOPMENT_HISTORY.md) provide more detail.

## Run locally

Node.js 22.12+ or 24:

```sh
npm ci
npm run dev
```

Audio requires a user gesture and HTTPS or localhost.

## Build and verify

```sh
npm run typecheck
npm test
npm run build
npm run verify:build
```

The build generates public preset JSON, listening examples and the source archive. Generated files are not authoring sources. GitHub Actions verifies pull requests and deploys main to Pages. [GitHub setup](docs/GITHUB.md) · [Verification](VERIFICATION.md)

MIT licensed. [Third-party notices](THIRD_PARTY_NOTICES.md)

## SPECIMEN

Six families of modeled non-musical voltage fragments, sixteen frames each: PHLOEM, SLOW WAVE, CONTACT, ELECTROLYTE, STRAIN and RESIDUE. Synthetic abstractions, not measured recordings. SCAN moves between related frames; TUNE sets frequency. TRACE provides the signed waveform for control in WIDE mode. Shared precomputed band-limited tables, short mode/reset crossfades and a bounded seeded drift. See [technical notes](docs/SPECIMEN.md) and [optional studies](presets/research/specimen/).

## RELAY & LEVER

RELAY changes four scenes on counted or immediate events, with three smoothly transitioning CV outputs. LEVER scales, offsets, combines and inverts control voltages; a hysteretic CROSS output marks rising zero crossings. See [Phase 2 studies](docs/RELAY_LEVER.md). Existing patches and the 28 menu choices are unchanged.

## ADDRESS

A sample player with explicit position, length and pitch. Trigger a fixed region, forwards or backwards, with no autonomous selection. Uses the shared sample library and the existing four-sample-module limit. See [Phase 3 notes](docs/ADDRESS.md) and [optional studies](presets/research/address/).

## RECURRENCE

Capture a finite fragment, close the input, then listen to the generations transform themselves. Three closed-loop modes, bounded return gain, and event-accurate generation timing. See [Phase 4 notes](docs/RECURRENCE.md) and [optional studies](presets/research/recurrence/).
