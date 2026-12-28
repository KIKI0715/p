/* The room: the first thing a visitor sees. One 3D studio you look around; the dock flies the camera to a spot,
   and every spot opens a plain HTML panel with the actual portfolio content. The game lives inside the TV. */
import * as T from 'three';
import { PROFILE } from './profile.js';
import { createRoom } from './roomscene.js';
import { hasCover, coverURL } from './covers.js';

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
  { id: 'game', label: 'TV', sub: '게임', pos: [1.12, 1.12, 0.32], look: [2.0, 0.8, -2.3], hf: 50, hint: 'TV를 누르면 Emberfall Saga가 시작됩니다' },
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
  if ((!p.imgs || !p.imgs.length) && hasCover(p.id)) { const u = coverURL(p, FONT, PROJECTS.indexOf(p)); return `<div class="gal one"><button class="shot" data-zoom="${u}" aria-label="도식 크게 보기"><img src="${u}" alt="${esc(p.t)}의 구조를 그린 도식"></button></div><p class="cap">화면 캡처 대신 구조를 그린 도식입니다.</p>`; }
  if (!p.imgs || !p.imgs.length) return '';
  return `<div class="gal${p.tall ? ' tall' : ''}" tabindex="0" aria-label="${esc(p.t)} 이미지 ${p.imgs.length}장">${p.imgs.map((n, i) => `<button class="shot" data-zoom="${esc(img(n))}" aria-label="이미지 ${i + 1} 크게 보기"><img src="${esc(img(n))}" alt="${esc(p.t)} 화면 ${i + 1}" loading="lazy"></button>`).join('')}</div>${p.imgs.length > 1 ? `<div class="galnav"><button data-gal="-1" aria-label="이전 이미지">←</button><span>${p.imgs.length}장</span><button data-gal="1" aria-label="다음 이미지">→</button></div>` : ''}`;
}
function projectHTML(p, withNav) {
  const i = PROJECTS.indexOf(p), prev = PROJECTS[(i + PROJECTS.length - 1) % PROJECTS.length], next = PROJECTS[(i + 1) % PROJECTS.length];
  return `<p class="label">프로젝트 ${String(i + 1).padStart(2, '0')} / ${PROJECTS.length}${withNav ? `<button class="wideb" data-wide aria-pressed="${root.classList.contains('wide')}">${root.classList.contains('wide') ? '좁게 보기' : '넓게 보기'}</button>` : ''}</p><h2>${esc(p.t)}</h2>${p.k ? `<p class="kind">${esc(p.k)}</p>` : ''}${galleryHTML(p)}${facts(p)}<p>${esc(p.d)}</p>${p.points ? `<dl class="points">${p.points.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}${p.tags ? `<ul class="tags">${p.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}${p.href ? `<p><a class="out" href="${esc(p.href)}" target="_blank" rel="noopener">${esc(p.hrefLabel || '저장소 보기')} ↗</a></p>` : ''}${withNav ? `<div class="pnav"><button data-project="${prev.id}">← ${esc(prev.t)}</button><button data-project="${next.id}">${esc(next.t)} →</button></div><p><button class="linkish" data-go="projects-index">전체 프로젝트 목록</button></p>` : ''}`;
}
const projectIndexHTML = () => `<p class="label">프로젝트 · ${PROJECTS.length}</p><h2>벽에 붙인 작업들</h2><ol class="pidx">${PROJECTS.map(p => `<li><button data-project="${p.id}">${p.imgs ? `<img src="${esc(img(p.imgs[0]))}" alt="" loading="lazy">` : (hasCover(p.id) ? `<img src="${coverURL(p, FONT, PROJECTS.indexOf(p))}" alt="">` : `<i style="background:${esc(p.paper || '#333')}"></i>`)}<span><b>${esc(p.t)}</b><small>${esc(p.k || '')}</small></span></button></li>`).join('')}</ol>`;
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
  if (panel.hidden) sfx('bookOpen', .3); openKind = kind; body.innerHTML = html; panel.hidden = false; panel.scrollTop = 0; root.classList.add('open'); resize();
}
function closePanel() { if (panel.hidden) return; panel.hidden = true; openKind = null; root.classList.remove('open'); resize(); }
function go(id, opts = {}) {
  const s = spot(id); if (!s) return;
  if (!opts.quiet && id !== current) sfx('cloth1', .22);
  current = id; flyTo(s); root.classList.toggle('atwall', id === 'projects'); if (id !== 'projects') setFilter(null);
  if (R && R.guide) R.guide.goTo(id); if (!opts.quiet) say(GUIDE[id]);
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
  say(p.role ? `이 작업에서 제 역할은 ${p.role}.` : GUIDE.projects);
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
  if (root.hidden || !$('#rPal').hidden) return;
  if (e.key === 'Escape') { if (!$('#rZoom').hidden) $('#rZoom').hidden = true; else if (!list.hidden && gl) list.hidden = true; else if (!panel.hidden) { closePanel(); if (current !== 'projects') go('home'); } else if (current !== 'home') go('home'); }
  const g = document.activeElement && document.activeElement.closest && document.activeElement.closest('.gal');
  if (g && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); g.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * g.clientWidth * .8, behavior: REDUCED ? 'auto' : 'smooth' }); }
});

