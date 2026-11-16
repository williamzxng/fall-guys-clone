# Bean Bash recorded-instrument credits

The musical composition and arrangement in `../audio.mjs` are original to Bean Bash.
No Fall Guys melodies, soundtrack recordings, or samples are included.

## Recorded instrument sources

The WAV files in this folder are adapted from **VS Chamber Orchestra 2: Community
Edition (VSCO 2 CE)** by Versilian Studios / Sam Gossner and Simon Dalzell.
Sample cutting: Elan Hickler / Soundemote. The library also includes the original
VSCO 1 percussion recordings used here for the small drum kit.

- Official project: https://versilian-studios.com/vsco-community/
- Original WAV repository: https://github.com/sgossner/VSCO-2-CE
- Original license: https://github.com/sgossner/VSCO-2-CE/blob/master/LICENSE
- License: **CC0 1.0 Universal (public-domain dedication)**. The full text is
  included as `CC0-LICENSE.txt`.

This small selection includes recorded marimba, staccato trumpet, pizzicato
contrabass and violin section, harp, bass drum, snare/rim, shaker, and bongo.

## Adaptation for this browser game

The recordings were converted to mono 16-bit WAV at their original 44.1 kHz sample
rate, had DC offset removed, were peak-normalized, and had excess silence/decay
trimmed with short fades. No recording was reconstructed from a commercial song.
Root pitches are calibrated in the sampler; nearest-note recordings are
transposed in real time by Web Audio. The original source paths are listed in
`sources.json`; per-file trimming/normalization details are in `processing.json`.
The music uses real recorded timbres after these local assets have loaded. A soft
sine-based electric-piano fallback keeps music responsive while decoding or if
an asset fails to load. Bean voices and small interaction effects remain original
procedural sounds, independent of these instrument recordings.
