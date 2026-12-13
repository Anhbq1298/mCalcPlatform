// Input range checks for mPadFooting. Throws with a user-facing message; returns nothing on success.
// Ranges follow the scope of the calculation (fck ≤ 50 MPa stress block, Annex D horizontal base).
export function validate(p) {
  if (Object.values(p).some(v => !Number.isFinite(v))) throw new Error('Fill all numeric inputs.');
  const groundOk = [0, 1, 2].includes(p.groundMode) && p.phiK > 0 && p.phiK < 45 && p.cohK >= 0 && p.cuK > 0
    && p.gammaEff >= 0 && p.qOver >= 0 && Math.min(p.gPhi, p.gC, p.gCu, p.gR, p.gRh) >= 1
    && p.deltaRatio >= 0 && p.deltaRatio <= 1 && p.uplift >= 0 && p.gU >= 0 && p.accp >= 0 && p.accp <= 1
    && p.slFS >= 0 && p.otFS >= 0 && p.Es >= 0 && p.nuSoil >= 0 && p.nuSoil < 0.5 && p.settLim > 0 && p.settI > 0
    && p.slN >= 0 && p.equDx >= 0 && p.equDy >= 0 && p.equRx >= 0 && p.equRy >= 0 && p.crackLim >= 0
    && [0, 1].includes(p.stripMode) && p.ptx >= 0 && p.pty >= 0 && p.stx > 0 && p.sty > 0
    && p.ptx <= p.stx && p.pty <= p.sty && p.top + p.ptx + p.pty + p.cover + p.px + p.py < p.h;
  if (!groundOk) throw new Error('Invalid ground / top reinforcement parameters.');
  const cx = p.cx / 1000, cy = p.cy / 1000;
  const dx = p.h - p.cover - p.px / 2, dy = p.h - p.cover - p.px - p.py / 2;
  const sectionOk = p.B > cx && p.L > cy
    && Math.min(cx, cy, dx, dy, p.cover, p.top, p.px, p.py, p.sx, p.sy, p.qallow, p.gc, p.gs, p.acc, p.gW, p.vmax) > 0
    && p.qRd >= 0 && p.gcw >= 0 && p.fck >= 12 && p.fck <= 50 && p.fyk >= 400 && p.fyk <= 600 && p.mu >= 0
    && p.surcharge >= 0 && p.minContact >= 0 && p.minContact <= 100 && p.beta >= 1 && p.acc <= 1 && p.vmax <= 0.5
    && p.sx >= p.px && p.sy >= p.py && p.cover + p.px + p.py + p.top < p.h;
  if (!sectionOk) {
    throw new Error('Invalid geometry or materials. Supported fck 12–50 MPa, fyk 400–600 MPa; positive dimensions and resistances.');
  }
}