/* ---------- 3D ---------- */
let R = null, renderer, scene, camera, raf = 0, running = false, hot = [], posters = {};
const cam = { pos: new T.Vector3(), look: new T.Vector3(), from: null, to: null, t: 1, yaw: 0, pitch: 0, ty: 0, tp: 0, off: 0, toff: 0, voff: 0, tvoff: 0, hf: 62 };
const V = (a) => new T.Vector3(a[0], a[1], a[2]);
function flyTo(s) {
  if (!gl) return;
  cam.from = { pos: cam.pos.clone(), look: cam.look.clone(), hf: cam.hf }; cam.to = { pos: V(s.pos), look: V(s.look), hf: s.hf }; cam.t = REDUCED ? 1 : 0; cam.ty = cam.tp = 0;
  if (REDUCED) { cam.pos.copy(cam.to.pos); cam.look.copy(cam.to.look); cam.hf = s.hf; }
}
function focusPoster(id) { for (const k in posters) posters[k].userData.sel = k === id; }

const COARSE = matchMedia('(pointer: coarse)').matches;
function build() {
  R = createRoom({ canvas, PROFILE, PROJECTS, ASSETS, FONT, REDUCED, COARSE,
    onProgress: k => { $('#rLoad i').style.transform = `scaleX(${Math.max(.06, k)})`; },
    onReady: () => { root.classList.add('ready'); $('#rLoad').classList.add('gone'); setTimeout(() => { $('#rLoad').hidden = true; }, 700); introFly(); setTimeout(() => { if (!R) return; R.loadProps(); R.guide.goTo(current); say(GUIDE[current] || GUIDE.home, 9); }, 500); } });
  if (!R) return false;
  ({ scene, camera, renderer, hot, posters } = R);
  return true;
}

