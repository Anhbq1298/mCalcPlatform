// Soil contact pressure drawings: plan with corner pressures and X–X / Y–Y cuts through the column centre.
const num = (v, n = 2) => Number.isFinite(v) ? v.toFixed(n) : v === Infinity ? '∞' : '—';

function cutSvg(r, s, axis, uid, scaleMax) {
  const isX = axis === 'X', D = isX ? r.B : r.L, C = isX ? r.cx : r.cy, o = isX ? r.ox : r.oy, t = isX ? r.oy : r.ox;
  const lp = isX ? r.lx : r.ly;
  const q = z => isX ? s.q(z, t) : s.q(t, z);
  const raw = z => s.c[0] + s.c[1] * (isX ? z : t) / (r.B / 2) + s.c[2] * (isX ? t : z) / (r.L / 2);
  const a = 57, b = 383, base = 99, ph = 72, k = (b - a) / D, th = Math.min(42, r.h / 1000 * k);
  const xx = z => a + (z + D / 2) * k, yy = v => base + ph * v / scaleMax;
  const stations = [-D / 2, D / 2];
  const u = raw(-D / 2), v = raw(D / 2);
  if (u * v < 0) stations.splice(1, 0, -D / 2 + D * -u / (v - u));
  const pts = stations.map(z => `${xx(z)},${yy(q(z))}`).join(' ');
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 213" class="pressure-svg" role="img" aria-label="${axis} pressure distribution"><defs><pattern id="${uid}" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(35)"><rect width="6" height="6" fill="#eef1f5"/><line x1="0" y1="0" x2="0" y2="6" stroke="#2B3A8C" stroke-width="0.9"/></pattern><marker id="${uid}a" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5" fill="#2B3A8C"/></marker></defs><g font-family="Segoe UI,Arial" font-size="10" fill="#1f2a30"><text x="15" y="15" font-weight="600">${axis}–${axis} SECTION · ${isX ? 'Y' : 'X'} = ${num(t * 1000, 0)} mm</text><rect x="${a}" y="${base - th}" width="${b - a}" height="${th}" fill="#e4e8e6" stroke="#45534f"/><rect x="${xx(o - C / 2)}" y="34" width="${C * k}" height="${base - th - 34}" fill="#c9d1ce" stroke="#45534f"/><line x1="${xx(lp)}" y1="18" x2="${xx(lp)}" y2="32" stroke="#B8322A" stroke-width="1.8"/><path d="M${xx(lp) - 4} 26 l4 6 4 -6" fill="none" stroke="#B8322A"/><text x="${xx(lp) + 7}" y="26">N</text><line x1="${a + 7}" y1="${base - 6}" x2="${b - 7}" y2="${base - 6}" stroke="#59635e" stroke-width="1.8"/><polygon points="${a},${base} ${pts} ${b},${base}" fill="url(#${uid})" stroke="none"/><polyline points="${pts}" fill="none" stroke="#2B3A8C" stroke-width="1.7"/><line x1="${a - 6}" y1="${base}" x2="${b + 6}" y2="${base}" stroke="#1f2a30"/>`;
  for (let i = 1; i < 12; i++) {
    const z = -D / 2 + D * i / 12;
    if (q(z) > scaleMax * 0.045) out += `<line x1="${xx(z)}" y1="${yy(q(z))}" x2="${xx(z)}" y2="${base + 2}" stroke="#2B3A8C" stroke-width="0.8" marker-end="url(#${uid}a)"/>`;
  }
  for (const z of stations) {
    const x = xx(z), y = yy(q(z));
    out += `<text x="${x}" y="${Math.max(y + 13, base + 14)}" text-anchor="${z === -D / 2 ? 'end' : z === D / 2 ? 'start' : 'middle'}" fill="#2B3A8C" font-weight="600">${num(q(z), 1)}</text>`;
    if (z !== -D / 2 && z !== D / 2) out += `<line x1="${x}" y1="${base - 4}" x2="${x}" y2="${base + 25}" stroke="#59635e" stroke-dasharray="3 2"/><text x="${x}" y="${base + 35}" text-anchor="middle">zero contact</text>`;
  }
  return out + `<line x1="${a}" y1="189" x2="${b}" y2="189" stroke="#59635e"/><path d="M${a} 184 v10 M${b} 184 v10" stroke="#59635e"/><text x="220" y="201" text-anchor="middle">${num(D * 1000, 0)} mm · contact pressure (kPa)</text></g></svg>`;
}

