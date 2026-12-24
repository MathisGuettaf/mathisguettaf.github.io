// Portfolio de Mathis Guettaf — chef d'orchestre : univers fixe, voyage, atterrissage, interface
import * as THREE from 'three';
import { PLANETS } from './content.js';
import { Sound } from './sound.js';
import { makePost } from './post.js';
import { makeSpace } from './space.js';
import { makeAerial } from './aerial.js';
import { guard } from './gpu.js';
import { makeGround } from './ground.js';

const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, easeOut = k => 1 - Math.pow(1 - k, 3), easeIn = k => k * k * k, V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- moteur ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
$('gl').appendChild(renderer.domElement); const safe = guard(renderer);
const manager = new THREE.LoadingManager(), loader = new THREE.TextureLoader(manager), anis = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const dataTex = url => { const t = loader.load(url); t.anisotropy = anis; t.wrapS = THREE.RepeatWrapping; return t; };
const tex = url => { const t = dataTex(url); t.colorSpace = THREE.SRGBColorSpace; return t; };
const noise = dataTex('assets/space/noise.webp'); noise.wrapT = THREE.RepeatWrapping;
const cloudTex = dataTex('assets/space/clouds.webp'); cloudTex.wrapS = THREE.ClampToEdgeWrapping;
const post = makePost(renderer, noise, mobile), U = post.u;
const space = makeSpace({ tex, dataTex, noise, PLANETS, mobile, renderer });
const ground = makeGround({ noise, cloudTex, mobile, renderer, anis });
const aerial = makeAerial({ noise, cloudTex, mobile });

/* ---------- qualité : baisse toute seule si l'appareil peine ---------- */
const budget = () => Math.sqrt((mobile ? 1.5e6 : 3.9e6) / (innerWidth * innerHeight)); // nombre de points dessinés par image
let pr = Math.min(devicePixelRatio, mobile ? 1.75 : 2, budget()), slow = [], level = 0, was = 1e9, vain = 0;
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); post.size(w, h, pr);
  PLANETS.forEach(p => { p.lw = p.lh = 0; }); dockY = 0; space.resize(w, h, pr); aerial.camera.aspect = w / h; aerial.camera.updateProjectionMatrix(); ground.asp = w / h; ground.hpx = h * pr;
  if (mode === 'ground' && ground.boards.length) { view = null; aim = focus >= 0 ? ground.focusView(focus) : ground.overview(); }
}
function watch(dt) {
  if (Q.has('q') || document.hidden) return; slow.push(dt); if (slow.length < 50) return; const ms = slow.sort((a, b) => a - b)[25] * 1000; slow = [];
  // écran bridé à 30 images par seconde : baisser la qualité ne change rien, on s'arrête là
  if (ms > was * .94) vain++; else vain = 0; if (vain > 1 && ms < 36) return; was = ms;
  if (ms > 28 && level < 6) { level++; if (level === 1) post.aoOff = true; if (level === 2 || level === 4) ground.lighten(level); else if (level === 6) post.bloom.enabled = false; else { pr = Math.max(.6, pr * .75); resize(); } }
}

/* ---------- état ---------- */
let mode = 'arrival', current = null, seq = null, rate = 1, pace = 1, T = 0, focus = -1, view = null, aim = null, hovered = null, trips = 0, scene = 'space', aer = null, lastInput = performance.now(), arrivalZ = 0;
const de = n => (/^[AEIOUYÉ]/i.test(n) ? 'd\u2019' : 'de ') + n, seen = new Set(), setMode = m => { mode = m; document.body.dataset.mode = m; ground.pause = m === 'flying'; };
const PACE = 3.2; // allure des trajets
// une suite d'étapes ; chaque étape reçoit son avancement de 0 à 1
// (hold : l'étape se prolonge, sans se figer, tant que la suite n'est pas prête ; x = secondes de prolongation)
function play(steps, done, speed = 1) { let i = 0, t = 0, x = 0; rate = pace = speed; const begin = s => { s.on && s.on(); s.f(0, 0, 0); }; /* chaque étape place tout de suite sa caméra : aucune image parasite entre deux */ seq = dt => { t += dt * rate; const s = steps[i], k = Math.min(1, t / s.d), more = k >= 1 && s.hold && s.hold(); if (k >= 1 && s.hold) x += dt; s.f(k, dt * rate, x); if (k >= 1 && !more) { t = x = 0; i++; if (i < steps.length) begin(steps[i]); else { seq = null; done && done(); } } }; begin(steps[0]); }
const hurry = () => { if (mode === 'flying') rate = pace * 1.8; };
function trip(name, alt) { const e = $('trip'); if (!name) { e.classList.remove('on'); return; } e.classList.add('on'); if (e.children[0].textContent !== name) e.children[0].textContent = name; const a = alt >= 1000 ? Math.round(alt / 1000).toLocaleString('fr-FR') + ' km' : Math.round(alt / 10) * 10 + ' m'; e.children[1].textContent = 'Altitude ' + a; }