/* ---------- view ---------- */
let W = 1, H = 1, PW = 0, PH = 0;
function resize() {
  if (!renderer) return;
  W = root.clientWidth || 1; H = root.clientHeight || 1; R.resize(W, H);
  const open = !panel.hidden, side = open && W > 760; PW = side ? panel.offsetWidth : 0; PH = open && !side ? panel.offsetHeight : 0; cam.toff = PW / 2;
  cam.tvoff = PH ? PH / 2 : (W / H < .8 ? H * .09 : 0);
  if (running) { applyCamera(0); R.render(); }
}
const tmp = new T.Vector3(), dir = new T.Vector3(), q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), right = new T.Vector3();
function applyCamera(dt) {
  if (cam.t < 1) {
    cam.t = Math.min(1, cam.t + dt / (cam.slow || 1.15)); if (cam.t >= 1) cam.slow = 0; const k = cam.t < .5 ? 4 * cam.t ** 3 : 1 - (-2 * cam.t + 2) ** 3 / 2;
    cam.pos.lerpVectors(cam.from.pos, cam.to.pos, k); cam.look.lerpVectors(cam.from.look, cam.to.look, k); cam.hf = cam.from.hf + (cam.to.hf - cam.from.hf) * k;
    cam.pos.y += Math.sin(k * Math.PI) * .25;
  }
  const e = 1 - Math.exp(-dt * 7); const sway = REDUCED ? 0 : 1; cam.yaw += (cam.ty - par.x * .05 * sway + Math.sin(time * .23) * .006 * sway - cam.yaw) * e; cam.pitch += (cam.tp - par.y * .03 * sway - cam.pitch) * e; cam.off += (cam.toff - cam.off) * e; cam.voff += (cam.tvoff - cam.voff) * e;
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
let last = 0, time = 0, hover = null, slow = .016, lockQ = /[?&]q=high/.test(location.search);
const par = { x: 0, y: 0 };
function frame(now) {
  if (!running) return; raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; time += dt;
  applyCamera(dt);
  R.setFocus(cam.pos.distanceTo(cam.look)); R.update(dt, time, hover); updatePins(); updateSay(dt); R.render();
  /* drop to a lighter mode on machines that cannot keep up (skipped when ?q=high) */
  if (!lockQ && time > 3) { slow = slow * .96 + dt * .04; if (slow > .045) { if (R.stepDown()) slow = .02; else lockQ = true; } }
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
  par.x = (e.clientX / W) * 2 - 1; par.y = (e.clientY / H) * 2 - 1;
  hover = pickAt(e.clientX, e.clientY); canvas.classList.toggle('pt', !!hover);
  if (hover) { tip.textContent = hover.userData.tip; tip.hidden = false; const r = root.getBoundingClientRect(); tip.style.transform = `translate(${Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 8)}px, ${e.clientY - r.top + 16}px)`; } else tip.hidden = true;
});
canvas.addEventListener('pointerup', e => {
  const d = down; down = null; canvas.classList.remove('grab'); if (!d || d.moved) return;
  const o = pickAt(e.clientX, e.clientY); if (!o) return; const u = o.userData;
  if (u.kind === 'project') openProject(u.id); else if (u.kind === 'spot') go(u.id); else if (u.kind === 'guide') chat(); else if (u.kind === 'book') openBook(u.i); else if (u.kind === 'lamp') { R.toggleLamp(); sfx('metalLatch', .3); } else if (u.kind === 'day') toggleDay(); else if (u.kind === 'play') { if (current === 'game') enterGame(); else go('game'); }
});
canvas.addEventListener('pointerleave', () => { hover = null; tip.hidden = true; canvas.classList.remove('pt'); });
canvas.addEventListener('pointercancel', () => { down = null; canvas.classList.remove('grab'); });

/* ---------- the TV: hand the page over to the game ---------- */
let entering = false;
async function enterGame() {
  if (entering) return; entering = true;
  running = false; cancelAnimationFrame(raf);
  if (R) R.dispose();
  root.hidden = true; $('#app').hidden = false; setHash('game');
  try { await import('./main.js'); } catch (err) { $('#app').hidden = true; root.hidden = false; openList(); const s = list.querySelector('.sheet'); s.insertAdjacentHTML('afterbegin', `<p role="alert">게임을 불러오지 못했습니다. 아래 목록에서 내용을 바로 볼 수 있습니다. (${esc(String(err && err.message || err).slice(0, 120))})</p>`); }
}


/* ---------- arrival: start a step back and walk in ---------- */
function introFly() {
  if (REDUCED || current !== 'home' || cam.t < 1) return;
  const h = spot('home'); cam.from = { pos: V(h.pos).add(new T.Vector3(.55, .28, .5)), look: V(h.look).add(new T.Vector3(.5, .3, 0)), hf: h.hf + 8 }; cam.to = { pos: V(h.pos), look: V(h.look), hf: h.hf }; cam.pos.copy(cam.from.pos); cam.look.copy(cam.from.look); cam.t = 0; cam.slow = 2.6;
}

