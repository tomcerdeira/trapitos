import { LAYER, LAYERS } from '../styles'

/** Detail ring: the fine and coarse levels split the pixels of the transition band. */
export const LOD_CUT = /* glsl */ `
void lodCut(vec3 wp){
  float d=distance(wp.xz,uLod.xy);
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float band=uLod.z;
  if(d+n*band<uRing.x || d+n*band>=uRing.y) discard;
}
`
/** What the near and far cities share. */
export const COMMON = /* glsl */ `
const float ART0=${LAYERS.length}.;
struct Surf { vec3 col; float rough; float metal; vec3 n; vec3 emi; float sun; float ao; };
uniform highp sampler2DArray uSurf;
uniform float uNight; uniform float uPower; uniform float uTime; uniform vec3 uSunDir;
uniform vec4 uLod; uniform vec2 uRing;
vec2 gDx; vec2 gDy; float gFw;
float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h32(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec3 lin(vec3 c){ return pow(c/255., vec3(2.2)); }
vec4 tx(float layer, vec2 uv, float k){ return textureGrad(uSurf, vec3(uv*k, layer), gDx*k, gDy*k); }
float aa(float d){ return clamp(d/gFw+.5,0.,1.); }
/** Average coverage of a line of width w repeated every p, without flicker at a distance. */
float lines(float x, float p, float w){ float f=gFw*1.2; float d=abs(fract(x/p+.5)-.5)*p; float k=clamp((w*.5-d)/max(f,1e-4)+.5,0.,1.); return mix(k, w/p, smoothstep(.25,.7,f/p)); }
${LOD_CUT}/** With the eye already adapted to the night, a lamp must not blow out the picture. */
float lampLevel(){ return mix(1.1,.55,smoothstep(.2,.9,uNight)); }
/** Proportion of lit apartments: rises at dusk and drops when the city goes to bed. */
float occupancy(float seed){ return uPower*smoothstep(.08,.55,uNight)*mix(.48,.38,smoothstep(.85,1.,uNight))*(.55+.9*h11(seed*1.9+4.)); }
vec3 lampTone(vec3 h){
  if(h.x<.46) return mix(vec3(1.,.5,.19),vec3(1.,.63,.32),h.y); if(h.x<.74) return vec3(1.,.77,.52); if(h.x<.92) return vec3(.94,.95,.88);
  return vec3(.3,.5,1.)*(.6+.25*sin(uTime*6.3+h.y*50.)*sin(uTime*2.1+h.z*30.)+.15*step(.6,fract(uTime*.7+h.z)));
}
/** Light of window \`id\` (column, floor). Turns on per three-bay apartment; offices, per floor; the staircase, always.
 * When the window gets smaller than a pixel it tends to the apartment average and then the building's, with the same total brightness. */
vec3 windowLight(vec2 id, float seed, bool office, float px){
  float occ=occupancy(seed); vec3 w=h32(id+seed*1.7); vec3 own, group, mean;
  if(office){
    vec3 f=h32(vec2(id.y,seed*2.9)); vec2 part=vec2(floor(id.x/5.),id.y); float on=step(f.x,occ*.75)*step(h12(part+seed),.75); vec3 tone=mix(vec3(.82,.93,1.),vec3(1.,.9,.72),step(.6,f.y))*(.45+.4*f.z);
    float late=step(w.x,occ*.16); own=max(on*tone*(.75+.35*w.y),late*vec3(1.,.8,.5)*.7); group=on*tone*.9; mean=vec3(.9,.92,.88)*occ*.42;
  } else {
    vec2 flat_=vec2(floor((id.x+floor(3.*h11(id.y*1.3+seed)))/3.),id.y); vec3 g=h32(flat_+seed*5.3); vec3 tone=lampTone(fract(g*7.31+w.yzx*.12)); float level=mix(.3,1.,g.z*g.z);
    float on=smoothstep(0.,.015,occ-g.x)*uPower; own=tone*level*on*step(w.x,.78)*(.55+.6*w.y); group=tone*level*on*.66; mean=vec3(1.,.72,.44)*occ*.34;
    if(mod(id.x+floor(seed),9.)<.5&&fract(seed*.31)<.45){ vec3 stair=vec3(.85,.95,.8)*.22*uPower*smoothstep(.1,.4,uNight); own=stair; group=stair; }
  }
  return mix(mix(own,group,smoothstep(.3,.6,px)),mean,smoothstep(1.1,2.2,px))*lampLevel();
}
/** Foliage: noise leaves, sparser at the outline so the mesh does not show. */
float h13(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float noise3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec2 e=vec2(0.,1.);
  return mix(mix(mix(h13(i),h13(i+e.yxx),f.x),mix(h13(i+e.xyx),h13(i+e.yyx),f.x),f.y),mix(mix(h13(i+e.xxy),h13(i+e.yxy),f.x),mix(h13(i+e.xyy),h13(i+e.yyy),f.x),f.y),f.z); }
vec3 leaves(vec3 tint, vec3 wp, vec3 N, vec3 view, float dist, inout Surf s){
  float near=1.-smoothstep(35.,110.,dist); float clump=noise3(wp*1.5); float fine=noise3(wp*7.+clump*3.)*.6+noise3(wp*15.)*.4;
  float rim=1.-abs(dot(N,view)); float body=clump*.7+mix(.5,fine,near)*.75-rim*rim*.95; if(body<.28) discard;
  float g=(fine-.5)*near; s.n=normalize(vec3(g*2.2,(clump-.5)*1.2+g,1.)); s.ao=.3+.7*smoothstep(.25,.7,clump*.6+fine*.4); s.rough=.75;
  return tint*(.4+.9*clump)*(.7+.6*mix(.5,fine,near))*mix(vec3(1.),vec3(1.3,1.18,.7),clump*fine);
}
/** Conventillo colors: leftover ship paint. */
vec3 boatPaint(float h){ int i=int(h*8.); return lin(i==0?vec3(233.,178.,44.):i==1?vec3(29.,110.,176.):i==2?vec3(205.,62.,44.):i==3?vec3(38.,150.,96.):i==4?vec3(232.,116.,46.):i==5?vec3(38.,160.,164.):i==6?vec3(214.,92.,132.):vec3(112.,84.,172.)); }
/** Artwork \`k\` of the mural sheet, with uv from 0 to 1 from the bottom. Returns color already multiplied by its coverage. */
vec4 art(float k, vec2 uv, vec2 size){
  vec2 cell=vec2(mod(k,2.),mod(floor(k*.5),2.)); vec2 q=(vec2(uv.x,1.-uv.y)*.97+.015+cell)*.5; vec2 g=.485/size;
  vec4 t=textureGrad(uSurf,vec3(q,ART0+floor(k*.25)),gDx*g,gDy*g); return vec4(pow(t.rgb/max(t.a,.02),vec3(2.2))*t.a,t.a);
}
const vec3 WARM=vec3(1.,.6,.27); const vec3 COOL=vec3(.72,.86,1.);

vec3 roofColor(int kind, vec3 tint, vec2 uv, vec2 size, float seed, inout Surf s){
  float big=tx(0.,uv+seed*3.1,.055).r*2.;
  float mid=tx(1.,uv.yx+seed*1.7,.16).r*2.;
  vec3 c=tint;
  s.rough=.9;
  if(kind==0){ // aluminized membrane
    c*=.72+.28*big; c*=1.-.35*lines(uv.x+.15*sin(uv.y*.4),1.05,.05);
    float pond=smoothstep(.66,.3,tx(0.,uv+seed,.07).r); c=mix(c,c*vec3(.55,.53,.49),pond*.7); c*=.85+.15*mid; s.rough=.62;
  } else if(kind==1){ // floor tile
    vec4 t=tx(${LAYER.tiles}.,uv,1.6); c*=t.r*1.5+.25; c*=.62+.4*big; c=mix(c,c*vec3(.45,.46,.42),smoothstep(.66,.3,tx(0.,uv+seed*2.,.08).r)*.7); s.n=vec3(t.ba*2.-1.,1.);
    c*=1.-.25*lines(uv.x,3.2,.07)-.25*lines(uv.y,3.2,.07);
  } else if(kind==2){ c*=.7+.45*mid; c*=1.-.3*lines(uv.y,1.,.04); s.rough=.8;
  } else if(kind==3){ // sheet metal
    vec4 t=tx(${LAYER.chapa}.,uv,.42); c*=t.r*2.; s.n=vec3((t.ba*2.-1.)*1.6,1.); s.rough=.5; s.metal=.25;
    float rust=smoothstep(.5,.2,tx(0.,uv+seed*5.,.05).r*.6+mid*.2)*(.25+.75*step(.6,fract(seed*.37))); rust=max(rust,.45*lines(uv.y,3.05,.3)*mid*step(.4,fract(seed*.71))); c=mix(c,vec3(.17,.08,.045)*(.6+mid*.6),clamp(rust,0.,1.)*.8); s.metal*=1.-rust; s.rough=mix(s.rough,.9,rust);
    c*=1.-.3*lines(uv.y,3.05,.06);
  } else if(kind==4){ c*=tx(${LAYER.grass}.,uv,.5).r*1.3+.35; c*=.6+.5*big;
  } else if(kind==5){ // colonial roof tile
    float row=fract(uv.y/.34); float col=uv.x/.21; float k=1.-smoothstep(.2,.6,gFw/.21);
    c*=mix(.72,(.45+.55*abs(sin(col*3.14159)))*(.55+.45*row),k); c*=.7+.6*h12(floor(vec2(col,uv.y/.34))+seed)*k+.3*(1.-k);
    c*=.6+.42*big; s.n=vec3(cos(col*6.28318)*-.6*k,-.25*k,1.);
  } else if(kind==6){ // slate
    vec2 q=uv/vec2(.34,.24); q.x+=.5*mod(floor(q.y),2.); float k=1.-smoothstep(.25,.7,gFw/.24);
    c*=1.+(h12(floor(q)+seed)-.5)*.5*k; c*=1.-k*.5*smoothstep(.86,1.,fract(q.y)); c*=.75+.3*big; s.rough=.42;
  } else { c*=tx(${LAYER.concrete}.,uv,.3).r*2.*(.6+.42*big); }
  if(size.x>.5){ vec2 e=min(uv,size-uv); c*=.62+.38*smoothstep(-.1,1.3,min(e.x,e.y)); }
  return c;
}
/** Block heart: patios, grass, dirt and the odd pool. */
vec3 yardColor(vec2 uv, vec2 lot, float green, float seed, inout Surf s){
  vec2 cell=lot.x>.5?lot:vec2(8.66,11.); vec2 id=lot.x>.5?vec2(seed,3.):floor(uv/cell); vec2 q=lot.x>.5?uv:uv-id*cell; vec3 h=h32(id+seed);
  float g=tx(${LAYER.grass}.,uv,.4).r*2.; float big=tx(0.,uv,.06).r*2.;
  vec3 lawn=vec3(.1,.155,.035)*(.5+.6*g); vec3 cement=vec3(.33,.3,.255)*(.55+.5*big);
  vec3 patio=vec3(.4,.165,.09)*(tx(${LAYER.tiles}.,uv,.9).r*1.4+.3);
  vec3 earth=vec3(.29,.19,.11)*(.55+.55*big);
  vec3 c=h.x<.12+green*.6?lawn:h.x<.62?patio:h.x<.8?earth:cement;
  c=mix(c,vec3(.12,.095,.07),smoothstep(.6,.25,tx(0.,uv,.05).r)*.6);
  vec2 e=min(q,cell-q); c*=mix(1.,.55,(1.-smoothstep(.0,.35,min(e.x,e.y)))*step(green,1.2));
  s.rough=.95;
  if(h.y<.09*green && green<1.2 && min(cell.x,cell.y)>7.){ vec2 p=abs(q-cell*.5)-vec2(1.7,min(3.4,cell.y*.5-1.3))+.5; float d=length(max(p,0.))-.5; float w=aa(-d); c=mix(c,vec3(.62,.6,.55),aa(.45-d)); c=mix(c,vec3(.05,.3,.36),w); s.rough=mix(s.rough,.06,w); }
  return c;
}
`
