// Image finale : lumière qui déborde (bloom), brume, chaleur d'entrée dans l'atmosphère, grain
import * as THREE from 'three';
import { EffectComposer } from '../lib/postprocessing/EffectComposer.js';
import { RenderPass } from '../lib/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../lib/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../lib/postprocessing/ShaderPass.js';
import { TONE } from './ciel.js';

export function makePost(renderer, noise, mobile) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: mobile ? 2 : 4 });
  const useAO = !mobile; if (useAO) rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const comp = new EffectComposer(renderer, rt);
  // ombres de contact : chaque creux, chaque pied d'objet s'assombrit, comme dans un moteur de jeu
  const aoRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const aoM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tD: { value: null }, iP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, sc: { value: 1 } },
    vertexShader: `varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `precision highp float; uniform highp sampler2D tD; uniform mat4 iP; uniform vec2 px; uniform float sc; varying vec2 u;
      vec3 P(vec2 q){ vec4 p=iP*vec4(q*2.-1.,textureLod(tD,q,0.).x*2.-1.,1.); return p.xyz/p.w; }
      void main(){ float d=texture2D(tD,u).x; if(d>.99999){ gl_FragColor=vec4(1.,9e3,0.,1.); return; } vec3 p=P(u); float z=-p.z; if(z>240.){ gl_FragColor=vec4(1.,z,0.,1.); return; }
        vec3 r=P(u+vec2(px.x,0.))-p, l=p-P(u-vec2(px.x,0.)), t=P(u+vec2(0.,px.y))-p, b=p-P(u-vec2(0.,px.y)); vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(t.z)<abs(b.z)?t:b; vec3 n=normalize(cross(dx,dy));
        float s=0.; vec2 g=mod(gl_FragCoord.xy,4.); float a0=(fract(52.9829189*fract(dot(g,vec2(.06711056,.00583715))))+fract((g.x*4.+g.y)*.0625+.03))*6.2832;
        for(int o=0;o<2;o++){ float R=o==0?mix(.30,2.2,clamp(z/70.,0.,1.)):mix(1.5,9.,clamp(z/90.,0.,1.)); float rs=min(R*sc/z,.16); float R2=R*R, k=0.; for(int i=0;i<7;i++){ float f=(float(i)+.5+.25*fract(a0))/7.; float a=a0+float(i)*2.399+float(o)*1.3; vec2 q=u+vec2(cos(a)*px.x/px.y,sin(a))*rs*f; vec3 v=P(q)-p; float vv=dot(v,v), vn=dot(v,n)-.012*z*.06-.012; float w=max(R2-vv,0.)/R2; k+=w*w*max(vn,0.)/(sqrt(vv)+.02*R); } s+=k/7.*(o==0?1.5:1.35); }
        gl_FragColor=vec4(mix(clamp(1.-s,0.,1.),1.,smoothstep(90.,235.,z)),z,0.,1.); }` });
  const aoS = new THREE.Scene(), aoQ = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), aoM), aoC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); aoQ.frustumCulled = false; aoS.add(aoQ);
  const rp = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .5, .6, .9);
  // un point invalide ne doit jamais se propager à toute l'image par le halo de lumière
  const clean = 'texel=vec4(min(max(texel.rgb,0.),vec3(4e3)),1.); if(!(texel.r+texel.g+texel.b<2e4)) texel=vec4(0.,0.,0.,1.);';
  { const hp = bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace(/(vec4 texel = [^;]+;)/, '$1 ' + clean); if (!hp.fragmentShader.includes(clean)) console.warn('halo non protégé'); }
  const fin = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, tN: { value: noise }, t: { value: 0 }, asp: { value: 1 }, mist: { value: 0 }, mistC: { value: new THREE.Color(1, 1, 1) }, plasma: { value: 0 }, plasmaC: { value: new THREE.Color(1, .30, .055) }, speed: { value: 0 }, fade: { value: 0 }, vig: { value: .35 }, tm: { value: 0 }, tA: { value: null }, ao: { value: 0 }, aoP: { value: new THREE.Vector2() }, grade: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse,tN,tA; uniform float t,asp,mist,plasma,speed,fade,vig,tm,ao; uniform vec2 aoP,grade; uniform vec3 mistC,plasmaC; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } ${TONE}
      void main(){
        vec2 c=vUv-.5; float r=length(c*vec2(asp,1.)/max(asp,1.)*1.35);
        vec2 uv=vUv;
        // chaleur : l'image ondule
        uv+=(texture2D(tN,vUv*1.4+vec2(0.,t*1.3)).rg-.5)*.03*plasma*smoothstep(.1,.7,r);
        vec3 col;
        if(speed>.01){ col=vec3(0.); float j=h(gl_FragCoord.xy)*.12; for(int i=0;i<8;i++){ float k=(float(i)/8.+j)*speed*.16*smoothstep(.05,.7,r); col+=textureLod(tDiffuse,.5+(uv-.5)*(1.-k),0.).rgb; } col/=8.; }
        else col=texture2D(tDiffuse,uv).rgb;
        col=min(max(col,0.),vec3(4e3));
        if(ao>.01){ vec2 q0=vUv/aoP-.5, qf=floor(q0); float zc=texture2D(tA,vUv).g, s=0., w=0.; for(int j=-1;j<3;j++) for(int i=-1;i<3;i++){ vec2 a=textureLod(tA,(qf+vec2(float(i),float(j))+.5)*aoP,0.).rg; float k=max(.0005,1.-abs(a.g-zc)/(.04*zc+.12)); s+=a.r*k; w+=k; } float A=mix(1.,s/w,ao); col*=mix(vec3(A),vec3(1.),smoothstep(1.6,3.2,max(col.r,col.g)))*mix(vec3(.97,.985,1.03),vec3(1.),A); }
        if(tm>.5){ col=tone(col,grade.y); col=mix(col,col*col*(3.-2.*col),grade.x-1.); }
        if(plasma>.001){
          float a=atan(c.y,c.x*asp); vec2 q=vec2(a*.9549,r*.55-t*1.6);
          float n=texture2D(tN,q*vec2(1.,.5)).r*.6+texture2D(tN,q*vec2(3.,1.1)+.3).g*.4;
          float f=smoothstep(.86-plasma*.62,1.2,r+n*.75-.18);
          float core=smoothstep(.78,1.25,r+n*.55)*plasma;
          col*=1.-f*plasma*.55; col+=plasmaC*f*plasma*(.55+n*.9)+vec3(1.,.62,.28)*core*core*.75;
          col=mix(col,plasmaC*.9+vec3(.22,.20,.12)*n,smoothstep(.72,1.,plasma)*.62);
        }
        if(mist>.001){
          float n=texture2D(tN,vUv*vec2(asp,1.)*.35+vec2(t*.02,-t*.03)).r*.62+texture2D(tN,vUv*vec2(asp,1.)*.9-vec2(t*.05,t*.02)).g*.38;
          float m=smoothstep(1.-mist*1.6,1.6-mist*1.6,n*.8+.1); m=mix(m,1.,smoothstep(.8,1.,mist));
          col=mix(col,mistC*(.76+n*.42),m);
        }
        col*=1.-vig*smoothstep(.35,1.05,r);
        col*=1.-fade;
        col=mix(col,1.-.18*exp(-(col-.82)/.18),step(.82,col)); // hautes lumières douces
        col=mix(col*12.92,1.055*pow(max(col,0.),vec3(1./2.4))-.055,step(.0031308,col));
        col+=(h(gl_FragCoord.xy+fract(t)*91.)-.5)*.022;
        gl_FragColor=vec4(col,1.);
      }`
  }));
  comp.addPass(rp); comp.addPass(bloom); comp.addPass(fin);
  const fr = fin.render; let on = false; const out = { comp, rp, bloom, u: fin.uniforms, aoOff: false,
    render(scene, cam, contact) { rp.scene = scene; rp.camera = cam; on = contact && useAO && !out.aoOff; if (on) { aoM.uniforms.iP.value.copy(cam.projectionMatrixInverse); aoM.uniforms.sc.value = cam.projectionMatrix.elements[5] * .5; } comp.render(); },
    size(w, h, pr) { comp.setPixelRatio(pr); comp.setSize(w, h); bloom.setSize(w * pr * .5, h * pr * .5); this.u.asp.value = w / h; const a = Math.max(2, Math.round(w * pr / 2)), b = Math.max(2, Math.round(h * pr / 2)); aoRT.setSize(a, b); aoM.uniforms.px.value.set(1 / a, 1 / b); this.u.aoP.value.set(1 / a, 1 / b); } };
  fin.render = function (r, wb, rb, ...q) { const u = fin.uniforms; u.ao.value = on ? 1 : 0; if (on) { aoM.uniforms.tD.value = rb.depthTexture; const old = r.getRenderTarget(); r.setRenderTarget(aoRT); r.render(aoS, aoC); r.setRenderTarget(old); u.tA.value = aoRT.texture; } fr.call(this, r, wb, rb, ...q); };
  return out;
}