/* ---------- pins: where to look, drawn over the room at home ---------- */
const PINS = [['about', [-2.95, 1.52, -1.25]], ['projects', [-.9, 2.58, -2.55]], ['skills', [-3.05, 2.2, -1.5]], ['game', [2.2, 1.28, -2.1]], ['contact', [-3.12, 1.85, 1.62]]];
const pinBox = $('#rPins'); pinBox.innerHTML = PINS.map(([id]) => { const s = spot(id); return `<button data-spot="${id}"><i></i><span>${esc(s.sub)}</span></button>`; }).join('');
const pinEls = [...pinBox.children], pv = new T.Vector3();
function updatePins() {
  const show = current === 'home' && cam.t >= 1 && panel.hidden; pinBox.classList.toggle('on', show); if (!show) return;
  PINS.forEach(([, p], i) => { pv.set(p[0], p[1], p[2]).project(camera); const ok = pv.z < 1 && Math.abs(pv.x) < .96 && pv.y > -.72 && pv.y < .86; pinEls[i].style.opacity = ok ? 1 : 0; pinEls[i].style.pointerEvents = ok ? 'auto' : 'none'; if (ok) pinEls[i].style.transform = `translate(${(pv.x * .5 + .5) * W}px, ${(-pv.y * .5 + .5) * H}px)`; });
}

/* ---------- sound: small UI sounds, one switch ---------- */
let actx = null, soundOn = true; const bufs = {};
try { soundOn = localStorage.getItem('kiki-room-sound') !== '0'; } catch (e) {}
function sfx(name, vol = .25, rate = 1) {
  if (!soundOn || root.hidden) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    const play = b => { const s = actx.createBufferSource(), g = actx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(actx.destination); s.start(); };
    if (bufs[name]) return void (bufs[name] !== 1 && play(bufs[name]));
    bufs[name] = 1; fetch(`${ASSETS}audio/${name}.mp3`).then(r => r.arrayBuffer()).then(a => actx.decodeAudioData(a)).then(b => { bufs[name] = b; play(b); }).catch(() => {});
  } catch (e) {}
}
const SPK = on => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/>${on ? '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>' : '<path d="m16 9.5 5 5M21 9.5l-5 5"/>'}</svg>`;
const SUN = d => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${d ? '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>' : '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>'}</svg>`;
function paintToggles() { const s = $('#rSound'), d = $('#rDay'), day = !!(R && R.isDay()); s.innerHTML = SPK(soundOn); s.setAttribute('aria-pressed', String(soundOn)); s.setAttribute('aria-label', soundOn ? '소리 끄기' : '소리 켜기'); d.innerHTML = SUN(day); d.setAttribute('aria-label', day ? '밤으로 바꾸기' : '낮으로 바꾸기'); }
function toggleDay() { if (!R) return; R.toggleDay(); sfx('metalClick', .25); paintToggles(); }
$('#rSound').onclick = () => { soundOn = !soundOn; try { localStorage.setItem('kiki-room-sound', soundOn ? '1' : '0'); } catch (e) {} paintToggles(); sfx('metalClick', .25); };
$('#rDay').onclick = toggleDay; paintToggles();
$('#dock').addEventListener('pointerenter', e => { if (e.target.closest && e.target.closest('button')) sfx('metalClick', .06, 1.6); }, true);

/* ---------- keys: 1 to 6 pick a place, arrows turn the pages of a project ---------- */
addEventListener('keydown', e => {
  if (root.hidden || !list.hidden || !$('#rPal').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); return openPal(); } if (e.key.toLowerCase() === 't') return tour ? stopTour() : startTour();
  const n = Number(e.key); if (n >= 1 && n <= SPOTS.length) { go(SPOTS[n - 1].id); return; }
  if (openKind && openKind.startsWith('project:') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(document.activeElement && document.activeElement.closest('.gal'))) { const i = PROJECTS.findIndex(p => 'project:' + p.id === openKind), nx = PROJECTS[(i + (e.key === 'ArrowRight' ? 1 : PROJECTS.length - 1)) % PROJECTS.length]; openProject(nx.id); }
  if (e.key.toLowerCase() === 'n') toggleDay();
});


