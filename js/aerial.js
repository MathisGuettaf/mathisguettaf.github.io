// La descente : au-dessus des nuages, puis à travers (le survol se fait ensuite dans le vrai décor 3D)
import * as THREE from 'three';
import { DECOR } from './decors.js';

const S = a => new THREE.Color().setRGB(a[0], a[1], a[2], THREE.SRGBColorSpace);
export const TAN = 1.19, HT = 2 * TAN * 690 / 1600; // demi-largeur et hauteur (en tangentes) des photos de paysage

// relief, couleurs et objets de chaque monde
const W = {
  profil:      { h: `ridge(p*.0021)*150.*side+tx(p*.012).r*10.-14.`, water: -900, col: `mix(vec3(.05,.04,.045),vec3(.22,.17,.15),smoothstep(.2,.9,nn))`, lava: 1, prop: 'rock', n: 420, cloud: [.42, .33, .33], sun: [1, .62, .35], amb: [.20, .20, .30] },
  experiences: { h: `(tx(p*.004).r-.5)*3.-smoothstep(46.,30.,abs(p.x+sin(p.y*.004)*70.))*9.`, water: -5, col: `mix(vec3(.30,.27,.25),vec3(.17,.20,.14),smoothstep(.45,.6,nn))`, prop: 'tower', n: 1500, cloud: [1, .86, .76], sun: [1, .74, .5], amb: [.42, .46, .58] },
  formation:   { h: `terr(tl(p*.0022,2.).r*.8+tl(p*.007,1.).g*.2)*230.*side`, water: -900, col: `mix(vec3(.30,.22,.17),vec3(.52,.45,.38),fract(y*.045+nn*.5))`, prop: 'stack', n: 520, cloud: [.95, .9, 1], sun: [1, .93, .86], amb: [.45, .41, .56] },
  competences: { h: `(tl(p*.0021,2.5).r-.47)*150.*(.35+side)+ridge(p*.002)*70.*side`, water: 0, col: `mix(vec3(.05,.07,.09),vec3(.13,.17,.19),nn)`, prop: 'crystal', n: 900, cloud: [.93, .95, 1], sun: [.95, .95, 1], amb: [.40, .52, .66] },
  associatif:  { h: `(tl(p*.0009,4.).r-.40)*300.*(.12+side)+tl(p*.004,3.5).g*10.+4.`, water: 0, col: `mix(mix(vec3(.15,.19,.055),vec3(.33,.30,.12),smoothstep(.2,.8,tl(p*.0026,3.).g))*(.72+.56*nn),vec3(.045,.075,.022),smoothstep(.40,.66,tx(p*.0045).b)*.85)`, prop: 'tree', n: 14000, cloud: [1, .93, .86], sun: [1, .82, .58], amb: [.38, .48, .55] },
  passions:    { h: `(tl(p*.0017,2.5).r-.56)*230.+(tl(p*.01,1.).g-.5)*12.`, water: 0, sea: 1, col: `mix(vec3(.80,.62,.48),mix(vec3(.11,.22,.07),vec3(.40,.28,.20),smoothstep(30.,60.,y)),smoothstep(3.,9.,y+nn*4.))`, prop: 'tree', n: 4200, cloud: [1, .80, .74], sun: [1, .66, .46], amb: [.55, .42, .50] },
  contact:     { h: `ridge(p*.0017)*250.*side+(tx(p*.006).r-.5)*7.`, water: -900, col: `mix(vec3(.30,.42,.60),vec3(.70,.80,.95),smoothstep(.3,.7,nn))*mix(.35,1.,smoothstep(.95,.7,1.-nrm.y+.25))`, prop: 'dome', n: 110, cloud: [.22, .30, .44], sun: [.42, .58, .85], amb: [.13, .19, .33] },
};
const GL = `
  uniform sampler2D tN; vec3 tx(vec2 p){ return texture2D(tN,p).rgb; } vec3 tl(vec2 p,float l){ return textureLod(tN,p,l).rgb; }
  float ridge(vec2 p){ float a=1.-abs(tl(p,2.).r*2.-1.), b=1.-abs(tl(p*2.7,1.).g*2.-1.); return pow(a,2.2)*.7+a*b*.45; }
  float terr(float h){ float k=h*7.; return (floor(k)+smoothstep(.62,.95,fract(k)))/7.; }`;

