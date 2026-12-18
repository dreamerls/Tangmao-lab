import * as T from 'three'
import {group, mesh, ball, box, cyl, stick, batch, TAU, randomSequence} from './shapes.js'
import {roomTilt} from './indoorWalk.js'
import {icon} from './icons.js'

// Where the girl, her companion and the three clickable spots live in the
// fourth indoor room. Coordinates are in the same 17.4 × 11.6 room space as
// the cottage, store and library, so floorPoint() and the camera need no
// special case.
export const bankSpots={
  girl:[.15,3.5],
  pet:[-1.55,3.42],
  owl:[1.25,-.42],
  tasks:[-1.68,-.2],
  achievements:[4.56,-4.3],
  piggy:[-4.5,-4.18],
  left:[-3.3,-1.2],
  right:[4.4,-1.2]
}

// Achievement gallery positions: 5 columns x 3 shelf rows = 15 hang spots on
// the whole right rear wall panel. Ten are lit medals, five are pale waiting
// slots (with a dashed ring) so the wall reads as a display that still has
// room to grow. The pattern is a quiet diagonal, not a solid block.
const ACH_COLS=[3.24,3.9,4.56,5.22,5.88]
const ACH_ROWS=[2.03,2.96,3.89]
const ACH_EARNED=[
  [true,true,true,true,false],
  [true,false,true,false,true],
  [true,true,false,true,false]
]
const achievementSlots=ACH_ROWS.flatMap((y,r)=>ACH_COLS.map((x,c)=>({x,y,row:r,col:c,earned:ACH_EARNED[r][c]})))

// Layout shared by the built geometry and the revision tests:
//  · a big centred round-arch window fills the middle of the back wall
//    (outer width 5.12, opening 4.64 — wider than the curved counter's ~4.38);
//  · the eight savings jars moved to a smaller shelf on the left rear wall;
//  · the whole right rear wall is one full-height, 15-slot achievement gallery;
//  · the little task board stays beside the left end of the counter.
export const bankLayout={
  wall:{back:-4.64, side:6.56, top:4.7, wainscotTop:1.16},
  window:{x:0,bottom:1.42,spring:1.94,halfWidth:2.32,outerHalfWidth:2.56,top:4.5,z:-4.46},
  shelf:{x:-4.5,z:-4.3,scale:.8,width:3.3,bottom:2.84,top:4.26,jars:8},
  achievementWall:{
    x1:2.70,x2:6.42,bottom:1.16,top:4.52,
    cols:ACH_COLS,rows:ACH_ROWS,shelves:[1.67,2.6,3.53],
    slots:achievementSlots,positions:achievementSlots.length,
    lit:achievementSlots.filter(s=>s.earned).length,
    blank:achievementSlots.filter(s=>!s.earned).length
  },
  stripes:{paleBlue:0xd9f0fb,milk:0xfffcf2,width:.5,bottom:1.16,top:4.66,backCount:26,sideCount:17},
  wallStars:[[-5.72,4.38,.075],[-3.28,4.38,.075],[-5.92,2.7,.06],[-3.08,2.7,.06],[-6.28,3.82,.04],[-2.78,3.78,.04]],
  wallDots:[[-5.36,2.64],[-3.62,2.66],[-4.5,4.42],[-5.15,4.33],[-3.8,4.33]],
  // The little board beside the counter only ever carries these three
  // non-verbal marks; real task names live in the dialog opened by its hotspot.
  tasks:{x:-1.68,z:-.2,rotY:.3,width:1.3,top:1.69,placeholders:['checkbox','dash','dot']},
  counter:{x:1.25,z:-1.35,outerRadius:2.69,outerWidth:4.376},
  owl:{x:1.25,y:.03,z:-.42,scale:.93},
  pendant:false
}

// Hotspot boxes for bankView(). Kept apart from bankSpots so the floor walk
// data stays [x,z] pairs. The task box hugs the little board by the counter;
// the achievement box covers the whole right-hand gallery wall. x is the
// overlay anchor (label centre) — it is shifted a little from the spot centres
// so the three labels stay clear of each other on a 390-wide phone.
export const bankHotspots={
  owl:{x:1.62,y:1.72,w:2.56,h:2.5},
  tasks:{x:-1.9,y:1.1,w:2,h:1.9},
  achievements:{x:4.56,y:2.99,w:3.9,h:2.7}
}

// The three touch targets required by the banking UI. It is plain HTML reused
// from home.css (.home-world / .at-home / .furniture / .home-sign / .home-exit).
export function bankView(){
  const sin=Math.sin(roomTilt),cos=Math.cos(roomTilt)
  const anchor=(x,y,z,w,h)=>{
    const cx=x,cy=z*sin-(y-1.55)*cos
    return 'style="--x:'+cx+';--y:'+cy+';--w:'+w+';--h:'+h+'"'
  }
  const button=(act,content,cls,label)=>'<button type="button" data-act="'+act+'" class="'+cls+'" aria-label="'+label+'">'+content+'</button>'
  const spot=(act,ico,label,aria,x,y,z,w,h)=>'<div class="at-home" '+anchor(x,y,z,w,h)+'>'+
    button(act,'<span>'+icon(ico)+label+'</span>','furniture',aria)+'</div>'
  const big=(act,id,title)=>button(act,icon(id)+'<span>'+title+'</span>','big small','出门')
  const o=bankHotspots.owl,t=bankHotspots.tasks,a=bankHotspots.achievements
  // On narrow phones the three labels have to share a much smaller room: the
  // bank tags drop a notch in font/padding so they stay clear of each other
  // without moving the actual hotspots.
  return '<style>@media(max-width:640px){.bank-world .at-home .furniture span{font-size:10px;padding:.04em .3em .07em;gap:.12em}.bank-world .at-home .furniture .icon{width:1.15em;height:1.15em}}</style>'+
    '<div class="home-world bank-world">'+
    spot('starBank:owl','owl','猫头鹰管理员','和猫头鹰管理员办理星光银行',o.x,o.y,bankSpots.owl[1],o.w,o.h)+
    spot('starBank:tasks','star','今日任务','查看今日星光任务',t.x,t.y,bankSpots.tasks[1],t.w,t.h)+
    spot('starBank:achievements','star','星光成就墙','查看星光成就',a.x,a.y,bankSpots.achievements[1],a.w,a.h)+
    '</div>'+
    '<div class="home-sign">'+icon('bank')+'<b>星光银行</b></div>'+
    '<div class="home-exit">'+big('outside','outside','出门')+'</div>'
}

const cream=0xfff5dc, milk=0xfffdf7, honey=0xffc27a, honeyDeep=0xe6a45c, honeyWood=0xf1b771
const wood=0xc47c48, bark=0x8f5738, teal=0x167c70, pine=0x1b877b, mint=0x79e0c6, mintLight=0xa9efdc
const gold=0xffbb21, goldLight=0xffdc62, coral=0xff6b52
const {sin,cos,PI}=Math