/* ---------- le voyage ---------- */
const cam = space.camera, q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), mtx = new THREE.Matrix4();
const lookQ = (pos, at, up, out) => out.setFromRotationMatrix(mtx.lookAt(pos, at, up));
// point de l'orbite basse : a = angle parcouru, alt = altitude en rayons, pit = inclinaison du regard
function orbit(p, a, alt, pit, pos, quat) {
  const P = p.group.position, c = V(0, 0, 1).multiplyScalar(space.D).sub(P).normalize(), n0 = c.clone().multiplyScalar(.80).add(V(0, .60, 0)).normalize(), f0 = c.clone().negate().addScaledVector(n0, c.dot(n0)).normalize();
  pit *= Math.acos(1 / (1 + alt)); // 1 = regard posé sur l'horizon
  const n = n0.clone().multiplyScalar(Math.cos(a)).addScaledVector(f0, Math.sin(a)), f = f0.clone().multiplyScalar(Math.cos(a)).addScaledVector(n0, -Math.sin(a));
  pos.copy(P).addScaledVector(n, p.r * (1 + alt)); const d = f.multiplyScalar(Math.cos(pit)).addScaledVector(n, -Math.sin(pit)); return lookQ(pos, pos.clone().add(d), n, quat);
}
// la planète pivote pour présenter sa plus belle région sous notre trajectoire
const oX = V(), oY = V(), oZ = V(), oq = new THREE.Quaternion();
function faceQ(p) {
  const P = p.group.position, c = V(0, 0, space.D).sub(P).normalize(); oX.copy(c).multiplyScalar(.80).add(V(0, .60, 0)).normalize(); oY.copy(c).negate().addScaledVector(oX, c.dot(oX)).normalize(); oZ.crossVectors(oX, oY);
  oq.setFromRotationMatrix(mtx.makeBasis(oX, oY, oZ)); return p.mesh.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(oq);
}
const orbs = {}, loadOrb = p => {
  if (!p.u || orbs[p.id]) return; orbs[p.id] = [];
  const get = (sfx, srgb) => ground.K.picture(`assets/planets/${p.body}_${sfx}${mobile ? '_m' : ''}.webp`, !!srgb, { rep: false });
  return Promise.all([get('orb', 1), get('orbc')]).then(([a, b]) => { if (!a || !b) throw 0; p.u.orb.value = a; p.u.orc.value = b; orbs[p.id].ok = 1; }, () => { delete orbs[p.id]; });
};
const hd = {};
function loadHD(p) { // texture 4096 px, seulement pour la planète que l'on approche
  if (mobile || !p.u || hd[p.id]) return; hd[p.id] = 1; ground.K.picture(`assets/planets/${p.body}_color_4k.webp`).then(t => { if (t) p.u.map.value = t; });
}
const shake = (c, a) => { if (reduced) return; c.position.x += (Math.random() - .5) * a; c.position.y += (Math.random() - .5) * a; };

