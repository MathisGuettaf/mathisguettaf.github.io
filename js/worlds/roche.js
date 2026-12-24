// Roches pleines, sculptées point par point : pitons, falaises, îlots, arches
import { THREE, lerp, ss, clamp, noise2, rng } from '../kit.js';
import { mergeVertices } from '../../lib/utils/BufferGeometryUtils.js';

const n3 = (x, y, z) => (noise2(x + z * .71 + 3.1, y + z * .33) + noise2(y - x * .47 + 9.2, z + x * .61) + noise2(z + y * .52 + 1.7, x - y * .38 + 5.5)) / 3;
const f3 = (x, y, z, o = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); t += a; a *= .5; x *= 2.03; y *= 2.03; z *= 2.03; } return s / t; };
const rd = (x, y, z, o = 3) => { let s = 0, a = .5, t = 0; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(n3(x, y, z) * 2 - 1) * 2.2; s += a * Math.max(0, n); t += a; a *= .5; x *= 2.1; y *= 2.1; z *= 2.1; } return s / t; };
// s : [x,y,z] demi-tailles en mètres ; kind : 'spire' | 'boulder' | 'isle' | 'cliff' ; la base est à y=0
export function rock(seed, s, kind = 'boulder', detail = 28) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, m = Math.min(s[0], s[2]), o = seed * 17.3, fq = kind === 'boulder' ? 1.2 : 1.5;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (kind === 'spire' || kind === 'cliff') { const e = kind === 'spire' ? .62 : .42, r = Math.hypot(x, z) || 1e-4, a = Math.sign(y) * Math.pow(Math.abs(y), .8), w = Math.pow(clamp(1 - a * a), e * .5 + .02) / r; const tp = kind === 'spire' ? lerp(1.18, .52, (a + 1) / 2) + .16 * Math.sin(a * 5 + o) : lerp(1.1, .88, (a + 1) / 2); x *= w * tp; z *= w * tp; y = a; }
    if (kind === 'isle') { const u = y; if (y > 0) y *= .20; else { y = -Math.pow(-y, .85) * 1.0; const k = lerp(1, .55, -u); x *= k; z *= k; } }
    const X = x * s[0] / m, Y = y * s[1] / m, Z = z * s[2] / m;
    let d = (f3(X * fq * .8 + o, Y * fq * .5, Z * fq * .8, 4) - .5) * (kind === 'boulder' ? .62 : .95); if (kind !== 'boulder') { d += (rd(X * 1.7 + o, Y * .42 + 3, Z * 1.7, 3) - .5) * .42; const st = Y * 2.1 + n3(X + o, 0, Z) * 1.5; d += (ss(.15, .85, st - Math.floor(st)) - .5) * .10; } else d += (f3(X * 1.1 + 40 + o, Y * 1.1, Z * 1.1, 2) - .5) * .3;
    const l = Math.hypot(x, z) || 1, top = kind === 'isle' && y > .02 ? .35 : 1; x += x / l * d * m / s[0] * top; z += z / l * d * m / s[2] * top; y += (kind === 'boulder' ? y : y * .3) * d * m / s[1] * top + (f3(X * 2 + o, 7, Z * 2, 3) - .5) * .34 * m / s[1] * (y > 0 ? 1 : .3);
    p.setXYZ(i, x * s[0], (kind === 'isle' ? y : y + .82) * s[1], z * s[2]);
  }
  if (kind === 'boulder') { // cassures nettes : la pierre est taillée par une douzaine de plans
    const r = rng(seed + 3), v = new THREE.Vector3(), cuts = []; for (let i = 0; i < 13; i++) { const u = r.in(-.35, 1), a = i * 2.4 + r(); cuts.push([new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - u * u), u, Math.sin(a) * Math.sqrt(1 - u * u)).normalize(), r.in(.60, .86)]); }
    for (let i = 0; i < p.count; i++) { v.set(p.getX(i) / s[0], p.getY(i) / s[1] - .82, p.getZ(i) / s[2]); for (const [n, c] of cuts) { const k = v.dot(n) - c; if (k > 0) v.addScaledVector(n, -k * .92); } const j = (noise2(v.x * 9 + seed, v.y * 9 + v.z * 7) - .5) * .035; p.setXYZ(i, (v.x + v.x * j) * s[0], (v.y + v.y * j + .74) * s[1], (v.z + v.z * j) * s[2]); } }
  g.computeVertexNormals(); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)); return g;
}
export { f3 };
