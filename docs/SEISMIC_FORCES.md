# mSeismicForces — design basis and review record

Route `t/seismic-forces/`, design file `.mseis`, schema 1. Engineering preview (WIP).
Replaces the two standalone files mSeismicForcesLFRS v1.0 and mSeismicForcesNonLFRS v1.0, which shared
one engine and differed only in a mode flag. The design record stores `mode: 'story' | 'comp'`; the
Import v1.0 button reads `.msflfrs`, `.msfnonlfrs` and legacy `.msf` files.

## Scope

Horizontal seismic actions only; no member resistance, drift or foundation checks.

| Mode | Basis |
| --- | --- |
| Building · LFRS | EN 1998-1 §4.3.3.2 lateral force method: Fb = Sd(T1)·W·λ/g, Fi ∝ Wi·zi, storey shear, overturning at each storey bottom, ±0.05L⊥ accidental torsion (§4.3.2, §4.3.3.3.3) |
| Components · non-LFRS | EN 1998-1 §4.3.5 Eqs. 4.24–4.25, Table 4.4 qa limits; resonance, rigid or manual Ta |
| Spectrum (SG) | BC3:2013 ground C/D/S1, agR = 0.175 m/s²; conventions: BC3 + β floor (default), BC3 literal, or EC8 §3.2.2.5 with SG parameters |
| Spectrum (EC) | EN 1998-1 §3.2.2.5, Type 1 presets; Custom ground for Type 2 or National Annex values |

## Review of the standalone v1.0 files (December 2026)

The spectrum, λ, eligibility, distribution, torsion and component equations were checked against the
clauses above and are unchanged. The refactored engine reproduces the original verification suite
exactly (439 building and 30 component checks, identical values and pass/fail).

Changes made during integration:

1. The Singapore profile now enforces the BC3 presets (agR, γI from class, S, TB, TC, TD, β) inside the
   engine instead of relying on disabled form fields.
2. Added an applicability note: when torsion is not modelled explicitly, §4.3.3.2.4 (δ = 1 + 0.6x/Le) is
   the alternative to the floor torques; the vertical component (§4.3.3.5.2) is not calculated.
3. The BCA Fig. 10 cumulative torque at index 14 (printed 38,084 kNm) is checked against the consistent
   37,984 kNm = 35,399 + 2,585; this is now documented in `verification-data.mjs`.
4. MathJax (2.1 MB inline per file) replaced by the platform's mathlive renderer; the empty
   "component force vs elevation" chart was removed.
5. Pure `analyse(state)` separated from rendering; inline handlers replaced by delegated actions.

Open items for the engineer of record:

- 2013 Singapore NA basis only; the consolidated 2021 NA is not verified.
- EN 1998-1 Type 1 spectrum presets only.
- Component forces use the simplified §4.3.5.2 expression; critical items need floor response spectra.
- No Canvas worksheet report yet: the platform Report button prints the native page; LaTeX and CSV
  exports remain available.

## Verification

`npm test` runs `tools/seismic-forces/test/seismic.test.mjs`: the full suite in both modes (JRC 2012
worked example Table 2.6.2, BCA BC3:2013 25-storey example, BC3 Fig. 3–5 ordinates, Hilti MEP manual
§2.4, analytical spectrum, λ, eligibility, scope, mass and distribution checks), example states, preset
enforcement and v1.0 file migration. Documented source variances are reported separately, not as passes.