function flyTo(p) {
  if (mode === 'flying') return;
  if (mode === 'ground') { if (current === p) return; takeoff(() => flyTo(p)); return; }
  current = p; setMode('flying'); setHover(null); updateDock(); hint(false); loadHD(p); loadOrb(p); const rq = p.mesh.quaternion.clone(); p.lock = 1; Object.assign(space.view, { tz: 1, tx: 0, ty: 0 });
  let files = null; ready(p, 1).then(f => { files = f; }); aer = aerial.build(p); const sky = aer, late = () => !files;
  trips++; const k0 = reduced ? .3 : 1, from = cam.position.clone(), fq = cam.quaternion.clone(), end = V(), eq = new THREE.Quaternion(), pos = V(), name = p.body === 'astre' ? 'l\u2019' + p.world : p.world;
  const f0 = U.fade.value; // clic pendant l'arrivée : le voile noir finit de se lever
  Sound.whoosh(true, 4.4 * k0 / PACE); const fire = p.body === 'astre' ? 1 : .92, hor = aer.mistC; U.mistC.value.copy(hor);
  play([
    { d: 4.2 * k0, f: k => { // 1. traversée de l'espace
      U.fade.value = f0 * (1 - ss(0, .3, k));
      if (p.u) { p.mesh.quaternion.copy(rq).slerp(faceQ(p), ss(0, .62, k)); if (orbs[p.id]?.ok) p.u.hasO.value = Math.min(1, p.u.hasO.value + .03); } const P = p.group.position, e = ease(k); orbit(p, 0, .42, 1.02, end, eq); const dir = V(0, 0, space.D).sub(P).normalize(), c1 = P.clone().addScaledVector(dir, p.r * 7).add(V(0, p.r * 1.2, 0)), i = 1 - e;
      cam.position.copy(from).multiplyScalar(i * i).addScaledVector(c1, 2 * i * e).addScaledVector(end, e * e);
      lookQ(cam.position, P, V(0, 1, 0), q1); q2.copy(fq).slerp(q1, ss(0, .4, k)); cam.quaternion.copy(q2.slerp(eq, ss(.58, 1, k)));
      U.speed.value = Math.sin(k * Math.PI) * .55; if (p.u) p.u.near.value = ss(.42, .74, k); trip('Cap sur ' + name, 4e5 * Math.pow(1 - e, 2) + 12e4); Sound.air(.12 * Math.sin(k * Math.PI), .12 * k, 240); } },
    { d: 3.6 * k0, hold: () => !sky.ok && !sky.bad, f: (k, dt, x) => { // 2. orbite basse : la planète défile sous nos pieds
      if (p.u) { p.mesh.quaternion.copy(faceQ(p)); if (orbs[p.id]?.ok) p.u.hasO.value = Math.min(1, p.u.hasO.value + .03); } const e = k * k * (3 - 2 * k); orbit(p, .62 * (k + k * k) / 2 + x * .06, lerp(.42, .05, e), lerp(1.02, 1.12, e), cam.position, cam.quaternion); U.speed.value = .1 * k; const pl = ss(.52, 1, k); U.plasma.value = pl * fire; shake(cam, .05 * pl * p.r * .06);
      trip(k < .55 ? 'Orbite basse' : 'Entrée dans l\u2019atmosphère', lerp(12e4, 38e3, e)); Sound.air(.1 + pl * .75, .2 + pl * .8, 260 + pl * 700); } },
    { d: 1.1 * k0, on: () => { scene = 'aerial'; }, hold: late, f: (k, dt, x) => { // 3. au-dessus de la mer de nuages ; si le monde n'est pas encore prêt, on continue simplement de voler
      const calm = ss(0, 1.5, x); arrivalZ -= dt * lerp(230, 70, calm); const pl = 1 - k * k; aer = aerial.pose(p, lerp(880, 790, k) - 30 * Math.sin(x * .35) * calm, arrivalZ, lerp(-.34, -.20, calm), Math.sin(k * 1.1 + x * .4) * .04, T); shake(aerial.camera, 9 * pl);
      U.plasma.value = pl * pl * fire; U.mistC.value.copy(hor); U.mist.value = 0; U.speed.value = .07 * (1 - calm); trip(pl > .4 ? 'Entrée dans l\u2019atmosphère' : x > 1 ? 'Au-dessus des nuages' : 'Traversée des nuages', lerp(38e3, 21e3, k)); Sound.air(.25 + pl * .6 - .12 * calm, .15 + pl * .85, 420); } },
    { d: 2.2 * k0, f: (k, dt) => { // puis on plonge à travers
      const yy = lerp(790, 440, ss(0, 1, k)); arrivalZ -= dt * lerp(210, 150, k); aer = aerial.pose(p, yy, arrivalZ, -.34, Math.sin(1.1 + k * 2.1) * .04 * (1 - k), T); const inC = Math.exp(-Math.pow((yy - 435) / 40, 2));
      U.plasma.value = 0; U.mist.value = Math.max(inC * .8, ss(.62, 1, k)); U.speed.value = .07; trip('Traversée des nuages', lerp(21e3, 4200, ss(0, 1, k))); Sound.air(.25 + inC * .25, .15, 420 + inC * 500); } },
    { d: .25, on: () => { U.mist.value = 1; U.speed.value = 0; }, f: () => {} },
  ], () => {
    if (!files.w) { U.mist.value = 0; Sound.air(0, 0); setMode('flying'); backToSpace(p); hint(true, 'Le paysage n\u2019a pas pu se charger. Réessayez dans un instant.'); return; }
    land(p, files);
  }, PACE);
}

