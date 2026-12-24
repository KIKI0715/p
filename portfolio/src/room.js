/* The room: the first thing a visitor sees. One 3D studio you look around; the dock flies the camera to a spot,
   and every spot opens a plain HTML panel with the actual portfolio content. The game lives inside the TV. */
import * as T from 'three';
import { PROFILE } from './profile.js';

const ASSETS = import.meta.env.BASE_URL + 'assets/';
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const realm = id => PROFILE.realms.find(r => r.id === id);
const PROJECTS = realm('projects').blocks.find(b => b.loot).loot;
const proj = id => PROJECTS.find(p => p.id === id);
const img = n => `${ASSETS}work/${n}.jpg`;
const FONT = '"IBM Plex Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
let seed = 715;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- spots: where the dock can take you ---------- */
const SPOTS = [
  { id: 'home', label: '방', pos: [2.45, 1.72, 2.15], look: [-0.55, 1.22, -1.6], hf: 88, hint: '방을 끌어 둘러보거나, 아래에서 갈 곳을 고르세요' },
  { id: 'about', label: '책상', sub: '소개', pos: [-1.1, 1.5, -0.45], look: [-2.95, 1.12, -1.25], hf: 52 },
  { id: 'projects', label: '벽', sub: '프로젝트', pos: [0.45, 1.75, 1.0], look: [0.45, 1.75, -2.6], hf: 72, hint: '포스터를 누르면 프로젝트가 열립니다' },
  { id: 'skills', label: '선반', sub: '기술', pos: [-1.15, 1.92, -1.15], look: [-3.2, 1.92, -1.15], hf: 50 },
  { id: 'game', label: 'TV', sub: '게임', pos: [1.55, 1.05, -0.15], look: [2.2, 0.84, -2.3], hf: 46, hint: 'TV를 누르면 Emberfall Saga가 시작됩니다' },
  { id: 'contact', label: '우편함', sub: '연락', pos: [-1.35, 1.5, 1.95], look: [-3.2, 1.42, 1.6], hf: 46 }
];
const spot = id => SPOTS.find(s => s.id === id);
const ICON = {
  home: '<path d="M4 11 12 4l8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-6h4v6"/>',
  about: '<rect x="3" y="5" width="18" height="11"/><path d="M9 20h6M12 16v4"/>',
  projects: '<rect x="3" y="4" width="8" height="10"/><rect x="13" y="4" width="8" height="6"/><rect x="13" y="12" width="8" height="8"/><rect x="3" y="16" width="8" height="4"/>',
  skills: '<path d="M4 20V6h4v14M8 20V4h4v16M13 20 15.5 7l4 .8L17 20"/><path d="M3 20h18"/>',
  game: '<rect x="3" y="7" width="18" height="12"/><path d="m8 3 4 4 4-4"/><path d="m10.5 10.5 4 2.5-4 2.5z"/>',
  contact: '<rect x="3" y="6" width="18" height="13"/><path d="m3 7 9 7 9-7"/>'
};

