/** Habitaciones y locales detrás del vidrio, calculados por rayo dentro de una caja. */
export const ROOM = /* glsl */ `
struct Box { float x0; float x1; float y0; float y1; float R; };
/** Estantes: \`cell\` es el tamaño de cada producto. */
vec3 goods(vec2 p, vec2 cell, float seed, float mute){
  vec2 id=floor(p/cell); vec2 q=fract(p/cell); vec3 h=h32(id+seed*7.); vec3 g=h32(vec2(floor(id.x/5.),id.y)+seed);
  vec3 c=mix(g*g,h*h,.35)*.75+.03; c=mix(c,vec3(dot(c,vec3(.33))),mute);
  float item=step(q.x,.62+.33*h.z)*step(q.y,.4+.45*h.x)*step(.09,q.y);
  return mix(vec3(.045,.036,.03),c,item)+vec3(.13,.1,.07)*step(q.y,.09);
}
/** 0 almacén, 1 ropa, 2 café, 3 oficina. */
vec3 shopWall(int kind, vec2 p, float seed, vec3 tone){
  float y=p.y;
  if(kind==0) return y<2.25&&y>.12?goods(p,vec2(.15,.36),seed,.15):tone*.55;
  if(kind==1){ float k=floor(p.x/.09); vec3 h=h32(vec2(k,seed)); float hang=step(.75+.35*h.x,y)*step(y,1.72)*step(.25,h11(floor(p.x/1.7)+seed)); return mix(mix(vec3(.5,.47,.42),tone,.35),mix(h*h*.5,vec3(.2),.3)*(.7+.3*fract(p.x/.09)),hang)*(1.-.5*step(abs(y-1.75),.015)); }
  if(kind==2){ vec3 wood=vec3(.13,.07,.04)*(.8+.4*h11(floor(p.x/.14)+seed)); vec3 c=y<1.15?wood:tone*.45; return y>1.3&&y<2.2?goods(p,vec2(.095,.42),seed,.35)*vec3(1.,.8,.55):c; }
  float u=mod(p.x+seed,3.6); float k=h11(floor((p.x+seed)/3.6)+seed); vec3 c=mix(tone,vec3(.5),.3)*(y<1.?.45:.8); c*=1.-.5*step(abs(y-1.),.025);
  if(k<.35){ vec2 f=abs(vec2(u-1.8,y-1.02)); if(f.x<.46&&f.y<1.02) c=vec3(.2,.12,.07)*(f.x>.4||f.y>.96?.5:1.); }
  else if(k<.7){ if(abs(u-1.8)<1.1&&y<2.1) c=goods(vec2(u,y),vec2(.07,.34),seed,.5)*.8; }
  else { vec2 f=abs(vec2(mod(u,.9)-.45,y-1.65)); if(f.x<.26&&f.y<.34) c=f.x>.22||f.y>.3?vec3(.05):mix(vec3(.55),h32(vec2(floor(u/.9)+k*9.,seed)),.6)*(.5+.5*step(h12(floor(p*9.)),.6)); }
  return c;
}
vec4 shopFront(int kind, vec2 p, float seed){
  float u=p.x+seed; float k=floor(u/1.5); float x=u-k*1.5-.75; float h=h11(k+seed*1.3);
  if(kind==1){ vec2 q=vec2(abs(x),p.y); float m=length((q-vec2(0.,1.62))/vec2(.1,.13))<1.?1.:step(q.x,.09+.13*smoothstep(1.5,1.35,q.y)-.05*smoothstep(1.3,1.1,q.y)+.1*smoothstep(1.,.55,q.y))*step(q.y,1.48)*step(.25,q.y); return vec4(q.y>1.45||q.y<.4?vec3(.3,.27,.24):mix(vec3(.1),h32(vec2(k,seed))*.4,.45),m*step(h,.45)); }
  if(kind==2){ float m=step(abs(x),.36)*step(abs(p.y-.74),.02)+step(abs(x),.03)*step(p.y,.74)+step(abs(abs(x)-.55),.17)*step(abs(p.y-.45),.02)+step(abs(abs(x)-.71),.02)*step(p.y,.9); return vec4(vec3(.09,.05,.03),min(m,1.)); }
  float top=kind==3?.98:.85+.25*step(.5,h); return vec4(kind==3?vec3(.42,.36,.3):goods(vec2(u,p.y),vec2(.12,.28),seed+3.,.1),step(p.y,top)*step(h,kind==3?.9:.5)*step(abs(x),.7));
}
vec3 room(vec2 q, vec3 d, Box b, vec3 h, float lit, int shop, float day, vec3 lamp){
  vec3 inv=1./(abs(d)+1e-4);
  float sx=(d.x>0.?b.x1-q.x:q.x-b.x0)*inv.x, sy=(d.y>0.?b.y1-q.y:q.y-b.y0)*inv.y, sz=b.R*inv.z;
  float t=min(sx,min(sy,sz)); vec3 P=vec3(q,0.)+d*t; float z=-P.z; float y=P.y-b.y0; float mid=(b.x0+b.x1)*.5, half_=(b.x1-b.x0)*.5;
  vec3 paint=mix(vec3(.55,.48,.38),h.zxy*.5+.25,.35); vec3 c=paint; vec3 glow=vec3(0.); bool isShop=shop>=0;
  if(t==sz){
    if(isShop) c=shopWall(shop,vec2(P.x,y),h.x*99.,paint);
    else { vec2 f=vec2(P.x-mid-(h.x-.5)*half_,y-1.55); if(abs(f.x)<.42&&abs(f.y)<.3) c=mix(vec3(.05),h*.6+.05,step(abs(f.x),.37)*step(abs(f.y),.25)); if(abs(P.x-mid+(h.y-.5)*half_*1.2)<.42&&y<2.05) c=vec3(.13,.075,.045); }
  } else if(t==sy){
    if(d.y>0.){ c=vec3(.62); vec2 g=vec2(P.x,z); float w=shop==2?step(length(fract(g/vec2(2.,1.8))-.5),.09):isShop?step(abs(fract(g.x/1.9)-.5),.05)*step(fract(z/1.6),.75):step(length(vec2(P.x-mid,z-b.R*.45)),.2); glow=lamp*w*lit*(isShop?5.:3.5); }
    else c=isShop?vec3(.3,.28,.25)*(.75+.25*step(.5,fract(dot(floor(vec2(P.x,z)/.4),vec2(.5))))):vec3(.2,.115,.065);
  } else c=isShop?shopWall(shop,vec2(z,y),h.y*57.,paint)*.9:paint*.85;
  float t1=(isShop?shop==1?.9:1.7:b.R*.5)*inv.z;
  if(t1<t){ vec3 F=vec3(q,0.)+d*t1; float fy=F.y-b.y0;
    if(isShop){ vec4 f=shopFront(shop,vec2(F.x,fy),h.z*31.); if(f.a>.5){ c=f.rgb; P=F; } }
    else { float u=F.x+h.y*7.; if(fy<h11(floor(u/.95)+h.z*31.)*1.25-.05){ c=mix(vec3(.13,.08,.055),h.yzx*.4,.5); P=F; } } }
  z=-P.z; vec3 L=P-vec3(isShop?P.x:mid,b.y1-.3,-b.R*.45);
  vec3 light=lamp*lit*(isShop?1.7:1.3)/(1.+dot(L,L)*(isShop?.16:.3))+vec3(.9,.95,1.)*day*exp(-z*.5)*(isShop?.34:.2);
  if(isShop) light*=.62+.6*smoothstep(-.2,1.,cos((P.x+h.x*9.)*3.3))*smoothstep(.2,2.6,y);
  return c*light+glow;
}
`
