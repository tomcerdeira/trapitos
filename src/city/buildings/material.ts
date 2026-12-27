import * as THREE from 'three'
import { shareUniforms } from '../../core/uniforms'
import { FAR_LEAF, FAR_YARD } from './far'
import { COMMON, LOD_CUT } from './glsl/common'
import { FACADE } from './glsl/facade'
import { ROOM } from './glsl/room'
import { COPAS } from '../terrain/copas'
import { FACE, LAYER } from './styles'

export const hours = { value: 12 }

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]
export interface Lod { uLod: { value: THREE.Vector4 }; uSurf: { value: THREE.Texture } }
export type Ring = { value: THREE.Vector2 }

const after = (src: string, chunk: string, code: string): string => {
  if (!src.includes(chunk)) throw new Error(`Falta ${chunk} en el shader`)
  return src.replace(chunk, `${chunk}\n${code}`)
}
function hook(s: Shader, vertexPars: string, vertexMain: string, pars: string, main: string) {
  s.vertexShader = after(after(after(s.vertexShader, '#include <common>', vertexPars), '#include <begin_vertex>', vertexMain), '#include <beginnormal_vertex>', NORMAL_GUARD)
  let f = after(s.fragmentShader, '#include <common>', pars)
  f = after(f, '#include <color_fragment>', `${main}\ndiffuseColor.rgb=sf.col;`)
  f = after(f, '#include <roughnessmap_fragment>', 'roughnessFactor=sf.rough;')
  f = after(f, '#include <metalnessmap_fragment>', 'metalnessFactor=sf.metal;')
  f = after(f, '#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(sfN,0.)).xyz);')
  f = after(f, '#include <emissivemap_fragment>', 'totalEmissiveRadiance+=sf.emi;')
  f = after(f, '#include <lights_fragment_begin>', 'reflectedLight.directDiffuse*=sf.sun; reflectedLight.directSpecular*=sf.sun;')
  s.fragmentShader = after(f, '#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=sf.ao; reflectedLight.indirectSpecular*=mix(1.,sf.ao,.6);')
}

/** The far mesh carries no normals and the shadow needs some. */
const NORMAL_GUARD = '#ifdef FLAT_SHADED\nobjectNormal=vec3(0.,1.,0.);\n#endif'
const NEAR_VERTEX = `invariant gl_Position; attribute vec2 aFuv; attribute vec4 aDim; attribute vec4 aSty; attribute vec4 aCol; attribute vec4 aTrim; attribute vec4 aExt;
varying vec2 vFuv; varying vec4 vDim; varying vec4 vSty; varying vec4 vCol; varying vec4 vTrim; varying vec4 vExt; varying vec3 vWp; varying vec3 vWn;`
const NEAR_VARYINGS = 'varying vec2 vFuv; varying vec4 vDim; varying vec4 vSty; varying vec4 vCol; varying vec4 vTrim; varying vec4 vExt; varying vec3 vWp; varying vec3 vWn;'
const NEAR_MAIN = /* glsl */ `
lodCut(vWp,uRing);
Surf sf=Surf(vec3(.5),.9,0.,vec3(0.,0.,1.),vec3(0.),1.,1.);
vec3 sfN=normalize(vWn);
{
  gDx=dFdx(vFuv); gDy=dFdy(vFuv); gFw=max(length(gDx),length(gDy))*.8+1e-4;
  vec4 sty=floor(vSty+.5), col=floor(vCol+.5), tr=floor(vTrim+.5), ext=floor(vExt+.5); vec4 dim=vDim/100.;
  int face=int(sty.w); vec3 view=vWp-cameraPosition; float dist=length(view); view/=dist;
  vec3 N=sfN; vec3 T=abs(N.y)>.7?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x)); vec3 B=cross(N,T);
  float open=mix(.5,1.,smoothstep(0.,16.,vWp.y));
  if(face<=${FACE.back}){ sf.ao=face==${FACE.back}?open*.85:open; facade(sf,vFuv,dim,sty,col,tr,ext,vec3(dot(view,T),dot(view,B),dot(view,N)),vec3(dot(uSunDir,T),dot(uSunDir,B),dot(uSunDir,N)),dist); }
  else if(face==${FACE.roof}) sf.col=roofColor(int(sty.x),lin(col.rgb),vFuv,dim.xy,sty.z,sf);
  else if(face==${FACE.yard}){ sf.ao=.68; sf.col=yardColor(vFuv,dim.xy,ext.z/150.,sty.z,sf); float up=smoothstep(28.,70.,cameraPosition.y); if(up>0.) sf.col=mix(sf.col,copas(sf.col,vWp.xz,.2+.2*ext.z/150.,length(fwidth(vWp.xz)),.5),up); }
  else if(face==${FACE.walk}){ vec4 t=tx(${LAYER.tiles}.,vFuv,TILE[${LAYER.tiles}]); sf.col=lin(col.rgb)*(t.r*1.3+.3); sf.n=vec3(t.ba*2.-1.,1.); sf.ao=.75; }
  else if(face==${FACE.leaf}) sf.col=leaves(lin(col.rgb),vWp,N,view,dist,sf);
  else { float dirt=ext.z/255.; sf.col=wallPaint(int(sty.y),lin(col.rgb),vFuv,1e3,sty.z,dirt,sf); sf.col*=mix(1.,.62,(1.-smoothstep(.0,.35,sfN.y))*dirt*.35); if(face==${FACE.prop}){ sf.rough=.45; } sf.ao=mix(open,1.,.4); if(sfN.y<-.5) sf.ao*=.55; }
  float bump=1.-smoothstep(.012,.05,gFw);
  sfN=normalize((T*sf.n.x+B*sf.n.y)*bump+N*max(sf.n.z,.05));
}`