// prépare le ciel de la descente, puis charge et construit le monde 3D ; tout est gardé en mémoire
const air = {}, jobs = {};
const ready = (p, urgent) => {
  if (urgent && !jobs[p.id]?.done) ground.first = p.id;
  if (jobs[p.id]) return jobs[p.id].p; const J = jobs[p.id] = {}, a = aerial.build(p), tick = ground.ticker(p.id);
  air[p.id] ||= ground.warm(a.scene, aerial.camera, tick).then(() => { a.ok = 1; }, () => { a.bad = 1; });
  return J.p = (async () => { const f = await ground.preload(p); await air[p.id]; return { f, w: f[0] ? await ground.prepare(p) : null }; })().then(r => { J.done = 1; if (!r.w) delete jobs[p.id]; return r; }).finally(() => { if (ground.first === p.id) ground.first = null; });
};

function land(p, files) {
  ground.build(p, files.f, files.w); scene = 'ground'; U.fade.value = 0; focus = -1; delete document.body.dataset.focus; const o = ground.overview(), port = innerWidth / innerHeight < .8, W = files.w.W, P = W.path || {}, far = P.z || 520, alt = P.y || 210, name = p.body === 'astre' ? 'l\u2019' + p.world : p.world;
  $('gTitle').textContent = p.title; $('gWorld').textContent = p.body === 'astre' ? 'Astre central · ' + p.world : 'Planète ' + p.world; document.documentElement.style.setProperty('--accent', p.accent);
  Sound.world(p.id, p.ambience); let done = false; view = { ...o };
  ground.rise(0); play([{ d: reduced ? 1.2 : 8, f: k => { // 4. on survole le monde, puis on se pose
    const u = Math.pow(1 - k, 1.75), y = lerp(o.y, alt, Math.pow(u, 1.35)); view = { ...o, y, z: far * u, x: (P.x || 0) * Math.sin(u * Math.PI) * u, pitch: -(P.pitch || .30) * ss(.02, .62, u), roll: Math.sin(k * 5) * .045 * u, sway: ss(.5, 1, k) }; U.mist.value = 1 - ss(0, .20, k);
    trip(k < .66 ? 'Survol ' + (p.body === 'astre' ? 'de ' + name : de(name)) : 'Atterrissage', y * 9 - 14); Sound.air(.42 * (1 - k), .4 * (1 - k), 460);
    if (k > .9 && !done) { done = true; Sound.land(); } } }, { d: reduced ? .2 : 2.4, f: () => { trip(); } }, { d: reduced ? .3 : 1.7, on: () => Sound.arrive(), f: k => ground.rise(k) }], () => {
    setMode('ground'); trip(); U.mist.value = 0; Sound.air(0, 0); seen.add(p.id); updateDock(); view = { ...o, roll: 0 }; aim = o; if (port) focusBoard(0, true); updateGroundHud();
    const left = PLANETS.length - seen.size; hint(true, left === 0 ? 'Vous avez exploré les 7 mondes. Merci pour la visite !' : port ? (ground.boards.length > 1 ? 'Glissez vers le panneau suivant · touchez pour lire' : 'Touchez le panneau pour l\u2019ouvrir') : 'Cliquez sur un panneau pour vous en approcher');
  }, PACE);
}

