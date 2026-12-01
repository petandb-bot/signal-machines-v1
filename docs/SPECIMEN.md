# SPECIMEN

Synthetic periodic signal fragments, not recordings or a physiological simulation.

| Family | Model inspiration |
| --- | --- |
| PHLOEM | Asymmetric plant electrical excursion and recovery |
| SLOW WAVE | A slower broad excursion and shoulder |
| CONTACT | Uneven electrical contact closures and ringing |
| ELECTROLYTE | Electrode polarization, slow drift and shallow interference |
| STRAIN | Uneven stress buildup and slip |
| RESIDUE | Leakage and receiver interference |

Each family has sixteen deterministic frames. Offline synthesis tapers the periodic seam, removes DC by omitting the zero Fourier bin, and constructs seven octave-limited tables (64, 32, 16, 8, 4, 2 and 1 harmonics). Tables use 8 samples per maximum retained harmonic, quantized to signed 16-bit. A single peak normalization per family keeps relative variation intact. Linear phase and frame interpolation; crossfaded adjacent safe frequency bands. This reduces aliasing but does not guarantee alias-free audio under fast modulation or hard sync. Shared decoding is lazy on first module construction, not per sample. Mode changes fade in 12 ms; phase resets fade in 4 ms (further reset edges during the fade are ignored). TUNE and PITCH follow the existing oscillator range, with 0.4× sample-rate ceiling. WIDE allows sub-audio TRACE control. SCAN has a small seeded triangular drift at interior positions; endpoints remain exact. The editor visual shows a phase-domain shape, not measured input or an audio spectrum.

Rebuild the checked-in table data only when changing the models:

```sh
node scripts/generate-specimens.mjs
```

The preset library is unchanged. Three optional studies live in `presets/research/specimen/`, also exported by the usual preset packaging step. They use only built-in waveforms/samples. Real browser performance and listening require separate evaluation.
