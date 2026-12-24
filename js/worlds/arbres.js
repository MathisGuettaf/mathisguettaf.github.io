// Sapins : un tronc et des couronnes de vraies branches photographiées (image composée par build/branches.py)
import { THREE, V, lerp, ss, clamp, rng } from '../kit.js';

// une branche = une feuille pliée en toit, qui ploie sous son poids ; u : de la base à la pointe
function branch(o, { a, y, r0, L, w, up, sag, roll, seg, ao, H }) {
  const ca = Math.cos(a), sa = Math.sin(a), b = o.P.length / 3, f = .34;
  for (let i = 0; i <= seg; i++) { const u = i / seg, el = up - sag * u; let x = 0, dy = 0; for (let k = 0; k < i; k++) { const e = up - sag * (k + .5) / seg; x += Math.cos(e) * L / seg; dy += Math.sin(e) * L / seg; }
    for (let j = -1; j <= 1; j++) { const s = j * w * .5, dr = Math.abs(s) * f + s * roll, X = r0 + x + Math.sin(el) * dr * .5, Y = y + dy - dr, Z = s * Math.cos(roll * .8); o.P.push(X * ca - Z * sa, Y, X * sa + Z * ca);
      let nx = -Math.sin(el), ny = Math.cos(el), nz = j * f + roll; const wx = nx * ca - nz * sa, wz = nx * sa + nz * ca, px = X * ca - Z * sa, pz = X * sa + Z * ca, pr = Math.hypot(px, pz) || 1, k = .55; nx = wx + px / pr * k; ny = ny + .15; nz = wz + pz / pr * k; const m = Math.hypot(nx, ny, nz); o.N.push(nx / m, ny / m, nz / m);
      o.U.push(lerp(.02, .945, u), .75 + j * .245); o.A.push(ao * lerp(.30, 1, Math.pow(u, .7)), Y / H); } }
  for (let i = 0; i < seg; i++) for (let j = 0; j < 2; j++) { const p = b + i * 3 + j, q = p + 3; o.I.push(p, p + 1, q, p + 1, q + 1, q); }
}
export function firGeo(seed, { H = 6.6, R = 1.75, rows = 15, per = 7, seg = 4, extra = .5, wide = .62 } = {}) {
  const r = rng(seed), o = { P: [], N: [], U: [], A: [], I: [] };
  for (let i = 0; i < rows; i++) { const q = i / (rows - 1), n = Math.max(4, Math.round(per * (1.15 - q * .35)));
    for (let k = 0; k < n; k++) { const y = lerp(.55, H * .955, Math.pow(q, .92)) + r.in(-.5, .5) * H / rows, t = clamp(y / H), L = (R * Math.pow(1 - t, .82) + .16) * r.in(.80, 1.14) * (i < 2 ? r.in(.65, 1) : 1), a = i * 2.4 + k / n * 6.283 + r.in(-.25, .25), up = lerp(-.22, .55, Math.pow(t, 1.7)) + r.in(-.1, .1), sag = lerp(.80, .62, t) + r.in(-.12, .2);
      branch(o, { a, y, r0: .03, L, w: L * wide * r.in(.9, 1.2), up, sag, roll: r.in(-.2, .2), seg, ao: lerp(.72, 1, t), H });
      if (r() < extra) branch(o, { a: a + r.in(-.3, .3), y: y - .10 - r() * .12, r0: .02, L: L * r.in(.66, .92), w: L * wide * .9, up: up - .28, sag, roll: (r() < .5 ? -1 : 1) * r.in(.7, 1.3), seg: 2, ao: .8, H }); } }
  for (let k = 0; k < 3; k++) branch(o, { a: k * 2.09, y: H * .94, r0: 0, L: H * .085, w: H * .05, up: 1.35, sag: .25, roll: 0, seg: 2, ao: 1, H });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.U, 2)); g.setAttribute('ao2', new THREE.Float32BufferAttribute(o.A, 2)); g.setIndex(o.I); return g;
}
// neige : 1 = dessus des branches enneigé, 0 = forêt d'été
export async function firs(K, g, list, { snow = 1, tint = '1.,1.,1.', near = 95, bark, big = {} } = {}) {
  const [map, nor] = await Promise.all([K.tex('assets/m3/sapin.webp', true, false), K.tex('assets/m3/sapin_n.webp', false, false)]), low = K.mobile;
  const cut = `vec2 fu=vUF; ${snow ? 'if(!gl_FrontFacing) fu.y-=.5;' : 'fu.y-=.5;'} vec4 fx=texture2D(fM,fu); float fD=length(vW-cameraPosition); if(fx.a<mix(.46,.20,smoothstep(12.,140.,fD))) discard;`;
  const sway = '{ float gu=smoothstep(.32,.70,textureLod(tN,wP.xz*.012-vec2(t*.04,0.),0.).r); float hh=position.y*position.y*.0045; wP.x+=hh*(gu*1.1+.25*sin(t*1.4+wP.x)); wP.y+=length(position.xz)*.022*sin(t*2.1+position.x*3.+wP.z)*(.3+gu); }';
  const m = K.std({ side: THREE.DoubleSide, roughness: .82, envMapIntensity: .95 }, { uniforms: { fM: { value: map }, fN: { value: nor } }, vhead: 'varying vec2 vUF; varying vec2 vAo; attribute vec2 ao2;', world: `vUF=uv; vAo=ao2; ${sway}`, head: 'uniform sampler2D fM,fN; varying vec2 vUF; varying vec2 vAo;',
    map: `${cut} diffuseColor.rgb*=fx.rgb*vec3(${tint})*mix(.5,1.15,vAo.x);`, nor: '{ vec2 nn=(texture2D(fN,fu).xy*2.-1.)*1.1*faceDirection; vec3 q0=dFdx(vW),q1=dFdy(vW); vec2 s0=dFdx(vUF),s1=dFdy(vUF); vec3 T=(viewMatrix*vec4(q0*s1.y-q1*s0.y,0.)).xyz, B=(viewMatrix*vec4(-q0*s1.x+q1*s0.x,0.)).xyz; float dt=max(max(dot(T,T),dot(B,B)),1e-12); normal=normalize(normal+(T*nn.x+B*nn.y)*inversesqrt(dt)*smoothstep(70.,8.,fD)); }',
    light: '{ vec3 vd=normalize(vW-cameraPosition); float tr=max(dot(vd,sunD),0.); tr*=tr*tr; reflectedLight.directDiffuse+=diffuseColor.rgb*sunC*tr*.30*vAo.x; }' });
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .4, side: THREE.DoubleSide });
  const A = [[], [], []], B = [[], []]; list.forEach((q, i) => Math.hypot(q[0], q[2]) < near ? A[i % 3].push(q) : B[i % 2].push(q));
  A.forEach((l, i) => { if (!l.length) return; const o = K.scatter(firGeo(11 + i * 7, { rows: low ? 13 : [20, 19, 21][i], per: low ? 4 : 5, seg: 3, R: [2.15, 2.45, 1.9][i], extra: low ? .5 : .95, ...big }), m, l); o.customDepthMaterial = dm; g.add(o); });
  B.forEach((l, i) => l.length && g.add(K.scatter(firGeo(41 + i * 7, { rows: low ? 8 : 10, per: 4, seg: 1, R: [2.2, 1.9][i], extra: .3, wide: .85 }), m, l, { cast: false })));
  const tr = A.flat().map(q => [q[0], q[1], q[2], q[3], q[4]]); if (tr.length) g.add(K.scatter(K.cyl(.15, .02, 6.3, 8), bark, tr));
}