function takeoff(then) {
  if (mode !== 'ground') return; const p = current; $('reader').classList.remove('open'); setMode('flying'); hint(false); delete document.body.dataset.focus; focus = -1;
  const v0 = { ...view }, o = ground.overview(), f = reduced ? .3 : 1, name = p.body === 'astre' ? 'l\u2019' + p.world : p.world; aer = aerial.build(p); Sound.whoosh(true, 1.7); Sound.world('space', null); arrivalZ = -900;
  play([
    { d: 3.4 * f, f: k => { const e = k * k * (.35 + .65 * k), m = ss(0, .45, k), W = ground.world, y = lerp(v0.y, 190, e); view = { x: lerp(v0.x, 0, m), y, z: lerp(v0.z, 0, m) - 120 * e, vt: lerp(v0.vt, o.vt, m), cx: lerp(v0.cx, 0, m), cy: lerp(v0.cy, o.cy, m), pitch: .16 * ss(.1, 1, k), sway: 1 - m }; U.mistC.value.copy(aer.mistC); U.mist.value = ss(.55, 1, k); trip('Décollage', y * 9 - 14); Sound.air(.45 * k, .7 * k, 300 + 300 * k); } },
    { d: 1.9 * f, on: () => { scene = 'aerial'; }, f: (k, dt) => { const y = lerp(450, 900, k * k * .6 + k * .4); arrivalZ -= dt * 210; aer = aerial.pose(p, y, arrivalZ, lerp(-.05, .30, k), 0, T); const c = Math.exp(-Math.pow((y - 440) / 45, 2)); U.mist.value = Math.max(1 - ss(0, .28, k), c * .72); U.fade.value = ss(.72, 1, k); U.speed.value = .1; trip('Traversée des nuages', y * 9); Sound.air(.45 + c * .25, .6 * (1 - k * .5), 520); } },
  ], () => backToSpace(p, then, f), PACE);
}
function backToSpace(p, then, f = 1) {
  scene = 'space'; ground.dispose(); U.mist.value = U.plasma.value = 0; view = null; const a = V(), aq = new THREE.Quaternion(), to = V();
  play([{ d: 3.4 * f, f: k => { const e = ease(k); orbit(p, .3 * (1 - e), .12 + .5 * e, 1.05, a, aq); space.homePos(T, to); const i = 1 - e, P = p.group.position, c1 = P.clone().add(V(0, 0, space.D).sub(P).normalize().multiplyScalar(p.r * 5));
    cam.position.copy(a).multiplyScalar(i * i).addScaledVector(c1, 2 * i * e).addScaledVector(to, e * e); lookQ(cam.position, P, V(0, 1, 0), q1); q2.identity(); cam.quaternion.copy(aq).slerp(q1, ss(.05, .5, k)).slerp(q2, ss(.5, 1, k));
    if (p.u) { p.u.near.value = 1 - ss(.25, .7, k); p.mesh.quaternion.copy(faceQ(p)); } U.fade.value = 1 - ss(0, .22, k); U.speed.value = Math.sin(k * Math.PI) * .4; trip('Retour dans l\u2019univers', 6e4 + 4e5 * e); Sound.air(.2 * (1 - k), .2 * (1 - k), 260); } }], () => { p.lock = 0; trip(); Sound.air(0, 0); enterSpace(!!then); if (then) then(); }, PACE);
}
function enterSpace(silent) {
  setMode('space'); scene = 'space'; current = null; U.speed.value = U.fade.value = 0; cam.quaternion.identity(); updateDock(); lastInput = performance.now(); if (silent) return;
  if (seen.size === PLANETS.length) { for (let i = 0; i < 14; i++) setTimeout(space.shootStar, 300 + i * 420); hint(true, 'Les 7 mondes sont explorés. Une pluie d\u2019étoiles pour vous remercier !'); }
  else hint(true, seen.size ? `${seen.size} monde${seen.size > 1 ? 's' : ''} exploré${seen.size > 1 ? 's' : ''} sur 7 · choisissez le suivant` : mobile ? 'Touchez une planète pour y voyager' : 'Cliquez sur une planète pour y voyager');
}
function arrival() { // on glisse directement dans l'univers, sans écran d'accueil
  const to = V(); play([{ d: reduced ? .6 : 4, f: k => { space.homePos(T, to); const e = 1 - Math.pow(1 - k, 4); cam.position.set(to.x, lerp(26, to.y, e), lerp(330, to.z, e)); cam.quaternion.identity(); U.fade.value = 1 - ss(0, .4, k); } }], () => enterSpace());
}

