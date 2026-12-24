// Le ciel : une vraie photo de ciel par monde. Elle dérive avec le vent, éclaire le décor et colore la brume.
// L'image est plus fine devant le visiteur et près de l'horizon ; ses valeurs sont rangées en échelle logarithmique.
export const SKY = `uniform sampler2D skyT; uniform vec3 skyK; uniform vec2 skyW; uniform float skyD;
  float skShell(float y){ return -700.*y+sqrt(490000.*y*y+2663.61); }
  vec2 skUV(vec3 d){ float k=atan(d.x,-d.z)/3.14159265; return vec2(.5+.5*k*(1.8-.8*abs(k)),sqrt(max(d.y,0.))); }
  vec3 skDec(vec3 e){ return (exp2(e*6.91886)-1.)*.05*skyK; }
  vec3 skAt(vec3 d,float l){ return skDec(textureLod(skyT,skUV(d),l).rgb); }
  vec3 skClouds(vec3 d,sampler2D n){ vec3 p=d*skShell(d.y); p.xz-=skyW*skyD; p.xz+=(textureLod(n,p.xz*.017+skyD*.0003,0.).rg-.5)*min(skyD*.005,.7); return skDec(texture2D(skyT,skUV(normalize(p))).rgb); }`;
// courbe de lumière de l'image finale : douce dans les ombres, progressive dans les blancs, comme l'œil ou un bon appareil photo
export const TON = { expo: .62, a: 2.51, b: .12, c: 2.43, d: .59, e: .14, sat: .86 };
const T = Object.fromEntries(Object.entries(TON).map(([k, v]) => [k, v.toFixed(3)])), LU = 'vec3(.2126,.7152,.0722)';
export const TONE = `vec3 tone(vec3 c,float s){ c=max(c,0.); vec3 q=mix(vec3(dot(c,${LU})),c,${T.sat})*${T.expo}; q=clamp((q*(${T.a}*q+${T.b}))/(q*(${T.c}*q+${T.d})+${T.e}),0.,1.); return max(mix(vec3(dot(q,${LU})),q,s/${T.sat}),0.); }`;
// et son inverse : les affiches gardent leurs couleurs exactes
export const ITM = `vec3 itm(vec3 y){ y=clamp(y,0.,.93); y=mix(vec3(dot(y,${LU})),y,${T.sat}); vec3 a=${T.a}-${T.c}*y, b=${T.b}-${T.d}*y, c=-${T.e}*y; vec3 x=(-b+sqrt(max(b*b-4.*a*c,0.)))/(2.*a)/${T.expo}; float l=dot(x,${LU}); return max(vec3(l)+(x-l)/${T.sat},0.); }`;
