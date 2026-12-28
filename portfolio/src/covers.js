/* Covers for projects that have no screenshot to show: a drawn diagram of what the thing does, built only from the
   project's own description. Used as the poster on the wall and as the lead image in the panel. */
const SCHEME = {
  jarvis: ['#131a2c', '#ece4d2', '#ff8a3c'], localai: ['#c9d3e6', '#141a2a', '#2f5fd0'], lecture: ['#f0c9a0', '#2a1608', '#c2541a'],
  hub: ['#d7c7ef', '#1c1230', '#6a3fc0'], kit: ['#bfe0ea', '#0c2630', '#0f7d94'], blog: ['#e9e2cf', '#1a1410', '#c2541a'], lg: ['#2a3040', '#ece4d2', '#8b93a8']
};
export const hasCover = id => !!SCHEME[id];
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
function wrap(g, text, x, y, maxW, lh) { const words = String(text).split(' '); let line = '', yy = y; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; } else line = t; } if (line) g.fillText(line, x, yy); return yy + lh; }
const chip = (g, text, x, y, u, ink, bg) => { const w = g.measureText(text).width + u * 1.6; rr(g, x, y - u * 1.15, w, u * 1.7, u * .85); g.fillStyle = bg; g.fill(); g.fillStyle = ink; g.fillText(text, x + u * .8, y); return w + u * .5; };

