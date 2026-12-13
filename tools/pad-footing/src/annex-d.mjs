// EN 1997-1:2004 Annex D bearing resistance and §6.5.3 sliding resistance.
// B, L: effective dimensions B′, L′ (m) in X and Y. V: design vertical load for bearing (kN).
// Vslide: design vertical load for sliding, with favourable permanent actions (kN); defaults to V.
// Horizontal base and ground surface; no depth, base-inclination or ground-inclination factors.
export function annexD(p, B, L, V, Hx, Hy, Vslide = V) {
  const H = Math.hypot(Hx, Hy), A = B * L, b = Math.min(B, L), r = b / Math.max(B, L);
  const Vs = p.slN > 0 ? Math.min(p.slN, Vslide) : Vslide;
  if (p.groundMode === 2) {
    // D.3 undrained: R/A′ = (π + 2) cu bc sc ic + q; §6.5.3(12) sliding limited to 0.4 V where water may enter.
    const cu = p.cuK / p.gCu, sc = 1 + 0.2 * r;
    const ic = H <= A * cu ? 0.5 * (1 + Math.sqrt(Math.max(0, 1 - H / (A * cu)))) : 0;
    return {
      qrd: H > A * cu ? 0 : ((Math.PI + 2) * cu * sc * ic + p.qOver) / p.gR,
      hrd: Math.min(cu * A, 0.4 * Vs) / p.gRh,
      cu, sc, ic, A,
    };
  }
  // D.4 drained.
  const phi = Math.atan(Math.tan(p.phiK * Math.PI / 180) / p.gPhi), c = p.cohK / p.gC, t = Math.tan(phi);
  const Nq = Math.exp(Math.PI * t) * Math.tan(Math.PI / 4 + phi / 2) ** 2;
  const Nc = (Nq - 1) / t, Ng = 2 * (Nq - 1) * t;
  const sq = 1 + r * Math.sin(phi), sc = (sq * Nq - 1) / (Nq - 1), sg = 1 - 0.3 * r;
  // m for H inclined at θ to L′: m = mL cos²θ + mB sin²θ. Ratio B/L here is X/Y, which reproduces the
  // B′ ≤ L′ convention whichever plan dimension is shorter.
  const mB = (2 + B / L) / (1 + B / L), mL = (2 + L / B) / (1 + L / B);
  const m = H > 0 ? (mB * Hx * Hx + mL * Hy * Hy) / (H * H) : mB;
  const D = V + A * c / t, f = Math.max(0, 1 - H / D);
  const iq = f ** m, ig = f ** (m + 1), ic = Math.max(0, iq - (1 - iq) / (Nc * t));
  return {
    qrd: H >= D ? 0 : (c * Nc * sc * ic + p.qOver * Nq * sq * iq + 0.5 * p.gammaEff * b * Ng * sg * ig) / p.gR,
    hrd: Vs * Math.tan(phi * p.deltaRatio) / p.gRh,
    phi, c, Nq, Nc, Ng, sq, sc, sg, iq, ic, ig, m, A,
  };
}
