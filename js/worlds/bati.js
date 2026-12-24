// Architecture : tours, façades vitrées avec de vraies pièces derrière les fenêtres, colonnes, dômes
import { THREE, V, clamp, mergeGeometries } from '../kit.js';

// contour d'un bâtiment, en mètres : rectangle aux angles arrondis, ellipse ou polygone
export function outline(kind, w, d, r = 3, n = 6) {
  const p = [];
  if (kind === 'ell') { for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; p.push([Math.cos(a) * w / 2, Math.sin(a) * d / 2]); } return p; }
  if (kind === 'tri') { for (let c = 0; c < 3; c++) for (let i = 0; i <= n; i++) { const a = c * 2.0944 + (i / n - .5) * 2.0944; p.push([Math.cos(c * 2.0944) * w * .34 + Math.cos(a) * w * .16, Math.sin(c * 2.0944) * d * .34 + Math.sin(a) * d * .16]); } return p; }
  if (kind === 'hex') { for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.push([Math.cos(a) * w / 2, Math.sin(a) * d / 2]); } return p; }
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], c) => { for (let i = 0; i <= n; i++) { const a = c * Math.PI / 2 + i / n * Math.PI / 2; p.push([sx * (w / 2 - r) + Math.cos(a) * r, sz * (d / 2 - r) + Math.sin(a) * r]); } }); return p;
}
// extrude un contour entre des niveaux [hauteur, échelle, rotation] ; uv en mètres ; couleur.r = 1 façade, 0 toit ou structure
export function extrude(pts, levels, { cap = true, face = 1, smooth = true } = {}) {
  const P = [], N = [], U = [], CO = [], n = pts.length, per = [0]; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; per.push(per[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const at = (l, i) => { const [x, z] = pts[i % n], c = Math.cos(l[2] || 0), s = Math.sin(l[2] || 0); return [(x * c - z * s) * l[1], l[0], (x * s + z * c) * l[1]]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  for (let j = 0; j < levels.length - 1; j++) { const A = levels[j], B = levels[j + 1]; const fn = i => nm(cr(sub(at(B, i), at(A, i)), sub(at(A, i + 1), at(A, i)))); const F = []; for (let i = 0; i < n; i++) { let q = fn(i); if (A[1] !== B[1] && Math.abs(A[0] - B[0]) < 1e-4) q = [0, A[1] > B[1] ? 1 : -1, 0]; F.push(q); }
    const flat = Math.abs(A[0] - B[0]) < 1e-4;
    for (let i = 0; i < n; i++) { const a = at(A, i), b = at(A, i + 1), c = at(B, i + 1), d = at(B, i); let na = F[i], nb = F[i]; if (smooth && !flat) { const pr = F[(i + n - 1) % n], nx = F[(i + 1) % n], dt = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2]; if (dt(pr, F[i]) > .8) na = nm(F[i].map((v, k) => v + pr[k])); if (dt(nx, F[i]) > .8) nb = nm(F[i].map((v, k) => v + nx[k])); }
      const push = (p, m, u, v) => { P.push(...p); N.push(...m); U.push(u, v); CO.push(flat ? 0 : face, 0, 0); }; const u0 = per[i], u1 = per[i + 1], v0 = A[0], v1 = B[0]; push(a, na, u0, v0); push(d, na, u0, v1); push(c, nb, u1, v1); push(a, na, u0, v0); push(c, nb, u1, v1); push(b, nb, u1, v0); } }
  if (cap) { const L = levels[levels.length - 1]; for (let i = 0; i < n; i++) { const a = at(L, i), b = at(L, i + 1); P.push(0, L[0], 0, ...b, ...a); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); U.push(0, 0, 0, 0, 0, 0); CO.push(0, 0, 0, 0, 0, 0, 0, 0, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(CO, 3)); return g;
}
// façade : cadres métalliques, vitrages réfléchissants, pièces éclairées en profondeur derrière chaque fenêtre
export function facade(K, { bay = 1.7, fl = 3.7, lit = .34, frame = '#8d7c6c', glass = '#1c2733', warm = '#ffcf96', solid = '#a59a8e', glow = 1.5, dayGlow = 1, ...p } = {}) {
  const c = q => { const k = new THREE.Color(q); return { value: new THREE.Vector3(k.r, k.g, k.b) }; };
  return K.std({ metalness: 0, roughness: .5, ...p }, {
    uniforms: { fFr: c(frame), fGl: c(glass), fWa: c(warm), fSo: c(solid) }, vhead: 'attribute vec3 color; varying vec4 vF; flat varying float vS; varying vec3 vNo;',
    world: `{ vec3 sc=vec3(1.); float sd=0.; vec3 nn=objectNormal;\n#ifdef USE_INSTANCING\nsc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); sd=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5); nn=mat3(instanceMatrix)*(nn/(sc*sc));\n#endif\nvNo=normalize(mat3(modelMatrix)*nn); vS=sd; vF=vec4(uv.x*sc.x,uv.y*sc.y,color.r,0.); }`,
    head: `varying vec4 vF; flat varying float vS; varying vec3 vNo; uniform vec3 fFr,fGl,fWa,fSo; float fG; vec3 fE; float fh(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }`,
    map: `fG=0.; fE=vec3(0.); { vec2 cs=vec2(${bay.toFixed(2)}*(1.+step(.6,vS)*.8),${fl.toFixed(2)}); vec2 q=vF.xy/cs, id=floor(q), f=fract(q); vec2 fw=fwidth(q); float lod=clamp(max(fw.x*2.2,fw.y*3.)-.35,0.,1.);
      vec2 mw=vec2(.055,.15); vec2 e=smoothstep(mw-fw,mw+fw,f)*smoothstep(mw*vec2(1.,.35)-fw,mw*vec2(1.,.35)+fw,1.-f); float gl=mix(e.x*e.y,.72,lod); float vf=step(.5,vF.z); gl*=vf*step(4.6,vF.y);
      vec3 V=normalize(vW-cameraPosition); vec3 N=normalize(vNo), T=normalize(vec3(N.z,0.,-N.x)+1e-5); vec3 rd=vec3(dot(V,T),V.y,-dot(V,N)); rd.z=max(rd.z,.04); vec2 rm=vec2(floor(id.x/3.),id.y); vec3 rs=vec3(cs.x*3.,cs.y,5.5); vec3 ro=vec3((q.x-rm.x*3.)*cs.x,f.y*cs.y,0.); vec3 tb=((step(0.,rd)*rs)-ro)/rd; float tz=tb.z, tx=tb.x, ty=tb.y, tm=min(tx,min(ty,tz)); vec3 hp=ro+rd*tm; float r1=fh(vec3(rm,vS*91.)), r2=fh(vec3(rm.yx,vS*37.+5.)); float fr=fh(vec3(rm.y,3.,vS*53.));
      float on=step(1.-${lit.toFixed(2)}*(.45+1.1*fr),r1); on*=.75+.25*sin(t*.05*(1.+r2*3.)+r2*60.); vec3 wall=mix(fWa,vec3(.82,.90,1.),step(.82,r2)); float sh=tm==tz?.85:(tm==ty?(rd.y>0.?1.25:.35):.55); sh*=.55+.45*smoothstep(5.5,0.,hp.z); float fur=tm==tz?step(hp.y,1.1+fract(r1*31.)*1.1)*step(.35,fh(vec3(floor(hp.x*1.1),rm))):0.; sh*=1.-.6*fur; float cu=step(.72,r2)*step(1.-f.y,.15+.6*fract(r1*13.)); 
      vec3 room=wall*sh*on*${glow.toFixed(2)}; room=mix(room,wall*on*${(glow * .55).toFixed(2)},max(cu,lod*.8)); float fz=pow(1.-max(-dot(V,N),0.),3.); fE=room*gl*(1.-.75*fz);
      float dirt=texture2D(tN,vF.xy*.013+vS).r; vec3 wallC=mix(fFr,fSo,step(vF.z,.5)*.8+.0)*(.8+.4*dirt); 
      #ifdef USE_INSTANCING_COLOR
      wallC*=vColor.rgb;
      #endif
      float shop=vf*step(vF.y,4.6), sg=0.; if(shop>.5){ // boutiques : pièce en profondeur, rayonnages, mannequins, enseigne lumineuse
        float W=6.2, si=floor(vF.x/W), px=vF.x-si*W, h1=fh(vec3(si,2.,vS*17.)), h2=fh(vec3(si,7.,vS*29.)), fa=smoothstep(.10,.5,fwidth(vF.x)); vec3 br=mix(.5+.5*cos(6.283*(h2+vec3(0.,.33,.67))),vec3(.55,.42,.28),.55);
        sg=step(.18,px)*step(px,W-.18)*step(.32,vF.y)*step(vF.y,3.35); float mt=step(.035,abs(fract(px/1.55+.02)-.5)*1.55)*step(.03,abs(vF.y-2.72)); sg*=mix(mt,.95,fa);
        vec3 o=vec3(px,vF.y,0.), R=vec3(W,3.5,6.5), b=((step(0.,rd)*R)-o)/rd; float m=min(b.x,min(b.y,b.z)); vec3 q3=o+rd*m; bool bk=b.z<=min(b.x,b.y), sd=!bk&&b.x<b.y; vec3 cw=mix(fWa,vec3(1.),.35); vec3 sc3=cw*(bk?.95:sd?.62:(rd.y>0.?1.1+1.6*step(.82,fract(q3.x*.65)):.30));
        if(bk||sd){ vec2 w=bk?q3.xy:q3.zy; vec2 ce=vec2(w.x*3.2,w.y/.58); float it=fh(vec3(floor(ce),si+3.)); vec3 pr=mix(.5+.5*cos(6.283*(it*3.+vec3(0.,.3,.6))),cw,.35)*.75; float on2=step(fract(ce.y),.25+.6*it)*step(.08,fract(ce.x))*step(.5,w.y)*step(w.y,2.8); sc3=mix(sc3,pr*(bk?.9:.6),on2*(1.-fa)); }
        vec3 mq=o+rd*(.9/rd.z); float ix=floor(mq.x/1.55), mx=(fract(mq.x/1.55)-.5)*1.55; float mn=max(step(length(vec2(mx/(.23-.07*smoothstep(1.2,.7,mq.y)),(mq.y-1.25)/.72)),1.),step(length(vec2(mx/.105,(mq.y-2.14)/.14)),1.))*step(.45,fh(vec3(ix,si,vS*7.+1.)))*step(0.,mq.x)*step(mq.x,W); sc3=mix(sc3,br*mix(.35,1.1,smoothstep(.6,2.2,mq.y)),mn*(1.-fa));
        fE=sc3*sc3*sg*(.60+.5*h1); float en=step(3.5,vF.y)*step(vF.y,4.38); wallC=mix(wallC,br*.38,en*step(.1,px)*step(px,W-.1)); vec2 gc=vec2((px-W*.5)/.24,(vF.y-3.94)/.30); float nl=3.+floor(h1*5.); float ch=fh(vec3(floor(gc.x),si,vS*3.)); vec2 gf=fract(vec2(gc.x,gc.y*.5+.5)); float lt=step(abs(gc.x),nl)*step(abs(gc.y),1.)*step(.14,gf.x)*step(gf.x,.80)*(1.-step(.28,gf.x)*step(gf.x,.66)*step(.18+.3*ch,gf.y)*step(gf.y,.45+.4*ch)); fE+=mix(cw,br*1.4,.35)*mix(lt,step(abs(gc.x),nl)*step(abs(gc.y),1.)*.6,fa)*2.2; }
      fG=max(gl,shop*sg);
      diffuseColor.rgb=mix(wallC,fGl*(.75+.5*fh(vec3(id.x,id.y,4.)))+vec3(.02),fG); diffuseColor.rgb*=.45+.55*smoothstep(0.,16.,vW.y+2.); }`,
    rough: `roughnessFactor=mix(.55,.06+.05*fh(vec3(floor(vF.xy/3.4),1.)),fG);`, nor: `if(fG>.5){ vec2 cl=floor(vF.xy/vec2(1.7,3.7)); vec3 jt=vec3(fh(vec3(cl,1.)),fh(vec3(cl,2.)),fh(vec3(cl,3.)))-.5; normal=normalize(normal+jt*.022); }`,
    emis: `totalEmissiveRadiance+=fE; metalnessFactor=mix(metalnessFactor,.88,fG);`, light: `radiance*=1.+fG*.25;`
  });
}
// colonne classique, cannelée
export function column(h = 6, r = .42) { const p = [[r * 1.45, 0], [r * 1.45, .16], [r * 1.18, .24], [r * 1.28, .34], [r * 1.02, .44], [r, .5]]; for (let i = 1; i <= 6; i++) p.push([r * (1 - .14 * Math.pow(i / 6, 1.6)), .5 + (h - 1.25) * i / 6]); p.push([r * 1.02, h - .7], [r * 1.35, h - .4], [r * 1.5, h - .3], [r * 1.5, h]); const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 24), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i); if (y > .48 && y < h - .69) { const an = Math.atan2(a.getZ(i), a.getX(i)), k = 1 - .05 * (Math.cos(an * 12) * .5 + .5); a.setX(i, a.getX(i) * k); a.setZ(i, a.getZ(i) * k); } } g.computeVertexNormals(); return g; }
export function dome(r, k = 1, seg = 48) { const p = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI / 2; p.push(new THREE.Vector2(Math.max(.001, Math.cos(a) * r), Math.sin(a) * r * k)); } return new THREE.LatheGeometry(p, seg); }