function starShape(r,inner=.46){
  const s=new T.Shape()
  for(let i=0;i<10;i++){
    const a=PI/2+i*PI/5,rr=i%2?r*inner:r,x=cos(a)*rr,y=sin(a)*rr
    if(i)s.lineTo(x,y);else s.moveTo(x,y)
  }
  s.closePath();return s
}
function starMesh(parent,color,x,y,z,r,depth=.06,rot=0,inner=.46){
  const geo=new T.ExtrudeGeometry(starShape(r,inner),{depth,bevelEnabled:true,bevelSize:Math.min(.022,r*.11),bevelThickness:Math.min(.018,r*.11),bevelSegments:1,curveSegments:3})
  const m=mesh(parent,geo,color,x,y,z);m.rotation.z=rot;return m
}
// A round coin facing +z: used for window frames, the door medallion and the
// star coins on the counter.
function disc(parent,color,x,y,z,r,depth=.05,n=28){
  const m=mesh(parent,new T.CylinderGeometry(r,r,depth,n),color,x,y,z)
  m.rotation.x=PI/2
  return m
}
function ring(parent,color,x,y,z,r,tube,n=28){
  return mesh(parent,new T.TorusGeometry(r,tube,7,n),color,x,y,z)
}
function arcShape(cx,cz,r1,r2,a0,a1,seg=26){
  const s=new T.Shape()
  for(let i=0;i<=seg;i++){
    const a=a0+(a1-a0)*i/seg,x=cx+sin(a)*r2,z=cz+cos(a)*r2
    if(i)s.lineTo(x,z);else s.moveTo(x,z)
  }
  for(let i=seg;i>=0;i--){
    const a=a0+(a1-a0)*i/seg,x=cx+sin(a)*r1,z=cz+cos(a)*r1
    s.lineTo(x,z)
  }
  s.closePath();return s
}
// Extrude a shape drawn in the room's x/z plane, standing upright.
function arcSlab(parent,color,shape,h,y,bevel=.04){
  const geo=new T.ExtrudeGeometry(shape,{depth:h,bevelEnabled:!!bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:4})
  geo.rotateX(PI/2)
  const m=mesh(parent,geo,color,0,y,0)
  return m
}

// Rounded arch standing in the x/y plane: flat jambs from `bottom` up to
// `spring`, then a semicircle of radius `halfWidth` around (cx, spring).
function archPath(cx,halfWidth,bottom,spring){
  const s=new T.Shape()
  s.moveTo(cx-halfWidth,bottom)
  s.lineTo(cx-halfWidth,spring)
  s.absarc(cx,spring,halfWidth,PI,0,true)
  s.lineTo(cx+halfWidth,bottom)
  s.closePath()
  return s
}
// A frame ring for the arched window: outer arch minus a smaller arch hole.
function archRingPath(cx,outerW,innerW,bottom,spring){
  const s=archPath(cx,outerW,bottom,spring)
  const h=new T.Path()
  h.moveTo(cx-innerW,bottom)
  h.lineTo(cx-innerW,spring)
  h.absarc(cx,spring,innerW,PI,0,true)
  h.lineTo(cx+innerW,bottom)
  h.closePath()
  s.holes.push(h)
  return s
}
function archFrame(parent,color,cx,outerW,innerW,bottom,spring,z,depth){
  const geo=new T.ExtrudeGeometry(archRingPath(cx,outerW,innerW,bottom,spring),{depth,bevelEnabled:true,bevelSize:.018,bevelThickness:.016,bevelSegments:2,curveSegments:14})
  return mesh(parent,geo,color,0,0,z)
}

// A soft radial falloff for the daylight pool on the floor. Guarded so the
// interior still builds headlessly in Node (no document) — the pool then
// simply relies on its flat opacity.
let glowTex
function softGlowTexture(){
  if(glowTex!==undefined)return glowTex
  if(typeof document==='undefined'){glowTex=null;return null}
  const c=document.createElement('canvas');c.width=c.height=128
  const x=c.getContext('2d')
  const g=x.createRadialGradient(64,64,3,64,64,64)
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.48,'rgba(255,255,255,.58)');g.addColorStop(1,'rgba(255,255,255,0)')
  x.fillStyle=g;x.fillRect(0,0,128,128)
  glowTex=new T.CanvasTexture(c)
  return glowTex
}

let zTex
function sleepTexture(){
  if(zTex)return zTex
  const c=document.createElement('canvas');c.width=c.height=96
  const x=c.getContext('2d')
  x.font='700 74px "Comic Sans MS","Segoe UI",sans-serif';x.textAlign='center';x.textBaseline='middle'
  x.lineWidth=12;x.lineJoin='round';x.strokeStyle='#c9822b';x.strokeText('z',48,53)
  x.fillStyle='#fff4b8';x.fillText('z',48,53)
  zTex=new T.CanvasTexture(c);zTex.colorSpace=T.SRGBColorSpace
  return zTex
}

// A soft feather silhouette with a rounded point, extruded a little so it
// still catches the room light. Used for the owl's short swept-back ear tufts.
function featherMesh(parent,color,len,w,depth=.05){
  const s=new T.Shape()
  s.moveTo(0,0)
  s.bezierCurveTo(-w*.56,len*.15,-w*.64,len*.58,-w*.34,len*.85)
  s.quadraticCurveTo(-w*.16,len*1.01,0,len)
  s.quadraticCurveTo(w*.16,len*1.01,w*.34,len*.85)
  s.bezierCurveTo(w*.64,len*.58,w*.56,len*.15,0,0)
  const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.016,bevelThickness:.012,bevelSegments:1,curveSegments:5})
  geo.translate(0,0,-depth/2)
  return mesh(parent,geo,color,0,0,0)
}

// A sculpted bird bill: a cone-like blank whose rings are re-shaped into a
// wide root that pinches quickly to a sharp tip, sweeps forward (+z) and hooks
// gently down (-y). One geometry/material for the upper mandible keeps the
// f3a23c token count at one. Local origin = centre of the root ring, the bill
// points down -y and forward +z.
function birdBeakGeometry({width=.34,depth=.27,length=.26,forward=.17,hook=.04}={}){
  const geo=new T.ConeGeometry(1,1,18,10,false)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const u=Math.max(0,Math.min(1,y+.5))
    const rad=Math.hypot(x,z)
    const dx=rad>1e-6?x/rad:0,dz=rad>1e-6?z/rad:0
    // A teardrop bill profile: a small hidden root between the eyes swells to
    // its widest at u≈.33 and then tapers smoothly to a sharp point. The sine
    // is linear near both ends so the root merges into the face and the tip
    // stays acute (no flat cone cap, no wide "wings" at the root).
    const taper=Math.sin(Math.PI*Math.pow(u,.62))
    pos.setXYZ(i,dx*(width/2)*taper,-length*u-hook*Math.pow(u,3),dz*(depth/2)*taper+forward*Math.pow(u,2.1))
  }
  geo.computeVertexNormals()
  geo.computeBoundingBox();geo.computeBoundingSphere()
  geo.type='BirdBeakGeometry'
  return geo
}

