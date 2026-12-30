# Third-Party Components

All runtime dependencies are stored locally in `vendor/`.

| Component | Version | License | Source |
| --- | --- | --- | --- |
| SheetJS Community Edition | 0.18.5 | Apache-2.0 | https://sheetjs.com/ |
| Plotly.js | 2.35.2 | MIT | https://github.com/plotly/plotly.js |
| Three.js and OrbitControls | r128 | MIT | https://github.com/mrdoob/three.js/tree/r128 |
| Papa Parse | 5.4.1 | MIT | https://github.com/mholt/PapaParse |
| Lucide | 0.468.0 | ISC | https://github.com/lucide-icons/lucide |
| fmin | 0.0.2 | BSD-3-Clause | https://github.com/benfred/fmin |

The PEC-backed impedance calculation and Smith chart grid follow the user's existing `smith/smith-web-ui` project. The original project is not modified.

fmin is used for Nelder-Mead optimization of Debye/Cole-Cole relaxation frequencies, Cole-Cole broadening parameters and Lorentz resonance/damping parameters. Its copyright and license are included in `vendor/fmin.LICENSE`. The dielectric models and their scientific limitations are documented in `LOSS_METHOD.md`.
