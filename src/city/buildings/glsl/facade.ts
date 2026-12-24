import { LAYER, ROLL_HOURS, SHOP_HOURS, STYLE_GLSL } from '../styles'

export const FACADE = /* glsl */ `
${STYLE_GLSL}
uniform float uHours;
struct Op { float hw; float y0; float h; float D; float rise; int kind; float cols; };
const int WINDOW=1; const int SHOP=2; const int DOOR=3; const int GARAGE=4; const int GLASS=5; const int LOBBY=6;
float opSd(vec2 p, Op o){ float x=abs(p.x); return min(o.hw-x,min(p.y-o.y0,o.y0+o.h-o.rise*(x*x)/(o.hw*o.hw)-p.y)); }

/** Wall: scanned texture, paint, drips, soot and efflorescence. */
vec3 wallPaint(int layer, vec3 tint, vec2 uv, float H, float seed, float dirt, inout Surf s){
  float k=TILE[layer]; vec4 t=tx(float(layer),uv+seed*.37,k);
  vec3 c=tint; s.rough=.55+.45*t.g; s.n=vec3((t.ba*2.-1.)*(layer==${LAYER.panel}?.6:layer==${LAYER.plaster}?.45:1.1),1.);
  float macro=tx(0.,uv+seed*2.3,.043).r*2.;
  if(layer==${LAYER.worn}){ float bare=smoothstep(.36,.16,t.r)*(.35+dirt); c=mix(c*(.62+.4*t.r),vec3(.23,.125,.085)*(t.r*3.+.2),clamp(bare,0.,1.)); }
  else if(layer==${LAYER.brick}) c=mix(c*(.5+t.r*.9),vec3(.36,.33,.29),smoothstep(.75,1.,t.r)*.7);
  else c*=mix(1.,t.r*2.,layer==${LAYER.plaster}?.5:.8);
  if(layer==${LAYER.chapa}){ s.rough=.5; c*=1.-.35*lines(uv.y,2.45,.04); float r=smoothstep(.5,.25,tx(1.,uv+seed*4.,.13).r)*dirt; c=mix(c,vec3(.17,.075,.04),r*.8); }
  c*=mix(1.,.78+.24*macro,.4+.6*dirt);
  float streak=smoothstep(.42,.72,1.-tx(0.,vec2(uv.x*2.3+seed,uv.y*.11),.16).r);
  float top=smoothstep(2.6,0.,H-uv.y); c*=1.-streak*top*(.25+.5*dirt);
  c*=1.-.3*dirt*streak*smoothstep(.3,.8,macro*.5);
  float damp=exp(-max(uv.y,0.)*1.7)*(.5+.7*tx(0.,uv,.11).r); c=mix(c,c*vec3(.42,.4,.36),clamp(damp*(.35+.75*dirt),0.,1.));
  return c;
}

/** Party wall: exposed brick between slabs and columns, or patched render. */
vec3 partyWall(vec3 c, vec2 uv, float W, float H, float gH, float fH, float seed, inout Surf s){
  float k=h11(seed*2.7+1.); float macro=tx(0.,uv+seed,.07).r;
  if(k<.36&&H>5.){
    vec4 t=tx(${LAYER.brick}.,uv,TILE[${LAYER.brick}]); float fv=uv.y<gH?gH-uv.y:mod(uv.y-gH,fH); float col=abs(fract(uv.x/4.3+seed*.1)-.5)*4.3;
    float frame=max(aa(.17-abs(fv-.12)),aa(col-1.98)); vec3 b=mix(vec3(.29,.165,.11),vec3(.36,.245,.18),h11(seed))*(.45+t.r); b=mix(b,vec3(.34,.31,.27),smoothstep(.75,1.,t.r)*.6);
    float smear=smoothstep(.45,.75,macro); b=mix(b,c,k<.18?smear*.85:smear*.35); vec3 r=mix(b,vec3(.3,.285,.26)*(.6+.8*macro),frame); s.n=mix(vec3(t.ba*2.-1.,1.),s.n,frame);
    float run=smoothstep(.4,.75,1.-tx(0.,vec2(uv.x*2.1+seed,uv.y*.09),.16).r); return r*(1.-.4*run);
  }
  vec2 id=floor(uv/vec2(3.7,2.9)+seed); float patchy=step(.8,h12(id))*aa(tx(0.,uv,.21).r-.42+.2*h12(id+3.)); c=mix(c,c*mix(vec3(.72),vec3(1.22,1.18,1.1),h12(id+9.)),patchy*.7);
  return c*(.8+.4*macro);
}

/** Which opening goes in this bay. */
Op pickOp(int st, int fc, bool ground, float b, float bw, float gH, float fH, vec4 ext, int flags){
  vec4 A=WIN_A[st], B=WIN_B[st]; Op o=Op(min(A.x,bw*.5-.22),A.z,min(A.y,fH-A.z-.25),A.w,B.y,WINDOW,B.z);
  if(fc==2){ o=Op(min(.62,bw*.5-.3),1.05,1.2,.16,0.,WINDOW,2.); if(st==5) o=Op(bw*.5-.04,.3,fH-1.,.05,0.,GLASS,1.); return o; }
  if(st==5&&!ground){ return Op(bw*.5-.035,.55,fH-.62,.06,0.,GLASS,1.); }
  if(!ground) return o;
  if(b==ext.x) return Op(st==5||st==4?min(1.1,bw*.5-.1):st==2?.82:.62,.0,st==2||st==1?3.1:2.45,.28,st==2||st==1?.18:0.,DOOR,2.);
  if(b==ext.y) return Op(min(bw*.5-.12,st==8?ROLLER.x:1.35),.0,st==8?ROLLER.y:2.4,.2,0.,GARAGE,1.);
  if((flags&1)!=0) return Op(min(bw*.5-((flags&2)!=0?.2:.09),ROLLER.x),HOME.z,min(HOME.w,gH-1.25),.16,0.,SHOP,2.);
  if(st==4||st==5) return Op(bw*.5-.06,.12,gH-1.25,.2,0.,LOBBY,2.);
  if(st==8) return o;
  return Op(min(A.x,bw*.5-.25),HOME.x,HOME.y,A.w,B.y*.5,WINDOW,2.);
}

vec3 blindColor(float seed){ float h=h11(seed*3.3); return h<.4?vec3(.4,.36,.29):h<.6?vec3(.2,.12,.07):h<.8?vec3(.46,.45,.42):vec3(.1,.17,.13); }

/** Glass seen from afar: mid tone, the same one the detail tends to. */
void paneFar(inout Surf s, Op o, vec2 p, vec3 h, float shut, vec3 blind, float lit, vec3 lamp, float k){
  vec3 c=o.kind==DOOR?vec3(.1,.065,.045):o.kind==GARAGE?vec3(.24,.24,.23):mix(vec3(.028,.034,.038),blind*.8,shut*(1.-.5*k));
  s.col=c; s.rough=mix(.16,.8,shut); s.n=vec3(0.,0.,1.); s.sun=.45;
  if(o.kind==DOOR||o.kind==GARAGE) return;
  // curtain to one side, light from the ceiling and backlit furniture; fades out below a pixel without changing the average
  float y=clamp((p.y-o.y0)/o.h,0.,1.), x=p.x/o.hw*(h.y<.5?1.:-1.); float cloth=smoothstep(h.z*1.8-1.1,h.z*1.8-.95,x)*step(h.x,.7);
  float shape=mix(1.35*(.35+.9*y*y),.75,cloth)*(1.-.7*step(y,.12+.4*h12(floor(vec2(p.x*2.4,h.y*90.))))*(1.-cloth))*(o.cols>1.?smoothstep(.02,.06,abs(abs(x)-.0)):1.);
  s.emi=lamp*lit*(1.-shut)*(o.kind==SHOP?.85:mix(shape,.72,k));
}

/** Back plane of the recess: door, metal roll-up shutter, window shutter or glass with its interior. */
void pane(inout Surf s, Op o, vec2 q, float sd, vec3 d, vec3 S, vec3 h, float shut, vec3 blind, float lit, vec3 lamp, vec3 trim, Box shopBox, float bw, float fH, int st, bool closed, float seed){
  vec2 ps=q+S.xy/max(S.z,.04)*o.D; s.sun=smoothstep(-.035,.035,opSd(ps,o));
  s.ao=.55+.45*smoothstep(0.,.3,sd); s.n=vec3(0.,0.,1.);
  float cw=2.*o.hw/o.cols; float mull=o.cols>1.?abs(mod(q.x+o.hw+cw*.5,cw)-cw*.5):9.;
  if(o.kind==DOOR){
    float panel=max(abs(mod(q.x+o.hw,o.hw)-o.hw*.5)-o.hw*.34,abs(mod(q.y,1.02)-.51)-.4);
    vec3 wood=mix(vec3(.16,.085,.05),h.x<.35?vec3(.05,.1,.075):h.x<.55?vec3(.19,.045,.035):vec3(.12,.07,.04),.8);
    if(st==0) wood=boatPaint(h.x)*.8; float grain=tx(1.,q.yx*vec2(.25,3.),.4).r*2.; s.col=wood*(.7+.3*grain)*(1.-.45*aa(.018-abs(panel))); s.rough=.45;
    float fan=aa(q.y-2.2)*aa(sd-.06); s.col=mix(s.col,vec3(.02,.025,.03),fan); s.rough=mix(s.rough,.05,fan); s.emi=WARM*uNight*uPower*fan*.8*lampLevel();
    float knob=length(q-vec2(.07,1.05))-.035; s.col=mix(s.col,vec3(.6,.42,.16),aa(-knob)); s.col*=1.-.7*aa(.008-abs(q.x)); return;
  }
  float lift=o.h*(1.-shut);
  bool roller=o.kind==GARAGE||(o.kind==SHOP&&(closed||q.y>o.y0+lift));
  if(roller){
    if(o.kind==SHOP) q.y-=lift;
    float f=fract(q.y/.11); float k=1.-smoothstep(.2,.6,gFw/.11); vec3 sheet=h.y<.35?vec3(.33,.34,.34):st==0||h.y>.7?boatPaint(h.x)*.8:blind*1.3;
    vec4 a=h.z<(st==0?.95:st==1||st==7||st==8?.8:.45)?art(floor(fract(h.z*7.3+seed*.137)*11.99),vec2(q.x/(2.*o.hw)+.5,(q.y-o.y0)/o.h),vec2(2.*o.hw,o.h)):vec4(0.); sheet=sheet*(1.-a.a)+a.rgb;
    s.col=sheet*(1.-k*.45*smoothstep(.75,1.,f)); s.col*=.68+.42*tx(1.,q+seed,.3).r*2.; s.col*=1.-.45*smoothstep(.5,0.,q.y)*tx(0.,q+seed,.3).r*1.6; s.n=normalize(vec3(0.,k*(f-.5)*.9,1.)); s.rough=.55; return;
  }
  float frame=min(sd,mull); if(o.kind==WINDOW&&o.h>2.) frame=min(frame,abs(q.y-(o.y0+o.h*.76)));
  float fwid=o.kind==SHOP||o.kind==LOBBY?.035:o.kind==GLASS?.03:.05;
  vec3 frameCol=o.kind==SHOP||o.kind==LOBBY||o.kind==GLASS?(h11(seed)<.5?vec3(.05):vec3(.35)):st==3||st==4?(h11(seed+3.)<.5?vec3(.5):vec3(.07)):st==0?trim:vec3(.62,.58,.5);
  // shutter lowered to its height
  float y1=o.y0+o.h; float low=mix(y1,o.y0,shut);
  float slat=aa(q.y-low);
  float f=fract(q.y/.052); float ks=1.-smoothstep(.2,.6,gFw/.052);
  vec3 bc=blind*(1.-ks*.4*smoothstep(.7,1.,f))*(.75+.5*tx(1.,q+seed,.3).r);
  // interior
  bool shop=o.kind==SHOP||o.kind==LOBBY; vec3 hs=h32(vec2(seed,5.)); int shopKind=o.kind==LOBBY?3:shop?int(hs.y*3.99):-1;
  float day=1.-uNight; Box box=Box(-bw*.5+.05,bw*.5-.05,0.,fH-.2,3.6+h.x*1.5); if(shop) box=shopBox;
  vec3 inside=room(q,d,box,shop?hs:h,lit,shopKind,day,lamp);
  if(o.kind==SHOP){ vec2 g=vec2(q.x+h.x*3.,q.y-.9)/vec2(.62,.6); vec2 id=floor(g); vec2 f=abs(fract(g)-.5); float paper=step(h12(id+seed),.16)*step(f.x,.26)*step(f.y,.36)*step(abs(q.y-1.5),.62); vec3 ink=mix(vec3(.62,.6,.53),vec3(.62,.42,.07),step(.6,h12(id+seed+3.))); ink*=1.-.75*step(f.x,.19)*step(.45,fract(g.y*9.))*step(f.y,.24); inside=mix(inside,ink*(day*.3+lamp*lit*.35),paper); }
  if(o.kind==WINDOW||o.kind==GLASS){ // curtains
    vec2 qc=q+d.xy/max(-d.z,.05)*.12;
    float closeUp=1.-smoothstep(18.,46.,distance(cameraPosition,vWp));
    float phase=uTime*1.45+h.z*39.;
    if(closeUp>0.){
      qc.x+=closeUp*.10*clamp((o.y0+o.h-q.y)/o.h,0.,1.)*sin(phase+qc.y*1.9);
      if(lit>.1 && h.x>.56){
        vec2 person=q+d.xy/max(-d.z,.05)*.65-vec2(sin(phase*.36)*.65,1.57);
        float head=length(person*vec2(1.,.82))-.135;
        float body=max(abs(person.x)-.23,abs(person.y+.54)-.40);
        inside*=1.-.89*closeUp*(1.-smoothstep(-.02,.035,min(head,body)));
      }
    }
    float open=h.y<.3?.0:h.y<.62?.45:.8; float ax=abs(qc.x)/o.hw;
    float cur=smoothstep(open-.02,open+.02,ax)*(h.z<.8?1.:0.); float fold=.72+.28*sin(qc.x*46.+h.x*9.+sin(qc.y*1.3)*.8);
    vec3 cloth=mix(vec3(.6,.56,.48),h*.6+.1,.25)*fold; inside=mix(inside,cloth*(day*.12+lamp*lit*.5),cur*(h.x<.25?.55:.94));
  }
  float F=.04+.96*pow(1.-max(-d.z,0.),5.);
  s.emi=inside*(1.-F)*(1.-slat); s.col=vec3(.012); s.rough=.05;
  s.n=normalize(vec3((h.xy-.5)*.022+.006*sin(q.yx*3.1+h.x*20.),1.));
  s.col=mix(s.col,bc,slat); s.rough=mix(s.rough,.75,slat); if(slat>.5) s.n=normalize(vec3(0.,ks*(f-.5)*.7,1.));
  float fr=1.-aa(frame-fwid); s.col=mix(s.col,frameCol,fr); s.emi*=1.-fr; s.rough=mix(s.rough,.5,fr);
  if(fr>.5) s.n=vec3(0.,0.,1.);
}

void paneNear(inout Surf s, Op o, vec2 p, vec3 d, vec3 S, vec3 h, float shut, vec3 blind, float lit, vec3 lamp, vec3 wall, vec3 trim, Box shopBox, float bw, float fH, int st, bool closed, float seed){
  vec2 q=p+d.xy*(o.D/max(-d.z,.03)); float sd=opSd(q,o);
  Surf jamb=s; // jamb, lintel or threshold
  vec2 over=vec2(abs(q.x)-o.hw,max(q.y-(o.y0+o.h),o.y0-q.y)); bool side=over.x>over.y;
  float deep=side?(o.hw-abs(p.x))/max(abs(d.x),.01)*-d.z/o.D:.5;
  jamb.n=normalize(side?vec3(-sign(q.x),0.,.12):vec3(0.,q.y>o.y0+.5*o.h?-1.:1.,.12)); jamb.col=wall*.9; jamb.rough=.85; jamb.ao=mix(.8,.42,clamp(deep,0.,1.)); jamb.sun=1.;
  float k=aa(sd); if(k<=0.){ s=jamb; return; }
  pane(s,o,q,sd,d,S,h,shut,blind,lit,lamp,trim,shopBox,bw,fH,st,closed,seed);
  s.col=mix(jamb.col,s.col,k); s.emi*=k; s.rough=mix(jamb.rough,s.rough,k); s.ao=mix(jamb.ao,s.ao,k); s.sun=mix(jamb.sun,s.sun,k); s.n=normalize(mix(jamb.n,s.n,k)+vec3(0.,0.,1e-3));
}

void facade(inout Surf s, vec2 uv, vec4 dim, vec4 sty, vec4 col, vec4 trimF, vec4 ext, vec3 d, vec3 S, float dist){
  int st=int(sty.x), fc=int(sty.w), layer=int(sty.y), flags=int(trimF.w);
  float seed=sty.z, W=dim.x, H=dim.y, gH=dim.z, fH=dim.w, bays=col.w, dirt=ext.z/255.;
  vec3 tint=lin(col.rgb), trim=lin(trimF.rgb);
  bool ground=uv.y<gH; float fl=ground?-1.:floor((uv.y-gH)/fH);
  int wl=layer; vec3 wt=tint;
  if(ground&&(st==6||st==5||st==4||st==3)&&fc==0){ wl=${LAYER.concrete}; wt=mix(tint,vec3(.32,.3,.27),.7); }
  if(st==0&&fc==0){ float patch_=bays>2.&&h11(seed*1.3)<.45?floor(uv.x/(W/bays)*.5+h11(seed)):0.; float t=h11(seed+fl*7.+patch_*3.7); if(t<.62&&(fl>=0.||patch_>0.)) wt=boatPaint(fract(t*5.7)); }
  s.col=wallPaint(wl,wt,uv,H,seed,dirt,s);
  if(fc==0&&st!=9){ float z=aa(.62-uv.y); s.col=mix(s.col,mix(vec3(.16,.15,.14),trim*.35,h11(seed+9.))*(.6+.4*tx(${LAYER.concrete}.,uv,.5).r*2.),z*(st==0?.6:.9)); }
  if(fc==1&&wl!=${LAYER.chapa}) s.col=partyWall(s.col,uv,W,H,gH,fH,seed,s);
  if(bays<.5||fc==1||(uv.y>H&&!ground)) return;
  float bw=W/bays, b=floor(uv.x/bw); vec2 p=vec2(uv.x-(b+.5)*bw,ground?uv.y:uv.y-gH-fl*fH);
  float ch=ground?gH:fH;
  Op o=pickOp(st,fc,ground,b,bw,gH,fH,ext,flags); if(o.hw<.2||o.h<.3) return;
  vec3 h=h32(vec2(b+W*3.7,fl*3.1+seed*1.37));
  bool closed=(flags&2)!=0;
  float blindOdds=WIN_B[st].w; float shut=o.kind==WINDOW&&h.z<blindOdds?(h.x<.25?1.:h.x*.75):0.; vec3 blind=blindColor(seed);
  if(o.kind==SHOP){
    vec2 hours=shopHours[int(seed)%${SHOP_HOURS.length}];
    float margin=min(uHours-hours.x,hours.y-uHours);
    closed=closed||margin<=0.;
    shut=closed?1.:1.-smoothstep(0.,${ROLL_HOURS},margin);
  }
  float px=max(length(gDx),length(gDy))/min(bw,ch); float far=smoothstep(.25,.65,px);
  float sd=opSd(p,o); float cov=mix(aa(sd),clamp(2.*o.hw*o.h/(bw*ch),0.,1.),far);
  vec3 lamp=WARM; float lit=0.;
  if(o.kind==SHOP){ lamp=mix(COOL,WARM,step(.4,h11(seed+1.)))*lampLevel()*2.6; lit=closed?0.:uPower*smoothstep(.02,.1,uNight-.1*h11(seed)); }
  else if(o.kind==LOBBY||o.kind==DOOR){ lamp=vec3(1.,.8,.56)*lampLevel()*1.6; lit=uPower*uNight; }
  else { vec3 g=windowLight(vec2(b,fl),seed+W,(flags&8)!=0,px); lit=smoothstep(0.,.01,max(g.r,g.b)); lamp=g*(o.kind==GLASS?1.25:1.4); }
  // molding
  float sw=WIN_B[st].x; vec3 wallCol=s.col;
  if(sw>0.&&o.kind!=SHOP&&o.kind!=GARAGE&&fc==0){ float ring=aa(sd+sw)*(1.-aa(sd))*(1.-far); float lintel=(1.-smoothstep(sw+.08,sw+.1,abs(p.x)-o.hw))*aa(p.y-o.y0-o.h-sw)*aa(o.y0+o.h+sw+.13-p.y)*(1.-far)*step(.12,sw);
    ring=max(ring,lintel); s.col=mix(s.col,trim*(.75+.25*tx(0.,uv,.4).r*2.),ring); float e=smoothstep(.0,.03,-sd)*smoothstep(sw,sw-.03,-sd); s.n=mix(s.n,vec3(abs(p.x)>o.hw?sign(p.x)*(e<1.?.5:0.):0.,p.y>o.y0+o.h?.4*(1.-e):0.,1.),ring*.8); }
  // sheet metal and wood shutters
  if(st==0&&fc==0&&o.kind==WINDOW&&(fl>=0.||mod(seed,2.)<.5)){ float x=abs(p.x)-o.hw-.06; float inY=min(p.y-o.y0,o.y0+o.h-p.y); float sh=aa(min(min(x,.5-x),inY))*(1.-far)*step(o.hw+.56,bw*.5); float f=fract(p.y/.09); s.col=mix(s.col,mix(trim,boatPaint(h11(seed*2.1+fl)),step(.35,h11(seed+2.)))*(.55+.45*f)*(1.-.5*aa(.02-min(min(x,.5-x),inY))),sh); }
  // sill and its drip stain
  if(o.kind==WINDOW&&fc!=1){ float under=aa(o.y0-p.y)*aa(o.hw+.12-abs(p.x)); float sill=under*aa(p.y-o.y0+.07); s.col=mix(s.col,trim*.8,sill*(1.-far)); float run=smoothstep(.25,.8,1.-tx(0.,vec2(uv.x*3.,uv.y*.2)+seed,.2).r)*exp(-(o.y0-p.y)*1.6); s.col*=1.-under*(1.-sill)*(1.-far)*(.3*exp(-(o.y0-p.y)*9.)+run*(.15+.5*dirt)); }
  // sign band
  if(o.kind==SHOP){ float lintel=o.y0+o.h+.08; float band=aa(uv.y-lintel)*aa(lintel+.74-uv.y); vec3 sc=.04+.3*h32(vec2(seed,3.)); s.col=mix(s.col,sc,band); s.emi+=sc*band*lit*.7; }
  // shadow of cornice and floor slab
  float slope=S.y/max(S.z,.05); float drop=CORNICE[st]*slope; float y=H-.35-uv.y;
  if(!ground&&y>0.) s.sun*=mix(1.,smoothstep(drop-.05,drop+.05,y),.9);
  if(cov<=0.) return;
  Surf w=s; w.emi=vec3(0.); float own=s.sun; float near=1.-smoothstep(120.,165.,dist);
  Surf m=w; paneFar(m,o,p,h,shut,blind,lit,lamp,far);
  if(near>0.){ paneNear(w,o,p,d,S,h,shut,blind,lit,lamp,wallCol,trim,Box(-uv.x+p.x+.1,W-uv.x+p.x-.1,-.02,gH-.45,5.5),bw,ch,st,closed,seed);
    m.col=mix(m.col,w.col,near); m.emi=mix(m.emi,w.emi,near); m.rough=mix(m.rough,w.rough,near); m.n=normalize(mix(m.n,w.n,near)); m.sun=mix(m.sun,w.sun,near); m.ao=mix(.8,w.ao,near); }
  if(st==5&&o.kind==GLASS){ m.metal=.85*(1.-uNight*.5); m.col=tint*.75; m.rough=.07; m.n=normalize(vec3((h32(vec2(b,fl)+seed).xy-.5)*.035,1.)); m.sun=1.; m.emi*=mix(.25,1.,uNight); }
  s.col=mix(s.col,m.col,cov); s.emi=mix(s.emi,m.emi,cov); s.rough=mix(s.rough,m.rough,cov); s.metal=mix(s.metal,m.metal,cov); s.n=normalize(mix(s.n,m.n,cov)); s.sun=mix(s.sun,m.sun*mix(1.,own,.8),cov); s.ao=mix(s.ao,m.ao,cov);
}
`
