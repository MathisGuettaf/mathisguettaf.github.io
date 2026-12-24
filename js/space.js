// L'univers : un astre central et six planètes, vus d'un point fixe
import * as THREE from 'three';

const NOISE = `
  float hh(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
    return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p=p*2.03+1.7; a*=.5; } return s; }`;

// position (fraction de la demi-hauteur / demi-largeur), profondeur, rayon — ordinateur puis téléphone
const LAY = {
  astre:     { d: [0, .06, 0, 14.5],      m: [0, .2, 0, 8.6] },
  aurum:     { d: [-.39, .53, -14, 9.4],  m: [-.5, .68, -6, 5.6] },
  lexis:     { d: [.36, .56, -24, 8.6],   m: [.46, .6, -10, 4.7] },
  cristalia: { d: [-.70, -.02, 4, 9.6],   m: [-.52, -.13, 4, 5.4] },
  arche:     { d: [.70, .08, 8, 10.4],    m: [.5, -.17, 4, 5.9] },
  corallia:  { d: [-.36, -.46, 14, 9.6],  m: [-.42, -.51, 6, 5.7] },
  echos:     { d: [.40, -.47, 6, 8.8],    m: [.48, -.56, 0, 5.2] },
};
const LOOK = {
  aurum:     { atm: 0xffb46a, tilt: .3,  emit: [1, .72, .38], emitK: 1.5, spec: .35 },
  lexis:     { atm: 0xc9a8ff, tilt: .42, spec: .1 },
  cristalia: { atm: 0x6ff0ff, tilt: -.25, emit: [.3, 1, .95], emitK: 1.1, spec: .8 },
  arche:     { atm: 0x7fc4ff, tilt: .4,  spec: .9, sea: 1 },
  corallia:  { atm: 0xff9fc0, tilt: -.35, spec: .9, sea: 1 },
  echos:     { atm: 0x8fc8ff, tilt: .2,  emit: [1, .8, .5], emitK: 1.2, spec: .7 },
};

