# Font licenses

The files in this folder are subsets (only the glyphs used by the works) produced by `tools/subset_fonts.py`. Under the SIL Open Font License 1.1, modified versions may not use the Reserved Font Names, so the subsets are renamed **FH Serif** and **FH Hand** in `fonts.css`.

| File | Source font | Copyright | License |
|---|---|---|---|
| `fh-serif.woff2` | Noto Serif SC (variable, instanced) from github.com/google/fonts | © 2017 Adobe Systems Incorporated / Google LLC | SIL OFL 1.1 |
| `fh-hand.woff2` | LXGW WenKai 霞鹜文楷 from github.com/lxgw/LxgwWenKai | © 2021 LXGW | SIL OFL 1.1 |
| `eb-garamond.woff2`, `eb-garamond-italic.woff2` | EB Garamond (variable, instanced) from github.com/google/fonts | © 2017 The EB Garamond Project Authors | SIL OFL 1.1 |

Full license text: https://openfontlicense.org/open-font-license-official-text/

# Audio

All voice clips in `assets/audio/` were synthesized offline by this project from its own original text, using the Kokoro-82M model (Apache-2.0, hexgrad) through sherpa-onnx (Apache-2.0, k2-fsa). Ambience, music and sound effects are synthesized at runtime in WebAudio and ship no audio files.