const base = (lod: Lod, ring: Ring, key: string, compile: (s: Shader) => void, extra: THREE.MeshStandardMaterialParameters = {}) => {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, ...extra })
  m.onBeforeCompile = (s) => { shareUniforms(s); Object.assign(s.uniforms, lod, { uRing: ring, uHours: hours }); compile(s) }
  m.customProgramCacheKey = () => key
  return m
}
export const nearMaterial = (lod: Lod, ring: Ring): THREE.MeshStandardMaterial => base(lod, ring, 'edificios', (s) => hook(
  s, NEAR_VERTEX, 'vFuv=aFuv; vDim=aDim; vSty=aSty; vCol=aCol; vTrim=aTrim; vExt=aExt; vWp=(modelMatrix*vec4(transformed,1.)).xyz; vWn=normalize(mat3(modelMatrix)*normal);',
  `${NEAR_VARYINGS}\n${COMMON}\n${ROOM}\n${FACADE}\n${COPAS}`, NEAR_MAIN,
))

// The normal comes from the camera-relative position: with world meters, rounding fills it with noise up close.
const FAR_MAIN = /* glsl */ `
lodCut(vWp,uRing);
Surf sf=Surf(vec3(.5),.9,0.,vec3(0.,0.,1.),vec3(0.),1.,1.);
vec3 sfN=normalize(cross(dFdx(vRel),dFdy(vRel)));
{
  if(dot(sfN,vRel)>0.) sfN=-sfN;
  float code=floor(vWall.w+.5); int kind=int(code/16.); float seed=mod(code,16.)*13.+1.; vec3 tint=lin(vWall.rgb);
  if(kind==${FAR_LEAF}){ sf.col=tint*(.6+.8*h12(floor(vWp.xz*.8)+floor(vWp.y))); sf.ao=.7; }
  else {
    float c=cos(vAng), k=sin(vAng); vec2 r=vec2(vWp.x*c+vWp.z*k,vWp.z*c-vWp.x*k);
    bool up=sfN.y>.5; float along=abs(sfN.x*c+sfN.z*k), across=abs(sfN.z*c-sfN.x*k); // the front or the side, never a measured heading
    vec2 uv=up?r:vec2(across>along?r.x:r.y,vWp.y); vec3 gx=dFdx(vRel), gy=dFdy(vRel);
    gDx=vec2(length(gx.xz),gx.y); gDy=vec2(length(gy.xz),gy.y); if(up){ gDx=gx.xz; gDy=gy.xz; } gFw=max(length(gDx),length(gDy))*.8+1e-4;
    if(up&&kind==${FAR_YARD}){ sf.ao=.62; sf.col=yardColor(r,vec2(0.),vRoof.r/150.,seed,sf); if(vRoof.r<=179.){ vec2 q=r/vec2(8.66,9.); vec2 id=floor(q); vec3 h=h32(id+seed*3.); vec2 f=abs(q-id-.5)*vec2(8.66,9.); vec3 rt=h.y<.4?vec3(.33,.12,.07):h.y<.7?vec3(mix(.26,.46,h.z)):vec3(.2,.14,.1); float in_=min(3.9-h.x*2.-f.x,3.6-h.y*1.6-f.y); sf.col=mix(sf.col,rt,aa(in_)*step(h.x,.72)); }
      sf.col=copas(sf.col,vWp.xz,vRoof.r>179.?.55:.12+.2*vRoof.r/150.,length(fwidth(vWp.xz)),.5); }
    else if(up){ float id=floor(r.x/8.66); vec3 h=h32(vec2(id,seed)); int kk=h.x<.5?kind:h.x<.68?1:h.x<.88?0:h.x<.95?3:4;
      vec3 rt=h.x<.5?lin(vRoof.rgb):kk==1?mix(vec3(.38,.13,.07),vec3(.45,.17,.095),h.y):kk==0?vec3(mix(.33,.56,h.y)):kk==3?vec3(.3,.3,.31):vec3(.11,.17,.05);
      sf.col=roofColor(kk,rt*(.8+.4*h.z),r,vec2(0.),seed+id,sf); vec2 q=vec2(fract(r.x/8.66)*8.66,mod(r.y+h.y*9.,13.)); float edge=min(min(q.x,8.66-q.x),min(q.y,13.-q.y)); float fade=1.-smoothstep(2.,6.,gFw); sf.col*=1.-.45*aa(.3-edge)*fade;
      float hut=aa(min(1.7-abs(q.x-3.-h.z*2.),1.8-abs(q.y-5.-h.y*3.)))*step(.45,h.z)*fade; sf.col=mix(sf.col,vec3(.42,.39,.34)*(.7+.6*h.y),hut); }
    else {
      float open=mix(.5,1.,smoothstep(0.,16.,vWp.y)); vec2 cell=vec2(2.9,3.1); vec2 id=floor(uv/cell); vec2 q=uv-(id+.5)*cell; vec3 h=h32(id+seed);
      float px=gFw/2.9; float flat_=floor(uv.x/8.66); float far=smoothstep(.25,.65,px); float cov=mix(aa(min(.68-abs(q.x),.85-abs(q.y))),.26,far); float lot=h11(floor(uv.x/8.66)+seed); vec3 wall=mix(tint,tint.brg,.12*lot)*(.75+.35*lot);
      sf.col=mix(wall*(.8+.2*tx(0.,uv,.05).r*2.),vec3(.03,.036,.04),cov*.9); sf.rough=mix(.9,.25,cov); sf.ao=open; sf.emi=windowLight(id,seed+flat_,mod(seed,3.)<.5&&vWp.y>16.,px)*cov*.62; }
  }
}`
export const farMaterial = (lod: Lod, ring: Ring): THREE.MeshStandardMaterial => base(lod, ring, 'edificios-lejos', (s) => hook(
  s, 'attribute vec4 aWall; attribute vec4 aRoof; varying vec4 vWall; varying vec4 vRoof; varying float vAng; varying vec3 vWp; varying vec3 vRel;',
  'vWall=aWall; vRoof=aRoof; vAng=aRoof.w*3.14159265/256.; vWp=(modelMatrix*vec4(transformed,1.)).xyz; vRel=mat3(modelMatrix)*transformed+(modelMatrix[3].xyz-cameraPosition);',
  `varying vec4 vWall; varying vec4 vRoof; varying float vAng; varying vec3 vWp; varying vec3 vRel;\n${COMMON}\n${COPAS}`, FAR_MAIN,
), { flatShading: true })

