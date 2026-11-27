// Placeholder architectural sheets, drawn as SVG from the project type.
// Give a drawing a `file` in data.js and the real PDF / image opens instead.
import { esc } from './data.js';

const W = 800, H = 560, INK = '#2e2a25', GOLD = '#a9843f', PAPER = '#fdfcf9';
const L = (x1, y1, x2, y2, c = 'thin') => `<line class="${c}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const R = (x, y, w, h, c = 'thick') => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
const T = (x, y, s, a = 'start', size = 10) => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${size}">${esc(s)}</text>`;
const range = n => [...Array(n).keys()];

function dim(x1, x2, y, label) {
  return L(x1, y, x2, y) + L(x1, y - 5, x1, y + 5) + L(x2, y - 5, x2, y + 5) + T((x1 + x2) / 2, y - 5, label, 'middle');
}
function levels(x, ys) {
  return ys.map(([y, s]) => L(x, y, x + 26, y) + `<path class="thin" d="M${x + 26},${y} l6,-6 l6,6 z"/>` + T(x + 44, y + 3, s)).join('');
}

function plan(p) {
  const tall = p.type === 'tower', round = p.type === 'stadium';
  const w = tall ? 290 : 520, h = tall ? 290 : 230, x = (W - 40 - w) / 2 + 10, y = tall ? 90 : 130;
  const nx = tall ? 5 : 9, ny = tall ? 5 : 4;
  let s = round ? `<ellipse class="thick" cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}"/><ellipse class="thin" cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2 - 70}" ry="${h / 2 - 55}"/>` : R(x, y, w, h);
  range(nx).forEach(i => {
    const gx = x + i * w / (nx - 1);
    s += L(gx, y - 34, gx, y + h + 14, 'dash') + `<circle class="thin" cx="${gx}" cy="${y - 44}" r="10"/>` + T(gx, y - 40.5, String.fromCharCode(65 + i), 'middle');
    if (!round) range(ny).forEach(j => { s += `<rect class="fill" x="${gx - 3.5}" y="${y + j * h / (ny - 1) - 3.5}" width="7" height="7"/>`; });
  });
  range(ny).forEach(j => {
    const gy = y + j * h / (ny - 1);
    s += L(x - 34, gy, x + w + 14, gy, 'dash') + `<circle class="thin" cx="${x - 44}" cy="${gy}" r="10"/>` + T(x - 44, gy + 3.5, j + 1, 'middle');
  });
  if (!round) {
    const cw = tall ? 110 : 70, ch = tall ? 110 : 80;
    const cores = tall ? [[x + (w - cw) / 2, y + (h - ch) / 2]] : [[x + w * 0.22, y + (h - ch) / 2], [x + w * 0.7, y + (h - ch) / 2]];
    for (const [cx, cy] of cores) {
      s += R(cx, cy, cw, ch) + L(cx + cw / 2, cy, cx + cw / 2, cy + ch) + L(cx, cy + ch / 2, cx + cw, cy + ch / 2);
      s += L(cx, cy, cx + cw / 2, cy + ch / 2) + L(cx + cw / 2, cy, cx, cy + ch / 2);
      range(6).forEach(k => { s += L(cx + cw / 2 + 6 + k * (cw / 2 - 12) / 5, cy + ch / 2 + 6, cx + cw / 2 + 6 + k * (cw / 2 - 12) / 5, cy + ch - 6); });
    }
  }
  return s + dim(x, x + w, y + h + 40, tall ? '42 000' : '168 000');
}

function elevation(p, section) {
  const G = 430;
  let s = L(40, G, 760, G, 'thick');
  if (section) s += range(36).map(i => L(40 + i * 20, G, 30 + i * 20, G + 10)).join('');
  if (p.type === 'bridge') {
    if (section) { // deck cross-section
      s += `<path class="thick" d="M170,250 H630 L560,320 H240 Z"/>` + L(320, 250, 320, 320) + L(400, 250, 400, 320) + L(480, 250, 480, 320);
      s += L(170, 250, 170, 222, 'thick') + L(630, 250, 630, 222, 'thick') + L(250, 250, 250, 230) + L(550, 250, 550, 230);
      s += L(330, 320, 330, G, 'thick') + L(470, 320, 470, G, 'thick') + dim(170, 630, 200, '31 400');
      return s + levels(660, [[250, '+62.500'], [G, '±0.000']]);
    }
    s += `<path class="thin" d="M40,${G - 14} q15,-8 30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0"/>`;
    s += R(60, 352, 600, 9);
    for (const px of [230, 490]) {
      s += R(px - 7, 110, 14, G - 110);
      range(8).forEach(k => { for (const d of [-1, 1]) s += L(px, 118 + k * 9, px + d * (20 + k * 14), 352); });
    }
    return s + dim(230, 490, 90, '520 000') + levels(680, [[110, '+162.000'], [352, '+62.500'], [G, '±0.000']]);
  }
  if (p.type === 'tower') {
    const n = p.model.floors || 60, top = 80, x = 290, w = 130, fh = (G - 30 - top) / n;
    s += R(240, G - 30, 230, 30) + R(x, top, w, G - 30 - top);
    range(n).forEach(i => { s += L(x, top + i * fh, x + w, top + i * fh, section ? 'slab' : 'hair'); });
    if (section) s += R(x + 45, top - 14, 40, G - top + 14, 'thick') + R(240, G, 230, 26) + R(240, G + 26, 230, 26);
    else range(5).forEach(i => { s += L(x + (i + 1) * w / 6, top, x + (i + 1) * w / 6, G - 30, 'hair'); });
    s += L(x + w / 2, top, x + w / 2, top - 40) + dim(x, x + w, G + (section ? 72 : 30), '42 000');
    return s + levels(500, [[top, `+${(n * 4.1).toFixed(1)}00`.replace('.', '.')], [G - 30, '+9.000'], [G, '±0.000']]);
  }
  // low, wide buildings
  const x = 110, w = 500, eave = 340, roof = p.type === 'stadium' ? `M${x},${eave} Q${x + 60},250 ${x + 170},262 M${x + w},${eave} Q${x + w - 60},250 ${x + w - 170},262` : `M${x - 14},${eave} Q${x + w / 4},${eave - 70} ${x + w / 2},${eave - 30} T${x + w + 14},${eave}`;
  s += R(x, eave, w, G - eave) + `<path class="thick" d="${roof}"/>`;
  range(19).forEach(i => { s += L(x + (i + 1) * w / 20, eave, x + (i + 1) * w / 20, G, 'hair'); });
  s += L(x, (eave + G) / 2, x + w, (eave + G) / 2, section ? 'slab' : 'hair');
  if (section) s += R(x + 40, G, w - 80, 34) + range(4).map(i => L(x + 100 + i * 100, eave, x + 100 + i * 100, G + 34)).join('');
  return s + dim(x, x + w, G + (section ? 58 : 30), '168 000') + levels(640, [[eave - 50, '+24.600'], [eave, '+12.000'], [G, '±0.000']]);
}