/* ---------- panneaux ---------- */
function focusBoard(i, soft) {
  const n = ground.boards.length; if (!n || mode !== 'ground') return; i = (i + n) % n; if (focus === i && !soft) { openReader(i); return; }
  focus = i; aim = ground.focusView(i); document.body.dataset.focus = 1; if (!soft) Sound.click(); updateGroundHud();
}
function unfocus() { focus = -1; aim = ground.overview(); delete document.body.dataset.focus; updateGroundHud(); }
function openReader(i) {
  const q = current.panels[i], box = $('readerBox'), pw = q.w * 340, ph = q.h * 340, nar = innerWidth < 760; box.innerHTML = q.html; box.className = 'w-' + current.id + (nar ? ' narrow' : '');
  if (nar) { const z = .5; box.style.zoom = z; box.style.width = (innerWidth - 28) / z + 'px'; box.style.height = 'auto'; box.style.maxHeight = (innerHeight - 110) / z + 'px'; }
  else { const z = Math.min((innerWidth - 40) / pw, (innerHeight - 110) / ph, 1.25); box.style.zoom = z; box.style.width = pw + 'px'; box.style.height = ph + 'px'; box.style.maxHeight = ''; }
  $('reader').classList.add('open'); box.scrollTop = 0; $('readerClose').focus({ preventScroll: true }); Sound.click();
}
const closeReader = () => $('reader').classList.remove('open');
$('readerClose').onclick = closeReader; $('reader').addEventListener('click', e => { if (e.target.id === 'reader' || e.target.classList.contains('rwrap')) closeReader(); });
$('prevB').onclick = () => focusBoard((focus >= 0 ? focus : 1) - 1); $('nextB').onclick = () => focusBoard((focus >= 0 ? focus : -1) + 1); $('takeoffB').onclick = () => { Sound.click(); takeoff(); };
function updateGroundHud() { if (!current) return; const n = ground.boards.length; $('boardCount').textContent = `${n} panneau${n > 1 ? 'x' : ''} devant vous`; $('prevB').hidden = $('nextB').hidden = n < 2; }

