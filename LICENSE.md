# Licences

FANG is open hardware. Copyright © 2026 Shaunak Buche, Vedant Kalipatnapu, Vishwa Rajan, Vedant Mehta.

| Part of the repository | Licence | SPDX |
|---|---|---|
| `hardware/` (KiCad sources, Gerbers, BOM, custom footprints/symbols, generator scripts' design data) and `mechanical/` (CAD sources and exports) | CERN Open Hardware Licence Version 2, Strongly Reciprocal | `CERN-OHL-S-2.0` |
| `firmware/`, all Python/shell scripts, `docs/` website code | MIT License | `MIT` |
| `design/` documents, figures in `simulation/figures/` and the website text | Creative Commons Attribution 4.0 International | `CC-BY-4.0` |
| `skills/` | Each skill keeps the licence in its own folder (MIT or Apache-2.0) | — |

Full licence texts:
- CERN-OHL-S-2.0: https://ohwr.org/cern_ohl_s_v2.txt
- MIT: https://opensource.org/license/mit
- CC BY 4.0: https://creativecommons.org/licenses/by/4.0/legalcode

## MIT License (firmware, scripts, website code)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## Safety note

FANG contains a UV-C LED (280 nm). UV-C light is harmful to eyes and skin. Do not operate the optics outside the enclosure, and do not defeat the firmware interlocks. FANG is a design-stage prototype: it is not a certified aircraft maintenance tool, and any positive result must be confirmed by an approved laboratory method before maintenance action.
