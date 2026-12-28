/* The studio itself: geometry, materials, light and everything that moves. room.js owns the camera and the UI;
   this file only builds the place and keeps it alive. Walls, light, screens and small desk items are procedural; the furniture is KayKit Furniture Bits (CC0) and a few props come from the game. */
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { drawCover, hasCover } from './covers.js';
import { createGuide } from './roomguide.js';

const MODEL_EXT = import.meta.env.VITE_MODEL_EXT || '.glb';

export function createRoom({ canvas, PROFILE, PROJECTS, ASSETS, FONT, REDUCED, COARSE, onProgress, onReady }) {
  const img = n => `${ASSETS}work/${n}.jpg`;
  let seed = 715;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  let renderer;
  try { renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, COARSE ? 1.5 : 2)); renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.shadowMap.enabled = !COARSE; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const MAXA = renderer.capabilities.getMaxAnisotropy();

  const scene = new T.Scene(); scene.background = new T.Color('#06080f');
  const camera = new T.PerspectiveCamera(42, 1, 0.05, 40);
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .16; pm.dispose();

  const mgr = new T.LoadingManager(); let readyFired = false;
  const fireReady = () => { if (!readyFired) { readyFired = true; onReady && onReady(); } };
  let touch = () => {}; mgr.onProgress = (u, l, t) => { touch(); onProgress && onProgress(l / t); }; mgr.onLoad = fireReady; mgr.onError = () => {};
  const loader = new T.TextureLoader(mgr);

  /* ---------- helpers ---------- */
  function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = MAXA; return t; }
  function wrapText(g, text, x, y, maxW, lh) { const words = String(text).split(' '); let line = '', yy = y; for (const w of words) { const test = line ? line + ' ' + w : w; if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; } else line = test; } if (line) g.fillText(line, x, yy); return yy + lh; }
  function coverTex(tex, aspect, top) { const ia = tex.image.width / tex.image.height; if (ia > aspect) { tex.repeat.set(aspect / ia, 1); tex.offset.set((1 - aspect / ia) / 2, 0); } else { const r = ia / aspect; tex.repeat.set(1, r); tex.offset.set(0, top ? 1 - r : (1 - r) / 2); } }
  const M = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .86, metalness: 0, ...o });
  const add = (geo, m, x, y, z, o = {}) => { const b = new T.Mesh(geo, m); b.position.set(x, y, z); b.castShadow = o.cast !== false; b.receiveShadow = true; if (o.rx) b.rotation.x = o.rx; if (o.ry) b.rotation.y = o.ry; if (o.rz) b.rotation.z = o.rz; (o.parent || scene).add(b); return b; };
  const box = (w, h, d, m, x, y, z, o) => add(new T.BoxGeometry(w, h, d), m, x, y, z, o);
  const rbox = (w, h, d, m, x, y, z, o = {}) => add(new RoundedBoxGeometry(w, h, d, 3, Math.min(o.r || .02, w / 2.01, h / 2.01, d / 2.01)), m, x, y, z, o);
  const cyl = (r1, r2, h, m, x, y, z, o = {}) => add(new T.CylinderGeometry(r1, r2, h, o.seg || 24, 1, !!o.open), m, x, y, z, o);
  const sph = (r, m, x, y, z, o = {}) => add(new T.SphereGeometry(r, o.seg || 20, 14), m, x, y, z, o);
  const HDR = (hex, k) => new T.Color(hex).multiplyScalar(k);
  const hot = [], posters = {};
  /* no real surface has one flat colour and one flat gloss: mottle both slightly, in world space */
  const worn = (m, tone = .1, gloss = .22, freq = 1) => { m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nfloat wh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat wn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(wh(i), wh(i + vec3(1, 0, 0)), f.x), mix(wh(i + vec3(0, 1, 0)), wh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(wh(i + vec3(0, 0, 1)), wh(i + vec3(1, 0, 1)), f.x), mix(wh(i + vec3(0, 1, 1)), wh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }')
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat wA = wn(vWp * ${(5 * freq).toFixed(2)}) * .6 + wn(vWp * ${(31 * freq).toFixed(2)}) * .4; diffuseColor.rgb *= ${(1 - tone / 2).toFixed(3)} + ${tone.toFixed(3)} * wA;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (wn(vWp * ${(9 * freq).toFixed(2)} + 7.) - .5) * ${gloss.toFixed(3)}, .06, 1.);`);
  }; m.customProgramCacheKey = () => `worn${tone}${gloss}${freq}`; return m; };
  const mark = (meshes, data) => { for (const m of [].concat(meshes)) { m.userData = data; hot.push(m); } };

  /* ---------- surfaces ---------- */
  const plaster = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const a = rnd() * .05; g.fillStyle = rnd() > .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; const s = 1 + rnd() * 3; g.fillRect(rnd() * w, rnd() * h, s, s); } for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * .035})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 40 + rnd() * 90, 30 + rnd() * 60, rnd() * 3, 0, 7); g.fill(); } });
  plaster.wrapS = plaster.wrapT = T.RepeatWrapping; plaster.repeat.set(3, 1.5);
  const wallM = M('#343c55', { map: plaster, bumpMap: plaster, bumpScale: .6, roughness: .95 }), wallL = M('#39425e', { map: plaster, bumpMap: plaster, bumpScale: .6, roughness: .95 });
  const planks = canvasTex(1024, 1024, (g, w, h) => {
    const rows = 9, rh = h / rows;
    for (let r = 0; r < rows; r++) { let x = -rnd() * 300; while (x < w) { const pw = 220 + rnd() * 260, t = 92 + rnd() * 38; g.fillStyle = `rgb(${t + 24},${t - 14},${t - 44})`; g.fillRect(x, r * rh, pw, rh); for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(30,16,8,${.05 + rnd() * .12})`; g.lineWidth = .6 + rnd() * 1.4; const yy = r * rh + rnd() * rh; g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + pw * .3, yy + (rnd() - .5) * 8, x + pw * .7, yy + (rnd() - .5) * 8, x + pw, yy + (rnd() - .5) * 4); g.stroke(); } g.fillStyle = 'rgba(14,8,4,.75)'; g.fillRect(x + pw - 2, r * rh, 2.5, rh); x += pw; } g.fillStyle = 'rgba(14,8,4,.8)'; g.fillRect(0, r * rh, w, 2.5); }
  });
  planks.wrapS = planks.wrapT = T.RepeatWrapping; planks.repeat.set(2.4, 2);
  const floorM = new T.MeshPhysicalMaterial({ map: planks, bumpMap: planks, bumpScale: .9, roughnessMap: planks, roughness: 3.4, metalness: 0, clearcoat: .45, clearcoatRoughness: .3 });
  box(6.6, .2, 5.4, floorM, 0, -.1, 0, { cast: false });
  box(6.6, 3.1, .2, wallM, 0, 1.45, -2.7, { cast: false }); box(6.6, 3.1, .2, wallM, 0, 1.45, 2.7, { cast: false });
  box(.2, 3.1, 5.4, wallL, -3.3, 1.45, 0, { cast: false }); box(.2, 3.1, 5.4, wallL, 3.3, 1.45, 0, { cast: false });
  box(6.8, .2, 5.6, M('#262c3f', { roughness: 1 }), 0, 3.1, 0, { cast: false });
  const trim = M('#1a1f2d', { roughness: .6 });
  for (const [w, d, x, z] of [[6.4, .035, 0, -2.583], [6.4, .035, 0, 2.583], [.035, 5.2, -3.183, 0], [.035, 5.2, 3.183, 0]]) { box(w, .11, d, trim, x, .055, z, { cast: false }); box(w, .05, d, trim, x, 2.975, z, { cast: false }); }
  /* soft darkening where surfaces meet, so corners read even without real ambient occlusion */
  const aoTex = canvasTex(8, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(0,0,0,.62)'); gr.addColorStop(.5, 'rgba(0,0,0,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const aoM = new T.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false });
  const ao = (w, h, x, y, z, rx, ry, rz) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), aoM); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.renderOrder = 1; scene.add(m); };
  ao(6.4, .55, 0, .005, -2.3, -Math.PI / 2, 0, 0); ao(6.4, .55, 0, .005, 2.3, -Math.PI / 2, 0, Math.PI); ao(5.2, .55, -2.9, .005, 0, -Math.PI / 2, 0, -Math.PI / 2); ao(5.2, .55, 2.9, .005, 0, -Math.PI / 2, 0, Math.PI / 2);
  ao(6.4, .5, 0, 2.72, -2.594, 0, 0, 0); ao(5.2, .5, -3.194, 2.72, 0, 0, Math.PI / 2, 0); ao(5.2, .5, 3.194, 2.72, 0, 0, -Math.PI / 2, 0);
  ao(3, .5, -2.93, 1.5, -2.594, 0, 0, -Math.PI / 2); ao(3, .5, -3.194, 1.5, -2.33, 0, Math.PI / 2, Math.PI / 2); ao(3, .5, 2.93, 1.5, -2.594, 0, 0, Math.PI / 2); ao(3, .5, 3.194, 1.5, -2.33, 0, -Math.PI / 2, -Math.PI / 2);
  const blobTex = canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 4, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const blobM = new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
  const blob = (x, z, w, d, y = .006) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), blobM); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 2; scene.add(m); };

  /* ---------- light ---------- */
  const hemi = new T.HemisphereLight('#8ea2d6', '#1a120c', .34); scene.add(hemi);
  const wash = new T.SpotLight('#fff1dc', 11, 12, .8, .9, 1.6); wash.position.set(.6, 2.9, 1.3); wash.target.position.set(.5, 1.5, -2.6); scene.add(wash, wash.target);
  const pend = new T.SpotLight('#ffcf9a', 44, 7, 1.05, .85, 1.5); pend.position.set(-.6, 2.22, .6); pend.target.position.set(-.6, 0, .6); pend.castShadow = true; pend.shadow.mapSize.set(2048, 2048); pend.shadow.bias = -.0004; pend.shadow.radius = 5; scene.add(pend, pend.target);
  const lampL = new T.PointLight('#ffb066', 9, 6, 1.8); lampL.position.set(-2.8, 1.62, -2.25); scene.add(lampL);
  const gobo = canvasTex(256, 256, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.filter = 'blur(3px)'; g.fillStyle = '#fff'; for (const [x, y] of [[66, 50], [132, 50], [66, 132], [132, 132]]) g.fillRect(x, y, 58, 74); }, false);
  const sun = new T.SpotLight('#9db4ff', 34, 16, .23, .25, 1.2); sun.position.set(-8.2, 4.4, 2.0); sun.target.position.set(-.6, 0, -.25); sun.map = gobo; sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0006; sun.shadow.radius = 3; scene.add(sun, sun.target);
  const monGlow = new T.PointLight('#8fb0ff', 1.3, 2.2, 2); monGlow.position.set(-2.66, 1.15, -1.25); scene.add(monGlow);
  const tvGlow = new T.PointLight('#ff9a5a', 2.4, 3.2, 2); tvGlow.position.set(2.15, .9, -1.65); scene.add(tvGlow);
  const mailL = new T.PointLight('#ffd2a0', 2, 3.2, 2); mailL.position.set(-2.3, 1.9, 1.9); scene.add(mailL);
  const sideL = new T.PointLight('#ffb066', 3.2, 3, 2); sideL.position.set(2.7, 1.05, -.8); scene.add(sideL);
  const strL = [-1.6, 1.4].map(x => { const l = new T.PointLight('#ffc98a', .8, 3.4, 2); l.position.set(x, 2.6, -2.2); scene.add(l); return l; });

  /* ---------- materials shared by furniture ---------- */
  const wood = worn(M('#8f6c4b', { roughness: .5 }), .14, .3), woodD = worn(M('#5a4130', { roughness: .55 }), .14, .3), dark = worn(M('#161a25', { roughness: .42 }), .1, .3), metal = worn(M('#aab2c2', { roughness: .28, metalness: .85 }), .04, .25), white = worn(M('#e6e1d4', { roughness: .45 }), .06, .25), fabric = worn(M('#c2541a', { roughness: 1 }), .22, 0, 9);
  const cols = ['#c2541a', '#2f6f74', '#d8b24a', '#7a4f8f', '#3f5fa8', '#b84a52', '#4f7f52', '#d9d4c6'];

  /* rug */
  const rug = canvasTex(1024, 1024, (g, w) => { const c = w / 2; g.fillStyle = '#5a2c20'; g.beginPath(); g.arc(c, c, c - 6, 0, 7); g.fill(); for (let i = 0; i < 5200; i++) { g.fillStyle = `rgba(${rnd() > .5 ? 255 : 0},${rnd() * 120 | 0},60,${rnd() * .06})`; g.fillRect(rnd() * w, rnd() * w, 2, 5); } g.strokeStyle = '#e8b57a'; g.lineWidth = 10; for (const r of [.9, .7, .27]) { g.beginPath(); g.arc(c, c, c * r, 0, 7); g.stroke(); } g.lineWidth = 3; g.setLineDash([14, 12]); g.beginPath(); g.arc(c, c, c * .8, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = '#ff8a3c'; g.beginPath(); g.arc(c, c, w * .055, 0, 7); g.fill(); });
  add(new T.CircleGeometry(1.3, 64), new T.MeshStandardMaterial({ map: rug, transparent: true, roughness: 1 }), .3, .008, .3, { rx: -Math.PI / 2, cast: false });

  /* ---------- desk ---------- */
  blob(-2.8, -1.2, 1.3, 2.3);
  box(.42, .004, .86, M('#22273a', { roughness: .9 }), -2.7, .765, -1.2, { cast: false });
  cyl(.11, .13, .014, dark, -3.02, .77, -1.25); box(.03, .3, .07, dark, -3.05, .92, -1.25);
  const monBody = rbox(.032, .46, .78, dark, -3.02, 1.17, -1.25, { r: .012 });
  const monCv = document.createElement('canvas'); monCv.width = 960; monCv.height = 560; const monG = monCv.getContext('2d'); const monTex = new T.CanvasTexture(monCv); monTex.colorSpace = T.SRGBColorSpace; monTex.anisotropy = MAXA;
  const monScr = add(new T.PlaneGeometry(.74, .43), new T.MeshBasicMaterial({ map: monTex }), -3.002, 1.17, -1.25, { ry: Math.PI / 2, cast: false });
  mark([monScr, monBody], { kind: 'spot', id: 'about', tip: '소개 읽기' });
  function drawMonitor(t) {
    const g = monG, w = 960, h = 560; g.fillStyle = '#1b2031'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#11141f'; g.fillRect(0, 0, w, 40); g.fillRect(0, 40, 150, h); g.fillRect(w - 170, 40, 170, h);
    g.fillStyle = '#ff8a3c'; g.fillRect(14, 12, 16, 16); g.fillStyle = '#8b93a8'; g.font = `500 15px ${FONT}`; g.fillText('portfolio.fig', 44, 26); for (let i = 0; i < 5; i++) g.fillRect(380 + i * 36, 13, 18, 14);
    for (let i = 0; i < 9; i++) { g.fillStyle = i === 2 ? '#2b3350' : 'transparent'; g.fillRect(6, 58 + i * 30, 138, 24); g.fillStyle = '#6f7892'; g.fillRect(16, 66 + i * 30, 10, 10); g.fillRect(34, 68 + i * 30, 50 + (i * 37) % 50, 6); }
    for (let i = 0; i < 6; i++) { g.fillStyle = '#6f7892'; g.fillRect(w - 154, 64 + i * 44, 60, 6); g.fillStyle = '#262c40'; g.fillRect(w - 154, 78 + i * 44, 138, 18); } g.fillStyle = '#ff8a3c'; g.fillRect(w - 154, 78, 18, 18);
    const ax = 186, ay = 78, aw = 568, ah = 440; g.fillStyle = '#0c111d'; g.fillRect(ax, ay, aw, ah);
    g.fillStyle = '#cbc7b9'; g.font = `500 17px ${FONT}`; g.fillText('P O R T F O L I O', ax + 40, ay + 70);
    g.fillStyle = '#ece4d2'; g.font = `700 132px ${FONT}`; g.fillText(PROFILE.name, ax + 32, ay + 200);
    g.fillStyle = '#ff8a3c'; g.font = `500 38px ${FONT}`; g.fillText(PROFILE.role, ax + 40, ay + 262);
    g.fillStyle = '#cbc7b9'; g.font = `400 21px ${FONT}`; wrapText(g, PROFILE.tagline || '', ax + 40, ay + 320, aw - 80, 32);
    g.strokeStyle = '#4f8ff0'; g.lineWidth = 2; g.strokeRect(ax + 30, ay + 92, 372, 122); g.fillStyle = '#fff'; for (const [x, y] of [[30, 92], [402, 92], [30, 214], [402, 214]]) { g.fillRect(ax + x - 4, ay + y - 4, 8, 8); g.strokeRect(ax + x - 4, ay + y - 4, 8, 8); }
    const cx = ax + 300 + Math.sin(t * .7) * 190, cy = ay + 250 + Math.sin(t * 1.1 + 1) * 130;
    g.fillStyle = '#6fe8d0'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 5, cy + 19); g.lineTo(cx + 10, cy + 12); g.lineTo(cx + 19, cy + 11); g.closePath(); g.fill(); g.fillRect(cx + 14, cy + 20, 58, 20); g.fillStyle = '#0c111d'; g.font = `600 13px ${FONT}`; g.fillText('Claude', cx + 20, cy + 34);
    if (Math.floor(t * 2) % 2) { g.fillStyle = '#ff8a3c'; g.fillRect(ax + 40 + g.measureText('').width + 300, ay + 232, 3, 34); }
    monTex.needsUpdate = true;
  }
  /* keyboard with real keycaps, mouse, tablet, cup, pencils */
  rbox(.15, .018, .46, M('#d9d4c6', { roughness: .5 }), -2.72, .776, -1.25, { r: .008 });
  const keys = new T.InstancedMesh(new RoundedBoxGeometry(.022, .012, .027, 2, .003), M('#f4efe2', { roughness: .45 }), 70), km = new T.Matrix4(); let ki = 0;
  for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { km.setPosition(-2.72 + (r - 2) * .027, .79, -1.25 + (c - 6.5) * .0312); keys.setMatrixAt(ki, km); keys.setColorAt(ki, new T.Color((r === 0 && c === 0) || (r === 3 && c === 13) ? '#ff8a3c' : (c === 0 || c === 13 ? '#b9b4a7' : '#f4efe2'))); ki++; }
  keys.castShadow = true; scene.add(keys);
  const mouse = sph(.034, white, -2.72, .782, -.9); mouse.scale.set(1.5, .55, 1);
  rbox(.25, .012, .35, dark, -2.62, .772, -1.83, { ry: .14, r: .008 }); add(new T.PlaneGeometry(.31, .21), new T.MeshBasicMaterial({ color: HDR('#2a3352', 1) }), -2.62, .779, -1.83, { rx: -Math.PI / 2, rz: .14 + Math.PI / 2, cast: false });
  cyl(.005, .003, .17, white, -2.5, .775, -1.7, { rz: Math.PI / 2, ry: 1.1, seg: 8 });
  cyl(.042, .036, .09, M('#ece4d2', { roughness: .35 }), -2.96, .81, -.62); add(new T.TorusGeometry(.028, .007, 8, 16), M('#ece4d2', { roughness: .35 }), -2.96, .812, -.575, { ry: Math.PI / 2 }); add(new T.CircleGeometry(.036, 20), M('#3a2314', { roughness: .2 }), -2.96, .85, -.62, { rx: -Math.PI / 2, cast: false });
  cyl(.045, .045, .11, dark, -3.08, .82, -.48); [['#f2c23a', .2], ['#ef5f55', -.25], ['#6fe8d0', .05], ['#ece4d2', -.1]].forEach(([c, tl], i) => cyl(.006, .006, .2, M(c), -3.08 + (i - 1.5) * .014, .9, -.48 + tl * .05, { rz: tl, seg: 6 }));
  for (const z of [-.74, -1.76]) { rbox(.15, .25, .17, dark, -3.03, .89, z, { r: .012 }); add(new T.CircleGeometry(.052, 24), M('#2a3042', { roughness: .3 }), -2.953, .87, z, { ry: Math.PI / 2, cast: false }); add(new T.CircleGeometry(.022, 16), M('#ff8a3c', { roughness: .4 }), -2.952, .96, z, { ry: Math.PI / 2, cast: false }); }
  box(.3, .004, .21, M('#f2ecdc'), -2.56, .765, -.6, { ry: .25, cast: false }); box(.3, .004, .21, M('#ece4d2'), -2.58, .769, -.63, { ry: -.1, cast: false });
  cyl(.008, .008, .2, M('#f2c23a'), -2.52, .78, -.58, { rz: Math.PI / 2, ry: .9, seg: 6 });
  const tri = new T.Shape(); tri.moveTo(0, 0); tri.lineTo(.2, 0); tri.lineTo(0, .2); tri.closePath(); const hole = new T.Path(); hole.moveTo(.035, .035); hole.lineTo(.12, .035); hole.lineTo(.035, .12); hole.closePath(); tri.holes.push(hole);
  add(new T.ExtrudeGeometry(tri, { depth: .004, bevelEnabled: false }), new T.MeshStandardMaterial({ color: '#6fe8d0', transparent: true, opacity: .72, roughness: .15 }), -2.52, .775, -.44, { rx: -Math.PI / 2, rz: .5 });
  /* chair on a five-star base */
  const chair = new T.Group(); chair.position.set(-2.08, 0, -1.15); chair.rotation.y = -.35; scene.add(chair); blob(-2.08, -1.15, .95, .95);
  rbox(.48, .08, .46, fabric, 0, .49, 0, { parent: chair, r: .035 }); rbox(.07, .52, .44, fabric, .23, .82, 0, { parent: chair, r: .03, rz: -.12 }); cyl(.028, .028, .4, metal, 0, .25, 0, { parent: chair }); box(.03, .22, .03, dark, .2, .56, 0, { parent: chair });
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; box(.28, .028, .045, dark, Math.cos(a) * .14, .055, Math.sin(a) * .14, { parent: chair, ry: -a }); sph(.028, dark, Math.cos(a) * .28, .028, Math.sin(a) * .28, { parent: chair, seg: 10 }); }
  /* floor lamp, bin, book stack */
  const shadeM = new T.MeshStandardMaterial({ color: '#ffd9a8', emissive: '#ff9a4a', emissiveIntensity: 2.4, side: T.DoubleSide, roughness: 1 });
  cyl(.13, .1, .3, M('#2a3042', { roughness: .5, side: T.DoubleSide }), -2.22, .15, -2.32, { open: true }); for (let i = 0; i < 5; i++) add(new T.IcosahedronGeometry(.045 + rnd() * .02, 0), M('#f2ecdc', { roughness: 1 }), -2.22 + (rnd() - .5) * .12 + (i > 3 ? .3 : 0), i > 3 ? .045 : .2 + rnd() * .1, -2.32 + (rnd() - .5) * .12 + (i > 3 ? .25 : 0));
  let sy = .0; for (let i = 0; i < 6; i++) { const bh = .034 + rnd() * .022; rbox(.3, bh, .22, M(cols[(i * 3) % cols.length], { roughness: .7 }), -1.72, sy + bh / 2 + .002, -2.2, { ry: (rnd() - .5) * .5, r: .004 }); sy += bh; }
  cyl(.04, .034, .08, white, -1.72, sy + .04, -2.2);

  /* ---------- shelf of skills ---------- */
  let bz = -2.03; const books = [];
  PROFILE.journey.forEach((j, i) => {
    const t = .078 + rnd() * .024, h = .27 + rnd() * .1, c = cols[i % cols.length], light = c === '#d9d4c6' || c === '#d8b24a';
    const spine = canvasTex(96, 384, (g, w, hh) => { g.fillStyle = c; g.fillRect(0, 0, w, hh); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 54, w, 3); g.fillRect(0, hh - 40, w, 3); g.fillStyle = light ? '#1a1410' : '#f6f0e2'; g.font = `600 22px ${FONT}`; g.fillText(String(i + 1).padStart(2, '0'), 34, 40); g.save(); g.translate(w / 2 + 12, 72); g.rotate(Math.PI / 2); g.font = `600 ${j.tag.length > 9 ? 30 : 36}px ${FONT}`; g.fillText(j.tag, 0, 0); g.restore(); });
    const side = M(c, { roughness: .7 }), pages = M('#efe8d6');
    const b = new T.Mesh(new T.BoxGeometry(.2, h, t), [new T.MeshStandardMaterial({ map: spine, roughness: .7 }), side, pages, side, side, side]);
    b.position.set(-3.07, 1.737 + h / 2, bz + t / 2); b.rotation.z = i === 15 ? -.0 : 0; b.castShadow = true; scene.add(b); bz += t + .004; mark(b, { kind: 'book', i, tip: j.tag, bx: -3.07, s: 0 }); books.push(b);
  });

  /* ---------- window: night and day ---------- */
  const skyTex = day => canvasTex(512, 640, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); if (day) { gr.addColorStop(0, '#6fa8e8'); gr.addColorStop(1, '#dff0ff'); } else { gr.addColorStop(0, '#0d1630'); gr.addColorStop(1, '#27386a'); } g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (day) { g.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, s] of [[120, 150, 60], [190, 170, 44], [360, 90, 50], [420, 110, 36]]) { g.beginPath(); g.ellipse(x, y, s * 1.6, s * .6, 0, 0, 7); g.fill(); } } else { g.fillStyle = '#eef1fa'; g.beginPath(); g.arc(380, 130, 46, 0, 7); g.fill(); g.fillStyle = 'rgba(13,22,48,.25)'; g.beginPath(); g.arc(366, 120, 12, 0, 7); g.arc(396, 146, 8, 0, 7); g.fill(); for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .8})`; g.fillRect(rnd() * w, rnd() * h * .6, 2, 2); } }
    g.fillStyle = day ? '#3d6b4d' : '#0a1122'; for (let i = 0; i < 9; i++) { const x = i * 62 + rnd() * 30, hh = 200 + rnd() * 160; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, h - hh); g.lineTo(x + 80, h); g.fill(); }
    if (!day) { const f = g.createRadialGradient(170, h - 30, 4, 170, h - 30, 130); f.addColorStop(0, 'rgba(255,150,70,.95)'); f.addColorStop(1, 'rgba(255,150,70,0)'); g.fillStyle = f; g.fillRect(0, h - 220, w, 220); }
  });
  const nightM = new T.MeshBasicMaterial({ map: skyTex(false), color: HDR('#ffffff', 1.1) }), dayM = new T.MeshBasicMaterial({ map: skyTex(true), color: HDR('#ffffff', 2.6), transparent: true, opacity: 0 });
  const winN = add(new T.PlaneGeometry(.94, 1.12), nightM, -3.196, 1.65, .55, { ry: Math.PI / 2, cast: false }), winD = add(new T.PlaneGeometry(.94, 1.12), dayM, -3.194, 1.65, .55, { ry: Math.PI / 2, cast: false });
  mark([winN, winD], { kind: 'day', tip: '낮과 밤 바꾸기' });
  for (const [y, hh, z, d] of [[2.23, .06, .55, 1.06], [1.07, .06, .55, 1.06], [1.65, 1.16, .05, .06], [1.65, 1.16, 1.05, .06], [1.65, 1.16, .55, .035], [1.65, .035, .55, 1.0]]) box(.06, hh, d, white, -3.17, y, z, { cast: false });
  rbox(.16, .035, 1.16, white, -3.12, 1.03, .55, { r: .01 });
  cyl(.012, .012, 1.5, metal, -3.12, 2.36, .55, { rx: Math.PI / 2 });
  for (const z of [-.08, 1.18]) { const cg = new T.PlaneGeometry(.38, 1.42, 18, 1), p = cg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 44) * .028); cg.computeVertexNormals(); add(cg, M('#b9c2d6', { roughness: 1, side: T.DoubleSide, transparent: true, opacity: .93 }), -3.1, 1.64, z, { ry: Math.PI / 2 }); }
  /* clock that tells the real time */
  const clock = new T.Group(); clock.position.set(-3.185, 2.62, -.45); clock.rotation.y = Math.PI / 2; scene.add(clock);
  add(new T.CylinderGeometry(.17, .17, .03, 40), dark, 0, 0, 0, { parent: clock, rx: Math.PI / 2 });
  add(new T.CircleGeometry(.155, 40), new T.MeshStandardMaterial({ roughness: .6, map: canvasTex(256, 256, (g, w) => { g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, w, w); g.fillStyle = '#1a1410'; for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, w / 2); g.rotate(i / 12 * Math.PI * 2); g.fillRect(-3, -118, 6, i % 3 ? 12 : 26); g.restore(); } }) }), 0, 0, .017, { parent: clock, cast: false });
  const hand = (len, wd, c) => { const p = new T.Group(); p.position.z = .022; clock.add(p); box(wd, len, .004, M(c), 0, len / 2 - .012, 0, { parent: p, cast: false }); return p; };
  const hH = hand(.085, .012, '#1a1410'), hM = hand(.125, .008, '#1a1410'), hS = hand(.135, .003, '#ef5f55');

  /* ---------- contact corner ---------- */
  rbox(.03, .5, .66, woodD, -3.185, 1.5, 1.62, { r: .01 }); add(new T.PlaneGeometry(.6, .44), M('#b08355', { roughness: 1 }), -3.168, 1.5, 1.62, { ry: Math.PI / 2, cast: false });
  const card = canvasTex(512, 360, (g, w, h) => { g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, w, h); g.fillStyle = '#c2541a'; g.font = `600 30px ${FONT}`; g.fillText('CONTACT', 36, 70); g.fillStyle = '#1a1410'; g.font = `700 54px ${FONT}`; g.fillText('전령을 보내려면', 36, 150); g.font = `500 34px ${FONT}`; g.fillText('behance.net/kinoeun', 36, 230); g.fillText('github.com/kiki0715', 36, 284); });
  const post = add(new T.PlaneGeometry(.42, .295), M('#ffffff', { map: card, roughness: .9 }), -3.165, 1.53, 1.6, { ry: Math.PI / 2, cast: false }); post.rotation.z = .04; sph(.012, M('#ef5f55', { roughness: .3 }), -3.16, 1.66, 1.6, { seg: 10 });
  rbox(.09, .2, .38, wood, -3.14, 1.1, 1.62, { r: .01 }); box(.01, .17, .27, M('#f6f0e2'), -3.12, 1.2, 1.6, { rz: -.12 }); box(.01, .15, .24, M('#cfe2f7'), -3.1, 1.19, 1.66, { rz: -.18 }); box(.01, .13, .2, M('#ffd27a'), -3.085, 1.17, 1.56, { rz: -.24 });
  const mailHit = add(new T.BoxGeometry(.2, .85, .78), new T.MeshBasicMaterial({ visible: false }), -3.12, 1.38, 1.62, { cast: false }); mark(mailHit, { kind: 'spot', id: 'contact', tip: '연락처' });
  /* the pencil from the game at prop size; the armchair, side table and cushions are placed with the furniture below */
  const pen = new T.Group(); cyl(.045, .045, 1.5, M('#f2c23a', { roughness: .5 }), 0, .75, 0, { seg: 6, parent: pen }); cyl(0, .045, .16, M('#e9cfa6'), 0, 1.58, 0, { seg: 6, parent: pen }); cyl(0, .014, .05, dark, 0, 1.635, 0, { seg: 6, parent: pen }); cyl(.047, .047, .05, metal, 0, .02, 0, { seg: 12, parent: pen }); cyl(.046, .046, .08, M('#e98a9a'), 0, -.04, 0, { seg: 12, parent: pen }); pen.position.set(-2.95, .1, 2.38); pen.rotation.z = .2; pen.rotation.x = -.08; scene.add(pen);
  blob(-2.45, .72, 1.5, 1.4); blob(-2.84, 1.72, .7, .7); blob(-1.5, 1.75, .7, .6);

  /* ---------- TV corner: the game lives here ---------- */
  blob(2.2, -2.3, 1.9, .95);
  const tv = new T.Group(); tv.position.set(2.2, .82, -2.3); tv.rotation.y = .16; scene.add(tv);
  const tvBody = rbox(.84, .64, .5, M('#bdb6a6', { roughness: .5 }), 0, 0, 0, { parent: tv, r: .05 }); rbox(.72, .52, .03, M('#12141a', { roughness: .3 }), 0, .02, .245, { parent: tv, r: .03, cast: false });
  const tvU = { tA: { value: null }, tB: { value: null }, mixv: { value: 0 }, time: { value: 0 }, on: { value: 1 } };
  const tvMat = new T.ShaderMaterial({ uniforms: tvU, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tA; uniform sampler2D tB; uniform float mixv; uniform float time; uniform float on; varying vec2 vUv;\nfloat h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nvoid main(){ vec2 c = vUv - .5; vec2 uv = vUv + c * dot(c, c) * .18; vec3 a = texture2D(tA, uv).rgb, b = texture2D(tB, uv).rgb; vec3 col = mix(a, b, mixv); float roll = smoothstep(.0, .02, abs(fract(uv.y - time * .11) - .5) - .47); col *= .86 + .14 * sin(uv.y * 520.); col += roll * .07; col += (h(floor(uv * 180.) + floor(time * 12.)) - .5) * .035; col *= smoothstep(.78, .32, length(c)); if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) col = vec3(0.); gl_FragColor = vec4(col * 2.2 * on + vec3(.012), 1.); }' });
  const tvScr = add(new T.PlaneGeometry(.64, .44), tvMat, 0, .02, .262, { parent: tv, cast: false });
  loader.load(img('emberfall'), t => { t.colorSpace = T.SRGBColorSpace; tvU.tA.value = t; if (!tvU.tB.value) tvU.tB.value = t; }); loader.load(img('emberfall-2'), t => { t.colorSpace = T.SRGBColorSpace; tvU.tB.value = t; if (!tvU.tA.value) tvU.tA.value = t; });
  add(new T.CircleGeometry(.012, 12), new T.MeshBasicMaterial({ color: HDR('#ff5a3c', 3) }), .31, -.275, .252, { parent: tv, cast: false }); for (const x of [.2, .25]) cyl(.016, .016, .012, dark, x, -.275, .252, { parent: tv, rx: Math.PI / 2, seg: 12, cast: false });
  for (const s of [-1, 1]) cyl(.004, .004, .5, metal, s * .12, .52, -.05, { parent: tv, rz: s * -.5, seg: 6 }); sph(.035, dark, 0, .33, -.05, { parent: tv, seg: 12 });
  mark([tvScr, tvBody], { kind: 'play', tip: '게임 시작' });
  rbox(.32, .055, .22, dark, 1.78, .53, -2.28, { r: .012 }); add(new T.CircleGeometry(.006, 8), new T.MeshBasicMaterial({ color: HDR('#6fe8d0', 3) }), 1.9, .53, -2.168, { cast: false });
  const pad = new T.Group(); pad.position.set(1.55, .03, -1.35); pad.rotation.y = .6; scene.add(pad); rbox(.2, .04, .1, M('#d9d4c6', { roughness: .4 }), 0, 0, 0, { parent: pad, r: .018 }); for (const x of [-.06, .06]) cyl(.014, .014, .02, dark, x, .025, 0, { parent: pad, seg: 12 });
  const cable = new T.CatmullRomCurve3([new T.Vector3(1.55, .012, -1.42), new T.Vector3(1.4, .012, -1.75), new T.Vector3(1.75, .012, -1.95), new T.Vector3(1.6, .1, -2.1), new T.Vector3(1.72, .5, -2.2)]); add(new T.TubeGeometry(cable, 40, .006, 6), dark, 0, 0, 0, { cast: false });
  blob(2.8, -1.42, .95, .95);
  cyl(.13, .11, .42, M('#2a3042', { roughness: .6, side: T.DoubleSide }), 1.18, .21, -2.38, { open: true }); [['#f2ecdc', .12, .1], ['#cfe2f7', -.1, .2], ['#ffd27a', .05, -.16], ['#f3b6c8', -.14, -.05]].forEach(([c, a, b2]) => cyl(.03, .03, .8, M(c, { roughness: .9 }), 1.18 + a * .25, .5, -2.38 + b2 * .2, { rz: a, rx: b2, seg: 14 }));

  /* ---------- right wall: sideboard and shelves (furniture below), door ---------- */
  blob(2.95, -.3, .85, 1.7);
  box(.08, 2.12, 1.0, white, 3.17, 1.06, 1.7, { cast: false }); rbox(.05, 2.02, .9, M('#4a372a', { roughness: .6 }), 3.15, 1.03, 1.7, { cast: false, r: .01 }); for (const y of [.55, 1.5]) box(.012, .7, .62, M('#3e2e23', { roughness: .6 }), 3.122, y, 1.7, { cast: false }); cyl(.012, .012, .08, metal, 3.09, 1.02, 1.36, { rz: Math.PI / 2, seg: 10 }); cyl(.012, .012, .12, metal, 3.06, 1.02, 1.41, { rx: Math.PI / 2, seg: 10 });
  blob(2.84, 2.24, .9, .9);

  /* ---------- ceiling: pendant and string lights ---------- */
  cyl(.004, .004, .72, dark, -.6, 2.64, .6, { cast: false, seg: 6 }); cyl(.05, .05, .02, dark, -.6, 2.99, .6, { cast: false });
  const pendM = new T.MeshStandardMaterial({ color: '#1b1f2b', emissive: '#ffb066', emissiveIntensity: .7, side: T.DoubleSide, roughness: .6 });
  const pendShade = add(new T.ConeGeometry(.26, .2, 32, 1, true), pendM, -.6, 2.28, .6, { cast: false }); const pendBulbM = new T.MeshBasicMaterial({ color: HDR('#ffd9a0', 4) }); add(new T.SphereGeometry(.05, 14, 10), pendBulbM, -.6, 2.23, .6, { cast: false }); mark(pendShade, { kind: 'lamp', tip: '조명 켜고 끄기' });
  const wire = [], bulbPos = []; for (let i = 0; i <= 30; i++) { const u = i / 30, x = -3.1 + u * 6.2, y = 2.86 - Math.abs(Math.sin(u * Math.PI * 4)) * .14; wire.push(new T.Vector3(x, y, -2.56)); if (i % 2 === 1) bulbPos.push([x, y - .032]); }
  scene.add(new T.Line(new T.BufferGeometry().setFromPoints(wire), new T.LineBasicMaterial({ color: '#0c0e15' })));
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(.027, 10, 8), new T.MeshBasicMaterial({ color: '#ffffff' }), bulbPos.length); bulbPos.forEach(([x, y], i) => { km.setPosition(x, y, -2.55); bulbs.setMatrixAt(i, km); bulbs.setColorAt(i, HDR('#ffd9a0', 3)); }); scene.add(bulbs);
  const bulbC = new T.Color();
  /* dust drifting through the lamp light */
  const MOTES = REDUCED ? 0 : 150, mp = new Float32Array(MOTES * 3), mv = new Float32Array(MOTES * 3); for (let i = 0; i < MOTES; i++) { mp[i * 3] = -2.6 + rnd() * 4.6; mp[i * 3 + 1] = .3 + rnd() * 2.2; mp[i * 3 + 2] = -1.9 + rnd() * 3.6; mv[i * 3] = (rnd() - .5) * .03; mv[i * 3 + 1] = (rnd() - .3) * .02; mv[i * 3 + 2] = (rnd() - .5) * .03; }
  const moteG = new T.BufferGeometry(); moteG.setAttribute('position', new T.BufferAttribute(mp, 3)); const moteM = new T.PointsMaterial({ map: canvasTex(32, 32, (g, w) => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); }), color: HDR('#ffd9a8', 1.3), size: .022, transparent: true, opacity: .55, depthWrite: false, sizeAttenuation: true }); const motes = new T.Points(moteG, moteM); if (MOTES) scene.add(motes);

  /* ---------- poster wall ---------- */
  const SLOT = { walkple: [-.9, 1.95, 1.3, .92], bump: [.26, 1.85, .5, 1.02], daangn: [1.15, 2.22, .95, .535], happily: [1.15, 1.56, .95, .6], spotify: [2.14, 2.18, .74, .6], emberfall: [2.2, 1.62, .62, .4],
    jarvis: [-1.86, 2.22, .42, .56], localai: [-1.86, 1.57, .42, .56], lecture: [-1.36, 1.14, .4, .5], hub: [-.9, 1.12, .4, .5], kit: [-.44, 1.14, .4, .5], blog: [2.86, 2.16, .4, .56], lg: [2.86, 1.5, .4, .52] };
  const tape = new T.MeshStandardMaterial({ color: '#f1e6b8', transparent: true, opacity: .82, roughness: 1 }), paper = M('#f4efe2', { roughness: .9 }), dropM = new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .28, depthWrite: false });
  PROJECTS.forEach((p, i) => {
    const s = SLOT[p.id]; if (!s) return; const [x, y, w, h] = s, grp = new T.Group(); grp.position.set(x, y, -2.586 + (i % 3) * .004); grp.rotation.z = (rnd() - .5) * .07; scene.add(grp);
    const hasImg = (p.imgs && p.imgs.length) || p.id === 'emberfall'; let m;
    add(new T.PlaneGeometry(w + .09, h + .09), dropM, .014, -.018, -.004, { parent: grp, cast: false });
    if (hasImg) {
      m = new T.MeshStandardMaterial({ color: p.paper || '#ddd', roughness: .8 });
      loader.load(img(p.id === 'emberfall' ? 'emberfall' : p.imgs[0]), t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = MAXA; coverTex(t, w / h, p.tall); m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; });
      add(new T.PlaneGeometry(w + .05, h + .05), paper, 0, 0, -.002, { parent: grp, cast: false });
    } else {
      const dk = p.id === 'lg', ink = dk ? '#ece4d2' : '#1a1410';
      m = new T.MeshStandardMaterial({ roughness: .9, map: canvasTex(600, Math.round(600 * h / w), (g, cw, ch) => { if (hasCover(p.id)) return void drawCover(p, g, cw, ch, FONT, i); g.fillStyle = p.paper || '#e9e2cf'; g.fillRect(0, 0, cw, ch); g.fillStyle = ink; g.globalAlpha = .55; g.font = `600 26px ${FONT}`; g.fillText(String(i + 1).padStart(2, '0'), 36, 62); g.globalAlpha = 1; g.font = `700 ${p.t.length > 14 ? 46 : 58}px ${FONT}`; const yy = wrapText(g, p.t, 36, ch * .42, cw - 72, p.t.length > 14 ? 58 : 70); g.globalAlpha = .7; g.font = `500 26px ${FONT}`; wrapText(g, p.k || '', 36, Math.max(yy + 14, ch - 110), cw - 72, 36); g.globalAlpha = 1; g.fillRect(36, ch - 40, 70, 5); }) });
    }
    const sheet = add(new T.PlaneGeometry(w, h), m, 0, 0, 0, { parent: grp, cast: false });
    for (const sx of [-1, 1]) add(new T.PlaneGeometry(.09, .035), tape, sx * (w / 2 - .03), h / 2 + .005, .002, { parent: grp, rz: sx * -.5, cast: false });
    mark(sheet, { kind: 'project', id: p.id, tip: p.t }); grp.userData = { base: grp.position.z, s: 1, cat: p.cat, mat: m, dim: 1 }; posters[p.id] = grp;
  });
  /* the rest of the wall: process prints, sticky notes and sketches fill the gaps */
  const taken = Object.values(SLOT).map(([x, y, w, h]) => [x, y, w + .08, h + .08]); taken.push([2.2, .55, 1.7, 1.3], [-2.9, 1.2, .5, 2.4], [1.18, .45, .5, 1.0]);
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
  for (let tries = 0, placed = 0; tries < 2600 && placed < 120; tries++) {
    const kind = pi < prints.length && placed % 3 === 0 ? 'print' : placed % 3 === 1 ? 'note' : 'sketch', pr = prints[pi], tall = kind === 'print' && pr.p.tall;
    const w = kind === 'print' ? (tall ? .2 : .36 + rnd() * .12) : kind === 'note' ? .15 : .19 + rnd() * .07, h = kind === 'print' ? (tall ? w * 2 : w * .66) : kind === 'note' ? .15 : w * 1.3;
    const x = -2.62 + rnd() * 5.72, y = .68 + rnd() * 2.1; if (!isFree(x, y, w, h)) continue;
    taken.push([x, y, w * .8, h * .8]); placed++;
    const grp = new T.Group(); grp.position.set(x, y, -2.594 + (placed % 4) * .0015); grp.rotation.z = (rnd() - .5) * .24; scene.add(grp);
    let m, data = null;
    if (kind === 'print') { pi++; m = new T.MeshStandardMaterial({ color: pr.p.paper || '#ddd', roughness: .85 }); loader.load(img(pr.n), t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = MAXA; coverTex(t, w / h, tall); m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; }); add(new T.PlaneGeometry(w + .03, h + .03), paper, 0, 0, -.001, { parent: grp, cast: false }); data = { kind: 'project', id: pr.p.id, tip: pr.p.t, minor: true }; }
    else if (kind === 'note') { const tag = PROFILE.journey[ni++ % PROFILE.journey.length].tag, c = noteCols[placed % noteCols.length]; m = new T.MeshStandardMaterial({ roughness: .95, map: canvasTex(160, 160, (g, cw) => { g.fillStyle = c; g.fillRect(0, 0, cw, cw); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, cw, 26); g.fillStyle = '#1a1410'; g.font = `600 ${tag.length > 7 ? 22 : 28}px ${FONT}`; wrapText(g, tag, 16, 76, cw - 28, 32); }) }); data = { kind: 'spot', id: 'skills', tip: tag }; }
    else m = new T.MeshStandardMaterial({ roughness: .95, map: sketches[placed % sketches.length] });
    const sheet = add(new T.PlaneGeometry(w, h), m, 0, 0, 0, { parent: grp, cast: false });
    add(new T.PlaneGeometry(.06, .025), tape, 0, h / 2, .001, { parent: grp, rz: (rnd() - .5) * .6, cast: false });
    if (data) mark(sheet, data);
  }

  /* ---------- props borrowed from the game, loaded after the room is up ---------- */
  const gltf = new GLTFLoader(); const mixers = [];
  const loadModel = name => (MODEL_EXT === '.json'
    ? fetch(ASSETS + 'models/' + name + '.json').then(r => { if (!r.ok) throw new Error(name); return r.json(); }).then(j => { const bin = atob(j.glb), buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); const cib = self.createImageBitmap; try { self.createImageBitmap = undefined; } catch (e) {} const pr = gltf.parseAsync(buf.buffer, ''); try { self.createImageBitmap = cib; } catch (e) {} return pr; })
    : gltf.loadAsync(ASSETS + 'models/' + name + '.glb'));
  /* size is a height, or [width] for flat things */
  function prop(name, size, x, y, z, ry = 0, after) {
    loadModel(name).then(g => { const o = g.scene; o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; } }); const b = new T.Box3().setFromObject(o), sz = b.getSize(new T.Vector3()); const k = Array.isArray(size) ? size[0] / Math.max(sz.x, sz.z, .001) : size / Math.max(sz.y, .001); o.scale.setScalar(k); o.position.set(-(b.min.x + sz.x / 2) * k, y - b.min.y * k, -(b.min.z + sz.z / 2) * k); const holder = new T.Group(); holder.add(o); holder.position.set(x, 0, z); holder.rotation.y = ry; scene.add(holder); after && after(g, o); }).catch(() => {});
  }
  /* ---------- furniture: KayKit Furniture Bits (CC0). The .glb files carry no texture; one atlas is loaded here and shared. ---------- */
  const furnTex = loader.load(ASSETS + 'models/furniturebits_texture.png'); furnTex.flipY = false; furnTex.colorSpace = T.SRGBColorSpace;
  const furnM = worn(new T.MeshStandardMaterial({ map: furnTex, roughness: .7 }), .12, .3), furnCache = {}, HP = Math.PI / 2;
  /* x, y, z is where the model's own origin goes (floor centre for most, wall mount for shelves and frames); s is one scale or [x, y, z] in the model's axes */
  function furn(name, x, y, z, ry = 0, s = 1, after) {
    mgr.itemStart(name);
    (furnCache[name] || (furnCache[name] = loadModel(name))).then(g => { const o = g.scene.clone(); o.traverse(c => { if (c.isMesh) { c.material = furnM; c.castShadow = true; c.receiveShadow = true; } }); o.position.set(x, y, z); o.rotation.y = ry; Array.isArray(s) ? o.scale.set(s[0], s[1], s[2]) : o.scale.setScalar(s); scene.add(o); after && after(o); touch(); }).catch(() => {}).then(() => mgr.itemEnd(name));
  }
  /* a lamp is one mesh: triangles above yMin (the shade) get the glowing material so the lamp can be switched and clicked */
  const lampTop = yMin => o => o.traverse(c => { if (!c.isMesh) return; const g = c.geometry = c.geometry.clone(), ix = g.index.array, p = g.attributes.position, lo = [], hi = []; for (let i = 0; i < ix.length; i += 3) (Math.min(p.getY(ix[i]), p.getY(ix[i + 1]), p.getY(ix[i + 2])) >= yMin ? hi : lo).push(ix[i], ix[i + 1], ix[i + 2]); g.setIndex(lo.concat(hi)); g.clearGroups(); g.addGroup(0, lo.length, 0); g.addGroup(lo.length, hi.length, 1); c.material = [furnM, shadeM]; mark(c, { kind: 'lamp', tip: '조명 켜고 끄기' }); });
  /* a framed print: the picture sits inside the frame's opening and opens its project */
  const framed = (n, w, h, id, tip) => o => { const m = new T.MeshStandardMaterial({ color: '#cfc8b8', roughness: .6 }); loader.load(img(n), t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = MAXA; coverTex(t, w / h); m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; }); const pl = new T.Mesh(new T.PlaneGeometry(w, h), m); pl.position.z = .186; o.add(pl); mark(pl, { kind: 'project', id, tip, minor: true }); };
  /* desk, drawers, floor lamp, shelf of skills, sill */
  furn('table_medium_long', -2.79, 0, -1.2, HP, [.62, .7625, .4]); furn('cabinet_small', -2.82, 0, -1.72, HP, [.46, .56, .56]);
  furn('lamp_standing', -2.9, 0, -2.36, .4, [.36, .68, .36], lampTop(1.85)); furn('shelf_A_big', -3.2, 1.677, -1.15, HP, [.96, .6, .58]); furn('cactus_small_A', -3.1, 1.048, .25, .6, .3);
  /* reading corner under the window */
  furn('armchair_pillows', -2.5, 0, .72, 1.92, .58); furn('table_small', -2.84, 0, 1.72, 0, [.42, .46, .42]); furn('lamp_table', -2.86, .46, 1.74, 0, .36, lampTop(.27));
  furn('pillow_A', -1.5, .08, 1.75, .4, .8); furn('pillow_B', -1.1, .08, 2.08, -.5, .8);
  /* TV stand and the plants */
  furn('cabinet_medium', 2.2, 0, -2.33, 0, [.71, .5, .5]); furn('cactus_medium_A', 2.82, 0, -1.45, .5, .68); furn('cactus_medium_B', 2.84, 0, 2.24, -.4, .8);
  /* right wall: sideboard with two shelves above it */
  furn('cabinet_medium', 2.98, 0, -.3, -HP, [.67, .62, .44]); furn('shelf_A_big', 3.2, 1.22, -.3, -HP, [.67, .6, .6]); furn('shelf_A_big', 3.2, 1.8, -.3, -HP, [.67, .6, .6]);
  furn('lamp_table', 2.98, .62, -.8, 0, .38, lampTop(.27)); furn('book_set', 3.02, .745, -.34, -HP, .5); furn('cactus_small_B', 2.96, .62, .1, 1, .34);
  furn('book_set', 3.05, 1.405, -.74, -HP, .5); furn('book_set', 3.05, 1.405, -.33, -HP, .5); furn('book_single', 3.05, 1.4, -.07, -HP, .5, o => { o.rotation.z = .22; });
  furn('book_set', 3.05, 1.985, -.3, -HP, .5); furn('pictureframe_standing_B', 3.05, 1.86, .2, -HP, .42);
  /* a framed print beside the shelves */
  furn('pictureframe_medium', 3.2, 1.62, .78, -HP, .8, framed('walkple-03-ar', .5, .7, 'walkple', 'Walkple'));
  let guide = null, filter = null; const gBlob = new T.Mesh(new T.PlaneGeometry(.75, .75), blobM); gBlob.rotation.x = -Math.PI / 2; gBlob.renderOrder = 3; gBlob.visible = false; scene.add(gBlob);
  function loadProps() {
    guide = createGuide({ scene, loadModel, look: PROFILE.look, shadows: renderer.shadowMap.enabled, REDUCED, hot });
    prop('lantern_standing', .3, 3.04, 1.86, -.76, .4); prop('anvil', .16, -3.06, 1.737, -.36, 1.2); prop('pumpkin_orange_jackolantern', .13, -3.1, 1.048, .86, 1.3); prop('blueprint', [.3], 3.04, 1.28, .2, -.3);
  }

  /* ---------- post-processing ---------- */
  const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: COARSE ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
  /* contact shading: surfaces darken where they meet, computed from the picture itself */
  const AOS = renderer.getPixelRatio() > 1.25 ? .5 : 1;
  const gtao = new GTAOPass(scene, camera, 4, 4); gtao.updateGtaoMaterial({ radius: .34, distanceExponent: 1.5, thickness: 1.3, scale: 1.2, samples: 16 }); gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 }); gtao.blendIntensity = .9;
  const gtaoSize = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => gtaoSize(Math.max(2, Math.round(w * AOS)), Math.max(2, Math.round(h * AOS)));
  gtao.enabled = !COARSE; composer.addPass(gtao); aoM.opacity = gtao.enabled ? .4 : 1; blobM.opacity = gtao.enabled ? .55 : 1;
  /* lens: what is away from the focus distance goes soft, as it would through a real camera */
  const lens = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tDepth: { value: gtao.normalRenderTarget.depthTexture }, near: { value: camera.near }, far: { value: camera.far }, focus: { value: 4 }, amt: { value: .5 }, px: { value: new T.Vector2() } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform float near; uniform float far; uniform float focus; uniform float amt; uniform vec2 px; varying vec2 vUv;\nfloat coc(vec2 uv){ float d = texture2D(tDepth, uv).x; float z = near * far / (far - d * (far - near)); return smoothstep(.22, 1.4, abs(z - focus) / min(z, focus)) * amt; }\nvoid main(){ float r = coc(vUv); vec3 acc = texture2D(tDiffuse, vUv).rgb; if (r < .04) { gl_FragColor = vec4(acc, 1.); return; } float ws = 1.; for (int i = 0; i < 18; i++) { float a = float(i) * 2.39996, rad = sqrt((float(i) + .5) / 18.); vec2 uv = vUv + vec2(cos(a), sin(a)) * rad * r * px; float w = clamp(coc(uv) / (r * rad + .001), 0., 1.); acc += texture2D(tDiffuse, uv).rgb * w; ws += w; } gl_FragColor = vec4(acc / ws, 1.); }' });
  lens.enabled = gtao.enabled && !REDUCED; composer.addPass(lens);
  const bloom = new UnrealBloomPass(new T.Vector2(4, 4), .32, .7, 1.25); composer.addPass(bloom);
  const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vig: { value: .62 }, grain: { value: .035 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float time; uniform float vig; uniform float grain; varying vec2 vUv;\nfloat h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nvoid main(){ vec2 q = vUv - .5; float ca = dot(q, q) * .0045; vec3 c = vec3(texture2D(tDiffuse, vUv - q * ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + q * ca).b); float d = length(q * vec2(1.05, 1.25)); c *= mix(1., smoothstep(.92, .28, d), vig); c *= vec3(.97, 1.0, 1.05); c += (h(vUv * 900. + fract(time) * 37.) - .5) * grain * (.4 + c.g); gl_FragColor = vec4(max(c, 0.), 1.); }' });
  composer.addPass(grade); renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2; composer.addPass(new OutputPass());

  /* ---------- the room lights itself: its own surroundings become the reflection and bounce map ---------- */
  const cubeRT = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }), cubeCam = new T.CubeCamera(.1, 20, cubeRT), pmRoom = new T.PMREMGenerator(renderer); cubeCam.position.set(-.1, 1.35, .15);
  const ENV = .7; let envRT = null, envDirty = true, envAt = -9, envDay = -1, envLamp = -1;
  function bakeEnv(time) {
    envDirty = false; envAt = time; envDay = day; envLamp = lamp;
    const hide = [motes, gBlob, guide && guide.root].filter(o => o && o.visible), keep = scene.environmentIntensity; for (const o of hide) o.visible = false; scene.environmentIntensity = 0;
    try { cubeCam.update(renderer, scene); const n = pmRoom.fromCubemap(cubeRT.texture); scene.environment = n.texture; if (envRT) envRT.dispose(); envRT = n; } catch (e) {}
    for (const o of hide) o.visible = true; scene.environmentIntensity = keep;
  }

  /* ---------- state that changes over time ---------- */
  let day = 0, dayT = 0, lamp = 1, lampT = 1, monAcc = 1, tvAcc = 0, tvFlip = 0, low = false;
  const cA = new T.Color(), nightSun = new T.Color('#9db4ff'), daySun = new T.Color('#fff0d2'), nightHemi = new T.Color('#8ea2d6'), dayHemi = new T.Color('#fff4e2'), nightGround = new T.Color('#1a120c'), dayGround = new T.Color('#8a7460');
  touch = () => { envDirty = true; };
  function applyLight(time) {
    const k = day, on = lamp * (1 - k * .85), fl = REDUCED ? 0 : Math.sin(time * 1.3) * .2 + Math.sin(time * 3.7) * .12;
    hemi.intensity = .22 + k * 2.2; hemi.color.copy(cA.copy(nightHemi).lerp(dayHemi, k)); hemi.groundColor.copy(cA.copy(nightGround).lerp(dayGround, k)); sun.color.copy(cA.copy(nightSun).lerp(daySun, k)); sun.intensity = 34 + k * 330;
    wash.intensity = (11 - k * 4) * (.35 + .65 * lamp); pend.intensity = 44 * on; lampL.intensity = (9 + fl) * on; sideL.intensity = 3.2 * on; shadeM.emissiveIntensity = .12 + 1.3 * on; pendM.emissiveIntensity = .05 + .65 * on; pendBulbM.color.copy(HDR('#ffd9a0', .3 + 3.7 * on));
    for (const l of strL) l.intensity = .8 * on; mailL.intensity = 2 * (1 - k * .6); monGlow.intensity = 1.3 * (1 - k * .5); tvGlow.intensity = (2.4 + (REDUCED ? 0 : Math.sin(time * 5.1) * .3 + Math.sin(time * 13) * .2)) * (1 - k * .5);
    dayM.opacity = k; scene.environmentIntensity = envRT ? ENV * (1 + k * 1.4) : .16 + k * .3; renderer.toneMappingExposure = 1.2 - k * .14; moteM.opacity = .55 - k * .25;
    bulbPos.forEach((_, i) => { const tw = REDUCED ? 1 : .75 + .25 * Math.sin(time * (1.3 + (i % 5) * .37) + i * 1.9); bulbs.setColorAt(i, bulbC.copy(HDR(['#ffd9a0', '#ffb38a', '#ffe9c4'][i % 3], (.2 + 2.9 * on) * tw))); }); bulbs.instanceColor.needsUpdate = true;
  }
  function update(dt, time, hover) {
    day += (dayT - day) * Math.min(1, dt * 2.2); lamp += (lampT - lamp) * Math.min(1, dt * 6); applyLight(time);
    if (Math.abs(day - envDay) > .02 || Math.abs(lamp - envLamp) > .02) envDirty = true; if (envDirty && time - envAt > .35) bakeEnv(time);
    for (const b of books) { const u = b.userData; u.s += ((hover === b ? 1 : 0) - u.s) * Math.min(1, dt * 12); b.position.x = u.bx + u.s * .07; }
    if (guide) { guide.update(dt, camera); gBlob.position.set(guide.x, .007, guide.z); gBlob.visible = guide.ready; }
    for (const k in posters) { const g = posters[k], u = g.userData, dT = filter && u.cat !== filter ? .05 : 1; if (Math.abs(dT - u.dim) > .002 || u.dim < 1) { u.dim += (dT - u.dim) * Math.min(1, dt * 8); if (u.mat.map) u.mat.color.setScalar(u.dim); } }
    for (const k in posters) { const g = posters[k], on = (hover && hover.userData.id === k && hover.userData.kind === 'project') || g.userData.sel, ts = on ? 1.06 : 1; g.userData.s += (ts - g.userData.s) * Math.min(1, dt * 12); g.scale.setScalar(g.userData.s); g.position.z = g.userData.base + (g.userData.s - 1) * .6; }
    monAcc += dt; if (monAcc > (REDUCED ? 1e9 : .1)) { monAcc = 0; drawMonitor(time); }
    tvU.time.value = REDUCED ? 0 : time; tvAcc += dt; if (!REDUCED) { const ph = tvAcc % 12; tvU.mixv.value = ph < 5 ? 0 : ph < 6 ? ph - 5 : ph < 11 ? 1 : 12 - ph; }
    const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000, mn = d.getMinutes() + s / 60, hr = (d.getHours() % 12) + mn / 60; hS.rotation.z = -Math.floor(s) / 60 * Math.PI * 2; hM.rotation.z = -mn / 60 * Math.PI * 2; hH.rotation.z = -hr / 12 * Math.PI * 2;
    for (let i = 0; i < MOTES; i++) { const j = i * 3; mp[j] += (mv[j] + Math.sin(time * .3 + i) * .004) * dt * 4; mp[j + 1] += mv[j + 1] * dt * 4; mp[j + 2] += mv[j + 2] * dt * 4; if (mp[j + 1] > 2.7) mp[j + 1] = .2; if (mp[j + 1] < .15) mp[j + 1] = 2.6; if (Math.abs(mp[j]) > 3) mv[j] *= -1; if (Math.abs(mp[j + 2]) > 2.4) mv[j + 2] *= -1; } if (MOTES) moteG.attributes.position.needsUpdate = true;
    for (const m of mixers) m.update(dt); grade.uniforms.time.value = time;
  }
  drawMonitor(0); applyLight(0);
  setTimeout(fireReady, 7000);

  return {
    scene, camera, renderer, hot, posters, update,
    render() { composer.render(); },
    resize(w, h) { renderer.setSize(w, h, false); composer.setSize(w, h); lens.uniforms.px.value.set(1 / w, 1 / h).multiplyScalar(Math.max(4, h / 120)); },
    setFocus(d) { const f = Math.max(.4, d); lens.uniforms.focus.value += (f - lens.uniforms.focus.value) * .2; lens.uniforms.amt.value = Math.min(1, Math.max(.3, 2.3 / f)); },
    toggleDay() { dayT = dayT ? 0 : 1; return dayT; }, toggleLamp() { lampT = lampT ? 0 : 1; return lampT; }, isDay: () => dayT === 1,
    loadProps, get guide() { return guide; }, setFilter(c) { filter = c || null; },
    /* a slow machine first gives up the two costly passes, and only then the rest */
    stepDown() { if (gtao.enabled) { gtao.enabled = false; lens.enabled = false; aoM.opacity = 1; blobM.opacity = 1; return true; } this.setLow(); return false; },
    setLow() { if (low) return; low = true; renderer.setPixelRatio(1); bloom.enabled = false; gtao.enabled = false; lens.enabled = false; aoM.opacity = 1; blobM.opacity = 1; renderer.shadowMap.enabled = false; pend.castShadow = false; sun.castShadow = false; const s = renderer.getSize(new T.Vector2()); composer.setPixelRatio(1); composer.setSize(s.x, s.y); },
    dispose() { try { composer.dispose(); rt.dispose(); cubeRT.dispose(); envRT && envRT.dispose(); pmRoom.dispose(); renderer.dispose(); renderer.forceContextLoss(); } catch (e) {} }
  };
}