/* ---------- content (plain HTML, shared by the side panel and the list view) ---------- */
const linkOut = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;
function blocksHTML(blocks) {
  return blocks.map(b => {
    if (b.p) return `<p>${esc(b.p)}</p>`;
    if (b.h) return `<h3>${esc(b.h)}</h3>`;
    if (b.kv) return `<dl class="kv">${b.kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v && v.href ? linkOut(v.href, v.text) : esc(v)}</dd>`).join('')}</dl>`;
    if (b.tags) return `<ul class="tags">${b.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
    return '';
  }).join('');
}
const facts = p => { const r = [['기간', p.when], ['맥락', p.team], ['역할', p.role]].filter(x => x[1]); return r.length ? `<dl class="kv">${r.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''; };
function galleryHTML(p) {
  if (!p.imgs || !p.imgs.length) return '';
  return `<div class="gal${p.tall ? ' tall' : ''}" tabindex="0" aria-label="${esc(p.t)} 이미지 ${p.imgs.length}장">${p.imgs.map((n, i) => `<button class="shot" data-zoom="${esc(img(n))}" aria-label="이미지 ${i + 1} 크게 보기"><img src="${esc(img(n))}" alt="${esc(p.t)} 화면 ${i + 1}" loading="lazy"></button>`).join('')}</div>${p.imgs.length > 1 ? `<div class="galnav"><button data-gal="-1" aria-label="이전 이미지">←</button><span>${p.imgs.length}장</span><button data-gal="1" aria-label="다음 이미지">→</button></div>` : ''}`;
}
function projectHTML(p, withNav) {
  const i = PROJECTS.indexOf(p), prev = PROJECTS[(i + PROJECTS.length - 1) % PROJECTS.length], next = PROJECTS[(i + 1) % PROJECTS.length];
  return `<p class="label">프로젝트 ${String(i + 1).padStart(2, '0')} / ${PROJECTS.length}</p><h2>${esc(p.t)}</h2>${p.k ? `<p class="kind">${esc(p.k)}</p>` : ''}${galleryHTML(p)}${facts(p)}<p>${esc(p.d)}</p>${p.tags ? `<ul class="tags">${p.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${p.href ? `<p><a class="out" href="${esc(p.href)}" target="_blank" rel="noopener">${esc(p.hrefLabel || '저장소 보기')} ↗</a></p>` : ''}${withNav ? `<div class="pnav"><button data-project="${prev.id}">← ${esc(prev.t)}</button><button data-project="${next.id}">${esc(next.t)} →</button></div><p><button class="linkish" data-go="projects-index">전체 프로젝트 목록</button></p>` : ''}`;
}
const projectIndexHTML = () => `<p class="label">프로젝트 · ${PROJECTS.length}</p><h2>벽에 붙인 작업들</h2><ol class="pidx">${PROJECTS.map(p => `<li><button data-project="${p.id}">${p.imgs ? `<img src="${esc(img(p.imgs[0]))}" alt="" loading="lazy">` : `<i style="background:${esc(p.paper || '#333')}"></i>`}<span><b>${esc(p.t)}</b><small>${esc(p.k || '')}</small></span></button></li>`).join('')}</ol>`;
function skillsHTML() {
  const r = realm('skills');
  return `<p class="label">${esc(r.label)} · ${esc(r.place)}</p><h2>배운 순서대로 꽂은 책들</h2><ol class="journey">${PROFILE.journey.map(j => `<li class="got"><b>${esc(j.tag)}</b>${j.when ? `<span>${esc(j.when)}</span>` : ''}</li>`).join('')}</ol>${blocksHTML(r.blocks)}`;
}
const realmHTML = id => { const r = realm(id); return `<p class="label">${esc(r.label)}</p><h2>${esc(r.title)}</h2>${blocksHTML(r.blocks)}`; };
const gameHTML = () => { const p = proj('emberfall'); return `<p class="label">TV · 게임</p><h2>Emberfall Saga</h2><p>${esc(p.d)}</p><p>연필로 긋고, 삼각자를 던지고, 만든 것을 출시하며 네 곳의 기록을 깨우는 3인칭 액션입니다. 키보드와 마우스, 또는 터치로 조작합니다.</p><p><button class="btn" data-play>플레이</button></p><p class="inspired">God of War(2018)와 God of War Ragnarök에서 영감을 받았습니다. 캐릭터와 세계는 직접 구성한 것입니다.</p>`; };
const listHTML = () => `<header><div><p class="label">Portfolio</p><h2>${esc(PROFILE.name)} · ${esc(PROFILE.role)}</h2></div></header><p>${esc(PROFILE.tagline)}</p><section class="realm-block" id="sec-about">${realmHTML('about')}</section><section class="realm-block" id="sec-projects"><p class="label">프로젝트</p>${PROJECTS.map(p => `<article class="pitem" id="sec-${p.id}">${projectHTML(p, false)}</article>`).join('')}</section><section class="realm-block" id="sec-skills">${skillsHTML()}</section><section class="realm-block" id="sec-contact">${realmHTML('contact')}</section><div class="foot"><small>God of War(2018)와 Ragnarök에서 영감을 받은 게임이 TV 안에 있습니다.</small><button class="btn ghost" data-close-list>방으로 돌아가기</button></div>`;

/* ---------- DOM chrome ---------- */
const root = $('#room'), canvas = $('#rc'), panel = $('#rPanel'), body = $('#rBody'), tip = $('#rTip'), list = $('#rList');
$('#rName').textContent = PROFILE.name; $('#rRole').textContent = PROFILE.role;
$('#riName').textContent = PROFILE.name; $('#riRole').textContent = PROFILE.role; $('#riLead').textContent = PROFILE.tagline;
$('#dock').innerHTML = SPOTS.map(s => `<button data-spot="${s.id}" aria-label="${esc(s.label)}${s.sub ? ' · ' + esc(s.sub) : ''}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${ICON[s.id]}</svg><span>${esc(s.sub || s.label)}</span></button>`).join('');
if (PROFILE.notice) { const np = proj(PROFILE.notice.project); $('#rNote').innerHTML = `<button class="go" data-project="${esc(PROFILE.notice.project)}">${np && np.imgs ? `<img src="${esc(img(np.imgs[0]))}" alt="">` : ''}<span><b>${esc(PROFILE.notice.head)}</b><small>${esc(PROFILE.notice.text)}</small></span><i aria-hidden="true">→</i></button><button class="x" data-dismiss aria-label="알림 닫기">×</button>`; } else $('#rNote').hidden = true;

let current = 'home', openKind = null, gl = true;
function setPanel(html, kind) {
  openKind = kind; body.innerHTML = html; panel.hidden = false; panel.scrollTop = 0; root.classList.add('open'); resize();
}
function closePanel() { if (panel.hidden) return; panel.hidden = true; openKind = null; root.classList.remove('open'); resize(); }
function go(id, opts = {}) {
  const s = spot(id); if (!s) return;
  current = id; flyTo(s);
  document.querySelectorAll('#dock button').forEach(b => b.setAttribute('aria-current', b.dataset.spot === id ? 'true' : 'false'));
  $('#rWhere').textContent = s.sub ? `${s.label} · ${s.sub}` : s.label;
  $('#rHint').textContent = s.hint || ''; root.classList.toggle('athome', id === 'home');
  if (id === 'about') setPanel(realmHTML('about'), 'about');
  else if (id === 'skills') setPanel(skillsHTML(), 'skills');
  else if (id === 'contact') setPanel(realmHTML('contact'), 'contact');
  else if (id === 'game') setPanel(gameHTML(), 'game');
  else if (id === 'projects' && opts.index) setPanel(projectIndexHTML(), 'index');
  else if (!opts.keep) closePanel();
  if (!opts.silent) setHash(id === 'home' ? '' : id);
}
function openProject(id, silent) {
  const p = proj(id); if (!p) return;
  if (id === 'emberfall') return go('game');
  if (current !== 'projects') go('projects', { keep: true, silent: true });
  setPanel(projectHTML(p, true), 'project:' + id); focusPoster(id); if (!silent) setHash(id);
}
function openList(anchor) { list.querySelector('.sheet').innerHTML = listHTML(); list.hidden = false; list.scrollTop = 0; if (anchor) { const el = document.getElementById('sec-' + anchor); if (el) el.scrollIntoView(); } }
let hashLock = false;
function setHash(h) { hashLock = true; try { if (h) location.hash = h; else history.replaceState(null, '', location.pathname + location.search); } catch (e) {} setTimeout(() => { hashLock = false; }, 0); }
function route() {
  const h = location.hash.slice(1);
  if (!h) return go('home', { silent: true });
  if (h === 'game') return go('game', { silent: true });
  if (h === 'list' || !gl) return openList(h);
  if (spot(h)) return go(h, { silent: true, index: h === 'projects' && false });
  if (proj(h)) return openProject(h, true);
}
addEventListener('hashchange', () => { if (!hashLock) route(); });

root.addEventListener('click', e => {
  const t = e.target.closest('[data-spot],[data-project],[data-go],[data-play],[data-zoom],[data-gal],[data-close-list],[data-close],[data-list],[data-dismiss]'); if (!t) return;
  if ('dismiss' in t.dataset) { $('#rNote').hidden = true; return; }
  if (t.dataset.spot) go(t.dataset.spot, { index: false });
  else if (t.dataset.project) { if (!gl || !list.hidden) { list.hidden = true; } openProject(t.dataset.project); }
  else if (t.dataset.go === 'projects-index') go('projects', { index: true });
  else if ('play' in t.dataset) enterGame();
  else if (t.dataset.zoom) { $('#rZoom img').src = t.dataset.zoom; $('#rZoom').hidden = false; }
  else if (t.dataset.gal) { const g = t.closest('#rBody, .pitem').querySelector('.gal'); g.scrollBy({ left: Number(t.dataset.gal) * g.clientWidth * .8, behavior: REDUCED ? 'auto' : 'smooth' }); }
  else if ('closeList' in t.dataset) { list.hidden = true; if (!gl) return; }
  else if ('close' in t.dataset) { closePanel(); if (current !== 'projects') go('home'); else setHash('projects'); }
  else if ('list' in t.dataset) openList();
});
$('#rZoom').onclick = () => { $('#rZoom').hidden = true; };
addEventListener('keydown', e => {
  if (root.hidden) return;
  if (e.key === 'Escape') { if (!$('#rZoom').hidden) $('#rZoom').hidden = true; else if (!list.hidden && gl) list.hidden = true; else if (!panel.hidden) { closePanel(); if (current !== 'projects') go('home'); } else if (current !== 'home') go('home'); }
  const g = document.activeElement && document.activeElement.closest && document.activeElement.closest('.gal');
  if (g && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); g.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * g.clientWidth * .8, behavior: REDUCED ? 'auto' : 'smooth' }); }
});

