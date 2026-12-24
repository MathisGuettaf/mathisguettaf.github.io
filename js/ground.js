// Sur place : un monde entièrement modélisé en 3D, avec les panneaux posés dedans
import * as THREE from 'three';
import { makeKit } from './kit.js';
import { WORLDS } from './worlds/index.js';
import { ITM } from './ciel.js';

const EYE = 1.6, HT = 1.0264;

export function makeGround({ noise, cloudTex, mobile, renderer, anis }) {
  const camera = new THREE.PerspectiveCamera(50, 1, .25, 6000); camera.layers.enable(1);
  const stage = new THREE.Group(); // panneaux
  const pm = new THREE.PMREMGenerator(renderer), files = {}, K = makeKit({ renderer, noise, mobile, anis }), time = K.time, worlds = new Map();
  const load = url => files[url] ||= K.picture(url, true, { rep: false }).then(t => t || (delete files[url], null));
  const api = { scene: null, camera, K, boards: [], load, world: null, first: null, slice: 7 };
  let cur = null;

  /* ---------- préparation en arrière-plan ---------- */
  // Tout se prépare par petites tranches, une par image affichée : le visiteur ne voit aucune attente. Le monde demandé passe avant les autres.
  const turn = () => new Promise(r => { let ok = 0; const go = () => ok++ || r(); requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 80); });
  const ticker = id => { let t0 = performance.now(); return async force => { while (api.first ? api.first !== id : api.pause) { await turn(); t0 = 0; } const n = performance.now(); if (!force && n - t0 < (api.first ? 11 : api.slice)) return; await turn(); t0 = performance.now(); }; };
  const probe = new THREE.WebGLRenderTarget(64, 36, { type: THREE.HalfFloatType, samples: mobile ? 2 : 4 }), eye = new THREE.PerspectiveCamera(70, 16 / 9, .25, 6000); eye.layers.enable(1); eye.position.set(0, 1.6, 0); eye.updateMatrixWorld();
  // prépare les programmes de la carte graphique (en parallèle quand elle sait le faire), puis envoie formes et images par paquets
  api.warm = async (scene, cam, tick, { shadow, chunk = 8, before = () => {}, after = () => {} } = {}) => {
    const all = []; scene.traverse(o => { if (o.material && o.visible) all.push(o); }); const on = f => { const old = renderer.getRenderTarget(); renderer.setRenderTarget(probe); try { f(); } finally { renderer.setRenderTarget(old); } };
    for (const o of all) { on(() => { before(); renderer.compile(o, cam, scene); after(); }); await tick(); }
    for (let k = 0; k < 900 && !renderer.info.programs.every(p => p.isReady()); k++) await tick(1);
    const cull = all.map(o => o.frustumCulled); all.forEach(o => { o.frustumCulled = false; });
    for (let i = 0; i < all.length; i += chunk) { await tick(1); all.forEach((o, k) => { o.visible = k >= i && k < i + chunk; }); on(() => { before(); K.noMirror = 1; if (shadow) renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); K.noMirror = 0; after(); }); all.forEach(o => { o.visible = true; }); }
    all.forEach((o, k) => { o.frustumCulled = cull[k]; }); await tick(1); on(() => { before(); K.still = 1; renderer.render(scene, cam); K.still = 0; after(); }); if (shadow) api.shadow = 1;
  };
  // une seule carte d'ombres pour tous les mondes : la mémoire de la carte graphique reste stable
  const SH = mobile ? 2048 : 4096; let sun = null; const shadowMap = () => sun ||= Object.assign(new THREE.WebGLRenderTarget(SH, SH, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));

  async function make(p, lit) {
    const W = WORLDS[p.id], tick = ticker(p.id), kit = Object.create(K), L = new THREE.Vector3(...W.sun).normalize(), g = new THREE.Group(), S = new THREE.Group(), scene = new THREE.Scene(); kit.sun = L; kit.tick = tick;
    const [skyT, out] = await Promise.all([K.heaven(p.id), W.build(kit, g, W).then(o => o || {})]); await tick(1);
    // la terre renvoie vers le haut une partie de la lumière qu'elle reçoit
    const gn = new THREE.Color(W.light.gnd), E = W.light.i * Math.max(0, L.y) / Math.PI * .55 + (W.light.lum ?? .6), S0 = { ...W.sky, low: [gn.r * E, gn.g * E, gn.b * E] }, w = { g, S, skyT, out, W, L, scene, id: p.id, drift: 0 }; w.sky = K.sky(S0); S.add(w.sky); (out.sky || []).forEach(o => S.add(o)); scene.add(g, S);
    const dl = new THREE.DirectionalLight(W.light.c, W.light.i), r = W.light.r || 60; dl.position.copy(L).multiplyScalar(260).add(new THREE.Vector3(0, 0, -r * .55)); dl.target.position.set(0, 0, -r * .55); dl.castShadow = true;
    Object.assign(dl.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 700 }); dl.shadow.camera.updateProjectionMatrix(); dl.shadow.mapSize.setScalar(SH); dl.shadow.map = shadowMap(); dl.shadow.bias = -.0004; dl.shadow.normalBias = r / 700; dl.shadow.radius = 2.5; g.add(dl, dl.target);
    // lumière du ciel, reflétée par toutes les matières
    { const es = new THREE.Scene(), dome = K.sky({ ...S0, stars: 0 }); dome.material.vertexShader = `varying vec3 q; void main(){ q=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`; es.add(dome); ambience(w); w.env = pm.fromScene(es, .01); if (cur) ambience(cur.w); dome.geometry.dispose(); dome.material.dispose(); }
    scene.environment = w.env.texture; scene.environmentIntensity = W.light.env ?? 1; if (lite) thin(w); await tick(1);
    await api.warm(scene, eye, tick, { shadow: 1, before: () => ambience(w), after: () => { if (cur) ambience(cur.w); } }); w.ok = 1; return w;
  }
  function world(p) { if (!worlds.has(p.id)) { const job = make(p); worlds.set(p.id, job); job.catch(e => { console.error(e); worlds.delete(p.id); }); } return worlds.get(p.id); }
  function ambience(w) { // lumière et brume de ce monde pour toutes les matières
    const W = w.W, e = K.env, F = W.fog; e.sunD.value.copy(w.L); e.skyT.value = w.skyT; e.skyK.value.set(...(W.sky.k || [1, 1, 1])); e.skyW.value.set(...(W.sky.wind || [.012, .003])); e.skyD.value = w.drift; e.fogC.value.set(...(F.c || [1, 1, 1])); e.fogD.value = F.d; e.fogP.value = F.p || 1.3; e.fogH.value = F.h || 400; const k = new THREE.Color(W.light.c); e.sunC.value.set(k.r, k.g, k.b).multiplyScalar(W.light.i); e.cloudSh.value = W.cloudSh || 0;
  }
  api.ticker = ticker;
  api.preload = p => Promise.all([(WORLDS[p.id]?.assets ? WORLDS[p.id].assets(K) : Promise.resolve()).then(() => true, () => null), K.heaven(p.id), ...p.panels.map((_, i) => load(`assets/panels/${p.id}_${i}.webp`))]);
  // appareil trop lent : herbe moins serrée, reflets moins fréquents
  let lite = 0; const thin = w => w.g.traverse(o => { if (o.userData.dense) o.geometry.instanceCount = Math.round(o.userData.dense * (lite > 2 ? .3 : lite ? .6 : 1)); });
  api.lighten = l => { lite = l; K.skip = l > 2 ? 4 : 2; worlds.forEach(j => j.then(thin, () => {})); };
  api.prepare = p => world(p).then(w => w, () => null);

  // matières des cadres, fabriquées à partir du bruit
  const mats = {};
  function mat(kind) {
    if (mats[kind]) return mats[kind];
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); const R = Math.random;
    const grain = (base, col, n, len, w) => { x.fillStyle = base; x.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { x.strokeStyle = col[i % col.length]; x.lineWidth = R() * w; const y = R() * 256, a = R() * 256; x.beginPath(); x.moveTo(a, y); x.bezierCurveTo(a + len / 3, y + R() * 4 - 2, a + len / 1.5, y + R() * 4 - 2, a + len, y); x.stroke(); } };
    const speck = (base, n, k) => { x.fillStyle = base; x.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { const v = R() < .5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${R() * k})`; const s = R() * 5; x.beginPath(); x.ellipse(R() * 256, R() * 256, s, s * (.4 + R()), R() * 3, 0, 7); x.fill(); } };
    const o = { metalness: 0, roughness: .8 };
    if (kind === 'wood') grain('#7a5434', ['rgba(50,28,12,.35)', 'rgba(190,140,90,.25)', 'rgba(70,42,20,.3)'], 420, 190, 2.4);
    else if (kind === 'drift') grain('#b79c86', ['rgba(90,70,55,.3)', 'rgba(240,225,205,.3)'], 420, 170, 2.2);
    else if (kind === 'stone') speck('#a89a8c', 2600, .1);
    else { grain({ bronze: '#c08a48', copper: '#c98a5c', steel: '#a9b8c8', glass: '#7fd8d8' }[kind], ['rgba(255,255,255,.10)', 'rgba(0,0,0,.10)'], 500, 220, 1); o.metalness = .92; o.roughness = kind === 'glass' ? .16 : .34; }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anis;
    const m = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: kind === 'wood' || kind === 'stone' || kind === 'drift' ? 1.2 : .1, ...o }); if (kind === 'wood') m.color.set(0xe6d5c2); return mats[kind] = m;
  }


  api.build = (p, tx, w) => {
    api.dispose(); const W = w.W, N = p.panels.length, pan = tx.slice(2, 2 + N); cur = { p, w, W }; api.world = w; api.scene = w.scene; api.boards = []; ambience(w); w.drift = 0; w.scene.add(stage);
    const time = K.time;
    const D = Math.min(14, EYE / (HT * (.85 - W.hz))), n = p.panels.length, gap = .42, tot = p.panels.reduce((s, q) => s + q.w + .16, 0) + gap * (n - 1), m = mat(W.frame), port = api.asp < .8;
    const visW = api.asp * api.vt0() * D, s = port ? D / 8.2 : Math.min(D / 8.3, visW * .80 / tot) * (n === 1 ? 1.25 : 1); let x = -tot * s / 2;
    p.panels.forEach((q, i) => {
      const w = q.w * s, h = q.h * s, X = x + (w + .16 * s) / 2; x += w + .16 * s + gap * s; const grp = new THREE.Group(), a = port ? 0 : -Math.atan(X / (D * 1.9)); grp.position.set(X, W.floor || 0, -D + (port ? 0 : X * X * .10 / D)); grp.rotation.y = a;
      const bt = (W.frame === 'stone' ? .30 : .42) * s, fr = .075 * s, dp = .11 * s, cy = bt + h / 2;
      const add = (geo, px, py, pz, mt = m) => { const e = new THREE.Mesh(geo, mt); e.position.set(px, py, pz); e.castShadow = true; e.receiveShadow = true; grp.add(e); return e; };
      add(new THREE.BoxGeometry(w + fr * 2, fr, dp), 0, cy + h / 2 + fr / 2, 0); add(new THREE.BoxGeometry(w + fr * 2, fr, dp), 0, cy - h / 2 - fr / 2, 0); add(new THREE.BoxGeometry(fr, h, dp), -w / 2 - fr / 2, cy, 0); add(new THREE.BoxGeometry(fr, h, dp), w / 2 + fr / 2, cy, 0);
      add(new THREE.BoxGeometry(w, h, .03 * s), 0, cy, -.03 * s);
      if (W.frame === 'stone') { add(new THREE.BoxGeometry(w * .92, bt, .34 * s), 0, bt / 2 - fr / 2, 0); add(new THREE.BoxGeometry(w * 1.02, .09 * s, .5 * s), 0, .045 * s, 0); }
      else if (W.frame === 'wood' || W.frame === 'drift') [-1, 1].forEach(k => add(new THREE.CylinderGeometry(.062 * s, .075 * s, bt, 14), k * (w / 2 - .22 * s), bt / 2, -.02 * s));
      else [-1, 1].forEach(k => { add(new THREE.BoxGeometry(.07 * s, bt, .06 * s), k * (w / 2 - .34 * s), bt / 2, -.03 * s); add(new THREE.CylinderGeometry(.17 * s, .19 * s, .035 * s, 28), k * (w / 2 - .34 * s), .018 * s, -.03 * s); });
      const t = pan[i], face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: { map: { value: t }, tint: { value: new THREE.Vector3(...(W.tint || [1, 1, 1])) }, foc: { value: 0 }, t: time, tN: { value: noise } }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `${ITM} uniform sampler2D map,tN; uniform vec3 tint; uniform float foc,t; varying vec2 vUv; void main(){ vec3 c=texture2D(map,vUv,-.6).rgb*mix(tint,vec3(1.),foc*.6); vec2 e=min(vUv,1.-vUv); float ao=smoothstep(0.,.018,e.y)*smoothstep(0.,.013,e.x); c*=.72+.28*ao; c*=.955+.07*vUv.y; float g=(1.-smoothstep(0.,.18,abs(fract((vUv.x+vUv.y*.35)*.55-t*.035)-.5)))*.022; gl_FragColor=vec4(itm(c+g),1.); }` }));
      face.position.set(0, cy, .022 * s); face.userData.board = i; grp.add(face);
      stage.add(grp); api.boards.push({ grp, face, x: X, z: grp.position.z, a, w, h, cy });
    });
    api.D = D; camera.position.set(0, EYE, 0); cur.D = D; api.shadow = 1;
  };
  api.dispose = () => { stage.traverse(o => { if (o.geometry) o.geometry.dispose(); }); stage.clear(); api.boards = []; if (cur) { cur.w.scene.remove(stage); cur = null; api.world = null; } };

  /* ---------- cadrage ---------- */
  api.asp = 1.6; api.lean = 0; api.leanTo = 0; api.vt0 = () => Math.min(1.01, 2.3 / api.asp); api.bot = () => .4;
  api.overview = () => { const vt = api.vt0(), W = cur.W; return { x: 0, y: EYE + (W.floor || 0), z: 0, vt, cx: 0, cy: (W.hz - .5) * vt, pitch: 0 }; };
  api.focusView = i => {
    const b = api.boards[i], port = api.asp < .8, f = cur.W.floor || 0; let d = Math.max(3.4, b.h * 2.1), vt = Math.max(b.h / (d * (port ? .40 : .68)), b.w / (d * api.asp * (port ? .90 : .84))); vt = Math.min(vt, port ? api.vt0() : .74); d = Math.max(b.h / (vt * (port ? .40 : .68)), b.w / (vt * api.asp * (port ? .90 : .84)));
    const y = port ? EYE : Math.max(b.cy, 1.05), x = b.x + Math.sin(b.a) * d; return { x, y: y + f, z: b.z + d, vt, cx: (b.x - x) / d, cy: (b.cy - y) / d + vt * (port ? .04 : -.055), pitch: 0 };
  };
  api.apply = (v, t) => { // projection décalée : les lignes verticales restent droites
    const n = camera.near, s = (v.sway ?? 1) * (api.asp < .8 ? .35 : 1), hh = v.vt / 2, hw = hh * api.asp, D = Math.max(3, (cur ? cur.D : 8) + v.z);
    const ox = .62 * s * (.55 * Math.sin(t * .21) + .25 * Math.sin(t * .097 + 1) + .75 * api.lean), dz = .3 * (1 - Math.cos(t * .13)) * s, cx = v.cx - ox / D;
    camera.position.set(v.x + ox, v.y + (Math.sin(t * .37) * .016 + Math.sin(t * .83) * .005) * s, v.z - dz); camera.rotation.set(v.pitch || 0, 0, v.roll || 0, 'YXZ');
    camera.projectionMatrix.makePerspective((cx - hw) * n, (cx + hw) * n, (v.cy + hh) * n, (v.cy - hh) * n, n, camera.far); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
    if (cur) { cur.w.S.position.copy(camera.position); const q = cur.w.out.dots; if (q) (Array.isArray(q) ? q : [q]).forEach(m => { m.userData.k.value = api.hpx / v.vt; }); }
    if (api.shadow) { renderer.shadowMap.needsUpdate = true; api.shadow = 0; }
  };
  // les panneaux se dressent un à un, après avoir laissé voir le paysage
  api.rise = k => { api.shadow = 1; api.boards.forEach((b, i) => { const q = Math.max(0, Math.min(1, k * (1 + api.boards.length * .22) - i * .22)), e = 1 - Math.pow(1 - q, 3); b.grp.visible = q > 0; b.grp.scale.set(1, Math.max(.001, e * (1 + .06 * Math.sin(q * Math.PI))), 1); }); };
  api.step = (dt, t, focus) => { time.value = t; api.lean += (api.leanTo - api.lean) * Math.min(1, dt * 1.6); if (!cur) return; K.env.skyD.value = cur.w.drift += dt; if (cur.w.out.step) cur.w.out.step(t, dt); cur.w.S.children.forEach(o => { const s = o.userData.spin; if (s) s[0].rotation.y = t * s[1]; }); api.boards.forEach((b, i) => { const f = b.face.material.uniforms.foc; f.value += ((i === focus ? 1 : 0) - f.value) * Math.min(1, dt * 4); }); };
  return api;
}