export function makeSpace({ tex, dataTex, noise, PLANETS, mobile, renderer }) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x010208);
  const camera = new THREE.PerspectiveCamera(45, 1, .04, 6000);
  const sky = new THREE.Group(); scene.add(sky);
  const time = { value: 0 };

  // --- étoiles qui scintillent, tout autour ---
  {
    const N = mobile ? 5000 : 9000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), a = new Float32Array(N * 2), v = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      v.randomDirection().multiplyScalar(3500); pos.set([v.x, v.y, v.z], i * 3);
      c.setHSL([.6, .58, .09, .12][i % 4], .6, .75 + Math.random() * .2); col.set([c.r, c.g, c.b], i * 3);
      const big = Math.pow(Math.random(), 9); a.set([1 + big * 3.2, Math.random() * 6.28], i * 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 2));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, pr: { value: 1 } },
      vertexShader: `attribute vec2 a; attribute vec3 color; varying vec3 c; uniform float t,pr; void main(){ float tw=.72+.28*sin(t*(1.+fract(a.y*7.)*2.5)+a.y*9.); c=color*tw*min(a.x*.55,1.6); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=a.x*pr*1.9; }`,
      fragmentShader: `varying vec3 c; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6)*1.5,1.); }` });
    sky.add(new THREE.Points(g, m)); sky.userData.stars = m;
  }
  // --- la grande image de galaxie, sur un morceau de sphère ---
  const AZ = 150 * Math.PI / 180, EL = AZ * 1752 / 4096, gal = new THREE.Group(); sky.add(gal);
  {
    const SX = 100, SY = 50, pos = [], uv = [], idx = [];
    for (let j = 0; j <= SY; j++) for (let i = 0; i <= SX; i++) { const u = i / SX, v = j / SY, az = (u - .5) * AZ, el = (v - .5) * EL; pos.push(Math.sin(az) * Math.cos(el) * 3000, Math.sin(el) * 3000, -Math.cos(az) * Math.cos(el) * 3000); uv.push(u, v); }
    for (let j = 0; j < SY; j++) for (let i = 0; i < SX; i++) { const a = j * (SX + 1) + i, b = a + 1, c = a + SX + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: tex('assets/space/galaxy.webp') }, tN: { value: noise }, t: time }, transparent: true, depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D map,tN; uniform float t; varying vec2 vUv;
        void main(){ vec3 c=texture2D(map,vUv).rgb; float l=max(c.r,max(c.g,c.b));
          // le gaz respire lentement et les étoiles de l'image scintillent
          float n=texture2D(tN,vUv*vec2(2.3,1.)+vec2(t*.004,t*.002)).r;
          c*=.82+.42*n; float s=texture2D(tN,vUv*vec2(47.,20.)+t*.03).g; c+=c*smoothstep(.45,.95,l)*(s-.45)*1.4;
          float e=smoothstep(0.,.07,vUv.x)*smoothstep(1.,.93,vUv.x)*smoothstep(0.,.12,vUv.y)*smoothstep(1.,.88,vUv.y);
          gl_FragColor=vec4(pow(c,vec3(1.12))*.9,e); }` });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -2; mesh.frustumCulled = false; gal.add(mesh);
  }
  // --- étoiles filantes ---
  const shoot = [];
  for (let i = 0; i < 7; i++) {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 1 } }, vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform float k; varying vec2 vUv; void main(){ float w=1.-abs(vUv.y-.5)*2.; float x=vUv.x; gl_FragColor=vec4(vec3(.8,.9,1.)*pow(x,3.)*pow(w,2.)*2.6*sin(k*3.1416),1.); }` });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); s.visible = false; sky.add(s); shoot.push({ s, m, k: 1 });
  }
  function shootStar() {
    const f = shoot.find(q => q.k >= 1); if (!f) return;
    const a = -.35 - Math.random() * .7 + (Math.random() < .5 ? Math.PI : 0), hw = 900 * Math.min(1.7, camera.aspect);
    f.from = new THREE.Vector3((Math.random() - .5) * hw * 1.2, 150 + Math.random() * 700, -2300); f.dir = new THREE.Vector3(Math.cos(a), -Math.abs(Math.sin(a)), 0);
    f.s.rotation.z = Math.atan2(f.dir.y, f.dir.x); f.s.scale.set(420, 7, 1); f.k = 0; f.s.visible = true;
  }

  // --- planètes ---
  const sph = new THREE.SphereGeometry(1, mobile ? 128 : 192, mobile ? 80 : 128), pick = [];
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const atmo = (col, k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(col) }, L: { value: new THREE.Vector3(0, 0, 1) }, k: { value: k }, C: { value: new THREE.Vector3() }, R: { value: 1 }, near: { value: 0 } },
    vertexShader: `varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }`,
    fragmentShader: `uniform vec3 c,L,C; uniform float k,R,near; varying vec3 w; void main(){ vec3 d=normalize(w-cameraPosition), o=C-cameraPosition; float b=dot(o,d); vec3 q=cameraPosition+d*b; float h=(length(q-C)-R)/R; if(b<0.) discard; h=max(h,0.); vec3 nn=normalize(q-C); float l=.12+.88*smoothstep(-.35,.6,dot(nn,L)); float th=mix(.0075,.0085,near); float a=exp(-h/th)*1.05+exp(-h/(th*3.4))*mix(.22,.34,near); a*=smoothstep(.084,.05,h); vec3 cc=mix(c,vec3(.86,.93,1.),exp(-h/(th*.55))*.75); gl_FragColor=vec4(cc*a*l*k,1.); }` });

  PLANETS.forEach(p => {
    const g = new THREE.Group(), body = new THREE.Group(); scene.add(g); g.add(body); p.group = g; p.bodyG = body; p.phase = Math.random() * 6;
    if (p.body === 'astre') {
      // Un monde de basalte et d'or en fusion : plaques sombres, mers de lave, failles lumineuses, fine atmosphère violette.
      // Le relief est calculé une seule fois au chargement (deux cubes d'images) ; seule la lave est animée à chaque image.
      const cube = (n, body, type) => {
        const rt = new THREE.WebGLCubeRenderTarget(n, { type, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
        const face = { value: 0 }, qm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { face }, vertexShader: `varying vec2 u; void main(){ u=position.xy; gl_Position=vec4(position.xy,0.,1.); }`,
          fragmentShader: `uniform float face; varying vec2 u; ${NOISE}
            float hgt(vec3 q){ return fbm(q)*.60+fbm(q*3.1+5.)*.25+fbm(q*9.3+2.)*.10+fbm(q*31.+8.)*.05; }
            void main(){ vec3 d=face<.5?vec3(1.,-u.y,-u.x):face<1.5?vec3(-1.,-u.y,u.x):face<2.5?vec3(u.x,1.,u.y):face<3.5?vec3(u.x,-1.,-u.y):face<4.5?vec3(u.x,-u.y,1.):vec3(-u.x,-u.y,-1.);
              vec3 q=normalize(d)*1.75, wp=vec3(fbm(q+1.7),fbm(q+9.2),fbm(q-4.1))-.5, Q=q+wp*1.5; ${body} }` });
        const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), qm), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
        for (let i = 0; i < 6; i++) { face.value = i; renderer.setRenderTarget(rt, i); renderer.render(qs, qc); } renderer.setRenderTarget(null); qm.dispose(); quad.geometry.dispose(); return rt.texture;
      };
      const relief = cube(mobile ? 512 : 1024, `float h=hgt(Q), e=.005; gl_FragColor=vec4(h,(hgt(Q+vec3(e,0.,0.))-h)*12.+.5,(hgt(Q+vec3(0.,e,0.))-h)*12.+.5,fbm(Q*19.+4.));`, THREE.UnsignedByteType);
      const pli = cube(mobile ? 256 : 512, `gl_FragColor=vec4(wp,min(abs(fbm(Q*1.35+3.)*2.-1.),abs(fbm(Q*3.4+11.)*2.-1.)*2.4+.012));`, THREE.HalfFloatType);
      const m = new THREE.ShaderMaterial({ uniforms: { t: time, A: { value: relief }, W: { value: pli } }, vertexShader: `varying vec3 p,n,v; void main(){ p=position; n=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); v=normalize(cameraPosition-w.xyz); gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `uniform float t; uniform samplerCube A,W; varying vec3 p,n,v; ${NOISE}
          float f3o(vec3 p){ return n3(p)*.54+n3(p*2.03+1.7)*.29+n3(p*4.12+5.1)*.17; }
          void main(){ vec3 o=normalize(p); vec4 a=textureCube(A,o), w=textureCube(W,o); vec3 Q=o*1.75+w.xyz*1.5; float h=a.r; vec3 N=normalize(n), V=normalize(v), T=normalize(vec3(-N.z,0.,N.x)+1e-5), B=cross(N,T);
            vec3 M=normalize(N-(T*(a.g-.5)+B*(a.b-.5))*1.42), L=normalize(vec3(-.45,.55,.75)); float d=max(dot(M,L),0.), mu=clamp(dot(N,V),0.,1.);
            float f=w.a; float sea=smoothstep(.485,.445,h), fis=smoothstep(.055,.0,f)*smoothstep(.62,.46,h), glow=smoothstep(.56,.445,h)*.55+smoothstep(.20,.0,f)*.30*smoothstep(.62,.46,h);
            float gr=a.a*.8+n3(Q*90.)*.2; vec3 rock=mix(vec3(.020,.014,.024),vec3(.150,.100,.112),smoothstep(.44,.74,h))*(.55+.95*gr); vec3 c=rock*(.30+1.75*d); float lv=clamp(max(sea,fis),0.,1.);
            if(glow+lv>.003){ float fl=f3o(Q*2.3-vec3(t*.012,0.,t*.009)), f2=f3o(Q*7.+vec3(0.,t*.03,0.)), f3=f3o(Q*26.-vec3(t*.03,0.,0.)); c+=vec3(.9,.20,.02)*glow*(.5+.5*f2); f2=f2*.72+f3*.28;
              float hot=smoothstep(.30,.74,fl*.55+f2*.45), cr=smoothstep(.42,.66,f2)*smoothstep(.62,.36,fl); vec3 lava=mix(vec3(.95,.20,.02),vec3(1.42,.76,.20),hot); lava=mix(lava,vec3(.20,.030,.012),cr*.85); lava=mix(lava,vec3(.24,.036,.012),smoothstep(.46,.78,f3)*.75); c=mix(c,lava,lv); }
            c*=.62+.5*pow(mu,.6); c+=mix(vec3(1.,.50,.16),vec3(.58,.34,1.05),smoothstep(.55,.12,mu))*pow(1.-mu,3.4)*.62; gl_FragColor=vec4(c,1.); }` });
      const s = new THREE.Mesh(sph, m); body.add(s); p.mesh = s;
      const cm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, tN: { value: noise } }, vertexShader: `varying vec2 q; void main(){ q=position.xy; vec4 c=modelMatrix*vec4(0.,0.,0.,1.); float s=length(modelMatrix[0].xyz); vec4 mv=viewMatrix*c; mv.xy+=position.xy*s; gl_Position=projectionMatrix*mv; }`,
        fragmentShader: `uniform float t; uniform sampler2D tN; varying vec2 q; void main(){ float r=length(q); if(r>3.4) discard; float a=atan(q.y,q.x)/6.28318; 
          float n=texture2D(tN,vec2(a*2.,r*.10-t*.008)).r*.6+texture2D(tN,vec2(a*5.,r*.22-t*.014)).g*.4;
          float o=max(r-.96,0.); float g=exp(-o*9.)*.62+exp(-o*2.4)*.13*(.2+1.9*n*n); g*=smoothstep(3.4,1.6,r)*smoothstep(.9,1.02,r);
          vec3 c=mix(vec3(1.,.48,.16),vec3(.62,.42,1.),exp(-o*4.)); gl_FragColor=vec4(c*g*(.6+.8*n),1.); }` });
      const co = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), cm); co.frustumCulled = false; co.renderOrder = 1; g.add(co); p.corona = co;
      // anneau d'or : des milliers d'éclats en orbite autour de l'astre
      const nR = mobile ? 2600 : 6500, rp = new Float32Array(nR * 3), ra = new Float32Array(nR); for (let i = 0; i < nR; i++) { const b = Math.random() < .72 ? 1.42 + Math.pow(Math.random(), 1.6) * .20 : 1.70 + Math.random() * .10, an = Math.random() * 6.2832; rp.set([Math.cos(an) * b, (Math.random() - .5) * .012, Math.sin(an) * b], i * 3); ra[i] = Math.random(); }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('a', new THREE.BufferAttribute(ra, 1));
      const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time }, vertexShader: `attribute float a; uniform float t; varying float k; void main(){ float r=length(position.xz), w=t*.09/pow(r,1.5); vec3 q=position; q.xz=mat2(cos(w),sin(w),-sin(w),cos(w))*q.xz; vec4 mv=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*mv; k=.35+.65*pow(.5+.5*sin(t*(.6+a*1.6)+a*90.),3.); gl_PointSize=clamp((.010+.020*a*a*a)*length(modelMatrix[0].xyz)*projectionMatrix[1][1]*520./-mv.z,1.1,9.); }`, fragmentShader: `varying float k; void main(){ float d=max(0.,1.-length(gl_PointCoord-.5)*2.); gl_FragColor=vec4(vec3(1.,.70,.32)*d*d*k*1.25,1.); }` });
      const ring = new THREE.Points(rg, rm); ring.rotation.set(.42, 0, -.30); ring.frustumCulled = false; g.add(ring); p.halo = ring;
    } else {
      const L = LOOK[p.body], u = {
        map: { value: tex(`assets/planets/${p.body}_color.webp`) }, bump: { value: dataTex(`assets/planets/${p.body}_bump.webp`) }, cl: { value: dataTex(`assets/planets/${p.body}_clouds.webp`) }, em: { value: L.emit ? dataTex(`assets/planets/${p.body}_emit.webp`) : blank },
        emC: { value: new THREE.Vector3(...(L.emit || [0, 0, 0])).multiplyScalar(L.emitK || 0) }, atm: { value: new THREE.Color(L.atm) }, L: { value: new THREE.Vector3(0, 0, 1) }, t: time, near: { value: 0 }, sea: { value: L.sea || 0 }, sp: { value: L.spec }, tN: { value: noise }, hov: { value: 0 }, orb: { value: blank }, orc: { value: blank }, hasO: { value: 0 } };
      const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: `varying vec3 p,n,v,tg; varying vec2 vUv; void main(){ p=position; vUv=uv; n=normalize(mat3(modelMatrix)*normal); tg=normalize(mat3(modelMatrix)*vec3(-position.z,0.,position.x)+1e-5); vec4 w=modelMatrix*vec4(position,1.); v=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `uniform sampler2D map,bump,cl,em,tN,orb,orc; uniform vec3 emC,atm,L; uniform float t,near,sea,sp,hov,hasO; varying vec3 p,n,v,tg; varying vec2 vUv;
          void main(){
            vec3 N=normalize(n),V=normalize(v),T=normalize(tg-N*dot(tg,N)),B=cross(N,T); vec2 e=vec2(1./2048.,1./1024.); float cs=max(.15,sqrt(1.-p.y*p.y));
            float h0=texture2D(bump,vUv).r, hx=texture2D(bump,vUv+vec2(e.x,0.)).r, hy=texture2D(bump,vUv+vec2(0.,e.y)).r;
            vec3 col=texture2D(map,vUv).rgb; float water=sea*smoothstep(.02,.12,col.b-col.r)*(1.-smoothstep(.55,.8,col.r));
            vec2 dn=vec2(hx-h0,hy-h0)*vec2(1./cs,1.)*9.*(1.-water); vec3 M=normalize(N-T*dn.x-B*dn.y);
            float cu=t*.0009*(1.-near); float c0=texture2D(cl,vUv+vec2(cu,0.)).r, cS=texture2D(cl,vUv+vec2(cu+.004*dot(L,T),.006*dot(L,B))).r;
            float g=dot(N,L), d=clamp(dot(M,L),0.,1.), wrap=smoothstep(-.35,.55,g); float li=.05*wrap+1.34*d*smoothstep(-.05,.35,g);
            vec3 c=col*li*(1.-.5*cS*(1.-c0));
            vec3 H=normalize(L+V); float spk=pow(max(dot(M,H),0.),mix(18.,90.,water))*step(0.,g)*.3; c+=vec3(1.,.95,.85)*sp*(water*.5+.05)*spk;
            c+=emC*texture2D(em,vUv).r*(1.-c0*.8)*mix(1.,.55,d);
            c=mix(c,vec3(1.,.99,.98)*(.02+.92*smoothstep(-.15,.95,g)),c0*.93);
            if(near*hasO>.01){ // vue rapprochée : image satellite à haute définition, éclairée par un soleil rasant
              vec3 q=normalize(p); float al=atan(q.y,q.x), be=asin(clamp(-q.z,-1.,1.)); vec2 w=vec2(be/1.745329+.5,(al+.174533)/1.291544);
              float in0=smoothstep(0.,.05,w.x)*smoothstep(1.,.95,w.x)*smoothstep(0.,.05,w.y)*smoothstep(1.,.95,w.y);
              if(in0>.001){ vec3 o=texture2D(orb,w).rgb; float a0=texture2D(orc,w).r; vec2 cd=vec2(.0030,-.0026); float a1=texture2D(orc,w+cd).r, a2=texture2D(orc,w+cd*3.,2.).r; float dt=texture2D(tN,w*vec2(90.,66.)).r*.5+texture2D(tN,w*vec2(260.,190.)).g*.5; a0=clamp(a0+(dt-.5)*.5*a0*(1.-a0)*2.,0.,1.);
                vec3 gc=o*o*(3.-2.*o); gc=mix(o,gc,.35); gc*=1.+(dt-.5)*.22; float lg=.30+.95*smoothstep(-.05,.75,g); vec3 k=gc*lg; float wa=sea*smoothstep(.03,.16,o.b-o.r); vec3 R=reflect(-V,normalize(N+vec3(dt-.5)*.05)); k+=vec3(1.,.93,.82)*wa*sp*.42*pow(max(dot(R,normalize(L+vec3(0.,.0,-.55))),0.),22.);
                float cl2=clamp(.80+(a0-a1)*.9+(a0-a2)*.45,.42,1.08); k=mix(k,vec3(1.,.985,.965)*cl2*(.22+.90*smoothstep(-.05,.75,g)),a0*.96); c=mix(c,k,near*in0); } }
            float f=1.-max(dot(N,V),0.); vec3 hz=mix(atm,vec3(.80,.88,1.),.35); c=mix(c,hz*(.04+.85*wrap),pow(f,mix(5.5,6.5,near))*mix(.5,.85,near)); c=mix(c,hz*(.05+.7*wrap),near*.30*smoothstep(.55,1.,f)); c+=atm*hov*(.05+pow(f,2.)*.5);
            gl_FragColor=vec4(c,1.); }` });
      const s = new THREE.Mesh(sph, m); body.add(s); body.rotation.z = L.tilt; s.rotation.y = Math.PI / 2 - 2 * Math.PI * { aurum: .46, lexis: .5, cristalia: .55, arche: .36, corallia: .64, echos: .66 }[p.body]; /* face la plus belle au départ */ body.rotation.x = .18; p.mesh = s; p.u = u;
      const a = new THREE.Mesh(sph, atmo(L.atm, .95)); a.scale.setScalar(1.085); g.add(a); p.atm = a;
      extras(p, body, g);
    }
    const hit = new THREE.Mesh(new THREE.SphereGeometry(1.32, 16, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.p = p; g.add(hit); pick.push(hit);
  });

  function moon(g, r, d, sp, col, tilt) {
    const piv = new THREE.Group(); piv.rotation.set(tilt, 0, tilt * .7); g.add(piv);
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), new THREE.ShaderMaterial({ uniforms: { b: { value: dataTex('assets/planets/echos_bump.webp') }, c: { value: new THREE.Color(col) }, L: { value: new THREE.Vector3(0, .3, 1).normalize() } }, vertexShader: `varying vec3 n; varying vec2 vUv; void main(){ vUv=uv; n=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform sampler2D b; uniform vec3 c,L; varying vec3 n; varying vec2 vUv; void main(){ float h=texture2D(b,vUv).r,hx=texture2D(b,vUv+vec2(.004,0.)).r; float d=smoothstep(-.3,1.,dot(normalize(n),L))+(h-hx)*3.; gl_FragColor=vec4(c*(.45+.75*h)*(.12+d),1.); }` }));
    m.position.x = d; piv.add(m); (g.userData.spin ||= []).push([piv, sp]); piv.rotation.y = Math.random() * 6;
  }
  function extras(p, body, g) {
    if (p.body === 'lexis') {
      const geo = new THREE.RingGeometry(1.35, 2.35, 200, 1), t2 = tex('assets/planets/lexis_ring.png');
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: t2 }, L: p.u.L, c: { value: new THREE.Vector3() }, R: { value: 1 } }, vertexShader: `varying vec2 q; varying vec3 w; void main(){ q=position.xy; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
        fragmentShader: `uniform sampler2D map; uniform vec3 L,c; uniform float R; varying vec2 q; varying vec3 w; void main(){ float r=(length(q)-1.35)/1.; vec4 k=texture2D(map,vec2(r,.5)); vec3 d=c-w; float b=dot(d,L); float sh=b>0.?smoothstep(R*.96,R*1.05,length(d-L*b)):1.; gl_FragColor=vec4(k.rgb*(.14+.95*sh),k.a*smoothstep(0.,.03,r)*smoothstep(1.,.97,r)); }` });
      const r = new THREE.Mesh(geo, m); r.rotation.x = Math.PI / 2 - .02; body.add(r); p.ring = m; body.rotation.set(.34, 0, .3);
    }
    if (p.body === 'arche') { moon(g, .15, 1.75, .12, 0xd9d2c6, .35); }
    if (p.body === 'corallia') { moon(g, .11, 1.6, -.15, 0xffc9b8, -.4); moon(g, .07, 2, .1, 0xcfd6ff, .2); }
    if (p.body === 'cristalia') { // éclats de cristal en orbite
      const n = 90, im = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.ShaderMaterial({ vertexShader: `varying vec3 n; void main(){ mat4 m=modelMatrix*instanceMatrix; n=normalize(mat3(m)*normal); gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.); }`, fragmentShader: `varying vec3 n; void main(){ float d=max(dot(normalize(n),normalize(vec3(-.3,.6,.75))),0.); gl_FragColor=vec4(vec3(.12,.5,.55)*(.35+d)+vec3(.8,1.3,1.3)*pow(d,14.),1.); }` }), n), o = new THREE.Object3D();
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 1.45 + Math.random() * .42; o.position.set(Math.cos(a) * r, (Math.random() - .5) * .07, Math.sin(a) * r); o.rotation.set(Math.random() * 6, Math.random() * 6, 0); const s = .008 + Math.pow(Math.random(), 4) * .05; o.scale.set(s, s * 1.9, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
      const pv = new THREE.Group(); pv.rotation.set(.38, 0, -.22); pv.add(im); g.add(pv); (g.userData.spin ||= []).push([im, .07]);
    }
    if (p.body === 'aurum' || p.body === 'echos') { // trafic orbital / satellites : petits points lumineux
      const n = p.body === 'aurum' ? 120 : 26, pos = [], a2 = []; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 1.13 + (i % 3) * .06, inc = [0, .5, -.7][i % 3]; const v = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r).applyAxisAngle(new THREE.Vector3(1, 0, 0), inc); pos.push(v.x, v.y, v.z); a2.push(Math.random() * 6.28); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('a', new THREE.Float32BufferAttribute(a2, 1));
      const pts = new THREE.Points(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: time, pr: sky.userData.stars.uniforms.pr, c: { value: new THREE.Color(p.body === 'aurum' ? 0xffd79a : 0xbfe4ff) } }, vertexShader: `attribute float a; uniform float t,pr; varying float b; void main(){ b=.55+.45*step(.0,sin(t*2.+a*5.)); vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=pr*clamp(90./-mv.z,1.3,5.); }`, fragmentShader: `uniform vec3 c; varying float b; void main(){ float d=1.-length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(c*max(d,0.)*b*1.7,1.); }` }));
      g.add(pts); (g.userData.spin ||= []).push([pts, .09]);
    }
  }

  // --- vue fixe + zoom ---
  const D = 50 / Math.tan(22.5 * Math.PI / 180), view = { z: 1, x: 0, y: 0, tz: 1, tx: 0, ty: 0 };
  let half = { w: 50, h: 50 }, port = false;
  const api = {
    scene, camera, pick, view, D, time, shootStar,
    resize(w, h, pr) {
      camera.aspect = w / h; camera.updateProjectionMatrix(); half = { h: 50, w: 50 * w / h }; port = w / h < .8;
      const squeeze = port ? 1 : Math.min(1, (w / h) / 1.5);
      PLANETS.forEach(p => {
        const a = LAY[p.body][port ? 'm' : 'd'], k = (D - a[2]) / D, hw = port ? Math.max(half.w, 20) : Math.min(half.w, 98);
        p.home = new THREE.Vector3(a[0] * hw * k, a[1] * half.h * k, a[2]); p.r = a[3] * k * (port ? Math.min(1.25, half.w / 23) : squeeze); p.group.scale.setScalar(p.r);
        if (p.u) { const L = new THREE.Vector3(-p.home.x * .9 - (p.home.x > 0 ? 12 : -12), -p.home.y * .7 + 22, D * .5).normalize(); p.u.L.value.copy(L); p.atm.material.uniforms.L.value.copy(L); }
      });
      gal.rotation.y = ((port ? .27 : .47) - .5) * AZ; gal.rotation.x = port ? .02 : .03; sky.userData.stars.uniforms.pr.value = pr;
    },
    zoomAt(f, nx, ny) { // zoom vers le doigt ou la souris ; on ne peut pas se promener
      const z0 = view.tz, z1 = Math.max(1, Math.min(3, z0 * f)), k0 = 1 / z0, k1 = 1 / z1; view.tz = z1;
      view.tx += nx * half.w * (k0 - k1); view.ty += ny * half.h * (k0 - k1);
      const lx = half.w * (1 - k1), ly = half.h * (1 - k1); view.tx = Math.max(-lx, Math.min(lx, view.tx)); view.ty = Math.max(-ly, Math.min(ly, view.ty));
    },
    homePos(t, out = new THREE.Vector3()) { return out.set(view.x + Math.sin(t * .11) * 1.5 / view.z, view.y + Math.sin(t * .083 + 1) * .9 / view.z, D / view.z); },
    step(dt, t) {
      time.value = t; const e = 1 - Math.exp(-dt * 5); view.z += (view.tz - view.z) * e; view.x += (view.tx - view.x) * e; view.y += (view.ty - view.y) * e;
      PLANETS.forEach((p, i) => {
        p.group.position.set(p.home.x + Math.sin(t * .16 + p.phase) * .5, p.home.y + Math.sin(t * .21 + p.phase * 2) * .75, p.home.z);
        if (!p.lock) p.mesh.rotateY(dt * (p.body === 'astre' ? .015 : .022 + i * .002));
        if (p.atm) { const U = p.atm.material.uniforms; U.C.value.copy(p.group.position); U.R.value = p.r; U.near.value = p.u.near.value; }
        (p.group.userData.spin || []).forEach(s => { s[0].rotation.y += dt * s[1]; });
        if (p.u) p.u.hov.value += ((p.hover ? 1 : 0) - p.u.hov.value) * Math.min(1, dt * 7);
        if (p.ring) { p.ring.uniforms.c.value.copy(p.group.position); p.ring.uniforms.R.value = p.r; }
      });
      shoot.forEach(f => { if (f.k < 1) { f.k = Math.min(1, f.k + dt / 1.1); f.m.uniforms.k.value = f.k; f.s.position.copy(f.from).addScaledVector(f.dir, f.k * 1100); f.s.visible = f.k < 1; } });
      sky.position.copy(camera.position);
    },
  };
  return api;
}