function site(p) {
  let seed = [...p.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
  const rnd = () => ((seed = seed * 1664525 + 1013904223 | 0) >>> 8) / 16777216;
  const cx = 380, cy = 250, pts = range(7).map(i => { const a = i / 7 * Math.PI * 2, r = 170 + rnd() * 70; return `${(cx + Math.cos(a) * r * 1.45).toFixed(0)},${(cy + Math.sin(a) * r * 0.85).toFixed(0)}`; });
  let s = `<path class="hair" d="M0,430 L800,330 M0,470 L800,370"/>` + T(70, 440, 'ACCESS ROAD');
  s += range(4).map(i => `<path class="dash" d="M40,${90 + i * 55} C240,${40 + i * 60} 480,${150 + i * 40} 760,${70 + i * 58}"/>`).join('');
  s += `<polygon class="thick dashb" points="${pts.join(' ')}"/>`;
  const hatch = 'fill="url(#hatch)"';
  if (p.type === 'stadium') s += `<ellipse class="thick" ${hatch} cx="${cx}" cy="${cy}" rx="120" ry="92"/>`;
  else if (p.type === 'tower') s += `<rect class="thick" ${hatch} x="${cx - 55}" y="${cy - 55}" width="110" height="110"/>` + R(cx - 90, cy - 80, 180, 160, 'thin');
  else if (p.type === 'bridge') s += `<rect class="thick" ${hatch} x="60" y="${cy - 12}" width="660" height="24"/>`;
  else if (p.type === 'terminal') s += `<rect class="thick" ${hatch} x="${cx - 150}" y="${cy - 60}" width="300" height="70"/>` + [-110, 0, 110].map(d => `<rect class="thick" ${hatch} x="${cx + d - 14}" y="${cy + 10}" width="28" height="90"/>`).join('');
  else s += [[-130, -70, 100, 60], [-10, -80, 80, 50], [80, -20, 60, 100], [-60, 30, 120, 50], [-150, 10, 60, 70]].map(([dx, dy, w, h]) => `<rect class="thick" ${hatch} x="${cx + dx}" y="${cy + dy}" width="${w}" height="${h}"/>`).join('');
  s += `<g transform="translate(720,80)"><circle class="thin" r="22"/><path class="fill" d="M0,-30 L7,6 L0,0 L-7,6 Z"/>${T(0, -36, 'N', 'middle', 12)}</g>`;
  return s + L(60, 500, 260, 500, 'thick') + range(5).map(i => L(60 + i * 50, 495, 60 + i * 50, 505)).join('') + T(60, 520, '0') + T(260, 520, '200 m', 'end');
}

export function drawingSVG(d, p) {
  const body = d.kind === 'site' ? site(p) : d.kind === 'plan' ? plan(p) : elevation(p, d.kind === 'section');
  return `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(d.title)}">
  <defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="${INK}" stroke-width=".7" opacity=".6"/></pattern></defs>
  <style>
    .thick{fill:none;stroke:${INK};stroke-width:2}.thin{fill:none;stroke:${INK};stroke-width:1}.hair{fill:none;stroke:${INK};stroke-width:.6;opacity:.6}
    .slab{stroke:${INK};stroke-width:1.8}.dash{fill:none;stroke:${INK};stroke-width:.6;stroke-dasharray:7 5;opacity:.5}.dashb{stroke-dasharray:14 5 2 5}
    .fill{fill:${INK};stroke:none} text{fill:${INK};font-family:General Sans,ui-sans-serif,Helvetica,Arial,sans-serif;letter-spacing:.06em}
  </style>
  <rect width="${W}" height="${H}" fill="${PAPER}"/>
  <rect class="thin" x="14" y="14" width="${W - 28}" height="${H - 28}"/>
  ${body}
  <g>
    <rect x="546" y="462" width="240" height="84" fill="${PAPER}" stroke="${INK}"/><rect x="546" y="462" width="240" height="3" fill="${GOLD}"/>
    ${L(546, 490, 786, 490)}${L(546, 518, 786, 518)}${L(666, 518, 666, 546)}${L(726, 518, 726, 546)}
    ${T(554, 480, p.name.toUpperCase(), 'start', 11)}${T(554, 508, d.title.toUpperCase())}
    ${T(554, 536, d.no)}${T(672, 536, d.scale)}${T(732, 536, 'REV ' + d.rev)}
  </g>
</svg>`;
}