/* ---------- interactions : zoom et clic, aucun déplacement libre ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hit = (x, y, c, objs) => { ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, c); return ray.intersectObjects(objs, false)[0]; };
const pickPlanet = (x, y) => { const h = hit(x, y, cam, space.pick); return h ? h.object.userData.p : null; }, pickBoard = (x, y) => { const h = hit(x, y, ground.camera, ground.boards.map(b => b.face)); return h ? h.object.userData.board : -1; };
function setHover(p) { if (hovered === p) return; if (hovered) { hovered.hover = false; hovered.label.classList.remove('on'); } hovered = p; if (p) { p.hover = true; p.label.classList.add('on'); Sound.hover(p.idx); loadHD(p); ready(p, 1); } renderer.domElement.style.cursor = p ? 'pointer' : ''; }
// le son part tout de suite si le navigateur l'autorise, sinon au tout premier geste
['pointerdown', 'pointerup', 'touchend', 'click', 'keydown', 'wheel'].forEach(e => addEventListener(e, () => { if (!Sound.started) Sound.start(); wakeUI(); }, { capture: true, passive: true }));
Sound.start(); addEventListener('pointermove', () => wakeUI(), { passive: true });
function wakeUI() { lastInput = performance.now(); document.body.classList.remove('idle'); }
const stage = $('stage'), pts = new Map(); let down = null, pinch = 0;
stage.addEventListener('pointerdown', e => { pts.set(e.pointerId, e); down = pts.size === 1 ? { x: e.clientX, y: e.clientY, moved: false } : null; pinch = 0; hurry(); });
stage.addEventListener('pointermove', e => {
  if (pts.has(e.pointerId)) pts.set(e.pointerId, e); if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 9) down.moved = true;
  if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch && mode === 'space') space.zoomAt(d / pinch, (a.clientX + b.clientX) / innerWidth - 1, 1 - (a.clientY + b.clientY) / innerHeight); pinch = d; }
  if (e.pointerType === 'mouse') ground.leanTo = e.clientX / innerWidth * 2 - 1;
  if (e.pointerType === 'mouse' && !down) { if (mode === 'space') setHover(pickPlanet(e.clientX, e.clientY)); else if (mode === 'ground') renderer.domElement.style.cursor = pickBoard(e.clientX, e.clientY) >= 0 ? 'zoom-in' : focus >= 0 ? 'zoom-out' : ''; }
});
const lift = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
stage.addEventListener('pointercancel', e => { lift(e); down = null; });
addEventListener('pointerup', e => {
  const d = down; if (!pts.has(e.pointerId)) return; lift(e); down = null; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (d.moved) { if (mode === 'ground' && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3 && ground.boards.length > 1) focusBoard((focus < 0 ? (dx < 0 ? -1 : 1) : focus) + (dx < 0 ? 1 : -1)); return; }
  if (e.target.closest && e.target.closest('.label')) return;
  if (mode === 'space') { const p = pickPlanet(e.clientX, e.clientY); if (p) { Sound.click(); flyTo(p); } }
  else if (mode === 'ground') { const i = pickBoard(e.clientX, e.clientY); if (i >= 0) focusBoard(i); else if (focus >= 0) unfocus(); }
});
stage.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'space') space.zoomAt(Math.exp(-clamp(e.deltaY, -120, 120) * .0022), e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); else if (mode === 'ground') { if (e.deltaY > 0 && focus >= 0) unfocus(); else if (e.deltaY < 0 && focus < 0) { const i = pickBoard(e.clientX, e.clientY); if (i >= 0) focusBoard(i); } } }, { passive: false });
stage.addEventListener('gesturestart', e => e.preventDefault());
addEventListener('keydown', e => {
  if ($('reader').classList.contains('open')) { if (e.key === 'Escape') closeReader(); return; }
  if (e.key === ' ' || e.key === 'Enter') hurry();
  if (mode === 'ground') { if (e.key === 'ArrowRight') $('nextB').onclick(); if (e.key === 'ArrowLeft') $('prevB').onclick(); if (e.key === 'Escape') focus >= 0 ? unfocus() : takeoff(); }
});
document.addEventListener('visibilitychange', () => Sound.suspend(document.hidden));

/* ---------- étiquettes, barre du bas, messages ---------- */
const dock = $('dock');
PLANETS.forEach((p, i) => {
  p.idx = i; const el = document.createElement('button'); el.className = 'label'; el.style.setProperty('--c', p.accent); el.innerHTML = `<b>${p.short}</b><small>${p.world}</small>`; el.onclick = () => { Sound.click(); flyTo(p); }; el.onpointerenter = e => { if (e.pointerType === 'mouse' && mode === 'space') setHover(p); }; el.onpointerleave = () => setHover(null); $('labels').appendChild(el); p.label = el;
  const b = document.createElement('button'); b.style.setProperty('--c', p.accent); b.innerHTML = `<i></i>${p.short}`; b.title = p.title + ' · ' + p.world; b.onclick = () => { Sound.click(); flyTo(p); }; b.onpointerenter = e => { if (e.pointerType === 'mouse' && mode === 'space') setHover(p); }; b.onpointerleave = () => { if (mode === 'space') setHover(null); }; dock.appendChild(b); p.tab = b;
});
function updateDock() { PLANETS.forEach(p => { p.tab.classList.toggle('active', p === current); p.tab.classList.toggle('seen', seen.has(p.id)); }); if (current) current.tab.scrollIntoView({ inline: 'center', block: 'nearest' }); }
const lv = V();
let dockY = 0; const dockTop = () => dockY ||= dock.getBoundingClientRect().top; // les noms ne passent jamais sous la barre du bas
function placeLabels() { PLANETS.forEach(p => { lv.copy(p.group.position); lv.y -= p.r * (p.body === 'astre' ? 1.16 : 1.1); lv.project(cam); const w = p.lw ||= p.label.offsetWidth, x = clamp((lv.x + 1) / 2 * innerWidth, w / 2 + 4, innerWidth - w / 2 - 4), h = p.lh ||= p.label.offsetHeight, y0 = (1 - lv.y) / 2 * innerHeight, y = y0 < innerHeight + 10 ? Math.min(y0, dockTop() - h - 2) : y0; p.label.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translateX(-50%)`; }); }
document.fonts?.ready.then(() => { PLANETS.forEach(p => { p.lw = p.lh = 0; }); dockY = 0; });
let hintTm; function hint(show, text) { const h = $('hint'); clearTimeout(hintTm); if (!show) { h.classList.remove('show'); return; } h.textContent = text; h.classList.add('show'); hintTm = setTimeout(() => h.classList.remove('show'), 7000); }

/* ---------- boucle ---------- */
let nextStar = 6;
function step(dt) {
  T += dt; U.t.value = T; if (seq) seq(dt); space.step(dt, T);
  if (mode === 'space' && !seq) { space.homePos(T, cam.position); cam.quaternion.identity(); }
  if (scene === 'space' && T > nextStar) { nextStar = T + 5 + Math.random() * 9; space.shootStar(); }
  if (scene === 'ground' && view) { if (!seq && aim) { const e = 1 - Math.exp(-dt * 3.4); for (const k of ['x', 'y', 'z', 'vt', 'cx', 'cy', 'pitch']) view[k] = lerp(view[k], aim[k], e); } ground.step(dt, T, focus); }
  else if (scene === 'ground' && aim) view = { ...aim };
  if ((mode === 'space' || mode === 'ground') && !$('reader').classList.contains('open') && performance.now() - lastInput > 9000) document.body.classList.add('idle');
}
function draw() {
  const b = post.bloom; U.tm.value = scene === 'ground' ? 1 : 0;
  if (scene === 'space') { space.scene && (b.strength = .3, b.threshold = .9, b.radius = .5); U.vig.value = .3; cam.updateMatrixWorld(); if (mode === 'space') placeLabels(); post.render(space.scene, cam); }
  else if (scene === 'aerial') { b.strength = .22; b.threshold = .98; b.radius = .5; U.vig.value = .22; post.render(aer.scene, aerial.camera); }
  else if (view) { b.strength = .16; b.threshold = 4.6; b.radius = .5; U.vig.value = .16; ground.apply(view, reduced ? 0 : T); const gd = ground.world?.W.grade || [1.04, 1]; U.grade.value.set(gd[0], gd[1]); post.render(ground.scene, ground.camera, 1); }
}
const clock = new THREE.Clock(), manual = Q.has('manual');
let ema = .016; // sur un appareil lent, le voyage garde sa durée au lieu de passer au ralenti
function frame() { const d = clock.getDelta(); ema += (Math.min(d, 1) - ema) * .12; const dt = Math.min(d, ema > .09 ? .5 : .06); step(dt); draw(); watch(d); requestAnimationFrame(frame); }
addEventListener('resize', resize); resize();
let started = false; function go() { if (started) return; started = true; document.body.classList.add('ready'); clock.getDelta(); arrival(); if (!Q.has('q')) setTimeout(prepareAll, 2200); if (!manual) requestAnimationFrame(frame); }
let loaded = 0; manager.onProgress = (_, n, total) => { loaded = Math.max(loaded, n / Math.max(total, 40)); document.body.style.setProperty('--load', loaded.toFixed(3)); };
manager.onLoad = go; setTimeout(go, 9000);
// pendant que l'on regarde l'univers, les sept mondes se préparent en coulisses, l'un après l'autre
async function prepareAll() { for (const p of PLANETS) await ready(p); if (!navigator.connection?.saveData) for (const p of PLANETS) await loadOrb(p); }
if (Q.has('manual')) window.__p = { PLANETS, flyTo, takeoff, focusBoard, unfocus, space, ground, Sound, get mode() { return mode; }, get scene() { return scene; }, get busy() { return !!seq; }, get focus() { return focus; }, adv(s, n = 1 / 30) { for (let t = 0; t < s; t += n) step(n); draw(); }, land(i) { const p = PLANETS[i]; current = p; aer = aerial.build(p); U.mistC.value.copy(aer.mistC); setMode('flying'); return ready(p, 1).then(f => land(p, f)); }, setRate(r) { rate = r; }, ready, prepareAll, get T() { return T; }, renderer };