/** Shadow that respects the same ring clipping: otherwise the coarse level darkens the fine one. */
export function ringDepth(lod: Lod, ring: Ring): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    Object.assign(s.uniforms, { uLod: lod.uLod, uRing: ring })
    s.vertexShader = after(after(s.vertexShader, '#include <common>', 'varying vec3 vWp;'), '#include <begin_vertex>', 'vWp=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = after(after(s.fragmentShader, '#include <common>', `varying vec3 vWp; uniform vec4 uLod; uniform vec2 uRing;\n${LOD_CUT}`), '#include <clipping_planes_fragment>', 'lodCut(vWp,uRing);')
  }
  m.customProgramCacheKey = () => 'edificios-sombra'
  return m
}

/**
 * Only the depth of the walls, before all the rest: the GPU then skips what they hide. gl_Position is exactly the one of nearMaterial.
 * It may leave pixels out, never add one that the wall does not paint: no leaves, no hole around the player, nothing as low as the lids of tapa.ts, and a ring 1 cm smaller.
 */
export function wallDepth(lod: Lod, ring: Ring): THREE.MeshBasicMaterial {
  // A hair farther than the wall: Direct3D in Chrome drops `invariant`, and a rounding difference would open holes.
  // 64 units cover the rounding of a block's vertices from 1.2 m on (72 / meters², near plane at 0.12). Closer than that this is not drawn on foot.
  const m = new THREE.MeshBasicMaterial({ colorWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 64 })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    Object.assign(s.uniforms, { uLod: lod.uLod, uRing: ring })
    s.vertexShader = after(after(s.vertexShader, '#include <common>', 'invariant gl_Position; attribute vec4 aSty; varying float vFace; varying vec3 vWp;'), '#include <begin_vertex>', 'vFace=aSty.w; vWp=(modelMatrix*vec4(transformed,1.)).xyz;')
    s.fragmentShader = after(after(s.fragmentShader, '#include <common>', `varying float vFace; varying vec3 vWp; uniform vec4 uLod; uniform vec2 uRing; uniform vec4 lkReveal;\n${LOD_CUT}`), '#include <clipping_planes_fragment>', `
vec3 q=vWp-cameraPosition;
if(vWp.y<.2||int(vFace+.5)==${FACE.leaf}||(lkReveal.w>=.5&&(length(q)<1.2||length(cross(q,normalize(lkReveal.xyz-cameraPosition)))<2.))) discard;
lodCut(vWp,uRing+vec2(.01,-.01));`)
  }
  m.customProgramCacheKey = () => 'edificios-antes'
  return m
}