/* ---------- 3D ---------- */
let renderer, scene, camera, raf = 0, running = false;
const hot = [], posters = {}, flick = [];
const cam = { pos: new T.Vector3(), look: new T.Vector3(), from: null, to: null, t: 1, yaw: 0, pitch: 0, ty: 0, tp: 0, off: 0, toff: 0, voff: 0, tvoff: 0, hf: 62 };
const V = (a) => new T.Vector3(a[0], a[1], a[2]);
function flyTo(s) {
  if (!gl) return;
  cam.from = { pos: cam.pos.clone(), look: cam.look.clone(), hf: cam.hf }; cam.to = { pos: V(s.pos), look: V(s.look), hf: s.hf }; cam.t = REDUCED ? 1 : 0; cam.ty = cam.tp = 0;
  if (REDUCED) { cam.pos.copy(cam.to.pos); cam.look.copy(cam.to.look); cam.hf = s.hf; }
}
function focusPoster(id) { for (const k in posters) posters[k].userData.sel = k === id; }

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function wrapText(g, text, x, y, maxW, lh) {
  const words = String(text).split(' '); let line = '', yy = y;
  for (const w of words) { const test = line ? line + ' ' + w : w; if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; } else line = test; }
  if (line) g.fillText(line, x, yy); return yy + lh;
}
function coverTex(tex, aspect, top) {
  const ia = tex.image.width / tex.image.height;
  if (ia > aspect) { tex.repeat.set(aspect / ia, 1); tex.offset.set((1 - aspect / ia) / 2, 0); }
  else { const r = ia / aspect; tex.repeat.set(1, r); tex.offset.set(0, top ? 1 - r : (1 - r) / 2); }
}

