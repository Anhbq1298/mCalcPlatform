// CSV and LaTeX exports of an analysis result (pure string builders).
const raw = (x, d = 2) => Math.abs(x) > 0 && Math.abs(x) < 0.01 ? Number(x).toExponential(2) : Number(x).toFixed(Math.min(2, d));
const csvCell = v => '"' + String(v).replace(/"/g, '""') + '"';

export function resultsCsv(last) {
  const rows = last.kind === 'story'
    ? [['Level', 'z_m', 'W_kN', 'Fx_kN', 'Fy_kN', 'Vx_kN', 'Vy_kN', 'OTMx_kNm', 'OTMy_kNm', 'Tz_X_kNm', 'Tz_Y_kNm', 'CumTz_X_kNm', 'CumTz_Y_kNm', 'Status'],
      ...last.R.out.map(r => [r.name, r.z, r.w, r.fx, r.fy, r.vx, r.vy, r.mx, r.my, r.torx, r.tory, r.cumtorx, r.cumtory,
        last.eligible ? 'ELF eligible (user confirmed); 2013 basis only' : 'ILLUSTRATIVE ONLY - ELF ineligible'])]
    : [['Component', 'z_m', 'W_kN', 'SaX', 'SaY', 'Fx_kN', 'Fy_kN', 'Envelope_kN', 'Status'],
      ...last.rows.map(r => [r.name, r.z, r.w, r.x.sa, r.y.sa, r.x.f, r.y.f, r.env, r.critical ? 'SCREENING ONLY' : 'Simplified action only'])];
  return rows.map(r => r.map(csvCell).join(',')).join('\r\n');
}

const texEscape = s => String(s).replace(/[^\x20-\x7E]/g, ' ').replace(/[\\{}%$#&_~^]/g, c => ({ '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}',
  '%': '\\%', $: '\\$', '#': '\\#', '&': '\\&', _: '\\_', '~': '\\textasciitilde{}', '^': '\\textasciicircum{}' }[c]));

function storyTex(last) {
  const { p, R } = last;
  const spectrumTex = p.profile === 'sg' && p.sgMethod !== 'na'
    ? String.raw`\[S_d(T)=\gamma_I S_{e,R}(T)/q\quad\text{(BC3 3.2)}\]
The chosen spectrum convention is stated in the applicability notes; the literal BC3 profile has no floor, while the conservative combined profile applies the EC8/2013 NA floor.
`
    : String.raw`\[S_d(T)=\begin{cases}a_g S[2/3+(T/T_B)(2.5/q-2/3)]&T<T_B\\a_g S(2.5/q)&T_B\le T\le T_C\\\max(\beta a_g,a_g S(2.5/q)T_C/T)&T_C<T\le T_D\\\max(\beta a_g,a_g S(2.5/q)T_CT_D/T^2)&T>T_D\end{cases}\]
`;
  const desc = R.out.slice().reverse();
  return String.raw`\section*{Storey forces}
\[W_i=G_i+\psi_{2i}\varphi_i Q_i,\qquad F_b=\frac{S_d(T_1)}{g}W\lambda,\qquad F_i=F_b\frac{W_i z_i}{\sum_j W_j z_j}\]
` + spectrumTex
    + `$q_X=${p.qx}$, $q_Y=${p.qy}$, $W=${raw(R.W)}$ kN, $\\lambda_X=${R.lx}$, $\\lambda_Y=${R.ly}$.\\\\\n$S_{dX}=${raw(R.sx, 5)}$ m/s$^2$, $S_{dY}=${raw(R.sy, 5)}$ m/s$^2$.\\\\\n$F_{bX}=${raw(R.bx)}$ kN, $F_{bY}=${raw(R.by)}$ kN.\n`
    + String.raw`\begin{longtable}{lrrrrrr}\toprule
Level & $z$ (m)&$W$ (kN)&$F_X$&$F_Y$&$V_X$&$V_Y$\\\midrule\endhead
` + desc.map(r => [texEscape(r.name), r.z, ...[r.w, r.fx, r.fy, r.vx, r.vy].map(v => raw(v))].join(' & ') + '\\\\\n').join('')
    + String.raw`\bottomrule\end{longtable}
\[V_i=\sum_{j\ge i} F_j,\quad M_i=\sum_{j\ge i}F_j(z_j-z_{i-1}),\quad T_{z,i}=\pm0.05L_{\perp,i}F_i\]
\begin{longtable}{lrrrr}\toprule
Level & $M_X^*$ & $M_Y^*$ & $|T_{z,X}|$ & $|T_{z,Y}|$\\\midrule\endhead
` + desc.map(r => [texEscape(r.name), ...[r.mx, r.my, r.torx, r.tory].map(v => raw(v))].join(' & ') + '\\\\\n').join('')
    + String.raw`\bottomrule\end{longtable}
All moments in kNm; $M_X^*,M_Y^*$ refer to the source force direction, not global moment axes.
`;
}