/* ---------- KIKI the guide: one line per place, said from above the character's head ---------- */
const GUIDE = PROFILE.guide || {}, CHAT = GUIDE.chat || []; let chatI = 0;
const sayEl = $('#rSay'); let sayT = 0;
function say(text, hold = 8) { if (!text) { sayT = 0; return; } sayEl.textContent = text; sayT = hold; }
function updateSay(dt) {
  const g = R && R.guide; let show = false;
  if (g && sayT > 0 && g.headPos(pv)) {
    if (!g.moving) sayT -= dt; pv.project(camera); const x = (pv.x * .5 + .5) * W, y = (-pv.y * .5 + .5) * H;
    show = pv.z < 1 && x > 110 && x < W - PW - 110 && y > 96 && y < H - PH - 30 && cam.t >= 1;
    if (show) sayEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  }
  sayEl.classList.toggle('on', show);
}
function chat() { if (!R || !R.guide) return; R.guide.cheer(); sfx('metalClick', .2, 1.3); if (CHAT.length) say(CHAT[chatI++ % CHAT.length], 6); }
function openBook(i) { go('skills'); const li = body.querySelectorAll('.journey li')[i]; if (li) { li.classList.add('hl'); li.scrollIntoView({ block: 'center' }); } }

/* ---------- wall filter ---------- */
const filterEl = $('#rFilter'); let filterCat = null;
filterEl.innerHTML = [[null, '전체'], ...(PROFILE.cats || [])].map(([c, t]) => `<button data-filter="${c || ''}" aria-pressed="${!c}">${esc(t)}<small>${c ? PROJECTS.filter(p => p.cat === c).length : PROJECTS.length}</small></button>`).join('');
function setFilter(c) { filterCat = c || null; if (R) R.setFilter(filterCat); filterEl.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.filter || null) === filterCat))); }

/* ---------- guided tour: the room walks itself; any touch hands control back ---------- */
const TOUR = [['home', 4.5], ['about', 6.5], ['projects', 4.5], ['p:walkple', 7.5], ['p:bump', 6.5], ['p:daangn', 6.5], ['skills', 5.5], ['game', 6], ['contact', 5.5], ['home', 0]];
let tour = null;
function paintTour() { const b = $('#rTour'); b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">${tour ? '<rect x="7" y="7" width="10" height="10" rx="1.5"/>' : '<path d="M8 5.5v13l11-6.5z"/>'}</svg>`; b.setAttribute('aria-label', tour ? '둘러보기 멈추기' : '방 둘러보기 (T)'); b.setAttribute('aria-pressed', String(!!tour)); }
function tourStep() {
  const [what, hold] = TOUR[tour.i]; if (what.startsWith('p:')) openProject(what.slice(2)); else go(what);
  $('#rTourBar').style.width = `${(tour.i + 1) / TOUR.length * 100}%`; if (!hold) return stopTour();
  tour.timer = setTimeout(() => { if (!tour) return; tour.i++; tourStep(); }, hold * 1000);
}
function startTour() { stopTour(); list.hidden = true; tour = { i: 0, timer: 0 }; root.classList.add('touring'); paintTour(); tourStep(); }
function stopTour() { if (!tour) return; clearTimeout(tour.timer); tour = null; root.classList.remove('touring'); $('#rTourBar').style.width = '0'; paintTour(); }
$('#rTour').onclick = () => (tour ? stopTour() : startTour()); paintTour();
root.addEventListener('pointerdown', e => { if (tour && !e.target.closest('#rTour')) stopTour(); }, true);
root.addEventListener('wheel', () => stopTour(), { capture: true, passive: true });

/* ---------- quick find: every place, project, skill and switch from one box ---------- */
const pal = $('#rPal'), palIn = $('#rPalIn'), palList = $('#rPalList'); let palItems = [], palShown = [], palSel = 0;
$('#rFind').innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m16 16 4.5 4.5"/></svg>';
function palBuild() {
  return [
    ...PROJECTS.map(p => ({ t: p.t, k: '프로젝트', s: p.k || '', x: `${(p.tags || []).join(' ')} ${p.d} ${p.role || ''} ${p.team || ''}`, run: () => openProject(p.id) })),
    ...SPOTS.map(s => ({ t: s.sub || s.label, k: '장소', s: s.label, x: '', run: () => go(s.id) })),
    ...PROFILE.journey.map((j, i) => ({ t: j.tag, k: '기술', s: `배운 순서 ${i + 1}`, x: '', run: () => openBook(i) })),
    { t: '방 둘러보기', k: '기능', s: '자동 안내', x: 'tour 투어', run: startTour }, { t: '낮과 밤 바꾸기', k: '기능', s: '', x: 'day night', run: toggleDay },
    { t: '조명 켜고 끄기', k: '기능', s: '', x: 'lamp light', run: () => { R.toggleLamp(); sfx('metalLatch', .3); } }, { t: '목록으로 보기', k: '기능', s: '3D 없이 전체 읽기', x: 'list', run: () => openList() },
    { t: '게임 시작', k: '기능', s: 'Emberfall Saga', x: 'game play', run: enterGame }
  ];
}
function palRender() {
  const q = palIn.value.trim().toLowerCase(); palShown = (q ? palItems.filter(it => `${it.t} ${it.k} ${it.s} ${it.x}`.toLowerCase().includes(q)) : palItems).slice(0, 8); palSel = Math.min(palSel, Math.max(0, palShown.length - 1));
  palList.innerHTML = palShown.length ? palShown.map((it, i) => `<li role="option" data-i="${i}" aria-selected="${i === palSel}"><b>${esc(it.t)}</b><span>${esc(it.s)}</span><small>${esc(it.k)}</small></li>`).join('') : '<li class="none">찾는 것이 없습니다</li>';
}
function openPal() { if (root.hidden) return; stopTour(); palItems = palBuild(); pal.hidden = false; palIn.value = ''; palSel = 0; palRender(); palIn.focus(); }
function closePal() { pal.hidden = true; }
function palRun(i) { const it = palShown[i]; if (!it) return; closePal(); list.hidden = true; it.run(); }
palIn.addEventListener('input', () => { palSel = 0; palRender(); });
palIn.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); palSel = (palSel + (e.key === 'ArrowDown' ? 1 : palShown.length - 1)) % Math.max(1, palShown.length); palRender(); }
  else if (e.key === 'Enter') { e.preventDefault(); palRun(palSel); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePal(); }
});
pal.addEventListener('click', e => { const li = e.target.closest('li[data-i]'); if (li) palRun(Number(li.dataset.i)); else if (e.target === pal) closePal(); });
$('#rFind').onclick = openPal;
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !root.hidden) { e.preventDefault(); pal.hidden ? openPal() : closePal(); } });

