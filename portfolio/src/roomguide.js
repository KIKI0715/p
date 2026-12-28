/* KIKI in the room: the same character as the game's hero, at mascot size. Walks to wherever the visitor goes,
   sits down in front of the TV, waves when clicked. room.js decides what it says. */
import * as T from 'three';
import { applyLook } from './herolook.js';

const SCALE = .54, SPEED = 1.35;
/* where to stand for each spot: [x, z, what to face, pose] */
const STAND = {
  home: [.8, -.3, 'camera', 'idle'], projects: [1.2, -1.95, [.45, 1.0], 'idle'], about: [-1.62, -.4, [-2.95, -1.25], 'idle'],
  skills: [-1.78, -.62, [-3.1, -1.15], 'idle'], game: [1.22, -1.5, [2.2, -2.5], 'sit'], contact: [-1.7, 1.15, [-3.2, 1.62], 'idle']
};

export function createGuide({ scene, loadModel, look, shadows, REDUCED, hot }) {
  const G = { ready: false, x: STAND.home[0], z: STAND.home[1], rot: .8, tx: STAND.home[0], tz: STAND.home[1], face: 'camera', pose: 'idle', moving: false, busy: 0 };
  let root, mixer, cur = null, curName = '', idleT = 0; const acts = {}, clips = {};
  const play = (name, o = {}) => {
    const clip = clips[name]; if (!clip || (curName === name && !o.once)) return;
    const a = acts[name] || (acts[name] = mixer.clipAction(clip)); a.reset(); a.setLoop(o.once ? T.LoopOnce : T.LoopRepeat, Infinity); a.clampWhenFinished = !!o.once; a.timeScale = o.scale || 1; a.enabled = true; a.setEffectiveWeight(1);
    if (cur && cur !== a) a.crossFadeFrom(cur, o.fade === undefined ? .25 : o.fade, false); a.play(); cur = a; curName = name;
  };
  const hit = new T.Mesh(new T.CylinderGeometry(.3, .3, 1.3, 8), new T.MeshBasicMaterial({ visible: false })); hit.userData = { kind: 'guide', tip: 'KIKI' }; scene.add(hit); hot.push(hit);

  loadModel('Ranger').then(g => {
    root = g.scene; root.scale.setScalar(SCALE); root.position.set(G.x, 0, G.z); scene.add(root);
    const actor = { root };
    root.traverse(o => { if (o.isMesh) { o.castShadow = shadows; o.frustumCulled = false; if (/Quiver/i.test(o.name)) o.visible = false; } if (o.name === 'head') actor.head = o; if (o.name === 'chest') actor.chest = o; });
    root.updateMatrixWorld(true);
    try { applyLook(actor, root, { scene, look: look || {}, shadows }); } catch (e) {}
    mixer = new T.AnimationMixer(root); for (const c of g.animations) clips[c.name] = c;
    G.head = actor.head; G.ready = true; play('Idle_A', { fade: 0 });
  }).catch(() => {});

  G.goTo = id => { const s = STAND[id] || STAND.home; G.tx = s[0]; G.tz = s[1]; G.face = s[2]; G.pose = s[3]; if (REDUCED) { G.x = G.tx; G.z = G.tz; } };
  G.cheer = () => { if (!G.ready) return; G.busy = clips.Cheering ? Math.min(2.2, clips.Cheering.duration) : 0; play('Cheering', { once: true, fade: .15 }); };
  const hv = new T.Vector3();
  G.headPos = out => { if (!G.ready) return false; out.set(G.x, (curName === 'Sit_Floor_Idle' ? .72 : 1.14), G.z); return true; };
  G.update = (dt, camera) => {
    if (!G.ready) return;
    const dx = G.tx - G.x, dz = G.tz - G.z, d = Math.hypot(dx, dz); let want = G.rot;
    if (d > .03) {
      const st = Math.min(d, SPEED * dt); G.x += dx / d * st; G.z += dz / d * st; want = Math.atan2(dx, dz); G.moving = true; G.busy = 0; play('Walking_A', { scale: 1.25, fade: .2 });
    } else {
      G.moving = false; const f = G.face === 'camera' ? [camera.position.x, camera.position.z] : G.face; want = Math.atan2(f[0] - G.x, f[1] - G.z);
      if (G.busy > 0) G.busy -= dt;
      else if (G.pose === 'sit') play('Sit_Floor_Idle', { fade: .4 });
      else { idleT += dt; play(idleT % 14 > 9 ? 'Idle_B' : 'Idle_A', { fade: .35 }); }
    }
    let da = want - G.rot; da = Math.atan2(Math.sin(da), Math.cos(da)); G.rot += da * Math.min(1, dt * 7);
    root.position.set(G.x, 0, G.z); root.rotation.y = G.rot; hit.position.set(G.x, .65, G.z); mixer.update(dt);
  };
  return G;
}
