# mPadFooting — design basis and review record

Route `t/pad-footing/`, design file `.mpad`, schema 1. Engineering preview (WIP).

## Scope

One rectangular column on an isolated rectangular pad with a horizontal base and homogeneous ground.
Actions are entered already combined (ULS and SLS pairs) at the top of the footing, excluding footing and
cover weight. Batch load cases share geometry, materials and resistances; the DA1 helper builds C1/C2 from
one permanent and one leading variable action.

| Check | Basis |
| --- | --- |
| Soil contact | Rigid base, compression-only affine pressure, Newton solution of N, Mx, My (`contact.mjs`) |
| Bearing | EN 1997-1 §6.5.2 effective area B′L′; supplied qRd or Annex D drained/undrained (`annex-d.mjs`) |
| Sliding | §6.5.3 μd·N or Annex D (δd = ratio·φ′d; undrained min(A′cu, 0.4V)); no passive resistance |
| SLS | Peak contact pressure, contact loss, optional FS indicators, elastic settlement screening |
| Flexure | EN 1992-1-1 §6.1 stress block λ = 0.8, η = 1; 1 m strips at the column face |
| One-way shear | §6.2.2 at d from the face, vRd,c without av/2d enhancement |
| Punching | §6.4.4(2) scan of 80 rounded perimeters to min(2d, clear cantilever), W-based β (§6.4.3); face §6.4.5(3) |
| Detailing | §9.2.1.1 As,min, §9.3.1.1(3) spacing 2h ≤ 250 mm, §8.4 straight anchorage at full fyd |
| Cracking | §7.3.4 screening (kt = 0.4, k1 = 0.8, k2 = 0.5), optional |

Unit conventions: B, L in m; thicknesses, covers, offsets and bars in mm; kN, kNm and kPa.
Mx/My are signed so that positive values increase pressure toward +Y/+X.

## Review of the standalone v1.0 file (December 2026)

Changes made during integration:

1. **Sliding normal force (unconservative).** v1.0 used the ULS base normal force including footing and
   cover weight × γG = 1.35. These permanent actions are favourable for sliding, so the engine now uses
   γ = min(γG, 1.0) on them for the sliding check only (`r.Nslide`). Bearing still uses γG. With γG = 1.0
   (DA1 C2) the results are unchanged.
2. **Load outside the column (rows lost).** v1.0 kept only the `Geotechnical` group when the load point
   left the column footprint, which also dropped EQU, SLS stability and settlement rows. Only the EC2
   structural rows are now removed.
3. **DA1 C2 uplift factor.** The helper now sets γU = 1.0 in C2 (all permanent actions at 1.0 in A2).
4. **Spacing reference.** The 2h ≤ 250 mm limit is the §9.3.1.1(3) recommended value near concentrated
   loads, not a project-only limit; the reference text was corrected.
5. **UX.** Ground and strip models are selects instead of numeric codes; secondary ground, partial-factor,
   uplift, SLS and EQU inputs are collapsed; inline handlers replaced by delegated actions.

Items reviewed and retained: contact solver equilibrium (residual < 1e-7), Annex D factors and the
inclination exponent m for H at any plan angle, rounded-perimeter W (reduces to Eq. 6.41 at a = 2d),
Table 6.1 k interpolation, the residual-moment punching approach (upper-bound screening for biaxial
moments), crack-width parameters.

Open items for the engineer of record:

- Uplift γU is applied on every check. It is favourable for bearing; confirm the factor for the bearing
  combination (a single γU cannot be unfavourable for both sliding and bearing).
- Edge/corner punching is not implemented; the tool flags REVIEW when the 2d perimeter leaves the base.
- Biaxial punching uses summed uniaxial increments, not Eq. 6.43.
- No Canvas worksheet report yet: the platform Report button prints the native A4 report.

## Verification

`npm test` runs `tools/pad-footing/test/calculate.test.mjs`:

- MPA The Concrete Centre Lecture 10 (11 quantities) and STATIX pad example Part B (11 quantities, plus
  the documented conservative Y-strip difference), 2 % relative tolerance.
- JRC EUR 26227 Table A.3.1 Nq, Nγ for φ′k = 38° (DA1 C1, C2), 0.5 %.
- Closed-form contact cases (full contact N/A ± 6M/BL², triangular partial contact), biaxial equilibrium.
- Regression tests for the review changes above.

Golden-master comparison during integration: the refactored engine reproduced v1.0 on 397 randomised
designs; the only differences were the intended changes 1, 2 and 4.