const ART = {
  jarvis(g, x, y, w, h, u, ink, acc) {   // a voice in the middle, the apps it handles around it
    const cx = x + w / 2, cy = y + h * .46, r = Math.min(w, h) * .2;
    g.strokeStyle = acc; for (let i = 0; i < 3; i++) { g.globalAlpha = 1 - i * .3; g.lineWidth = u * (.28 - i * .06); g.beginPath(); g.arc(cx, cy, r * (1 + i * .42), 0, 7); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = acc; g.beginPath(); g.arc(cx, cy, r * .5, 0, 7); g.fill();
    g.fillStyle = ink; const n = Math.floor((w / 2 - r * 2.2) / (u * .7)); for (const sd of [-1, 1]) for (let i = 0; i < n; i++) { const bh = u * (.6 + 2.6 * Math.abs(Math.sin(i * 1.7 + (sd > 0 ? 1 : 0)) * Math.cos(i * .45))); g.globalAlpha = .35 + .5 * (1 - i / n); g.fillRect(cx + sd * (r * 2.1 + i * u * .7) - u * .14, cy - bh / 2, u * .28, bh); } g.globalAlpha = 1;
    g.font = `500 ${u * .95}px ${ART.font}`; let px = x; const row = y + h * .98; for (const t of ['캘린더', '메일', '메모', '브라우저', '음악']) { if (px + g.measureText(t).width + u * 1.6 > x + w) break; px += chip(g, t, px, row, u, '#131a2c', ink); }
  },
  localai(g, x, y, w, h, u, ink, acc) {   // everything stays inside the dashed line
    g.strokeStyle = ink; g.lineWidth = u * .16; g.setLineDash([u * .7, u * .5]); rr(g, x, y + u * .4, w, h * .86, u * 1.2); g.stroke(); g.setLineDash([]);
    const cx = x + w / 2, cy = y + h * .47, R = Math.min(w, h) * .3;
    const pts = ['메일', '일정', '알림'].map((t, i) => [t, cx + Math.cos(-Math.PI / 2 + i * 2.094) * R * 1.15, cy + Math.sin(-Math.PI / 2 + i * 2.094) * R * .8]);
    g.lineWidth = u * .14; for (const [, px, py] of pts) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(px, py); g.stroke(); }
    g.fillStyle = acc; g.beginPath(); g.arc(cx, cy, u * 1.9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = `600 ${u * .8}px ${ART.font}`; g.textAlign = 'center'; g.fillText('로컬', cx, cy - u * .05); g.fillText('모델', cx, cy + u * .85);
    g.font = `500 ${u * .9}px ${ART.font}`; for (const [t, px, py] of pts) { const tw = g.measureText(t).width + u * 1.4; rr(g, px - tw / 2, py - u * .9, tw, u * 1.7, u * .85); g.fillStyle = ink; g.fill(); g.fillStyle = '#c9d3e6'; g.fillText(t, px, py + u * .3); }
    g.textAlign = 'left'; g.fillStyle = '#c9d3e6'; const lab = '내 맥 안에서만', lw = g.measureText(lab).width + u; g.fillRect(x + u * 1.6, y - u * .3, lw, u * 1.4); g.fillStyle = ink; g.fillText(lab, x + u * 2.1, y + u * .75);
  },
  lecture(g, x, y, w, h, u, ink, acc) {   // six agents in a line, From to Trend to To
    g.fillStyle = ink; g.font = `600 ${u * 1.25}px ${ART.font}`; g.fillText('From  →  Trend  →  To', x, y + u * 1.3);
    const cols = w > h * 1.4 ? 6 : 3, rows = 6 / cols, gx = w / cols, gy = (h - u * 3.4) / rows, r = Math.min(gx, gy) * .3;
    g.strokeStyle = ink; g.lineWidth = u * .16; g.beginPath(); for (let i = 0; i < 6; i++) { const cx = x + gx * (i % cols + .5), cy = y + u * 3.4 + gy * (Math.floor(i / cols) + .5); i ? g.lineTo(cx, cy) : g.moveTo(cx, cy); } g.stroke();
    for (let i = 0; i < 6; i++) { const cx = x + gx * (i % cols + .5), cy = y + u * 3.4 + gy * (Math.floor(i / cols) + .5); g.fillStyle = i === 5 ? acc : ink; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.fillStyle = '#f0c9a0'; g.font = `700 ${r * .95}px ${ART.font}`; g.textAlign = 'center'; g.fillText(String(i + 1), cx, cy + r * .34); g.textAlign = 'left'; }
  },
  hub(g, x, y, w, h, u, ink, acc) {   // every submission on one screen, the rubric beside it
    const side = w * .26, gw = w - side - u, cols = 4, rows = 3, cw = (gw - u * .5 * (cols - 1)) / cols, ch = (h - u * .5 * (rows - 1)) / rows;
    for (let i = 0; i < cols * rows; i++) { const cx = x + (i % cols) * (cw + u * .5), cy = y + Math.floor(i / cols) * (ch + u * .5); rr(g, cx, cy, cw, ch, u * .35); g.fillStyle = i === 5 ? acc : 'rgba(28,18,48,.14)'; g.fill(); g.fillStyle = i === 5 ? '#fff' : ink; g.globalAlpha = i === 5 ? 1 : .5; g.fillRect(cx + u * .4, cy + ch - u * 1.1, cw * .5, u * .22); g.fillRect(cx + u * .4, cy + ch - u * .65, cw * .3, u * .22); g.globalAlpha = 1; }
    rr(g, x + gw + u, y, side, h, u * .35); g.fillStyle = ink; g.fill(); g.fillStyle = '#d7c7ef'; for (let i = 0; i < 6; i++) { g.globalAlpha = i ? .55 : 1; g.fillRect(x + gw + u * 1.5, y + u * (1 + i * 1.3), side * (i ? .45 + (i * 37 % 30) / 100 : .6), u * (i ? .25 : .4)); } g.globalAlpha = 1;
  },
  kit(g, x, y, w, h, u, ink, acc) {   // ninety-seven exercises, asked for in plain words
    g.fillStyle = acc; g.font = `700 ${Math.min(h * .42, w * .3)}px ${ART.font}`; const big = '97'; g.fillText(big, x - u * .1, y + Math.min(h * .4, w * .28)); const bw = g.measureText(big).width;
    g.fillStyle = ink; g.font = `500 ${u * 1.05}px ${ART.font}`; g.fillText('개의 실습을', x + bw + u * .6, y + Math.min(h * .4, w * .28) - u * 1.6); g.fillText('말로 시켜서', x + bw + u * .6, y + Math.min(h * .4, w * .28) - u * .2);
    const top = y + Math.min(h * .4, w * .28) + u * 1.4, cols = Math.max(10, Math.floor(w / (u * 1.15))), rows = Math.ceil(97 / cols), s = Math.min(w / cols, (y + h - top) / rows);
    for (let i = 0; i < 97; i++) { g.globalAlpha = i % 7 === 3 ? 1 : .32; g.fillStyle = i % 7 === 3 ? acc : ink; rr(g, x + (i % cols) * s, top + Math.floor(i / cols) * s, s * .78, s * .78, s * .16); g.fill(); } g.globalAlpha = 1;
  },
  blog(g, x, y, w, h, u, ink, acc) {   // a conversation on the left becomes a post on the right
    const lw = w * .4, rx = x + w * .58, rw = w * .42;
    [[0, .62, 0], [.3, .7, 1], [0, .5, 0], [.22, .78, 1]].forEach(([ox, bw, me], i) => { rr(g, x + lw * ox, y + i * h * .24, lw * bw, h * .18, u * .6); g.fillStyle = me ? acc : 'rgba(26,20,16,.16)'; g.fill(); });
    g.strokeStyle = ink; g.lineWidth = u * .2; g.beginPath(); g.moveTo(x + lw + u * .6, y + h * .46); g.lineTo(rx - u * .8, y + h * .46); g.stroke(); g.fillStyle = ink; g.beginPath(); g.moveTo(rx - u * .4, y + h * .46); g.lineTo(rx - u * 1.2, y + h * .46 - u * .5); g.lineTo(rx - u * 1.2, y + h * .46 + u * .5); g.fill();
    rr(g, rx, y, rw, h, u * .4); g.fillStyle = '#fffdf6'; g.fill(); g.fillStyle = ink; g.fillRect(rx + u, y + u * 1.1, rw * .6, u * .5); g.globalAlpha = .4; for (let i = 0; i < 6; i++) g.fillRect(rx + u, y + u * (2.5 + i * .95), (rw - u * 2) * (i % 3 === 2 ? .6 : 1), u * .24); g.globalAlpha = 1;
    g.font = `600 ${u * .85}px ${ART.font}`; chip(g, '발행', rx + u, y + h - u * 1.1, u, '#fff', acc);
  },
  lg(g, x, y, w, h, u, ink, acc) {   // nothing to show, and that is the point
    g.fillStyle = acc; [1, .72, .9, .5, .82, .38].forEach((k, i) => { g.globalAlpha = .55; g.fillRect(x, y + u * (2.6 + i * 1.5), w * k, u * .8); }); g.globalAlpha = 1;
    g.strokeStyle = ink; g.lineWidth = u * .22; g.beginPath(); g.arc(x + u * 1.1, y + u * .9, u * .6, Math.PI, 0); g.stroke(); g.fillStyle = ink; rr(g, x + u * .2, y + u * .9, u * 1.8, u * 1.3, u * .2); g.fill();
    g.font = `600 ${u * 1.05}px ${ART.font}`; g.fillText('비공개', x + u * 2.6, y + u * 1.9);
  }
};
const linesOf = (g, text, maxW) => { const out = []; let line = ''; for (const w of String(text).split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };
/* bare: the drawing alone, for places that already print the title next to it */
export function drawCover(p, g, w, h, FONT, idx, bare) {
  const sc = SCHEME[p.id]; if (!sc) return false; const [bg, ink, acc] = sc, land = w > h * 1.2, u = Math.min(w, h) / (land ? 26 : 20), pad = u * (bare ? 2.6 : 1.7);
  ART.font = FONT; g.fillStyle = bg; g.fillRect(0, 0, w, h); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const ts = p.t.length > 14 ? u * 1.75 : u * 2.3; g.font = `700 ${ts}px ${FONT}`; const tl = bare ? [] : linesOf(g, p.t, w - pad * 2);
  g.font = `500 ${u * .95}px ${FONT}`; const kl = bare ? [] : linesOf(g, p.k || '', w - pad * 2);
  const footH = bare ? 0 : u * 1.9 + tl.length * ts * 1.18 + kl.length * u * 1.3 + u * .6;
  g.save(); ART[p.id](g, pad, pad, w - pad * 2, h - pad * 2 - footH, u, ink, acc); g.restore(); g.globalAlpha = 1; g.textAlign = 'left'; if (bare) return true;
  let y = h - pad - footH + u * 1.5; g.fillStyle = ink; g.globalAlpha = .55; g.font = `600 ${u * .95}px ${FONT}`; g.fillText(String(idx + 1).padStart(2, '0'), pad, y); g.globalAlpha = 1;
  g.font = `700 ${ts}px ${FONT}`; for (const l of tl) { y += ts * 1.18; g.fillText(l, pad, y); }
  g.globalAlpha = .7; g.font = `500 ${u * .95}px ${FONT}`; y += u * .3; for (const l of kl) { y += u * 1.3; g.fillText(l, pad, y); } g.globalAlpha = 1;
  return true;
}
const cache = {};
export function coverURL(p, FONT, idx) {
  if (!SCHEME[p.id]) return ''; if (cache[p.id]) return cache[p.id];
  const c = document.createElement('canvas'); c.width = 1200; c.height = 640; drawCover(p, c.getContext('2d'), 1200, 640, FONT, idx, true); return (cache[p.id] = c.toDataURL('image/jpeg', .88));
}