function planSvg(r, s, uid) {
  const k = Math.min(210 / r.B, 145 / r.L), X = x => 220 + x * k, Y = y => 109 - y * k;
  const a = X(-r.B / 2), b = X(r.B / 2), top = Y(r.L / 2), bot = Y(-r.L / 2);
  const corners = [[-r.B / 2, -r.L / 2], [r.B / 2, -r.L / 2], [r.B / 2, r.L / 2], [-r.B / 2, r.L / 2]];
  let out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 235" class="pressure-svg" role="img" aria-label="Soil contact plan and corner pressures"><defs><pattern id="${uid}" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(35)"><rect width="6" height="6" fill="#edf0f4"/><path d="M0 0 V6" stroke="#2B3A8C" stroke-width="0.9"/></pattern></defs><g font-family="Segoe UI,Arial" font-size="11" fill="#1f2a30"><rect x="${a}" y="${top}" width="${b - a}" height="${bot - top}" fill="white" stroke="#45534f"/><polygon points="${s.poly.map(([x, y]) => `${X(x * r.B / 2)},${Y(y * r.L / 2)}`).join(' ')}" fill="url(#${uid})" stroke="#2B3A8C" stroke-width="1.4"/><path d="M${a - 12} ${Y(r.oy)} H${b + 12} M${X(r.ox)} ${top - 12} V${bot + 12}" stroke="#59635e" stroke-dasharray="5 3"/><text x="${b + 15}" y="${Y(r.oy) + 3}">X</text><text x="${X(r.ox) + 6}" y="${top - 15}">Y</text><rect x="${X(r.ox - r.cx / 2)}" y="${Y(r.oy + r.cy / 2)}" width="${r.cx * k}" height="${r.cy * k}" fill="#c9d1ce" stroke="#1f2a30"/><circle cx="${X(s.ex)}" cy="${Y(s.ey)}" r="3.2" fill="#B8322A" stroke="white"/><path d="M${X(r.lx) - 5} ${Y(r.ly)} h10 M${X(r.lx)} ${Y(r.ly) - 5} v10" stroke="#71408c" stroke-width="1.5"/>`;
  for (const [x, y] of corners) {
    out += `<circle cx="${X(x)}" cy="${Y(y)}" r="2.5" fill="#2B3A8C"/><text x="${X(x) + (x < 0 ? -7 : 7)}" y="${Y(y) + (y < 0 ? 11 : -5)}" text-anchor="${x < 0 ? 'end' : 'start'}" fill="#2B3A8C" font-weight="600">${num(s.q(x, y), 1)}</text>`;
  }
  return out + `<text x="220" y="211" text-anchor="middle">${num(r.B * 1000, 0)} × ${num(r.L * 1000, 0)} mm · corner pressure (kPa)</text><text x="220" y="226" text-anchor="middle" font-size="9">Hatch = compression contact · blank = uplift · red = resultant · cross = load</text></g></svg>`;
}

// r: calculate() result; s: r.U or r.S; uid: unique id prefix for SVG patterns.
export function pressureBlock(r, s, label, uid) {
  const full = s.area / (r.B * r.L) > 0.999999, scale = Math.max(r.U.max, r.S.max, 1);
  return `<div class="pressure-block"><div class="pressure-head"><b>${label} · Soil contact pressure (excludes water uplift)</b><span>${full ? 'FULL CONTACT' : 'PARTIAL CONTACT'} · ${num(100 * s.area / (r.B * r.L), 1)}%</span></div><div class="pressure-stats"><span>q<sub>min</sub> <b>${num(s.min, 1)}</b> kPa</span><span>q<sub>max</sub> <b>${num(s.max, 1)}</b> kPa</span><span>Contact <b>${num(s.area, 3)}</b> m²</span></div><div class="pressure-grid">${planSvg(r, s, uid + 'p')}${cutSvg(r, s, 'X', uid + 'x', scale)}${cutSvg(r, s, 'Y', uid + 'y', scale)}</div><div class="pressure-caption">Cuts through column centre. X/Y cuts share pressure scale (${num(scale, 1)} kPa maximum ordinate); qmax is the actual plan-corner maximum, not necessarily the cut maximum.</div></div>`;
}
