// Detailed calculation (step-by-step equations) for both modes. Reads the analysis result only.
import { G, COMPONENT_TYPES } from './spectrum.mjs';
import { TX, esc, sum, f, val, equation, detail, note, header, pair, spec, common } from './detail-kit.mjs';

function story(l, open) {
  const { p, R } = l, rows = R.out, sg = p.profile === 'sg', bc = sg && p.sgMethod !== 'na', N = rows.length;
  const cut = sg ? 2 : Math.min(4 * p.tc, 2);
  let a = detail(open, 'basis', '01 · Design basis and applicability', l.eligible ? 'ELF eligibility confirmed by inputs' : 'ELF ineligible — illustrative only',
    common(p) + note(`Period limit used by the engine: ${sg ? 'T₁ &lt; 2 s (BC3)' : 'T₁ ≤ min(4T<sub>C</sub>, 2 s)'} = ${f(cut)} s. T<sub>1,X</sub> = ${f(p.tx)} s; T<sub>1,Y</sub> = ${f(p.ty)} s. Regular in elevation: ${l.regular ? 'confirmed' : 'not confirmed'}; higher modes insignificant: ${l.modal ? 'confirmed' : 'not confirmed'}.`)
    + (sg ? note(`BC3 height/ground/class screening: H<sub>hab</sub> = ${f(l.hScope)} m (${l.hInput ? 'entered' : 'assumed highest modelled level'}); ${l.applicable ? 'screen triggered' : 'screen not triggered'}; ${l.major ? 'existing / very major A&amp;A — manual review required.' : 'new building basis.'}`) : '')
    + note('Eligibility concerns the analysis method only; it is not a resistance or compliance check.'), true);
  const massRows = rows.map(r => [esc(r.name), f(r.z), l.direct ? 'Direct W' : `${f(r.G)} + ${f(r.psi)} × ${f(r.phi)} × ${f(r.Q)}`, f(r.w), `${f(r.w)} × ${f(r.z)}`, f(r.w * r.z)]);
  const tableHtml = (headers, body) => `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>`;
  a += detail(open, 'mass', '02 · Seismic weight and distribution denominator', `W = ${val(R.W, 'kN')}`,
    note(l.direct ? 'Direct seismic weights entered; no G/Q conversion applied.' : 'Wᵢ = Gᵢ + ψ₂ᵢφᵢQᵢ (EC8 §3.2.4 / §4.2.4).')
    + `<div class="tablewrap calc-mass"><table>${tableHtml(['Level', 'z (m)', 'Wᵢ substitution (kN)', 'Wᵢ (kN)', 'Wᵢzᵢ substitution', 'Wᵢzᵢ (kNm)'], massRows)}</table></div>`
    + equation('Total seismic weight', TX`W=\sum_i W_i`, TX`\text{Sum of ${N} weights}`, R.W, 'kN')
    + equation('Seismic mass', TX`m=\frac{W}{g}`, TX`\frac{${f(R.W)}}{${f(G)}}`, R.W / G, 't')
    + equation('Distribution denominator', TX`D=\sum_i W_i z_i`, TX`\text{Sum of ${N} products}`, R.D, 'kNm'), true);
  a += detail(open, 'spectrum', '03 · Design response spectrum', `S<sub>d,X</sub> = ${f(R.sx)} · S<sub>d,Y</sub> = ${val(R.sy, 'm/s²')}`,
    pair(spec(p, p.tx, p.qx, R.sx), spec(p, p.ty, p.qy, R.sy)), true);
  const base = (T, S, L, B) => note(`λ = 0.85 if N > 2 and T₁ ${bc ? '&lt;' : '≤'} 2T<sub>C</sub>; otherwise λ = 1. N = ${N}, T₁ = ${f(T)} s, 2T<sub>C</sub> = ${f(2 * p.tc)} s → λ = ${f(L)}.`)
    + equation('Base shear coefficient', TX`C_s=\frac{S_d\lambda}{g}`, TX`\frac{${f(S)}\times ${f(L)}}{${f(G)}}`, B / R.W)
    + equation('Base shear', TX`F_b=\frac{S_d(T_1)W\lambda}{g}`, TX`\frac{${f(S)}\times ${f(R.W)}\times ${f(L)}}{${f(G)}}`, B, 'kN', 'EC8 §4.3.3.2.2');
  a += detail(open, 'base', '04 · Base shear in both directions', `X ${val(R.bx, 'kN')} · Y ${val(R.by, 'kN')}`,
    pair(base(p.tx, R.sx, R.lx, R.bx), base(p.ty, R.sy, R.ly, R.by)), true);
  a += header('05 · Storey-by-storey calculation', 'Select any level to inspect both directions');
  const perAxis = (r, i, k) => {
    const up = rows[i + 1], z0 = i ? rows[i - 1].z : 0, B = k === 'x' ? R.bx : R.by, F = r['f' + k], V = r['v' + k], M = r['m' + k];
    const L = r[k === 'x' ? 'ly' : 'lx'], tor = r['tor' + k], cum = r['cumtor' + k];
    const Vup = up ? up['v' + k] : 0, Mup = up ? up['m' + k] : 0, Tup = up ? up['cumtor' + k] : 0;
    return equation('Floor force', TX`F_i=F_b\frac{W_i z_i}{D}`, TX`${f(B)}\times\frac{${f(r.w)}\times ${f(r.z)}}{${f(R.D)}}`, F, 'kN', 'EC8 §4.3.3.2.3')
      + equation('Storey shear', TX`V_i=F_i+V_{i+1}`, `${f(F)} + ${f(Vup)}`, V, 'kN')
      + equation('Overturning at storey bottom', TX`M_i=M_{i+1}+V_i(z_i-z_{i-1})`, `${f(Mup)} + ${f(V)} × (${f(r.z)} − ${f(z0)})`, M, 'kNm')
      + equation('Accidental eccentricity', TX`e_a=0.05L_{\perp}`, `0.05 × ${f(L)}`, 0.05 * L, 'm', 'EC8 §4.3.2')
      + equation('Floor torque magnitude', TX`\lvert T_{z,i}\rvert=e_a F_i`, `${f(0.05 * L)} × ${f(F)}`, tor, 'kNm')
      + equation('Cumulative torque magnitude', TX`\left|\sum T_z\right|_i=|T_{z,i}|+\left|\sum T_z\right|_{i+1}`, `${f(tor)} + ${f(Tup)}`, cum, 'kNm');
  };
  rows.slice().reverse().forEach((r, j) => {
    const i = N - 1 - j;
    a += detail(open, 'row-' + i, `${esc(r.name)} · z = ${val(r.z, 'm')}`, `F<sub>X</sub> ${f(r.fx, 3)} · F<sub>Y</sub> ${val(r.fy, 'kN')}`,
      equation('Distribution fraction', TX`\frac{W_i z_i}{D}`, TX`\frac{${f(r.w)}\times ${f(r.z)}}{${f(R.D)}}`, r.w * r.z / R.D) + pair(perAxis(r, i, 'x'), perAxis(r, i, 'y')), j === 0);
  });
  const sx = sum(rows.map(r => r.fx)), sy = sum(rows.map(r => r.fy));
  a += detail(open, 'balance', '06 · Equilibrium and load combinations', 'ΣF = F<sub>b</sub> in each direction',
    pair(equation('Force balance', TX`\Delta F_X=\sum_i F_{X,i}-F_{b,X}`, `${f(sx)} − ${f(R.bx)}`, sx - R.bx, 'kN'),
      equation('Force balance', TX`\Delta F_Y=\sum_i F_{Y,i}-F_{b,Y}`, `${f(sy)} − ${f(R.by)}`, sy - R.by, 'kN'))
    + note('Apply accidental torsion signs consistently over the height. Combine directional effects ±E<sub>X</sub> ± 0.3E<sub>Y</sub> and ±0.3E<sub>X</sub> ± E<sub>Y</sub> (or SRSS where appropriate); these are action combinations, not member checks. For BC3 §5.1 retain the project gravity and imperfection requirements. No resistance, drift or foundation verification performed.'), true);
  return a;
}