function componentTex(last) {
  return String.raw`\section*{Non-structural components}
\[\alpha=\gamma_I a_{gR}/g,\quad S_a=\max\left[\alpha S,\alpha S\left(\frac{3(1+z/H)}{1+(1-T_a/T_1)^2}-0.5\right)\right],\qquad F_a=\frac{S_aW_a\gamma_a}{q_a}\]
` + `$H=${last.H}$ m; $\\alpha S=${raw(last.a, 6)}$; period mode: ${texEscape(last.pm)}.\n`
    + String.raw`\begin{longtable}{lrrrrrr}\toprule
Component & $W_a$ & $z$ & $\gamma_a$ & $q_a$ & $F_X$ & $F_Y$\\\midrule\endhead
` + last.rows.map(r => [texEscape(r.name), ...[r.w, r.z, r.ga, r.qa, r.x.f, r.y.f].map(v => raw(v, 3))].join(' & ') + '\\\\\n').join('')
    + String.raw`\bottomrule\end{longtable}
Forces and weights in kN, elevation in m. No anchor resistance check.
`;
}

export function calculationTex(last, project, version) {
  const { p } = last;
  let tex = String.raw`\documentclass[11pt,a4paper]{article}
\usepackage[margin=19mm]{geometry}
\usepackage{amsmath,booktabs,longtable,xcolor}
\usepackage{hyperref}
\definecolor{accent}{HTML}{2B3A8C}
\begin{document}
\noindent{\Large\color{accent}\textbf{mSeismicForces v${version}}}\\
Horizontal seismic action calculation\\[5pt]
` + `Project: ${texEscape(project)}\\\\\nProfile: ${texEscape(p.profile === 'sg' ? 'Singapore BC3:2013' : 'EN 1998-1 custom')} / ${texEscape(p.ground)}.\\\\\n`
    + String.raw`\section*{Input parameters}
` + `$a_{gR}=${p.ag}$ m/s$^2$, $\\gamma_I=${p.gi}$, $S=${p.S}$, $T_B=${p.tb}$ s, $T_C=${p.tc}$ s, $T_D=${p.td}$ s, $T_{1X}=${p.tx}$ s, $T_{1Y}=${p.ty}$ s.\n\\section*{Applicability and limitations}\n`
    + last.alerts.map(a => texEscape(a.text) + '\\par\n').join('');
  tex += last.kind === 'story' ? storyTex(last) : componentTex(last);
  return tex + String.raw`\section*{References}
EN 1998-1:2004, clauses 3.2.2, 4.3.2, 4.3.3 and 4.3.5; Singapore BCA BC3:2013, sections 3--5. Confirm the licensed Singapore NA edition before design use.\par
\url{https://isomer-user-content.by.gov.sg/338/d7092c1f-3b73-4e1c-a6ab-58a71a16d278/bc3-2013.pdf}
\end{document}`;
}