// One procedural white owl, reused at full size behind the counter and (scaled
// down) peeking through the owl window. Geometry and materials are created
// once; the per-frame update only moves existing parts / changes colours.
//
// The eyes are deliberately mounted proud of the face at z = .645 (head
// local), so the whole iris + highlight stack sits in front of the face mask
// instead of being half-buried in it. Each eye has a socket-sized upper lid
// (0xfff6e2) that slides down over the eye for dozing and blinking plus a
// lower lash arc for the closed-eye smile. The ear tufts are small clusters of
// rounded feathers swept up and back, not cones.
export function buildOwl({zzz=false}={}){
  const root=group()
  // feet and tail: mostly hidden, but they keep the silhouette grounded
  for(const s of [-1,1]){
    ball(root,0xf0a441,s*.27,.075,.17,.16,.075,.21,10)
    for(let j=-1;j<=1;j++)ball(root,0xf0a441,s*.27+j*.09,.062,.29,.05,.052,.075,8)
  }
  ball(root,0xffedc4,-.18,.41,-.44,.15,.28,.15,10).rotation.x=.36
  ball(root,0xffedc4,0,.43,-.47,.16,.30,.16,10).rotation.x=.4
  ball(root,0xffedc4,.18,.41,-.44,.15,.28,.15,10).rotation.x=.36

  const torso=group(root,0,.98,0)
  ball(torso,0xfffaf0,0,0,0,.70,.86,.57,22)
  ball(torso,0xfff0ce,0,-.05,.34,.47,.58,.25,18)
  // fluffy chest tufts
  for(const [x,y,z,w] of [[0,.25,.54,.13],[-.17,.10,.50,.11],[.17,.10,.50,.11],[0,-.10,.56,.11],[-.16,-.27,.49,.10],[.16,-.27,.49,.10]]){
    ball(torso,0xfff8e6,x,y,z,w,w*1.25,w*.62,10)
  }
  const wings=[]
  for(const s of [-1,1]){
    const w=group(torso,s*.64,.08,.02)
    w.rotation.z=-s*.30;w.rotation.x=.12
    ball(w,0xfff2d6,0,-.06,0,.18,.46,.31,14)
    ball(w,0xffe6bd,s*.02,-.38,.02,.12,.22,.20,11).rotation.z=-s*.12
    wings.push(w)
  }
  // golden star badge pinned on the chest. It sits a touch lower and further
  // forward than before so the bigger hooked beak has clear room above it;
  // the badge design, colours and count are unchanged.
  ring(torso,0xfff0b0,0,.02,.585,.155,.032,20)
  starMesh(torso,gold,0,.02,.59,.135,.045)
  ball(torso,0xfff3b4,0,.09,.64,.045,.045,.035,9)
  // little bow tails under the badge
  for(const s of [-1,1])box(torso,coral,s*.065,-.155,.635,.085,.14,.03,.022).rotation.z=s*.42

  const head=group(torso,0,.87,.06)
  ball(head,0xfffcf5,0,0,0,.74,.64,.62,22)
  // soft face mask: flatter than before so the eye fronts can sit on top of it
  const faceMask=ball(head,0xfff2da,0,-.02,.44,.565,.49,.225,18)
  // soft cheek fluff and forehead tufts
  for(const s of [-1,1])ball(head,0xfff6e3,s*.40,-.23,.37,.17,.125,.075,12)
  for(const [x,y,w] of [[-.14,.47,.10],[.03,.52,.115],[.19,.46,.095]])ball(head,0xfff5e0,x,y,.24,w,w*1.05,.11,10)

  // ear tufts: short pointed-round feather clusters, swept outward and back
  const earTufts=[]
  for(const s of [-1,1]){
    const tuft=group(head,s*.47,.47,.01)
    tuft.name=s<0?'owl-ear-L':'owl-ear-R'
    tuft.rotation.z=-s*.36
    tuft.rotation.x=-.4
    const add=(len,w,color,x,y,z,rz,rx,ry)=>{
      const f=featherMesh(tuft,color,len,w,.055)
      f.position.set(x,y,z)
      f.rotation.set(rx,ry,rz)
      f.name='owl-ear-feather'
      return f
    }
    add(.29,.15,0xffedc9,s*.055,-.035,-.055,-s*.17,.05,s*.34)
    add(.37,.15,0xfff7e4,0,0,-.015,-s*.05,.02,0)
    add(.27,.125,0xfffdf4,-s*.055,0,.045,s*.17,-.06,-s*.16)
    add(.19,.095,0xffedc9,s*.10,.015,.02,s*.34,.06,s*.4)
    ball(tuft,0xfff2d6,0,.025,0,.11,.10,.105,10)
    earTufts.push(tuft)
  }

  const eyes=[],eyelids=[],arcs=[],rims=[],globes=[]
  for(const s of [-1,1]){
    const eye=group(head,s*.29,.035,.645)
    eye.name=s<0?'owl-eye-L':'owl-eye-R'
    // The whole optical stack (socket rim, iris, pupil, highlights) lives in
    // one group so it can tuck away behind the closed upper lid. The rim only
    // tucks into the face at its back edge; the iris stack is entirely in
    // front of the cheek surface at this point.
    const globe=group(eye)
    // A soft cream socket, not a dark circular frame: the open eye reads as a
    // big amber owl eye rather than a pair of round spectacles.
    const rim=disc(globe,0xffe6bd,0,0,0,.245,.07,28)
    rim.name='owl-eye-rim-'+(s<0?'L':'R')
    rims.push(rim)
    disc(globe,0xffb42b,0,0,.036,.216,.04,28)
    disc(globe,0xffd052,0,0,.055,.166,.028,24)
    disc(globe,0x2a1815,0,0,.070,.114,.028,24)
    ball(globe,0xffffff,-.074,.086,.093,.054,.06,.024,10)
    ball(globe,0xffffff,.078,-.06,.089,.027,.031,.017,9)
    // socket-fitted upper lid: at rest it tucks above the eye; closing slides
    // it down over the iris and covers the socket rim so a dozing owl reads
    // as a soft closed lid with a lash arc, never as a pair of spectacles.
    const lid=ball(eye,0xfff6e2,0,.23,.11,.25,.252,.066,20)
    lid.name='owl-lid-'+(s<0?'L':'R')
    lid.userData.baseY=.252
    lid.visible=false
    // closed-eye lash arc across the lower lid (the sleepy smile)
    const arc=mesh(eye,new T.TorusGeometry(.2,.022,6,18,PI),0x6b3a27,0,.105,.168)
    arc.rotation.z=PI;arc.visible=false
    arc.name='owl-lash-'+(s<0?'L':'R')
    eyes.push(eye);eyelids.push(lid);arcs.push(arc);globes.push(globe)
  }
  // sculpted honey beak: wide root, pinched sharp tip, forward sweep and a
  // soft down-hook. The upper mandible stays one f3a23c mesh so the old
  // palette count still reads "one honey beak".
  const beak=mesh(head,birdBeakGeometry({width:.34,depth:.27,length:.25,forward:.14,hook:.05}),0xf3a23c,0,-.09,.635)
  beak.name='owl-beak'
  const lowerBeak=ball(head,0xe2a046,0,-.275,.665,.072,.052,.052,12)
  lowerBeak.name='owl-beak-lower'
  // soft sheen along the upper ridge + a root glint, and two tiny nares
  const sheen=ball(head,0xffd37a,0,-.225,.79,.03,.062,.018,10)
  sheen.rotation.x=.2;sheen.name='owl-beak-sheen'
  ball(head,0xffe6b4,0,-.158,.79,.042,.024,.018,10)
  for(const sd of [-1,1])ball(head,0xc27c38,sd*.052,-.16,.777,.016,.012,.01,8)
  // coral blush
  for(const s of [-1,1])ball(head,0xffb19f,s*.545,-.195,.445,.135,.082,.055,12)
  // tiny freckle dots on the cheeks
  for(const s of [-1,1])for(const j of [-1,1])ball(head,0xff8e7e,s*(.475+.06*j),-.125+.05*j,.50,.021,.021,.018,7)

  root.userData.owl={torso,head,faceMask,eyes,eyelids,arcs,rims,globes,earTufts,wings,beak,lowerBeak,sheen}

  let zzzGroup=null,zzzMats=null
  if(zzz&&typeof document!=='undefined'){
    zzzGroup=group(root)
    const map=sleepTexture()
    // orthographic room camera: sprite size attenuation would blow the little
    // "z" letters up to the viewport height, so keep them in world units.
    zzzMats=[0,1,2].map(()=>new T.SpriteMaterial({map,transparent:true,opacity:0,depthWrite:false,sizeAttenuation:false}))
    zzzGroup.userData.sprites=zzzMats.map((m,i)=>{
      const s=new T.Sprite(m);zzzGroup.add(s);return s
    })
  }

  const state={open:0,wokeUntil:-1,phase:.7,now:0,awake:false}
  function update(t,night,dt=.016){
    state.now=t
    const awake=!!night||t<state.wokeUntil
    state.awake=awake
    // A sleepy owl blinks slowly; the awake one blinks every few seconds.
    const cycle=(t+.9)%(awake?4.6:5.8)
    let target=awake?1:0
    if(awake&&cycle<.15)target=0
    if(!awake&&cycle<.1)target=.62
    state.open+=(target-state.open)*Math.min(1,dt*(awake?15:6))
    if(target===0&&state.open<.035)state.open=0
    const open=state.open
    const cover=Math.max(0,Math.min(1,1-open))
    for(const lid of eyelids){
      lid.visible=cover>.025
      if(lid.visible){
        lid.scale.y=lid.userData.baseY*Math.max(.035,cover)
        lid.position.y=.23*(1-cover)
      }
    }
    const sleeping=!awake||open<.5
    for(const globe of globes)globe.visible=cover<.72
    for(const rim of rims)rim.visible=cover<.72
    for(const arc of arcs)arc.visible=sleeping&&cover>.72
    // gentle breathing while dozing, a small tilt when awake
    const breath=Math.sin(t*1.55+state.phase)
    const sleep=Math.max(0,1-open)
    torso.scale.y=1+.018*breath*sleep
    torso.position.y=.98+.01*breath*sleep
    const tilt=awake?(t<state.wokeUntil?.13*Math.sin((t-state.wokeUntil+2.6)*3.4):.06*Math.sin(t*.92)):.025*Math.sin(t*.6)
    head.rotation.z+=(tilt-head.rotation.z)*Math.min(1,dt*6)
    head.rotation.x+=((awake?-.02:.06)-head.rotation.x)*Math.min(1,dt*3)
    for(const [i,w] of wings.entries()){
      const side=i?1:-1
      const rest=side*.30
      const flap=awake?(t<state.wokeUntil?.34*Math.max(0,Math.sin((t-state.wokeUntil+2.6)*7)):.035*Math.sin(t*1.3)):0
      w.rotation.z=-(rest+flap)*side
      w.rotation.x=.12+flap*.25
    }
    if(zzzGroup){
      const show=!awake&&cover>.35
      zzzGroup.visible=show
      if(show)for(const [i,s] of zzzGroup.userData.sprites.entries()){
        const f=(t*.24+i*.31+state.phase*.13)%1
        s.position.set(.62+i*.13+.11*Math.sin(t*.8+i*1.9),2.27+f*.82,.28)
        const k=.26+.24*f
        s.scale.set(k,k,1)
        zzzMats[i].opacity=(1-f)*Math.min(1,f*5)*.94
      }
    }
  }
  function wake(){state.wokeUntil=state.now+2.6}
  return {group:root,update,wake,state}
}