function component(l, open) {
  const { p, H, pm, a, rows } = l;
  const mode = pm === 'res' ? 'Resonance envelope (Tₐ/T₁ = 1 independently in X and Y)' : pm === 'rigid' ? 'Rigid component (Tₐ/T₁ = 0)' : 'Manual component natural period';
  let text = detail(open, 'basis', '01 · Supporting building and design acceleration', `αS = ${f(a)}`,
    common(p) + note(`H = ${f(H)} m; T<sub>1,X</sub> = ${f(p.tx)} s; T<sub>1,Y</sub> = ${f(p.ty)} s. Period mode: ${mode}. No building behaviour factor q is applied to component forces.`), true);
  text += header('02 · Component-by-component calculation', 'EC8 §4.3.5 · Equations (4.24) and (4.25)');
  const axis = (r, k) => {
    const T = k === 'x' ? p.tx : p.ty, v = r[k], z = r.z / H, A = 3 * (1 + z) / (1 + (1 - v.r) ** 2) - 0.5;
    const ratio = pm === 'res' ? TX`\frac{${f(T)}}{${f(T)}}` : pm === 'rigid' ? TX`\frac{0}{${f(T)}}` : TX`\frac{${f(r.ta)}}{${f(T)}}`;
    return equation('Period ratio', TX`r=\frac{T_a}{T_1}`, ratio, v.r)
      + equation('Raw dynamic amplification', TX`A=\frac{3(1+z/H)}{1+(1-r)^2}-0.5`, TX`\frac{3(1+${f(z)})}{1+(1-${f(v.r)})^2}-0.5`, A)
      + equation('Seismic coefficient with lower bound', TX`S_a=\alpha S\max(1,A)`, `${f(a)} × max(1, ${f(A)})`, v.sa, '', 'EC8 Eq. (4.25)')
      + equation('Horizontal component force', TX`F_a=\frac{S_a W_a\gamma_a}{q_a}`, TX`\frac{${f(v.sa)}\times ${f(r.w)}\times ${f(r.ga)}}{${f(r.qa)}}`, v.f, 'kN', 'EC8 Eq. (4.24)');
  };
  const gov = rows.reduce((x, y) => y.env > x.env ? y : x, rows[0]);
  rows.forEach((r, i) => {
    text += detail(open, 'row-' + i, `${esc(r.name)} · ${val(r.z, 'm')}`, `F<sub>a,env</sub> = ${val(r.env, 'kN')}`,
      note(`${esc(COMPONENT_TYPES[r.type]?.[0] ?? 'Unclassified component')} · W<sub>a</sub> = ${val(r.w, 'kN')} · γ<sub>a</sub> = ${f(r.ga)} · q<sub>a</sub> = ${f(r.qa)}${r.critical ? ' · Critical item: screening only.' : ''}`)
      + equation('Relative elevation', TX`\frac{z}{H}`, TX`\frac{${f(r.z)}}{${f(H)}}`, r.z / H) + pair(axis(r, 'x'), axis(r, 'y'))
      + equation('Component envelope', TX`F_{a,\mathrm{env}}=\max(F_{a,X},F_{a,Y})`, `max(${f(r.x.f)}, ${f(r.y.f)})`, r.env, 'kN'), r === gov);
  });
  text += detail(open, 'envelope', '03 · Governing horizontal component action', `${esc(gov.name)} · ${val(gov.env, 'kN')}`,
    equation('Maximum of component envelopes', TX`F_{\max}=\max_i(F_{a,\mathrm{env},i})`, TX`\text{Maximum of ${rows.length} envelopes}`, gov.env, 'kN')
    + note('The envelope is not a combined biaxial action. Check attachment, anchorage, centre of mass, drift compatibility and load transfer separately. Critical / dangerous items require project-specific dynamic assessment. Secondary structural members are outside this calculation scope.'), true);
  return text;
}

// open: Map of step key → open flag.
export const detailHtml = (last, open) => last.kind === 'story' ? story(last, open) : component(last, open);
