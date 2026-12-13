// Response spectra and lateral-force eligibility rules.
// EN 1998-1:2004 §3.2.2.2 (elastic, η = 1), §3.2.2.5 (design), §4.3.3.2; Singapore BC3:2013 §3.
export const G = 9.81;

// [S, TB, TC, TD]. Singapore BC3:2013 ground types (Table 1); EN 1998-1 Table 3.2 (Type 1 spectrum).
export const SG = { C: [1.6, 0.4, 1.1, 10.4], D: [2.5, 0.9, 1.6, 4.6], S1: [3.2, 1.6, 2.4, 2.4] };
export const EC = { A: [1, 0.15, 0.4, 2], B: [1.2, 0.15, 0.5, 2], C: [1.15, 0.2, 0.6, 2], D: [1.35, 0.2, 0.8, 2],
  E: [1.4, 0.15, 0.5, 2], Custom: [1.35, 0.15, 0.5, 2] };
export const SG_AGR = 0.175; // m/s², BC3:2013 §3.1
export const EC_IMPORTANCE = [[0.8, 'I'], [1, 'II'], [1.2, 'III'], [1.4, 'IV']];
export const SG_IMPORTANCE = [[1, 'Ordinary'], [1.4, 'Special']];

// EN 1998-1 Table 4.4: [label, maximum qa].
export const COMPONENT_TYPES = [
  ['Parapet / cantilever ornament', 1], ['Sign / billboard', 1], ['Unbraced mast / tank > half height', 1],
  ['Interior / exterior wall', 2], ['Partition / facade', 2], ['Mast / tank braced at or above CoM / short cantilever', 2],
  ['Cabinet / book stack anchorage', 2], ['Suspended ceiling / light anchorage', 2], ['Other / MEP (justify qₐ independently)', 2],
];

// Elastic ordinate a_gR·S·f(T) (m/s²) without γI; η = 1 (5 % damping).
export function elastic(T, p) {
  const A = p.ag * p.S;
  return A * (T < p.tb ? 1 + 1.5 * T / p.tb : T <= p.tc ? 2.5 : T <= p.td ? 2.5 * p.tc / T : 2.5 * p.tc * p.td / (T * T));
}

// Design ordinate Sd(T) (m/s²). p.profile 'sg' with sgMethod 'bc3' (BC3 γI·Se/q with βag floor beyond TC),
// 'pure' (BC3 literal, no floor) or 'na' (EC8 §3.2.2.5 with SG parameters); 'ec' is EC8 §3.2.2.5.
export function spectrum(T, q, p) {
  if (p.profile === 'sg' && p.sgMethod !== 'na') {
    const v = elastic(T, p) * p.gi / q;
    return p.sgMethod !== 'pure' && T > p.tc ? Math.max(p.beta * p.ag * p.gi, v) : v;
  }
  const A = p.ag * p.gi * p.S, plate = 2.5 / q;
  if (T < p.tb) return A * (2 / 3 + T / p.tb * (plate - 2 / 3));
  if (T <= p.tc) return A * plate;
  return Math.max(p.beta * p.ag * p.gi, A * plate * p.tc / T * (T > p.td ? p.td / T : 1));
}

// §4.3.3.2.2(1): λ = 0.85 if T1 ≤ 2TC and the building has more than two storeys (BC3 convention: T1 < 2TC).
export const lam = (T, tc, N, sg = false) => N > 2 && (sg ? T < 2 * tc : T <= 2 * tc) ? 0.85 : 1;

// EN 1998-1 §3.2.4: ΣGk + ΣψE·Qk with ψE = φ·ψ2.
export const seismicWeight = (G0, Q, psi, phi) => G0 + psi * phi * Q;

// §4.3.3.2.1: T1 ≤ min(4TC, 2.0 s) and regular in elevation (BC3: T1 < 2 s).
export function lateralEligible(p, regular, higherModes) {
  const T = Math.max(p.tx, p.ty);
  return Boolean(regular && higherModes && (p.profile === 'sg' ? T < 2 : T <= Math.min(4 * p.tc, 2)));
}

// BC3:2013 Fig. 1: buildings above 20 m on ground D or S1, or on ground C when Special (γI = 1.4).
export const bc3Scope = (H, ground, gi) => H > 20 && (['D', 'S1'].includes(ground) || (ground === 'C' && gi === 1.4));

// §4.3.3.5.1 combination signs: ±E_X ± 0.3E_Y and ±0.3E_X ± E_Y.
export function directionCases() {
  return [[1, 0.3], [0.3, 1]].flatMap(([a, b]) => [-1, 1].flatMap(x => [-1, 1].map(y => [x * a, y * b])));
}