// A polyline ridge silhouette sitting on the window's bottom edge; used for
// the three layered hills seen through the big arch.
function ridgeShape(points,bottom){
  const s=new T.Shape()
  s.moveTo(points[0][0],bottom)
  for(const [x,y] of points)s.lineTo(x,y)
  s.lineTo(points[points.length-1][0],bottom)
  s.closePath()
  return s
}

// ---------------- the fourth indoor room ----------------
export function buildStarBankInterior(scene){
  const g=group(),rng=randomSequence(712)
  // honey plank floor. Lightened a little from the first pass so that the
  // shared store-level lighting reads as bright as the pet shop; the seams
  // and the darker under-board keep the plank rhythm.
  box(g,0xc58650,0,-.012,-.05,13.2,.04,9.0)
  const planks=[0xf0b878,0xf7c58a,0xf2b97c,0xfbd098,0xefb070,0xf5c186]
  for(let i=0;i<22;i++){
    const z=-4.45+(i+.5)*.405
    box(g,planks[i%planks.length],0,.012,z,13.05,.04,.395,.012)
  }
  // central runner rug: deep teal border, mint and cream panels, gold stars
  box(g,pine,.3,.046,2.5,2.35,.03,3.45,.11)
  box(g,mint,.3,.064,2.5,2.08,.012,3.18,.09)
  box(g,cream,.3,.073,2.5,1.74,.012,2.84,.07)
  for(const z of [1.55,2.5,3.45]){
    starMesh(g,gold,.3,.084,z,.17,.016,0).rotation.x=-PI/2
    for(const s of [-1,1])starMesh(g,honey,.3+s*.5,.084,z,.07,.012,s*.2).rotation.x=-PI/2
  }
  for(const z of [2.02,2.98])for(const s of [-1,1])ball(g,mint,.3+s*.33,.08,z,.045,.045,.018,8)

  // ---- walls: pale blue / milk vertical stripes over a light honey wainscot ----
  const wallCream=0xfff7e4
  box(g,wallCream,0,2.35,-4.64,13.1,4.7,.18,.06)
  for(const s of [-1,1])box(g,wallCream,s*6.56,2.35,-.15,.18,4.7,8.85,.06)
  {
    const S=bankLayout.stripes, cols=[S.paleBlue,S.milk]
    for(let i=0;i<S.backCount;i++){
      const x=-6.25+i*S.width
      box(g,cols[i%2],x,S.bottom+(S.top-S.bottom)/2,-4.55,S.width,S.top-S.bottom,.02)
    }
    for(const s of [-1,1])for(let i=0;i<S.sideCount;i++){
      const z=-4.25+i*S.width
      box(g,cols[(i+(s>0?1:0))%2],s*6.46,S.bottom+(S.top-S.bottom)/2,z,.02,S.top-S.bottom,S.width)
    }
    // cream crown moulding closes the stripes off under the ceiling
    box(g,0xffefcc,0,4.6,-4.49,12.95,.18,.16,.04)
    for(const s of [-1,1])box(g,0xffefcc,s*6.43,4.6,-.15,.16,.18,8.8,.04)
  }
  // honey wainscot on the back and side walls
  box(g,honeyWood,0,.58,-4.52,12.95,1.05,.09,.035)
  for(const s of [-1,1])box(g,honeyWood,s*6.44,.58,-.15,.09,1.05,8.6,.035)
  box(g,0xffe8ba,0,1.115,-4.50,13.0,.09,.12,.03)
  for(const s of [-1,1])box(g,0xffe8ba,s*6.42,1.115,-.15,.12,.09,8.65,.03)
  for(const y of [.16]){box(g,bark,0,y,-4.49,13.02,.18,.12,.03);for(const s of [-1,1])box(g,bark,s*6.41,y,-.15,.12,.18,8.65,.03)}
  // wainscot battens
  for(let x=-5.4;x<=5.45;x+=1.35)box(g,0xe9ad66,x,.59,-4.462,.055,.84,.045,.02)
  // corner posts (the old interior bay posts would cut through the wide window
  // and the gallery wall, so only the room's corner timbers remain)
  for(const s of [-1,1])for(const z of [-4.55,4.32])box(g,honeyWood,s*6.48,2.35,z,.17,4.62,.17,.04)
  for(const s of [-1,1])box(g,honeyWood,s*6.48,2.35,-.12,.16,4.62,.15,.04)
  // a small constellation of gold stars on the striped wall left of the window
  for(const [x,y,s] of bankLayout.wallStars){
    starMesh(g,gold,x,y,-4.52,s,.026,0).rotation.x=-PI/2
  }
  for(const [x,y] of bankLayout.wallDots){
    ball(g,0xffe08a,x,y,-4.52,.04,.04,.024,8)
  }

  // ---- left rear wall: the eight star-savings jars, moved from centre ----
  {
    const sh=bankLayout.shelf
    const s=group(g,sh.x,.71,-4.32)
    s.scale.setScalar(sh.scale)
    box(s,0xfff2d6,0,3.55,-.20,3.85,1.62,.07,.025)
    for(const sd of [-1,1])box(s,honeyWood,sd*1.98,3.55,.02,.17,1.78,.5,.045)
    for(const y of [2.95,3.66,4.34]){box(s,honeyWood,0,y,.02,4.1,.12,.55,.04);box(s,0xffe6b6,0,y+.065,.04,4.02,.045,.5,.02)}
    for(const x of [-.98,0,.98])box(s,honeyWood,x,3.64,.02,.11,1.42,.46,.03)
    // 4 large jars on the bottom tier, 4 small ones on top (8 in total)
    const jars=[
      [-1.47,3.02,.92,0xfff5dc],[-.49,3.02,.92,0xffe9b3],[.49,3.02,.92,0xdff7ec],[1.47,3.02,.92,0xffe8d2],
      [-1.46,3.74,.66,0xfff2cf],[-.49,3.74,.66,0xffe9b3],[.49,3.74,.66,0xdff7ec],[1.46,3.74,.66,0xffe8d2]
    ]
    for(const [x,y,z,c] of jars)piggy(s,x,y,.12,z,c)
    // a little tray of star coins tucked in front
    for(let i=0;i<4;i++)disc(s,gold,-.32+i*.18,3.075,.40,.075,.025,14).rotation.x=PI/2
    for(let i=0;i<3;i++)disc(s,0xffd45a,.42+i*.16,3.075,.40,.06,.025,14).rotation.x=PI/2
    // star crest on the shelf top
    starMesh(s,gold,0,4.56,.05,.17,.05)
    for(const sd of [-1,1])ball(s,goldLight,sd*.28,4.5,.06,.045,.045,.04,8)
    // mint plaque under the shelf (only a star + dots, no lettering)
    box(g,pine,sh.x,2.62,-4.49,1.46,.23,.055,.03)
    starMesh(g,gold,sh.x-.54,2.62,-4.442,.074,.022)
    for(const dx of [.22,.36,.5,.64])ball(g,0xfff4cf,sh.x+dx,2.62,-4.436,.026,.026,.02,7)
  }

  // ---- centre rear wall: one big arched window, axis x = 0 ----
  const W=bankLayout.window
  {
    // layered frame: cream plaster outer arch, honey timber, gold trim
    archFrame(g,cream,W.x,W.outerHalfWidth,W.outerHalfWidth-.14,W.bottom-.02,W.spring,-4.535,.10)
    archFrame(g,honeyWood,W.x,W.outerHalfWidth-.14,W.halfWidth+.03,W.bottom-.02,W.spring,-4.49,.13)
    archFrame(g,goldLight,W.x,W.halfWidth+.03,W.halfWidth,W.bottom-.02,W.spring,-4.45,.125)
    // wide chunky sill + brackets
    box(g,honeyWood,W.x,1.365,-4.33,5.3,.14,.42,.055)
    box(g,0xffe9bd,W.x,1.442,-4.28,5.14,.055,.36,.025)
    for(const bx of [-2.14,-.72,.72,2.14])box(g,honeyDeep,W.x+bx,1.25,-4.37,.13,.2,.22,.03)
    // gold star crest sitting on the arch apex + two small dots
    starMesh(g,gold,W.x,4.39,-4.34,.12,.035)
    for(const sd of [-1,1])ball(g,goldLight,W.x+sd*.34,4.32,-4.355,.045,.045,.035,8)

    // three layers of rolling mint hills inside the pane
    const far=[[-2.33,1.86],[-2.08,2.3],[-1.75,2.62],[-1.35,2.74],[-.9,2.62],[-.42,2.4],[.08,2.52],[.58,2.73],[1.08,2.66],[1.58,2.46],[2,2.18],[2.33,1.84]]
    const mid=[[-2.33,1.7],[-2.02,2.05],[-1.6,2.2],[-1.2,2.02],[-.7,1.86],[-.2,2],[.3,2.2],[.8,2.1],[1.25,1.86],[1.7,1.94],[2.05,2.1],[2.33,1.68]]
    const near=[[-2.33,1.58],[-1.9,1.8],[-1.5,1.76],[-1.05,1.64],[-.55,1.74],[-.05,1.82],[.45,1.68],[.95,1.7],[1.4,1.82],[1.85,1.72],[2.33,1.56]]
    mesh(g,new T.ShapeGeometry(ridgeShape(far,W.bottom-.005),16),0xaee6d4,0,0,-4.512)
    mesh(g,new T.ShapeGeometry(ridgeShape(mid,W.bottom-.005),16),0x95dec8,0,0,-4.508)
    mesh(g,new T.ShapeGeometry(ridgeShape(near,W.bottom-.005),16),0x82d3bd,0,0,-4.504)
    // little rounded trees on the near hills
    for(const [tx,ty,k] of [[-1.62,1.98,.9],[-.78,1.83,.75],[.72,1.88,.85],[1.38,2,.8],[1.9,1.86,.7]]){
      const tr=group(g,W.x+tx,ty,-4.49);tr.scale.setScalar(k)
      box(tr,0xa9764e,0,-.05,0,.045,.18,.04,.012)
      ball(tr,0x5dbb8d,0,.09,0,.13,.14,.05,10)
      ball(tr,0x77cfa2,0,.16,.01,.09,.10,.045,9)
    }
    // puffy clouds drifting across the sky
    for(const [cx,cy,k] of [[-1,3.23,.82],[-.15,3.5,.78],[.72,3.08,.9],[1.55,2.74,.76],[-2.02,2.62,.6]]){
      const cl=group(g,W.x+cx,cy,-4.49)
      ball(cl,0xfffdf4,-.16*k,0,0,.18*k,.09*k,.04,12)
      ball(cl,0xffffff,0,.04*k,0,.21*k,.13*k,.045,12)
      ball(cl,0xfffdf4,.17*k,0,0,.16*k,.09*k,.04,12)
    }
    // mullions: transom at the spring line, three lower panes, sunburst fan
    const mz=-4.395
    box(g,honeyWood,W.x,W.spring,mz,4.64,.075,.1,.025)
    for(const sd of [-1,1])box(g,honeyWood,W.x+sd*1.16,(W.bottom+W.spring)/2,mz,.062,W.spring-W.bottom,.1,.02)
    for(const deg of [30,60,90,120,150]){
      const a=deg*PI/180,ex=W.x+Math.cos(a)*W.halfWidth,ey=W.spring+Math.sin(a)*W.halfWidth
      stick(g,honeyWood,[W.x,W.spring,mz],[ex,ey,mz],.026,.026,6)
    }
    disc(g,goldLight,W.x,W.spring,mz+.035,.1,.04,20)
    starMesh(g,gold,W.x,W.spring,mz+.065,.055,.018)
  }

  // ---- right rear wall: one full-height achievement gallery wall ----
  {
    const A=bankLayout.achievementWall,cx=(A.x1+A.x2)/2
    // painted mint panel + lighter inset field, from dado to top line
    box(g,0xcdebe6,cx,2.85,-4.532,A.x2-A.x1+.04,3.44,.035,.02)
    box(g,0xdcf3ee,cx,2.86,-4.512,A.x2-A.x1-.44,3.08,.018,.015)
    // wooden frame: posts, heavy top rail, bottom rail + skirting
    for(const x of [A.x1+.08,A.x2-.08])box(g,honeyWood,x,2.86,-4.45,.16,3.46,.24,.045)
    box(g,honeyWood,cx,A.top,-4.44,A.x2-A.x1+.04,.18,.26,.05)
    box(g,0xffe3a3,cx,A.top+.07,-4.43,A.x2-A.x1+.1,.055,.26,.022)
    box(g,honeyWood,cx,A.bottom+.08,-4.45,A.x2-A.x1+.04,.16,.24,.04)
    box(g,0xffe3a3,cx,A.bottom+.17,-4.46,A.x2-A.x1-.14,.05,.2,.022)
    box(g,goldLight,cx,A.bottom+.205,-4.475,A.x2-A.x1-.3,.018,.05,.012)
    // slim gallery return wrapping onto the right side wall at the corner
    box(g,0xcdebe6,6.452,2.86,-3.86,.025,3.42,1.24,.012)
    box(g,0xdcf3ee,6.448,2.86,-3.86,.022,3.06,1.08,.012)
    box(g,honeyWood,6.43,A.top,-3.9,.19,.18,1.36,.04)
    box(g,honeyWood,6.43,A.bottom+.08,-3.9,.19,.16,1.36,.04)
    box(g,honeyWood,6.43,2.86,-3.2,.19,3.46,.13,.04)
    for(const sy of [3.98,2.34])starMesh(g,gold,6.455,sy,-3.86,.062,.02,0).rotation.y=-PI/2
    // three display shelves with a raised lip and little brackets
    for(const y of A.shelves){
      box(g,honeyWood,cx,y,-4.39,3.3,.085,.3,.03)
      box(g,0xffe8b5,cx,y+.055,-4.37,3.24,.026,.24,.016)
      box(g,honeyDeep,cx,y-.035,-4.245,3.34,.055,.055,.02)
      for(const bx of [cx-1.42,cx,cx+1.42])box(g,0xe4a65d,bx,y-.11,-4.47,.12,.15,.2,.03)
      for(const sx of [cx-1.56,cx+1.56])starMesh(g,goldLight,sx,y+.005,-4.216,.042,.018)
    }
    // title plaque pinned to the front of the top rail (star + dots only)
    box(g,pine,cx,A.top-.01,-4.285,1.5,.145,.07,.035)
    starMesh(g,gold,cx-.58,A.top-.01,-4.238,.062,.022)
    for(const dx of [.04,.18,.32,.46])ball(g,0xfff4cf,cx+dx,A.top-.01,-4.238,.024,.024,.02,7)

    const palettes=[[0xffc52f,0xffe07a],[0xe9e4c8,0xfff8dd],[0xffb38c,0xffd2b4],[0x8fe0cb,0xd8fff2]]
    const ribbons=[teal,coral,pine]
    for(const s of A.slots){
      const i=s.row*A.cols.length+s.col
      if(s.earned){
        const [base,light]=palettes[i%palettes.length]
        const rib=ribbons[i%ribbons.length]
        // pin + twin ribbon tails, then the medal plate
        ball(g,goldLight,s.x,s.y+.3,-4.5,.032,.032,.032,8)
        for(const sd of [-1,1])box(g,rib,s.x+sd*.043,s.y+.19,-4.5,.07,.19,.032,.018).rotation.z=sd*.18
        disc(g,base,s.x,s.y,-4.485,.155,.055,22)
        ring(g,light,s.x,s.y,-4.44,.155,.028,22)
        starMesh(g,earnedColor(i,s.col),s.x,s.y,-4.405,.078,.024)
        for(const sd of [-1,1])ball(g,light,s.x+sd*.205,s.y+.022,-4.45,.03,.03,.024,7)
      }else{
        // waiting slot: dashed ring, pale blank disc and a faint star
        ball(g,goldLight,s.x,s.y+.28,-4.5,.026,.026,.026,7)
        disc(g,0xf3e6c4,s.x,s.y,-4.485,.145,.04,20)
        ring(g,0xffe6a8,s.x,s.y,-4.44,.155,.022,22)
        for(let k=0;k<8;k++){const a=k*PI/4+PI/8;ball(g,0xffe6a8,s.x+Math.cos(a)*.185,s.y+Math.sin(a)*.185,-4.45,.021,.021,.02,7)}
        starMesh(g,0xffe8b0,s.x,s.y,-4.415,.068,.018)
      }
    }
    // small gold star accents on the top rail corners
    for(const sx of [A.x1+.32,A.x2-.32])starMesh(g,gold,sx,A.top-.005,-4.3,.05,.02)
  }

  // ---- left of the curved counter: small task board, facing the entrance ----
  const TB=bankLayout.tasks
  {
    const b=group(g,TB.x,0,TB.z)
    b.rotation.y=TB.rotY
    b.rotation.x=-.045
    b.scale.setScalar(1.12)
    // short feet + two honey posts
    for(const sd of [-1,1]){
      box(b,bark,sd*.42,.045,.02,.15,.09,.34,.035)
      box(b,wood,sd*.42,.32,0,.085,.58,.085,.028)
      ball(b,goldLight,sd*.42,.64,.01,.055,.055,.045,9)
    }
    // frame and paper face
    box(b,wood,0,.98,0,1.16,1.0,.10,.055)
    box(b,0xffe6b0,0,.98,.055,1.06,.9,.055,.045)
    box(b,cream,0,.98,.09,1.0,.84,.035,.028)
    // mint header strip with a tiny gold star (no lettering anywhere)
    box(b,pine,0,1.28,.11,.86,.125,.04,.025)
    starMesh(b,gold,-.32,1.28,.138,.065,.022)
    for(const dx of [.16,.24,.32])ball(b,0xfff4cf,dx,1.28,.14,.024,.024,.018,7)
    // little ledge and top star
    box(b,honeyDeep,0,.505,.075,1.1,.06,.18,.025)
    starMesh(b,gold,0,1.505,.03,.1,.035)
    for(const sd of [-1,1])ball(b,goldLight,sd*.42,1.49,.02,.04,.04,.035,8)

    // two pinned paper cards, filled only with checkbox / dash / dot placeholders
    const cards=[[-.235,.875,-.04,0xfffdf5],[.235,.885,.035,0xfff8e8]]
    for(const [cx,cy,rot,paper] of cards){
      const p=group(b,cx,cy,.115)
      p.rotation.z=rot
      box(p,paper,0,0,0,.42,.56,.028,.028)
      // pins
      for(const sd of [-1,1])ball(p,goldLight,sd*.15,.23,.022,.032,.032,.025,8)
      const checkbox=(x,y)=>{
        box(p,0x3f9e90,x,y,.022,.09,.09,.018,.02)
        box(p,0xfffdf7,x,y,.032,.058,.058,.012,.014)
      }
      const dash=(x,y,w)=>box(p,0xb9a384,x,y,.022,w,.032,.012,.014)
      const dot=(x,y)=>ball(p,0xd7a05b,x,y,.024,.03,.03,.018,8)
      checkbox(-.125,.155);dash(.055,.155,.15)
      dot(-.125,.015);dash(.055,.015,.19)
      checkbox(-.125,-.125);dash(.055,-.125,.105)
      dot(-.125,-.235);dash(.055,-.235,.16)
      // one tiny decorative sticker, still only a dot / star shape
      if(cx>0)starMesh(p,gold,.155,-.215,.026,.05,.016)
    }
  }

  // ---- curved honey counter with mint top ----
  const C=bankLayout.counter
  arcSlab(g,wood,arcShape(C.x,C.z,1.98,2.64,-.95,.95),.07,.085,.02)
  arcSlab(g,0xe6ac64,arcShape(C.x,C.z,2.0,2.58,-.95,.95),.78,.84,.05)
  arcSlab(g,0xffd587,arcShape(C.x,C.z,2.54,2.68,-.95,.95),.08,.92,.02)
  arcSlab(g,goldLight,arcShape(C.x,C.z,2.42,2.69,-.95,.95),.08,.92,.03)
  arcSlab(g,0x98efd6,arcShape(C.x,C.z,1.92,2.73,-.95,.95),.1,.96,.035)
  arcSlab(g,mint,arcShape(C.x,C.z,1.99,2.68,-.95,.95),.03,.975,.012)
  // vertical raised panels + gold stars along the curved front
  for(const a of [-.82,-.62,-.42,-.22,-.02,.18,.38,.58,.78]){
    const p=group(g,C.x+sin(a)*2.585,.46,C.z+cos(a)*2.585);p.rotation.y=a
    box(p,0xf3bd79,0,0,0,.11,.58,.05,.025)
  }
  for(const a of [-.62,-.2,.22,.62]){
    const p=group(g,C.x+sin(a)*2.6,.55,C.z+cos(a)*2.6);p.rotation.y=a
    starMesh(p,gold,0,0,.035,.125,.03)
  }
  // items on the counter
  {
    const top=.99
    // bell
    const bell=group(g,C.x+sin(.22)*2.25,top,C.z+cos(.22)*2.25)
    cyl(bell,gold,0,.03,0,.14,.16,.06,16);ball(bell,0xffd55b,0,.09,0,.11,.105,.11,14);ball(bell,gold,0,.2,0,.045,.05,.045,9)
    // ledger
    const book=group(g,C.x+sin(-.3)*2.28,top,C.z+cos(-.3)*2.28);book.rotation.y=-.28
    box(book,teal,0,.045,0,.45,.08,.32,.02);box(book,cream,0,.095,0,.39,.045,.27,.02);box(book,gold,0,.125,0,.27,.02,.045,.01)
    box(book,0xffe5a2,-.15,.13,.12,.11,.015,.07,.01).rotation.y=.28
    // star coins
    for(let i=0;i<4;i++)disc(g,gold,C.x+sin(.56)*2.42+(i-1.5)*.02,top+.02+i*.018,C.z+cos(.56)*2.42,.085,.03,16)
    for(let i=0;i<2;i++)starMesh(g,goldLight,C.x+sin(.36)*2.45,top+.015+i*.02,C.z+cos(.36)*2.45,.075,.02)
    // tiny plant / quill pot near the left end
    const pot=group(g,C.x+sin(-.66)*2.3,top,C.z+cos(-.66)*2.3)
    cyl(pot,0xffe5b2,0,.075,0,.09,.11,.15,12)
    for(const sd of [-1,0,1])ball(pot,0x58bd74,sd*.055,.19,.01,.045,.12,.04,8).rotation.z=sd*.4
  }

  // (the old pendant lamp — cord, shade, bulb, gold ring, star charms — is
  // gone; the bank now uses the same warm, lamp-free store lighting.)

  // potted plants at the two front corners
  for(const sd of [-1,1]){
    const p=group(g,sd*5.95,0,3.68)
    cyl(p,0xe9904a,0,.19,0,.26,.19,.38,14)
    cyl(p,0xffd27e,0,.4,0,.28,.25,.06,14)
    for(const [dx,dz,r] of [[0,0,.26],[-.2,.05,.19],[.2,.06,.2],[-.1,-.16,.2],[.12,-.18,.17]]){
      ball(p,0x55b965,dx,.58+Math.abs(dx)*.3,dz,r,r*.95,r,9)
      ball(p,0x87d65c,dx+.04,.78+Math.abs(dx)*.3,dz+.02,r*.44,r*.45,r*.44,7)
    }
    starMesh(p,gold,.0,.94,0,.1,.03)
  }

  // owl behind the counter, facing the door
  const owl=buildOwl({zzz:true})
  owl.group.position.set(bankLayout.owl.x,bankLayout.owl.y,bankLayout.owl.z)
  owl.group.scale.setScalar(bankLayout.owl.scale)
  const room=batch(g)
  room.name='star-bank'
  room.userData.bankLayout=bankLayout
  scene.add(room,owl.group)

  // ---- dynamic window sky, glass, sun/moon/stars and floor light spill ----
  let last=0,darkNow=0,applyDark=()=>{}
  const skyGeo=new T.ShapeGeometry(archPath(W.x,W.halfWidth,W.bottom,W.spring),20)
  {
    const pos=skyGeo.attributes.position
    const t=new Float32Array(pos.count)
    for(let i=0;i<pos.count;i++)t[i]=Math.max(0,Math.min(1,(pos.getY(i)-W.bottom)/(W.top-W.bottom)))
    const dayTop=new T.Color(0x78caf5),dayBottom=new T.Color(0xf2fcff)
    const nightTop=new T.Color(0x1a214d),nightBottom=new T.Color(0x55589a)
    const day=new Float32Array(pos.count*3),night=new Float32Array(pos.count*3)
    const c=new T.Color()
    for(let i=0;i<pos.count;i++){
      c.copy(dayBottom).lerp(dayTop,t[i]);day[i*3]=c.r;day[i*3+1]=c.g;day[i*3+2]=c.b
      c.copy(nightBottom).lerp(nightTop,t[i]);night[i*3]=c.r;night[i*3+1]=c.g;night[i*3+2]=c.b
    }
    const colors=new Float32Array(pos.count*3)
    skyGeo.setAttribute('color',new T.BufferAttribute(colors,3))
    const sky=new T.Mesh(skyGeo,new T.MeshBasicMaterial({vertexColors:true,fog:false}))
    sky.position.z=-4.53
    sky.name='star-bank-sky'
    sky.userData.day=day
    sky.userData.night=night
    sky.userData.tint=t
    sky.userData.dark=0
    // the glass is an almost-transparent veil in front of the pane
    const glass=new T.Mesh(skyGeo,new T.MeshBasicMaterial({color:0xe2f7ff,transparent:true,opacity:.16,depthWrite:false,fog:false}))
    glass.position.z=-4.45
    glass.renderOrder=1
    glass.name='star-bank-window-glass'
    const glow=new T.Mesh(skyGeo,new T.MeshBasicMaterial({color:0xffdf9c,transparent:true,opacity:0,depthWrite:false,fog:false}))
    glow.position.z=-4.445
    glow.renderOrder=2
    glow.name='star-bank-window-glow'
    // daytime sun in the upper-left of the arch (the moon mirrors it at night)
    const sun=new T.Mesh(new T.CircleGeometry(.17,24),new T.MeshBasicMaterial({color:0xfff1b4,fog:false}))
    sun.position.set(W.x-1.5,3.15,-4.492);sun.name='star-bank-window-sun'
    const halo=new T.Mesh(new T.CircleGeometry(.3,24),new T.MeshBasicMaterial({color:0xfff4c8,transparent:true,opacity:.35,depthWrite:false,fog:false}))
    halo.position.set(W.x-1.5,3.15,-4.494);halo.name='star-bank-window-halo'
    // night sky: moon with two craters and a handful of small stars
    const nightSky=group(scene);nightSky.name='star-bank-window-night'
    const moonMat=new T.MeshBasicMaterial({color:0xfff2c0,fog:false})
    const moon=new T.Mesh(new T.CircleGeometry(.16,24),moonMat)
    moon.position.set(W.x+1.55,3.2,-4.5);nightSky.add(moon)
    for(const [dx,dy,r] of [[.055,.045,.034],[-.05,-.045,.024]]){
      const crater=new T.Mesh(new T.CircleGeometry(r,12),new T.MeshBasicMaterial({color:0xf4dfa2,fog:false}))
      crater.position.set(W.x+1.55+dx,3.2+dy,-4.497);nightSky.add(crater)
    }
    const starMat=new T.MeshBasicMaterial({color:0xfff2b8,fog:false})
    const starGeo=new T.ShapeGeometry(starShape(1,.34),8)
    for(const [dx,dy,k] of [[-2,2.95,.036],[-1.95,2.55,.026],[-1.2,3.78,.03],[-.7,4.02,.036],[-.05,3.62,.024],[.35,4.05,.03],[.85,3.72,.034],[1.25,3.48,.026],[1.95,3.02,.036],[2.08,2.62,.026],[1,2.45,.022],[-1.55,2.36,.022],[.15,2.4,.024]]){
      const st=new T.Mesh(starGeo,starMat)
      st.position.set(W.x+dx,dy,-4.505);st.scale.setScalar(k);nightSky.add(st)
    }
    nightSky.visible=false
    // soft window light spilling on the floor below the big pane
    const poolMat=new T.MeshBasicMaterial({map:softGlowTexture(),color:0xe4f6ff,transparent:true,opacity:.24,depthWrite:false,blending:T.AdditiveBlending,fog:false})
    const pool=new T.Mesh(new T.PlaneGeometry(1,1),poolMat)
    pool.rotation.x=-PI/2
    pool.scale.set(5.4,1.9,1)
    pool.position.set(W.x,.045,-2.55)
    pool.renderOrder=1
    pool.name='star-bank-window-light'
    scene.add(sky,glass,glow,sun,halo,pool)

    const dayGlass=new T.Color(0xe4f8ff),nightGlass=new T.Color(0xa9c2ff)
    const dayPool=new T.Color(0xcdeeff),nightPool=new T.Color(0x6c7fd0)
    const dayHalo=new T.Color(0xffe3a6)
    const dayArr=sky.userData.day,nightArr=sky.userData.night,attr=skyGeo.attributes.color
    applyDark=(d)=>{
      sky.userData.dark=d
      for(let i=0;i<attr.count*3;i++)attr.array[i]=dayArr[i]+(nightArr[i]-dayArr[i])*d
      attr.needsUpdate=true
      glass.material.color.copy(dayGlass).lerp(nightGlass,d)
      glass.material.opacity=.16-.05*d
      glow.material.color.copy(dayHalo)
      glow.material.opacity=.16*d
      pool.material.color.copy(dayPool).lerp(nightPool,d)
      pool.material.opacity=.24-.15*d
      sun.visible=halo.visible=d<.55
      nightSky.visible=d>=.55
    }
    applyDark(0)
  }

  function update(t,happy=false,open=false,night=false){
    const dt=Math.min(.08,Math.max(0,t-last))||.016
    last=t
    const target=night?1:0
    darkNow+=(target-darkNow)*Math.min(1,dt*3.6)
    if(Math.abs(target-darkNow)<.002)darkNow=target
    applyDark(darkNow)
    owl.update(t,night,dt)
  }
  update.dark=()=>darkNow
  update.wakeOwl=()=>owl.wake()
  return update
}

function earnedColor(i,side){
  // a quiet gold / silver / coral / mint variance keeps the medals from being
  // stamped from one mould
  return [0xfff5c2,0xfff8e4,0xffecd2,0xe7fff4][(i+(side>0?1:0))%4]
}

function piggy(parent,x,y,z,s,color){
  const p=group(parent,x,y,z);p.scale.setScalar(s)
  ball(p,color,0,.24,0,.285,.27,.245,16)
  cyl(p,color,0,.43,0,.155,.215,.12,14)
  cyl(p,honey,0,.505,0,.19,.2,.07,14)
  ball(p,goldLight,0,.55,0,.05,.045,.05,9)
  box(p,0x8a5a2c,0,.542,0,.13,.02,.035,.01)
  starMesh(p,gold,0,.23,.242,.105,.028)
  for(const sd of [-1,1])ball(p,color,sd*.13,.045,.015,.09,.05,.1,8)
  // a coin peeking in at the top and a painted dot highlight
  disc(p,0xffd75d,.085,.34,.20,.045,.025,12)
  ball(p,0xffffff,-.095,.33,.21,.028,.045,.024,7)
}