// photos aériennes : ligne d'horizon, proportions, écart entre les parois (rues ou canyons), éclat
export function makeAerial({ noise, cloudTex, mobile }) {
  const cache = {}, camera = new THREE.PerspectiveCamera(50, 1, 1, 6000);
  function build(p) {
    if (cache[p.id]) return cache[p.id];
    const w = W[p.id], d = DECOR[p.id], hor = S(d.hor), top = S(d.top), scene = new THREE.Scene();
    const night = p.id === 'contact' || p.id === 'profil';
    const u = { tN: { value: noise }, t: { value: 0 }, cam: { value: new THREE.Vector3() }, hor: { value: hor }, top: { value: top }, sun: { value: new THREE.Vector3(...w.sun) }, amb: { value: new THREE.Vector3(...w.amb) }, cC: { value: new THREE.Vector3(...w.cloud) }, off: { value: new THREE.Vector2() } };
    const fog = `vec3 fogit(vec3 c,vec3 w){ float d=length(w-cam); float f=1.-exp(-pow(d*.00072,1.7)); return mix(c,mix(hor*1.04,mix(hor,top,.45),smoothstep(60.,600.,cam.y)),f); }`;
    // ciel : dégradé + le vrai ciel du paysage d'arrivée
    const dome = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u, vertexShader: `varying vec3 q; void main(){ q=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `uniform vec3 hor,top,cam; uniform sampler2D tN; varying vec3 q; float hs(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5); } void main(){ float h=q.y+.02; vec3 c=mix(hor,top,smoothstep(-.02,.26,h)); c=mix(c,top*vec3(.42,.5,.72),smoothstep(380.,900.,cam.y)*smoothstep(.02,.5,h)*.8); ${night ? 'vec2 sp=q.xy/max(.2,-q.z)*170.; vec2 id=floor(sp); float r0=hs(id); c+=vec3(.8,.9,1.)*step(.93,r0)*smoothstep(.45,.0,length(fract(sp)-.5))*(.3+1.6*fract(r0*77.))*smoothstep(.02,.2,h);' : ''} gl_FragColor=vec4(c,1.); }` })); dome.renderOrder = -5; dome.frustumCulled = false; scene.add(dome);
    const hf = `float H(vec2 p){ float side=smoothstep(35.,330.,abs(p.x)); return ${w.h}; }`;
    { // terrain
    const seg = mobile ? 150 : 230, SZ = 3200, geo = new THREE.PlaneGeometry(SZ, SZ, seg, seg); geo.rotateX(-Math.PI / 2);
    { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) / SZ * 2, z = a.getZ(i) / SZ * 2; a.setX(i, Math.sign(x) * Math.pow(Math.abs(x), 1.5) * SZ / 2); a.setZ(i, (Math.pow((1 - z) / 2, 1.5)) * -SZ + 160); } }
    const terr = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `${GL} uniform vec2 off; varying vec3 w; ${hf} void main(){ vec3 q=position; q.z+=off.y; q.y=max(H(q.xz),${w.water.toFixed(1)}); w=q; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: `${GL} uniform vec3 hor,top,cam,sun,amb; uniform float t; varying vec3 w; ${hf} ${fog}
        void main(){ vec2 p=w.xz; float y=H(p), e=2.2+length(w-cam)*.004; float yx=H(p+vec2(e,0.)), yz=H(p+vec2(0.,e)); vec3 nrm=normalize(vec3(y-yx,e,y-yz));
          vec3 g3=tx(p*.021); float nn=g3.r*.55+tx(p*.09).g*.45; nrm=normalize(nrm+vec3(g3.g-.5,0.,g3.b-.5)*.10);
          vec3 L=normalize(vec3(-.45,.42,-.55)); vec3 c=${w.col}; float df=max(dot(nrm,L),0.); c*=amb*(.6+.6*nrm.y)+sun*df*1.7;
          ${w.lava ? `float lv=smoothstep(.10,.0,abs(tx(p*.0033).b-.5))*smoothstep(30.,4.,y); float cr=smoothstep(.055,.0,abs(tx(p*.013).g-.5)); c+=vec3(2.6,.72,.10)*max(lv*(.5+tx(p*.02+t*.02).r),cr*.45*smoothstep(26.,4.,y));` : ''}
          if(y<${w.water.toFixed(1)}){ vec3 v=normalize(cam-w); vec3 n2=normalize(vec3(tx(p*.02+t*.012).r-.5,7.,tx(p*.023-t*.01).g-.5)); float f=pow(1.-max(dot(n2,v),0.),3.); float dp=clamp((${w.water.toFixed(1)}-y)/${w.sea ? '46.' : '30.'},0.,1.);
            vec3 deep=${w.sea ? `mix(vec3(.10,.50,.50),vec3(.012,.14,.26),smoothstep(0.,.6,dp))` : `mix(vec3(.05,.16,.18),vec3(.015,.06,.09),dp)`}; c=mix(deep*(amb+sun*.5),mix(hor,top,.35),.08+.75*f); vec3 hv=normalize(v+normalize(vec3(-.2,.22,-.95))); c+=sun*pow(max(dot(n2,hv),0.),160.)*.5; ${w.sea ? `c=mix(c,vec3(.95),smoothstep(.05,.0,dp)*smoothstep(.35,.6,nn)*.7);` : ''} }
          gl_FragColor=vec4(fogit(c,w),1.); }` })); terr.frustumCulled = false; scene.add(terr);
    }

    // objets au sol (tours, cristaux, arbres, falaises de livres, coupoles)
    {
      const kind = w.prop, n = Math.round(w.n * (mobile ? .45 : 1)); let g = { tower: () => new THREE.BoxGeometry(1, 1, 1, 1, 1, 1).translate(0, .5, 0), stack: () => new THREE.CylinderGeometry(.42, .5, 1, 9, 1).translate(0, .5, 0), crystal: () => { const c = new THREE.CylinderGeometry(.34, .42, .72, 6, 1).translate(0, .36, 0), k = new THREE.ConeGeometry(.34, .28, 6, 1).translate(0, .86, 0); return merge(c.toNonIndexed(), k.toNonIndexed()); }, tree: () => new THREE.IcosahedronGeometry(.5, 1).translate(0, .42, 0), rock: () => new THREE.ConeGeometry(.5, 1, 7, 3).translate(0, .5, 0), dome: () => new THREE.SphereGeometry(.5, 14, 7, 0, 6.3, 0, 1.57) }[kind]();
      const ig = new THREE.InstancedBufferGeometry(); ig.index = g.index; ig.setAttribute('position', g.attributes.position); ig.setAttribute('normal', g.attributes.normal);
      const a = new Float32Array(n * 4), b = new Float32Array(n * 4), R = Math.random;
      for (let i = 0; i < n; i++) {
        let x = (R() * 2 - 1); x = Math.sign(x) * Math.pow(Math.abs(x), 1.35) * 1000; let s, h, tl = 0;
        if (kind === 'tower') { x = Math.sign(x || 1) * (62 + Math.abs(x) * .95); x = Math.round(x / 34) * 34 + (R() - .5) * 6; s = 16 + R() * 13; h = 25 + Math.pow(R(), 3) * 190 + 40 * Math.exp(-Math.abs(x) / 260); }
        else if (kind === 'stack') { x = Math.sign(x || 1) * (95 + Math.abs(x)); s = 26 + R() * 50; h = 60 + R() * 150; }
        else if (kind === 'crystal') { x = Math.sign(x || 1) * (48 + Math.abs(x)); s = 7 + R() * 20; h = s * (1.8 + R() * 2.6); tl = (R() - .5) * .9; }
        else if (kind === 'tree') { x = Math.sign(x || 1) * (22 + Math.abs(x)); s = 4 + Math.pow(R(), 2) * 6; h = s * (1 + R() * .5); }
        else if (kind === 'rock') { x = Math.sign(x || 1) * (70 + Math.abs(x)); s = 16 + R() * 40; h = s * (1 + R() * 2.4); tl = (R() - .5) * .25; }
        else { x = Math.sign(x || 1) * (40 + Math.abs(x) * .4); s = 14 + R() * 16; h = s; }
        a.set([x, R() * 2200, s, h], i * 4); b.set([R(), tl, R() * 6.28, R()], i * 4);
      }
      ig.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); ig.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4)); ig.instanceCount = n;
      const col = {
        tower: `vec3 c=mix(vec3(.16,.19,.24),vec3(.34,.25,.18),step(.7,sd.x)); vec2 fu=abs(n0.x)>.5?vec2(q.z*sz.x,q.y*sz.y):vec2(q.x*sz.x,q.y*sz.y); vec2 id=floor(fu/vec2(2.4,3.4)); vec2 fr=fract(fu/vec2(2.4,3.4)); float rn=fract(sin(dot(id+sd.xy*40.,vec2(12.98,78.23)))*43758.5), fd=smoothstep(620.,170.,length(w-cam)), side=step(abs(n0.y),.5); float win=mix(.74,smoothstep(.04,.12,fr.x)*smoothstep(.10,.20,fr.y),fd)*side; vec3 gl=mix(hor,top,.35+.5*q.y)*(.34+.22*mix(.5,rn,fd)+.25*pow(1.-abs(dot(normalize(cam-w),nn2)),3.)); c=c*(amb*1.2+sun*df*1.3); c=mix(c,gl+sun*pow(max(dot(reflect(normalize(w-cam),nn2),L),0.),24.)*.35,.86*win); c+=vec3(1.2,.72,.34)*win*mix(.05,step(.90,rn)*.55,fd);`,
        stack: `float l=y0*.45; float k=fract(sin(floor(l)*91.7+floor(atan(q.z,q.x)*5.)*17.3+sd.x*50.)*4375.); vec3 c=mix(vec3(.34,.17,.12),mix(vec3(.55,.46,.34),vec3(.16,.22,.30),step(.66,k)),step(.33,k)); c*=.55+.45*step(.16,fract(l)); c*=amb+sun*df*1.5;`,
        crystal: `vec3 v=normalize(cam-w); float f=pow(1.-abs(dot(nn2,v)),2.); vec3 c=vec3(.06,.34,.36)*(amb*1.4+sun*df)+vec3(.35,.75,.75)*f*.6+mix(hor,top,.4)*.18; c+=vec3(1.)*pow(max(dot(reflect(-v,nn2),L),0.),30.)*.8; c+=vec3(.05,.45,.45)*q.y*.35;`,
        tree: `vec3 c=mix(vec3(.035,.07,.018),vec3(.13,.15,.04),sd.x); c*=.45+q.y*.9; c*=.75+.5*tx(w.xz*.13+q.y).r; c*=amb*1.2+sun*(df*1.6+.15);`,
        rock: `vec3 c=mix(vec3(.05,.045,.055),vec3(.17,.13,.12),tx(w.xy*.03).r); c*=amb*1.2+sun*df*1.3; c+=vec3(1.3,.36,.06)*pow(1.-q.y,3.)*.45*smoothstep(.45,.6,tx(w.xy*.02).g+.1);`,
        dome: `vec3 c=vec3(.42,.48,.58)*(amb+sun*df); float win=step(.5,fract(atan(q.z,q.x)*3.))*step(q.y,.22); c+=vec3(1.7,1.,.42)*win*1.1;`,
      }[kind];
      const m = new THREE.Mesh(ig, new THREE.ShaderMaterial({ uniforms: u, side: kind === 'dome' ? THREE.DoubleSide : THREE.FrontSide, vertexShader: `${GL} attribute vec4 a,b; uniform vec3 cam; varying vec3 w,n0,n1,q; varying vec4 sd; varying vec2 sz; varying float y0; ${hf}
        void main(){ q=position; n0=normal; sd=b; sz=a.zw; float zz=cam.z+90.-mod(a.y+cam.z,2200.); vec2 c=vec2(a.x,zz); float h=H(c); float wl=${w.water.toFixed(1)}; vec3 o=position*vec3(a.z,a.w,a.z); y0=o.y;
          float cr=cos(b.z),sr=sin(b.z); ${kind === 'tower' ? 'cr=1.;sr=0.;' : ''} o.xz=mat2(cr,sr,-sr,cr)*o.xz; n1=normal/vec3(a.z,a.w,a.z); n1=normalize(n1); n1.xz=mat2(cr,sr,-sr,cr)*n1.xz; float ct=cos(b.y),st=sin(b.y); o.xy=mat2(ct,st,-st,ct)*o.xy; n1.xy=mat2(ct,st,-st,ct)*n1.xy;
          ${kind === 'tree' || kind === 'rock' ? `o*=1.+(tx(position.xz*1.7+b.xy).r-.5)*.55;` : ''}
          w=vec3(c.x,h-1.5,c.y)+o; if(h<wl+${kind === 'tree' ? '6.' : '-30.'}) w.y-=9999.; ${kind === 'tree' ? 'if(tx(c*.0045).b+b.w*.16<.60) w.y-=9999.;' : ''} gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
        fragmentShader: `${GL} uniform vec3 hor,top,cam,sun,amb; uniform float t; varying vec3 w,n0,n1,q; varying vec4 sd; varying vec2 sz; varying float y0; ${fog} void main(){ vec3 nn2=normalize(n1); vec3 L=normalize(vec3(-.45,.42,-.55)); float df=max(dot(nn2,L),0.)*.8+.2*max(nn2.y,0.); ${col} gl_FragColor=vec4(fogit(c,w),1.); }` }));
      m.frustumCulled = false; scene.add(m);
    }
    // nuages : une mer de nuages vue du dessus, et de vrais volumes à traverser
    const CY = 430, lit = `mix(amb*1.25,cC,l)`;
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: `uniform vec3 cam; varying vec3 w; void main(){ w=position+vec3(cam.x,${CY - 26}.,cam.z); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `${GL} uniform vec3 hor,top,cam,amb,cC; uniform float t; varying vec3 w; void main(){ vec2 p=w.xz*.00052; float n=tx(p).r*.55+tx(p*2.9+.2).g*.3+tx(p*8.).b*.2; float n2=tx(p+vec2(-.012,-.012)).r*.55+tx((p+vec2(-.012,-.012))*2.9+.2).g*.3+tx(p*8.+vec2(-.02)).b*.2; float a=smoothstep(.40,.62,n); float l=clamp(.72+(n-n2)*5.,0.,1.1); vec3 c=${lit}; float d=length(w-cam); c=mix(c,mix(hor,top,.3),1.-exp(-d*.00026)); a*=smoothstep(4.,120.,abs(cam.y-w.y)); gl_FragColor=vec4(c,mix(a,1.,smoothstep(1500.,4200.,d)*.9)*.96); }` }));
    deck.renderOrder = 5; deck.frustumCulled = false; scene.add(deck);
    const cn = mobile ? 90 : 170, cg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); cg.index = pl.index; cg.setAttribute('position', pl.attributes.position); cg.setAttribute('uv', pl.attributes.uv);
    const ca = new Float32Array(cn * 4), cb = new Float32Array(cn * 2);
    for (let i = 0; i < cn; i++) { const z = (i + Math.random()) / cn * 2400, s = 130 + Math.random() * 230; ca.set([(Math.random() * 2 - 1) * 1000, CY + (Math.random() - .5) * 120 + (Math.random() < .2 ? 40 : 0), z, s], i * 4); cb.set([Math.floor(Math.random() * 4), Math.random() < .5 ? 1 : -1], i * 2); }
    cg.setAttribute('a', new THREE.InstancedBufferAttribute(ca, 4)); cg.setAttribute('b', new THREE.InstancedBufferAttribute(cb, 2)); cg.instanceCount = cn;
    const cl = new THREE.Mesh(cg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, map: { value: cloudTex }, al2: { value: 1 } }, vertexShader: `attribute vec4 a; attribute vec2 b; uniform vec3 cam; varying vec2 vUv; varying float al; varying vec3 w; void main(){ float z=mod(a.z+cam.z,2400.); vec3 c=vec3(a.x+cam.x,a.y,cam.z+30.-z); vec2 q=position.xy; q.x*=b.y; vec4 mv=viewMatrix*vec4(c,1.); w=c; mv.xy+=q*a.w*vec2(1.25,1.); gl_Position=projectionMatrix*mv; vUv=(uv+vec2(mod(b.x,2.),floor(b.x/2.)))*.5; al=smoothstep(15.,130.,z)*smoothstep(2400.,1700.,z); }`,
      fragmentShader: `uniform sampler2D map; uniform vec3 hor,top,cam,amb,cC; uniform float al2; varying vec2 vUv; varying float al; varying vec3 w; void main(){ vec4 k=texture2D(map,vUv); float l=smoothstep(.42,.98,k.r); vec3 c=${lit}*1.02; c=mix(c,mix(hor,top,.3),1.-exp(-length(w-cam)*.00036)); gl_FragColor=vec4(c,k.a*al*al2*.95); }` }));
    cl.renderOrder = 6; cl.frustumCulled = false; scene.add(cl); cl.userData.sort = { ca, cb, n: cn, last: 1e9 };
    // les nuages sont dessinés du plus loin au plus près
    const order = (camZ) => { const o = cl.userData.sort, key = i => { let z = (o.ca[i * 4 + 2] + camZ) % 2400; return z < 0 ? z + 2400 : z; }, id = [...Array(o.n).keys()].sort((i, j) => key(j) - key(i)); const A = cg.attributes.a.array, B = cg.attributes.b.array, a0 = o.a0 ||= o.ca.slice(), b0 = o.b0 ||= o.cb.slice(); const kk = i => { let z = (a0[i * 4 + 2] + camZ) % 2400; return z < 0 ? z + 2400 : z; }; id.sort((i, j) => kk(j) - kk(i)); id.forEach((s, d2) => { for (let q = 0; q < 4; q++) A[d2 * 4 + q] = a0[s * 4 + q]; B[d2 * 2] = b0[s * 2]; B[d2 * 2 + 1] = b0[s * 2 + 1]; }); cg.attributes.a.needsUpdate = cg.attributes.b.needsUpdate = true; };
    return cache[p.id] = { scene, u, dome, deck, cl, order, tick: 0, mistC: hor.clone().lerp(new THREE.Color(1, 1, 1), night ? .06 : .22) };
  }
  function merge(a, b) { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) { const x = a.attributes[k].array, y = b.attributes[k].array, z = new Float32Array(x.length + y.length); z.set(x); z.set(y, x.length); g.setAttribute(k, new THREE.BufferAttribute(z, 3)); } return g; }
  return {
    camera, build, CLOUD: 430,
    // k : 0 = haute altitude, 1 = juste avant l'atterrissage
    pose(p, y, z, pitch, roll, t) {
      const s = build(p); camera.position.set(0, y, z); camera.rotation.set(pitch, 0, roll, 'YXZ'); s.u.cam.value.copy(camera.position); s.u.off.value.set(0, z); s.u.t.value = t; s.dome.position.copy(camera.position);
      if (s.tick++ % 6 === 0) s.order(z); return s;
    },
  };
}