/* ---------- small switches in the panel ---------- */
root.addEventListener('click', e => {
  const w = e.target.closest('[data-wide]'), f = e.target.closest('[data-filter]');
  if (w) { const on = root.classList.toggle('wide'); w.setAttribute('aria-pressed', String(on)); w.textContent = on ? '좁게 보기' : '넓게 보기'; resize(); }
  if (f) { setFilter(f.dataset.filter || null); if (current !== 'projects') go('projects'); }
});

/* ---------- boot ---------- */
async function boot() {
  try { await Promise.race([Promise.all([document.fonts.load(`700 40px "IBM Plex Sans KR"`, 'KIKI 프로젝트'), document.fonts.load(`500 30px "IBM Plex Sans KR"`, '소개')]), new Promise(r => setTimeout(r, 1800))]); } catch (e) {}
  gl = build();
  if (!gl) { root.classList.add('nogl'); $('#rLoad').hidden = true; openList(location.hash.slice(1)); return; }
  const h = spot('home'); cam.pos.copy(V(h.pos)); cam.look.copy(V(h.look)); cam.hf = h.hf;
  addEventListener('resize', resize); if (window.ResizeObserver) new ResizeObserver(resize).observe(root); resize();
  running = true; last = performance.now(); raf = requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => { if (root.hidden || entering) return; if (document.hidden) { running = false; cancelAnimationFrame(raf); } else if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } });
  if (location.hash === '#game') { go('game', { silent: true }); enterGame(); return; }
  go('home', { silent: true, quiet: true }); route();
  window.__room = { go, openProject, cam, SPOTS, startTour, stopTour, openPal, say, toggleDay, get R() { return R; }, get scene() { return scene; }, get camera() { return camera; } };
}
boot();