function build() {
  scene = new T.Scene(); scene.background = new T.Color('#0a0e18');
  camera = new T.PerspectiveCamera(42, 1, 0.1, 60);
  const M = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .88, metalness: 0, ...o });
  const add = (geo, m, x, y, z, o = {}) => { const b = new T.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = o.cast !== false; b.receiveShadow = true; if (o.ry) b.rotation.y = o.ry; if (o.rx) b.rotation.x = o.rx; if (o.rz) b.rotation.z = o.rz; (o.parent || scene).add(b); return b; };
  const box = (w, h, d, m, x, y, z, o) => add(new T.BoxGeometry(w, h, d), m, x, y, z, o);
  const cyl = (r1, r2, h, m, x, y, z, o = {}) => add(new T.CylinderGeometry(r1, r2, h, o.seg || 20), m, x, y, z, o);

  /* shell: floor and two walls, open toward the viewer like a diorama */
  const floorTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#4b3a2f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${20 + rnd() * 30 | 0},${12 + rnd() * 18 | 0},${8 + rnd() * 10 | 0},${.12 + rnd() * .2})`; g.fillRect(0, i * 128, w, 128); g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, i * 128, w, 3); const x = rnd() * w; g.fillRect(x, i * 128, 3, 128); }
  });
  floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping; floorTex.repeat.set(2, 2);
  box(6.6, .2, 5.4, M('#ffffff', { map: floorTex, roughness: .7 }), 0, -.1, 0, { cast: false });
  const wallM = M('#2b3246'), wallL = M('#303850');
  box(6.6, 3.1, .2, wallM, 0, 1.45, -2.7, { cast: false });
  box(.2, 3.1, 5.4, wallL, -3.3, 1.45, 0, { cast: false });
  box(.2, 3.1, 5.4, wallL, 3.3, 1.45, 0, { cast: false }); box(6.6, 3.1, .2, wallM, 0, 1.45, 2.7, { cast: false }); box(6.8, .2, 5.6, M('#1f2536'), 0, 3.1, 0, { cast: false });
  box(6.4, .1, .03, M('#1c2130'), 0, .05, -2.585, { cast: false }); box(.03, .1, 5.2, M('#1c2130'), -3.185, .05, 0, { cast: false });
  const rug = canvasTex(512, 512, (g, w) => { g.fillStyle = '#5d2f22'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill(); g.strokeStyle = '#e8b57a'; g.lineWidth = 6; for (const r of [.92, .72, .28]) { g.beginPath(); g.arc(w / 2, w / 2, w / 2 * r, 0, 7); g.stroke(); } g.fillStyle = '#ff8a3c'; g.beginPath(); g.arc(w / 2, w / 2, w * .06, 0, 7); g.fill(); });
  add(new T.CircleGeometry(1.25, 48), new T.MeshStandardMaterial({ map: rug, transparent: true, roughness: 1 }), .35, .006, .25, { rx: -Math.PI / 2, cast: false });

  /* lights */
  scene.add(new T.HemisphereLight('#8ea2d6', '#1a120c', .55));
  const wash = new T.SpotLight('#fff1dc', 60, 12, .78, .85, 1.6); wash.position.set(.6, 3.6, 1.4); wash.target.position.set(.5, 1.5, -2.6); wash.castShadow = true; wash.shadow.mapSize.set(1024, 1024); wash.shadow.bias = -.0006; scene.add(wash, wash.target);
  const lamp = new T.PointLight('#ffb066', 9, 7, 1.8); lamp.position.set(-2.8, 1.62, -2.25); scene.add(lamp); flick.push({ l: lamp, base: 9, amp: .35, sp: 1.3 });
  const fill = new T.PointLight('#ffe2c0', 7, 9, 1.7); fill.position.set(.4, 2.6, .5); scene.add(fill);

  /* desk, monitor, tools */
  const wood = M('#8a6a4c', { roughness: .6 }), dark = M('#1b1f2b', { roughness: .5 }), metal = M('#9aa3b5', { roughness: .35, metalness: .6 });
  box(.72, .04, 1.7, wood, -2.83, .74, -1.2);
  for (const [x, z] of [[-3.12, -2.0], [-3.12, -.4], [-2.52, -2.0], [-2.52, -.4]]) box(.04, .72, .04, dark, x, .36, z);
  box(.06, .3, .16, dark, -3.04, .9, -1.25); box(.2, .015, .28, dark, -3.0, .767, -1.25);
  const mon = box(.035, .43, .72, dark, -3.02, 1.16, -1.25);
  const screen = canvasTex(1024, 600, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#141b2e'); gr.addColorStop(1, '#0b0f1a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#cbc7b9'; g.font = `500 26px ${FONT}`; g.fillText('P O R T F O L I O', 70, 120);
    g.fillStyle = '#ece4d2'; g.font = `700 190px ${FONT}`; g.fillText(PROFILE.name, 60, 320);
    g.fillStyle = '#ff8a3c'; g.font = `500 56px ${FONT}`; g.fillText(PROFILE.role, 70, 410);
    g.fillStyle = '#cbc7b9'; g.font = `400 30px ${FONT}`; wrapText(g, PROFILE.tagline, 70, 490, w - 140, 42);
  });
  const scr = add(new T.PlaneGeometry(.68, .398), new T.MeshBasicMaterial({ map: screen, toneMapped: false }), -3.0, 1.16, -1.25, { ry: Math.PI / 2, cast: false });
  scr.userData = { kind: 'spot', id: 'about', tip: '소개 읽기' }; mon.userData = scr.userData; hot.push(scr, mon);
  const glow = new T.PointLight('#8fb0ff', 1.2, 2.2, 2); glow.position.set(-2.7, 1.15, -1.25); scene.add(glow);
  box(.14, .016, .44, M('#d9d4c6'), -2.74, .768, -1.25);
  cyl(.04, .035, .09, M('#ece4d2'), -2.72, .805, -.75);
  box(.3, .012, .22, M('#f2ecdc'), -2.8, .767, -1.78, { ry: .2 });
  cyl(.008, .008, .2, M('#f2c23a'), -2.72, .782, -1.72, { rz: Math.PI / 2, ry: .9, seg: 6 });
  const tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(.2, 0); tri.lineTo(0, .2); tri.closePath(); const hole = new T.Path(); hole.moveTo(.035, .035); hole.lineTo(.12, .035); hole.lineTo(.035, .12); hole.closePath(); tri.holes.push(hole);
  add(new T.ExtrudeGeometry(tri, { depth: .004, bevelEnabled: false }), new T.MeshStandardMaterial({ color: '#6fe8d0', transparent: true, opacity: .75, roughness: .2 }), -2.95, .764, -.52, { rx: -Math.PI / 2, rz: .5 });
  /* chair */
  const fabric = M('#c2541a');
  box(.46, .06, .46, fabric, -2.12, .48, -1.2); box(.06, .5, .44, fabric, -1.9, .78, -1.2, { rz: -.12 }); cyl(.025, .025, .44, metal, -2.12, .24, -1.2); cyl(.26, .26, .03, dark, -2.12, .02, -1.2);
  /* floor lamp in the corner */
  cyl(.014, .014, 1.6, metal, -2.9, .8, -2.35); cyl(.15, .15, .02, dark, -2.9, .012, -2.35);
  add(new T.CylinderGeometry(.11, .2, .28, 24, 1, true), new T.MeshStandardMaterial({ color: '#ffd9a8', emissive: '#ff9a4a', emissiveIntensity: 1.4, side: T.DoubleSide, roughness: 1 }), -2.9, 1.62, -2.35, { cast: false });

  /* shelf of skills: one book per thing learned, in order */
  box(.26, .03, 1.86, wood, -3.07, 1.72, -1.15); box(.2, .18, .02, dark, -3.1, 1.62, -1.95); box(.2, .18, .02, dark, -3.1, 1.62, -.35);
  const cols = ['#c2541a', '#2f6f74', '#d8b24a', '#7a4f8f', '#3f5fa8', '#b84a52', '#4f7f52', '#d9d4c6'];
  let bz = -2.02;
  PROFILE.journey.forEach((j, i) => {
    const t = .078 + rnd() * .024, h = .27 + rnd() * .1, c = cols[i % cols.length], light = c === '#d9d4c6' || c === '#d8b24a';
    const spine = canvasTex(96, 384, (g, w, hh) => { g.fillStyle = c; g.fillRect(0, 0, w, hh); g.fillStyle = light ? '#1a1410' : '#f6f0e2'; g.font = `600 22px ${FONT}`; g.fillText(String(i + 1).padStart(2, '0'), 34, 40); g.save(); g.translate(w / 2 + 12, 64); g.rotate(Math.PI / 2); g.font = `600 ${j.tag.length > 9 ? 30 : 36}px ${FONT}`; g.fillText(j.tag, 0, 0); g.restore(); });
    const side = M(c), pages = M('#efe8d6');
    const b = new T.Mesh(new T.BoxGeometry(.2, h, t), [new T.MeshStandardMaterial({ map: spine, roughness: .8 }), side, pages, side, side, side]);
    b.position.set(-3.08, 1.735 + h / 2, bz + t / 2); b.castShadow = true; scene.add(b); bz += t + .004;
  });
  const shelfHit = add(new T.BoxGeometry(.3, .55, 1.9), new T.MeshBasicMaterial({ visible: false }), -3.05, 1.95, -1.15, { cast: false }); shelfHit.userData = { kind: 'spot', id: 'skills', tip: '배운 순서 보기' }; hot.push(shelfHit);

  /* window onto the night the game happens in */
  const night = canvasTex(512, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0d1630'); gr.addColorStop(1, '#24345e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9edf7'; g.beginPath(); g.arc(380, 130, 46, 0, 7); g.fill();
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .7})`; g.fillRect(rnd() * w, rnd() * h * .6, 2, 2); }
    g.fillStyle = '#0a1122'; for (let i = 0; i < 9; i++) { const x = i * 62 + rnd() * 30, hh = 200 + rnd() * 160; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, h - hh); g.lineTo(x + 80, h); g.fill(); }
    const f = g.createRadialGradient(170, h - 30, 4, 170, h - 30, 120); f.addColorStop(0, 'rgba(255,150,70,.95)'); f.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = f; g.fillRect(0, h - 200, w, 200);
  });
  add(new T.PlaneGeometry(.9, 1.1), new T.MeshBasicMaterial({ map: night, toneMapped: false }), -3.195, 1.65, .55, { ry: Math.PI / 2, cast: false });
  const frame = M('#d9d4c6');
  for (const [y, hh, z, d] of [[2.22, .05, .55, 1.0], [1.08, .05, .55, 1.0], [1.65, 1.14, .08, .05], [1.65, 1.14, 1.02, .05], [1.65, 1.14, .55, .03]]) box(.05, hh, d, frame, -3.17, y, z, { cast: false });

  /* contact: a pinboard and a letter pocket by the door side */
  add(new T.PlaneGeometry(.62, .46), M('#a8794d', { roughness: 1 }), -3.19, 1.5, 1.62, { ry: Math.PI / 2, cast: false });
  const card = canvasTex(512, 360, (g, w, h) => { g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, w, h); g.fillStyle = '#c2541a'; g.font = `600 30px ${FONT}`; g.fillText('CONTACT', 36, 70); g.fillStyle = '#1a1410'; g.font = `700 54px ${FONT}`; g.fillText('전령을 보내려면', 36, 150); g.font = `500 34px ${FONT}`; g.fillText('behance.net/kinoeun', 36, 230); g.fillText('github.com/kiki0715', 36, 284); });
  const post = add(new T.PlaneGeometry(.42, .295), M('#ffffff', { map: card, roughness: .9 }), -3.18, 1.52, 1.6, { ry: Math.PI / 2, rx: 0, cast: false }); post.rotation.z = .04;
  box(.08, .2, .36, wood, -3.15, 1.12, 1.62); box(.01, .16, .26, M('#f6f0e2'), -3.13, 1.2, 1.6, { rz: -.12 }); box(.01, .15, .24, M('#cfe2f7'), -3.11, 1.19, 1.66, { rz: -.18 });
  const mailHit = add(new T.BoxGeometry(.2, .8, .75), new T.MeshBasicMaterial({ visible: false }), -3.12, 1.4, 1.62, { cast: false }); mailHit.userData = { kind: 'spot', id: 'contact', tip: '연락처' }; hot.push(mailHit);
  const mailLight = new T.PointLight('#ffd2a0', 2.2, 3.2, 2); mailLight.position.set(-2.3, 1.9, 1.9); scene.add(mailLight);
  /* the pencil from the game, at prop size */
  const pen = new T.Group(); cyl(.045, .045, 1.5, M('#f2c23a'), 0, .75, 0, { seg: 6, parent: pen }); cyl(0, .045, .16, M('#e9cfa6'), 0, 1.58, 0, { seg: 6, parent: pen }); cyl(.047, .047, .1, M('#e98a9a'), 0, -.05, 0, { seg: 12, parent: pen }); pen.position.set(-2.75, .1, 2.35); pen.rotation.z = .26; scene.add(pen);

  /* TV: the game lives here */
  box(1.35, .45, .46, wood, 2.2, .225, -2.33); box(.6, .28, .02, dark, 1.88, .23, -2.095, { cast: false }); box(.6, .28, .02, dark, 2.52, .23, -2.095, { cast: false });
  const tv = new T.Group(); tv.position.set(2.2, .76, -2.3); tv.rotation.y = .16; scene.add(tv);
  const tvBody = box(.82, .62, .5, M('#b7b1a3', { roughness: .55 }), 0, 0, 0, { parent: tv }); box(.7, .5, .02, M('#14161c'), 0, .02, .25, { parent: tv, cast: false });
  const tvMat = new T.MeshBasicMaterial({ color: '#223', toneMapped: false });
  const tvScr = add(new T.PlaneGeometry(.64, .44), tvMat, 0, .02, .262, { parent: tv, cast: false });
  new T.TextureLoader().load(img('emberfall'), t => { t.colorSpace = T.SRGBColorSpace; coverTex(t, .64 / .44); tvMat.map = t; tvMat.color.set('#ffffff'); tvMat.needsUpdate = true; });
  cyl(.012, .012, .01, M('#ff5a3c', { emissive: '#ff5a3c', emissiveIntensity: 2 }), .3, -.27, .252, { parent: tv, rx: Math.PI / 2, cast: false });
  tvScr.userData = { kind: 'play', tip: '게임 시작' }; tvBody.userData = tvScr.userData; hot.push(tvScr, tvBody);
  const tvGlow = new T.PointLight('#ff9a5a', 2.2, 3, 2); tvGlow.position.set(2.15, .85, -1.7); scene.add(tvGlow); flick.push({ l: tvGlow, base: 2.2, amp: .6, sp: 5.1 });
  box(.3, .05, .2, dark, 1.85, .475, -2.28); box(.16, .03, .1, M('#d9d4c6'), 1.75, .015, -1.5, { ry: .5 });
  box(.5, .36, .4, M('#b08a5c', { roughness: 1 }), 2.85, .18, -1.35, { ry: -.2 });

  /* poster wall: every project is a sheet of paper you can open */
  const SLOT = { walkple: [-.9, 1.95, 1.3, .92], bump: [.26, 1.85, .5, 1.02], daangn: [1.15, 2.22, .95, .535], happily: [1.15, 1.56, .95, .6], spotify: [2.14, 2.18, .74, .6], emberfall: [2.2, 1.6, .62, .4],
    jarvis: [-1.86, 2.22, .42, .56], localai: [-1.86, 1.57, .42, .56], lecture: [-1.36, 1.14, .4, .5], hub: [-.9, 1.12, .4, .5], kit: [-.44, 1.14, .4, .5], blog: [2.86, 2.16, .4, .56], lg: [2.86, 1.5, .4, .52] };
  const loader = new T.TextureLoader(), tape = new T.MeshStandardMaterial({ color: '#f1e6b8', transparent: true, opacity: .8, roughness: 1 });
  PROJECTS.forEach((p, i) => {
    const s = SLOT[p.id]; if (!s) return; const [x, y, w, h] = s, grp = new T.Group(); grp.position.set(x, y, -2.588 + (i % 3) * .004); grp.rotation.z = (rnd() - .5) * .07; scene.add(grp);
    const hasImg = (p.imgs && p.imgs.length) || p.id === 'emberfall';
    let m;
    if (hasImg) {
      m = new T.MeshStandardMaterial({ color: p.paper || '#ddd', roughness: .85 });
      loader.load(img(p.id === 'emberfall' ? 'emberfall' : p.imgs[0]), t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; coverTex(t, w / h, p.tall); m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; });
      add(new T.PlaneGeometry(w + .05, h + .05), M('#f4efe2'), 0, 0, -.002, { parent: grp, cast: false });
    } else {
      const dk = p.id === 'lg', ink = dk ? '#ece4d2' : '#1a1410';
      m = new T.MeshStandardMaterial({ roughness: .9, map: canvasTex(480, Math.round(480 * h / w), (g, cw, ch) => {
        g.fillStyle = p.paper || '#e9e2cf'; g.fillRect(0, 0, cw, ch); g.fillStyle = ink; g.globalAlpha = .55; g.font = `600 26px ${FONT}`; g.fillText(String(i + 1).padStart(2, '0'), 36, 62); g.globalAlpha = 1;
        g.font = `700 ${p.t.length > 14 ? 46 : 58}px ${FONT}`; const yy = wrapText(g, p.t, 36, ch * .42, cw - 72, p.t.length > 14 ? 58 : 70);
        g.globalAlpha = .7; g.font = `500 26px ${FONT}`; wrapText(g, p.k || '', 36, Math.max(yy + 14, ch - 110), cw - 72, 36); g.globalAlpha = 1; g.fillRect(36, ch - 40, 70, 5);
      }) });
    }
    const sheet = add(new T.PlaneGeometry(w, h), m, 0, 0, 0, { parent: grp, cast: false });
    for (const sx of [-1, 1]) add(new T.PlaneGeometry(.09, .035), tape, sx * (w / 2 - .03), h / 2 + .005, .002, { parent: grp, rz: sx * -.5, cast: false });
    sheet.userData = { kind: 'project', id: p.id, tip: p.t }; grp.userData = { base: grp.position.z, s: 1 }; hot.push(sheet); posters[p.id] = grp;
  });

  /* the rest of the wall: process prints, sticky notes and sketches fill the gaps, the way a studio wall really looks */
  const taken = Object.values(SLOT).map(([x, y, w, h]) => [x, y, w + .08, h + .08]); taken.push([2.2, .5, 1.6, 1.15], [-2.9, 1.2, .5, 2.4]);
  const isFree = (x, y, w, h) => taken.every(([tx, ty, tw, th]) => Math.abs(x - tx) > (w + tw) / 2 || Math.abs(y - ty) > (h + th) / 2);
  const prints = []; PROJECTS.forEach(p => (p.imgs || []).slice(1).forEach(n => prints.push({ p, n })));
  const noteCols = ['#ffd27a', '#ff9a5a', '#6fe8d0', '#f3b6c8', '#cfe2f7', '#ece4d2'];
  const sketches = [0, 1, 2, 3, 4].map(k => canvasTex(200, 260, (g, w, h) => {
    g.fillStyle = k % 2 ? '#f4efe2' : '#e9e2cf'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2f3d'; g.lineWidth = 3; g.lineCap = 'round';
    if (k === 0) { g.strokeRect(50, 24, 100, 200); g.strokeRect(62, 50, 76, 60); for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(62, 130 + i * 20); g.lineTo(138 - i * 14, 130 + i * 20); g.stroke(); } }
    if (k === 1) { for (let i = 0; i < 3; i++) { g.strokeRect(20 + i * 60, 40, 44, 80); if (i < 2) { g.beginPath(); g.moveTo(66 + i * 60, 80); g.lineTo(78 + i * 60, 80); g.stroke(); } } g.beginPath(); g.moveTo(24, 160); g.bezierCurveTo(70, 130, 110, 230, 176, 170); g.stroke(); }
    if (k === 2) { g.beginPath(); g.arc(100, 100, 56, 0, 7); g.stroke(); g.beginPath(); g.moveTo(100, 100); g.lineTo(100, 44); g.moveTo(100, 100); g.lineTo(146, 126); g.stroke(); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(30, 190 + i * 20); g.lineTo(170 - i * 30, 190 + i * 20); g.stroke(); } }
    if (k === 3) { g.strokeRect(24, 30, 152, 96); g.beginPath(); g.moveTo(24, 126); g.lineTo(80, 70); g.lineTo(120, 104); g.lineTo(150, 80); g.lineTo(176, 126); g.stroke(); g.fillStyle = '#ff8a3c'; g.fillRect(24, 150, 70, 22); g.strokeRect(106, 150, 70, 22); g.strokeRect(24, 190, 152, 40); }
    if (k === 4) { g.beginPath(); for (let i = 0; i < 5; i++) { g.moveTo(30, 40 + i * 44); g.lineTo(60, 40 + i * 44); g.moveTo(74, 40 + i * 44); g.lineTo(170 - (i * 23) % 60, 40 + i * 44); } g.stroke(); g.fillStyle = '#6fe8d0'; g.fillRect(30, 30, 20, 20); }
  }));
  let pi = 0, ni = 0;
  for (let tries = 0, placed = 0; tries < 1400 && placed < 86; tries++) {
    const kind = pi < prints.length && placed % 3 === 0 ? 'print' : placed % 3 === 1 ? 'note' : 'sketch';
    const pr = prints[pi], tall = kind === 'print' && pr.p.tall;
    const w = kind === 'print' ? (tall ? .2 : .36 + rnd() * .12) : kind === 'note' ? .16 : .2 + rnd() * .07, h = kind === 'print' ? (tall ? w * 2 : w * .66) : kind === 'note' ? .16 : w * 1.3;
    const x = -2.6 + rnd() * 5.7, y = .7 + rnd() * 2.15; if (!isFree(x, y, w, h)) continue;
    taken.push([x, y, w * .82, h * .82]); placed++;
    const grp = new T.Group(); grp.position.set(x, y, -2.594 + (placed % 4) * .0015); grp.rotation.z = (rnd() - .5) * .22; scene.add(grp);
    let m, data = null;
    if (kind === 'print') {
      pi++; m = new T.MeshStandardMaterial({ color: pr.p.paper || '#ddd', roughness: .85 });
      loader.load(img(pr.n), t => { t.colorSpace = T.SRGBColorSpace; coverTex(t, w / h, tall); m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; });
      add(new T.PlaneGeometry(w + .03, h + .03), M('#f4efe2'), 0, 0, -.001, { parent: grp, cast: false }); data = { kind: 'project', id: pr.p.id, tip: pr.p.t, minor: true };
    } else if (kind === 'note') {
      const tag = PROFILE.journey[ni++ % PROFILE.journey.length].tag, c = noteCols[placed % noteCols.length];
      m = new T.MeshStandardMaterial({ roughness: .95, map: canvasTex(160, 160, (g, cw) => { g.fillStyle = c; g.fillRect(0, 0, cw, cw); g.fillStyle = '#1a1410'; g.font = `600 ${tag.length > 7 ? 22 : 28}px ${FONT}`; wrapText(g, tag, 16, 70, cw - 28, 32); }) });
      data = { kind: 'spot', id: 'skills', tip: tag };
    } else m = new T.MeshStandardMaterial({ roughness: .95, map: sketches[placed % sketches.length] });
    const sheet = add(new T.PlaneGeometry(w, h), m, 0, 0, 0, { parent: grp, cast: false });
    add(new T.PlaneGeometry(.06, .025), tape, 0, h / 2, .001, { parent: grp, rz: (rnd() - .5) * .6, cast: false });
    if (data) { sheet.userData = data; hot.push(sheet); }
  }
  /* string lights along the top of the wall */
  const bulbM = new T.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }), wire = [];
  for (let i = 0; i <= 26; i++) { const u = i / 26, x = -3.1 + u * 6.2, y = 2.86 - Math.abs(Math.sin(u * Math.PI * 4)) * .13; wire.push(new T.Vector3(x, y, -2.56)); if (i % 2 === 1) add(new T.SphereGeometry(.028, 10, 8), bulbM, x, y - .03, -2.55, { cast: false }); }
  scene.add(new T.Line(new T.BufferGeometry().setFromPoints(wire), new T.LineBasicMaterial({ color: '#11141d' })));
  for (const lx of [-1.6, 1.4]) { const l = new T.PointLight('#ffc98a', 1.6, 3.4, 2); l.position.set(lx, 2.6, -2.2); scene.add(l); }

  /* lived-in things: a bookcase and door on the right wall, a beanbag, a plant, a pendant lamp */
  box(.34, 2.0, 1.3, wood, 3.03, 1.0, -.35); for (let r = 0; r < 4; r++) { box(.3, .03, 1.22, dark, 3.02, .28 + r * .47, -.35, { cast: false }); let z = -.93; while (z < .2) { const t = .05 + rnd() * .06, bh = .24 + rnd() * .14; if (rnd() > .18) box(.2, bh, t, M(cols[(r * 5 + Math.round(z * 20)) & 7 % cols.length] || cols[r]), 2.96, .3 + r * .47 + bh / 2, z + t / 2, { cast: false }); z += t + .006; } }
  box(.06, 2.1, .95, M('#3a2c22', { roughness: .7 }), 3.18, 1.05, 1.7, { cast: false }); add(new T.SphereGeometry(.035, 12, 10), metal, 3.13, 1.0, 1.35);
  const bag = add(new T.SphereGeometry(.5, 24, 16), M('#2f6f74', { roughness: 1 }), -2.35, .27, .75); bag.scale.set(1.05, .6, 1); const bag2 = add(new T.SphereGeometry(.34, 20, 14), M('#2f6f74', { roughness: 1 }), -2.62, .55, .6); bag2.scale.set(1, .7, .8);
  cyl(.17, .13, .3, M('#d9d4c6'), 2.85, .15, 2.2); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28, lf = add(new T.ConeGeometry(.07, .75, 5), M('#3f7a4c', { roughness: .8 }), 2.85 + Math.cos(a) * .12, .66, 2.2 + Math.sin(a) * .12); lf.rotation.set(Math.sin(a) * .42, 0, -Math.cos(a) * .42); }
  let sy = .02; for (let i = 0; i < 5; i++) { const bh = .035 + rnd() * .02; box(.3, bh, .22, M(cols[(i * 3) % cols.length]), -1.75, sy + bh / 2, -2.2, { ry: (rnd() - .5) * .5 }); sy += bh; }
  cyl(.004, .004, .7, dark, -.6, 2.65, .6, { cast: false }); add(new T.ConeGeometry(.24, .2, 24, 1, true), new T.MeshStandardMaterial({ color: '#1b1f2b', emissive: '#ffb066', emissiveIntensity: .5, side: T.DoubleSide }), -.6, 2.28, .6, { cast: false }); add(new T.SphereGeometry(.05, 12, 10), bulbM, -.6, 2.24, .6, { cast: false });

  try { renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { renderer = null; }
  if (!renderer) return false;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !matchMedia('(pointer: coarse)').matches; renderer.shadowMap.type = T.PCFSoftShadowMap;
  return true;
}

/* ---------- view ---------- */
let W = 1, H = 1, PW = 0, PH = 0;
function resize() {
  if (!renderer) return;
  W = root.clientWidth || 1; H = root.clientHeight || 1; renderer.setSize(W, H, false);
  const open = !panel.hidden, side = open && W > 760; PW = side ? panel.offsetWidth : 0; PH = open && !side ? panel.offsetHeight : 0; cam.toff = PW / 2;
  cam.tvoff = PH ? PH / 2 : (W / H < .8 ? H * .09 : 0);
}
const tmp = new T.Vector3(), dir = new T.Vector3(), q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), right = new T.Vector3();
function applyCamera(dt) {
  if (cam.t < 1) {
    cam.t = Math.min(1, cam.t + dt / 1.15); const k = cam.t < .5 ? 4 * cam.t ** 3 : 1 - (-2 * cam.t + 2) ** 3 / 2;
    cam.pos.lerpVectors(cam.from.pos, cam.to.pos, k); cam.look.lerpVectors(cam.from.look, cam.to.look, k); cam.hf = cam.from.hf + (cam.to.hf - cam.from.hf) * k;
    cam.pos.y += Math.sin(k * Math.PI) * .25;
  }
  const e = 1 - Math.exp(-dt * 7); cam.yaw += (cam.ty - cam.yaw) * e; cam.pitch += (cam.tp - cam.pitch) * e; cam.off += (cam.toff - cam.off) * e; cam.voff += (cam.tvoff - cam.voff) * e;
  /* frame the free area (canvas minus the panel), then widen the real fov so the whole canvas keeps that framing */
  const vw = Math.max(200, W - PW), vh = Math.max(160, H - PH), a = vw / vh;
  const th = Math.tan(T.MathUtils.degToRad(cam.hf * clamp(.6 + .4 * a, .72, 1)) / 2), cap = Math.tan(T.MathUtils.degToRad(a < 1 ? 88 : 76) / 2), back = 1;
  const tv = clamp(th / a, .21, cap);
  camera.fov = T.MathUtils.radToDeg(2 * Math.atan(tv * H / vh)); camera.aspect = W / H;
  dir.subVectors(cam.look, cam.pos); const dist = dir.length(); dir.normalize();
  tmp.copy(cam.look).addScaledVector(dir, -dist * back); camera.position.copy(tmp);
  right.crossVectors(dir, UP).normalize(); q.setFromAxisAngle(UP, cam.yaw); dir.applyQuaternion(q); q.setFromAxisAngle(right, cam.pitch); dir.applyQuaternion(q);
  camera.lookAt(tmp.addScaledVector(dir, dist * back));
  if (cam.off > .5 || cam.voff > .5) camera.setViewOffset(W, H, cam.off, cam.voff, W, H); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
let last = 0, time = 0, hover = null;
function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; time += dt;
  applyCamera(dt);
  for (const f of flick) f.l.intensity = f.base + (REDUCED ? 0 : Math.sin(time * f.sp) * f.amp * .5 + Math.sin(time * f.sp * 2.7) * f.amp * .5);
  for (const k in posters) { const g = posters[k], on = (hover && hover.userData.id === k && hover.userData.kind === 'project') || g.userData.sel, ts = on ? 1.06 : 1; g.userData.s += (ts - g.userData.s) * Math.min(1, dt * 12); g.scale.setScalar(g.userData.s); g.position.z = g.userData.base + (g.userData.s - 1) * .6; }
  renderer.render(scene, camera);
}

/* ---------- pointer: drag to look, click to open ---------- */
const ray = new T.Raycaster(), ndc = new T.Vector2();
function pickAt(x, y) { const r = canvas.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(hot, false)[0]; return h ? h.object : null; }
let down = null;
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, yaw: cam.ty, pitch: cam.tp, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', e => {
  if (down) {
    const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.abs(dx) + Math.abs(dy) > 6) { down.moved = true; canvas.classList.add('grab'); tip.hidden = true; }
    if (down.moved) { const wide = current === 'home' ? 1.05 : .5; cam.ty = clamp(down.yaw + dx * .0036, -wide, wide); cam.tp = clamp(down.pitch + dy * .0028, -.3, .3); }
    return;
  }
  if (e.pointerType === 'touch') return;
  hover = pickAt(e.clientX, e.clientY); canvas.classList.toggle('pt', !!hover);
  if (hover) { tip.textContent = hover.userData.tip; tip.hidden = false; const r = root.getBoundingClientRect(); tip.style.transform = `translate(${Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 8)}px, ${e.clientY - r.top + 16}px)`; } else tip.hidden = true;
});
canvas.addEventListener('pointerup', e => {
  const d = down; down = null; canvas.classList.remove('grab'); if (!d || d.moved) return;
  const o = pickAt(e.clientX, e.clientY); if (!o) return; const u = o.userData;
  if (u.kind === 'project') openProject(u.id); else if (u.kind === 'spot') go(u.id); else if (u.kind === 'play') { if (current === 'game') enterGame(); else go('game'); }
});
canvas.addEventListener('pointerleave', () => { hover = null; tip.hidden = true; canvas.classList.remove('pt'); });
canvas.addEventListener('pointercancel', () => { down = null; canvas.classList.remove('grab'); });

/* ---------- the TV: hand the page over to the game ---------- */
let entering = false;
async function enterGame() {
  if (entering) return; entering = true;
  running = false; cancelAnimationFrame(raf);
  if (renderer) { try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) {} }
  root.hidden = true; $('#app').hidden = false; setHash('game');
  try { await import('./main.js'); } catch (err) { $('#app').hidden = true; root.hidden = false; openList(); const s = list.querySelector('.sheet'); s.insertAdjacentHTML('afterbegin', `<p role="alert">게임을 불러오지 못했습니다. 아래 목록에서 내용을 바로 볼 수 있습니다. (${esc(String(err && err.message || err).slice(0, 120))})</p>`); }
}

/* ---------- boot ---------- */
async function boot() {
  try { await Promise.race([Promise.all([document.fonts.load(`700 40px "IBM Plex Sans KR"`, 'KIKI 프로젝트'), document.fonts.load(`500 30px "IBM Plex Sans KR"`, '소개')]), new Promise(r => setTimeout(r, 1800))]); } catch (e) {}
  gl = build();
  if (!gl) { root.classList.add('nogl'); openList(location.hash.slice(1)); return; }
  const h = spot('home'); cam.pos.copy(V(h.pos)).add(new T.Vector3(.3, .12, .3)); cam.look.copy(V(h.look)); cam.hf = h.hf;
  addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(resize).observe(root); resize();
  running = true; last = performance.now(); raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { if (root.hidden || entering) return; if (document.hidden) { running = false; cancelAnimationFrame(raf); } else if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } });
  if (location.hash === '#game') { go('game', { silent: true }); enterGame(); return; }
  go('home', { silent: true }); route();
  root.classList.add('ready');
  window.__room = { go, openProject, cam, SPOTS, get scene() { return scene; }, get camera() { return camera; } };
}
boot();