/* ---------- arbres à feuilles : charpente en bois et bouquets de vraies feuilles (image faite par build/feuillage.py) ---------- */
// hauteur 1, pied à l'origine ; cards : nombre de bouquets ; size : taille d'un bouquet
export function leafGeo(seed, { cards = 130, size = .27, lobes = 8, base = .30, wide = .34 } = {}) {
  const r = rng(seed * 31 + 7), P = [], N = [], U = [], A = [], I = [], cy = lerp(base, 1, .56), hy = (1 - base) * .5, L = [], c = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < lobes; i++) { const u = i === 0 ? .72 : lerp(-.62, .62, ((i * .618) % 1)), q = i * 2.4 + r.in(-.3, .3), w = Math.sqrt(Math.max(0, 1 - u * u)) * (i ? .60 : .12); L.push([Math.cos(q) * w * wide * r.in(.8, 1.15), cy + u * hy * .74, Math.sin(q) * w * wide * r.in(.8, 1.15), wide * r.in(.40, .60)]); }
  for (let i = 0; i < cards; i++) { const l = L[i % lobes], z = r.in(-.55, 1), q = r() * 6.283, w = Math.sqrt(1 - z * z); n.set(Math.cos(q) * w, z, Math.sin(q) * w); const k = l[3] * r.in(.35, 1); c.set(l[0] + n.x * k, l[1] + n.y * k * .85, l[2] + n.z * k); if (c.y < base * .92) c.y = base * .92 + r() * .05;
    n.set(n.x + r.in(-.5, .5), n.y * .8 + r.in(-.3, .5), n.z + r.in(-.5, .5)).normalize(); a.set(r.in(-1, 1), r.in(-1, 1), r.in(-1, 1)).cross(n).normalize(); b.crossVectors(n, a); const s = size * r.in(.75, 1.2) * .5, o = P.length / 3, t = Math.floor(r() * 4), tx = (t % 2) * .5, ty = (t >> 1) * .5, dp = Math.min(1, Math.hypot((c.x) / wide, (c.y - cy) / hy, c.z / wide)), ao = lerp(.42, 1, dp * dp) * lerp(.72, 1.06, (c.y - base) / (1 - base));
    for (const [i0, j0] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { v.copy(c).addScaledVector(a, i0 * s).addScaledVector(b, j0 * s).addScaledVector(n, -.10 * s); P.push(v.x, v.y, v.z); v.set(v.x - l[0] * .45, v.y - cy * .75 - l[1] * .25, v.z - l[2] * .45).normalize(); v.y += .18; v.normalize(); N.push(v.x, v.y, v.z); U.push(tx + (i0 * .5 + .5) * .5, ty + (j0 * .5 + .5) * .5); A.push(ao, c.y); } I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('ao2', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.userData.lobes = L; return g;
}
// tronc et branches maîtresses, de la base jusqu'au cœur de chaque masse de feuilles
export function woodGeo(K, seed, L, { base = .30, r0 = .026 } = {}) {
  const r = rng(seed * 17 + 3), out = [], seg = (p, q, a, b, n = 7) => { const d = q.clone().sub(p), g = new THREE.CylinderGeometry(b, a, d.length(), n, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); out.push(g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)); };
  const T = [V(0, -.02, 0), V(r.in(-.008, .008), base * .4, r.in(-.008, .008)), V(r.in(-.02, .02), base * .9, r.in(-.02, .02)), V(r.in(-.03, .03), base + .22, r.in(-.03, .03)), V(r.in(-.03, .03), .82, r.in(-.03, .03))], W = [r0 * 1.7, r0 * 1.02, r0 * .86, r0 * .55, r0 * .15]; for (let i = 0; i < 4; i++) seg(T[i], T[i + 1], W[i], W[i + 1], 10);
  L.forEach((l, i) => { const s = T[2].clone().lerp(T[3], (i % 4) / 4), e = V(l[0], l[1], l[2]), m = s.clone().lerp(e, .5).add(V(r.in(-.02, .02), r.in(-.045, -.01), r.in(-.02, .02))); seg(s, m, r0 * .46, r0 * .30); seg(m, e, r0 * .30, r0 * .12); for (let k = 0; k < 3; k++) seg(m.clone().lerp(e, k * .35), e.clone().add(V(r.in(-1, 1), r.in(-.4, 1), r.in(-1, 1)).multiplyScalar(l[3] * .8)), r0 * .15, r0 * .04, 4); });
  return K.merge(out);
}
// list : [x, y, z, hauteur | [largeur, hauteur, largeur], rotation, couleur]
export async function trees(K, g, list, { tint = '1.,1.,1.', near = 70, far = 300, bark, cards = 150, shape = {}, sway = 1, cast = true } = {}) {
  const map = await K.tex('assets/m3/feuillage.webp', true, false), low = K.mobile;
  const m = K.std({ side: THREE.DoubleSide, roughness: .8 }, { uniforms: { fM: { value: map } }, vhead: 'varying vec2 vUF; varying vec2 vAo; varying vec3 vNf; attribute vec2 ao2;', world: `vUF=uv; vAo=ao2; { vec3 nn=objectNormal;\n#ifdef USE_INSTANCING\nnn=mat3(instanceMatrix)*nn;\n#endif\nvNf=mat3(modelMatrix)*nn; float gu=smoothstep(.32,.70,textureLod(tN,wP.xz*.010-vec2(t*.045,0.),0.).r); float hh=${sway.toFixed(2)}*max(ao2.y-.15,0.); wP.x+=hh*(gu*.42+.10*sin(t*1.3+wP.z*.4)); wP.y+=hh*.07*sin(t*2.3+position.x*21.+wP.x)*(.35+gu); wP.z+=hh*.09*sin(t*1.8+position.y*17.)*(.35+gu); }`, head: 'uniform sampler2D fM; varying vec2 vUF; varying vec2 vAo; varying vec3 vNf;',
    map: `vec4 fx=texture2D(fM,vUF); vec3 gn=normalize(cross(dFdx(vW),dFdy(vW))), gv=normalize(cameraPosition-vW); float fD=length(vW-cameraPosition), gz=abs(dot(gn,gv)); if(fx.a<mix(.50,.30,smoothstep(20.,260.,fD))+.45*smoothstep(.38,.06,gz)) discard; float vr=texture2D(tN,vW.xz*.045+vW.y*.03).r; diffuseColor.rgb*=fx.rgb*vec3(${tint})*vAo.x*mix(vec3(.86,.94,.84),vec3(1.16,1.07,.86),smoothstep(.35,.65,vr));`, nor: '{ vec3 q=normalize(vNf); float lu=dot(fx.rgb,vec3(.4))*2.2-.55; normal=normalize((viewMatrix*vec4(normalize(q+gn*sign(dot(gn,gv))*.35+vec3(0.,lu*.35,0.)),0.)).xyz); }',
    light: '{ vec3 vd=normalize(vW-cameraPosition); float tr=pow(max(dot(vd,sunD),0.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.1,1.15,.6)*sunC*(tr*.42+.035)*vAo.x; }' });
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: .5, side: THREE.DoubleSide }); bark ||= K.std({ color: '#5a4a3c', roughness: .95 });
  const Q = [[[], [], []], [[], []], [[], []]]; list.forEach((q, i) => { const e = [q[0], q[1], q[2], Array.isArray(q[3]) ? q[3] : [q[3], q[3], q[3]], q[4], q[5] ?? '#ffffff'], d = Math.hypot(q[0], q[2]), k = d < near ? 0 : d < far ? 1 : 2; Q[k][i % Q[k].length].push(e); });
  Q.forEach((l, k) => l.forEach((L, i) => { if (!L.length) return; const o = [{ cards: low ? cards * .5 | 0 : cards, size: low ? .34 : .27 }, { cards: low ? 26 : 46, size: .40 }, { cards: low ? 9 : 13, size: .66, lobes: 5 }][k], geo = leafGeo(i + 1 + k * 5, { ...o, ...shape }), M = K.scatter(geo, m, L, { cast: cast && k === 0, layer: k === 2 ? 1 : 0 }); if (k === 0) M.customDepthMaterial = dm; g.add(M);
    if (k < 2) g.add(K.scatter(k ? K.cyl(.024, .012, .7, 5) : woodGeo(K, i + 1, geo.userData.lobes, shape), bark, L.map(q => q.slice(0, 5)), { cast: k === 0 })); }));
}
