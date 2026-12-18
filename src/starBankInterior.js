import * as T from 'three'
import {group, mesh, ball, box, cyl, stick, batch, TAU, randomSequence} from './shapes.js'
import {roomTilt} from './indoorWalk.js'
import {icon} from './icons.js'

// Where the girl, her companion and the clickable spots live in the fourth
// indoor room. Coordinates use the same 17.4 × 11.6 room space as the cottage,
// store and library, so floorPoint() and the camera need no special case.
// The bank is now a vintage "time bank archive": a centred curved counter with
// the owl behind it (x=0). `tasks` and `achievements` sit on the counter's
// two inner stands (left / right of the owl); `left` / `right` stay on the
// walkable side wings so the room walk still has two side goals.
export const bankSpots={
  girl:[.15,3.5],
  pet:[-1.55,3.42],
  owl:[0,-.42],
  tasks:[-1.5,1.32],
  achievements:[1.5,1.32],
  left:[-3.3,-1.2],
  right:[4.4,-1.2]
}

// The eight counter items in the exact left → right order requested:
// hourglass · brass clock · time-contract scroll · daily-task stand ·
// achievement books · silver quill · brass seal · starlight jar.
// `tasks` and `books` sit at the same depth near the owl (left / right).
export const bankCounterItems=[
  {id:'hourglass',x:-2.50,z:.07},
  {id:'deskClock',x:-2.22,z:.44},
  {id:'scroll',x:-1.93,z:.72},
  {id:'tasks',x:-1.50,z:1.32},
  {id:'books',x:1.50,z:1.32},
  {id:'quill',x:1.93,z:.72},
  {id:'seal',x:2.22,z:.44},
  {id:'starJar',x:2.50,z:.07}
]

// Layout shared by the built archive room and the revision tests.
export const bankLayout={
  wall:{back:-4.64,side:6.56,top:4.7,wainscotTop:1.08},
  // centred light-beige curved counter: outer radius 3.32 at ±.98 rad →
  // 5.515 wide, 0.76 deep; top surface at y = 1.0.
  counter:{x:0,z:-1.55,outerRadius:3.32,innerRadius:2.56,angle:.98,width:5.515,depth:.76,top:1.0},
  owl:{x:0,y:.03,z:-.42,scale:.93},
  counterItems:bankCounterItems,
  // tall, dark archive cabinets either side of the centre archway: 4 tiers ×
  // 4 items, top tier = 8 time capsules, the other 24 are numbered archive
  // boxes (01–32 with geometric brass digits).
  archive:{
    cabinets:[{x1:-6.05,x2:-1.42,top:3.72},{x1:1.42,x2:6.05,top:3.72}],
    tiers:4,itemsPerTier:4,boxes:24,capsules:8,firstNumber:1,lastNumber:32,
    shelfY:[.48,1.28,2.08,2.88],tierY:[.79,1.59,2.39,3.19]
  },
  // faint blue spacetime portal arch in the middle of the back wall; purely
  // decorative, its rim glow and light beads drift slowly (off for reduced motion).
  portal:{x:0,bottom:.2,spring:2.66,outerHalf:1.34,innerHalf:.96,top:4.0,
    glowInner:.985,glowOuter:1.065,beads:12,beadSpeed:.052,cycle:9},
  // round wall clocks above the cabinets: alternating big / small sizes
  clocks:[{x:-4.60,y:4.14,r:.34},{x:-2.92,y:4.18,r:.2},{x:-5.82,y:4.18,r:.16},
    {x:4.60,y:4.14,r:.34},{x:2.92,y:4.18,r:.2},{x:5.82,y:4.18,r:.16}],
  floor:{tile:.68,cols:19,rows:13,colors:[0xfbf4e3,0xe4f0ec],medallion:{x:0,z:2.65,r:1.5}},
  cornerHourglasses:[[-5.95,3.35],[5.95,3.35]],
  pendant:false
}

// Hotspot boxes for bankView(): the owl's head+chest, the task stand on the
// counter's left inner side, and the achievement books on its right.
// x is the overlay anchor (label centre) and z the anchor depth. Checked at
// 1280×800 and 390×844: no two boxes intersect, and each box covers its item.
export const bankHotspots={
  owl:{x:0,y:1.8,z:-.42,w:1.9,h:2.5},
  tasks:{x:-1.68,y:.34,z:1.32,w:1.4,h:1.9},
  achievements:{x:1.68,y:.34,z:1.32,w:1.4,h:1.9}
}

// The three touch targets required by the banking UI, reusing home.css's
// .home-world / .at-home / .furniture / .home-sign / .home-exit classes.
export function bankView(){
  const sn=Math.sin(roomTilt),cs=Math.cos(roomTilt)
  const anchor=(x,y,z,w,h)=>{
    const cx=x,cy=z*sn-(y-1.55)*cs
    return 'style="--x:'+cx+';--y:'+cy+';--w:'+w+';--h:'+h+'"'
  }
  const button=(act,content,cls,label)=>'<button type="button" data-act="'+act+'" class="'+cls+'" aria-label="'+label+'">'+content+'</button>'
  const spot=(act,ico,label,aria,x,y,z,w,h,cls)=>'<div class="at-home spot-'+cls+'" '+anchor(x,y,z,w,h)+'>'+
    button(act,'<span>'+icon(ico)+label+'</span>','furniture',aria)+'</div>'
  const big=(act,id,title)=>button(act,icon(id)+'<span>'+title+'</span>','big small','出门')
  const o=bankHotspots.owl,t=bankHotspots.tasks,a=bankHotspots.achievements
  // On phones the three labels have to share a much smaller room: the task and
  // book labels are lifted 20px off their (tall) boxes, and the owl's name sits
  // above its box instead of over the bow tie. The hotspots themselves do not move.
  const css='<style>'+
    '.bank-world .spot-tasks .furniture span,.bank-world .spot-ach .furniture span{transform:translateY(calc(-1.04 * var(--u)))}'+
    '.bank-world .spot-owl .furniture span{transform:translateY(calc(.62 * var(--u)))}'+
    '@media(max-width:640px){'+
      '.bank-world .at-home{width:max(44px,var(--w)*var(--u));height:max(44px,var(--h)*var(--u))}'+
      '.bank-world .at-home .furniture span{font-size:10px;padding:.04em .3em .07em;gap:.12em}'+
      '.bank-world .at-home .furniture .icon{width:1.15em;height:1.15em}'+
      '.bank-world .spot-tasks .furniture span,.bank-world .spot-ach .furniture span{transform:translateY(calc(-.9 * var(--u)))}'+
      '.bank-world .spot-owl .furniture span{bottom:calc(100% + .32 * var(--u));transform:none}'+
    '}</style>'
  // The old wall-side nickname "星光成就墙" is gone from the UI; the
  // achievement entry is now the coloured books group on the counter.
  return css+
    '<div class="home-world bank-world">'+
    spot('starBank:owl','owl','猫头鹰管理员','和猫头鹰管理员办理星光银行',o.x,o.y,o.z,o.w,o.h,'owl')+
    spot('starBank:tasks','star','今日任务','查看今日星光任务',t.x,t.y,t.z,t.w,t.h,'tasks')+
    spot('starBank:achievements','star','成就记录','查看星光成就',a.x,a.y,a.z,a.w,a.h,'ach')+
    '</div>'+
    '<div class="home-sign">'+icon('bank')+'<b>星光银行</b></div>'+
    '<div class="home-exit">'+big('outside','outside','出门')+'</div>'
}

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
  // Layered wing plumage: a soft shoulder plus three-to-four staggered feather
  // blades per wing (cream tones only slightly apart so the layering reads as
  // downy texture, not a hard pattern).
  const wings=[],wingFeathers=[]
  for(const s of [-1,1]){
    const w=group(torso,s*.64,.12,.02)
    w.rotation.z=-s*.30;w.rotation.x=.12
    ball(w,0xfff1d4,0,-.03,0,.185,.46,.31,14)
    const blades=[
      {len:.46,w:.17,color:0xffe8c8,x:s*.07,y:.34,z:-.035,rz:s*.24,rx:.05},
      {len:.38,w:.15,color:0xfff3de,x:s*.03,y:.30,z:.02,rz:s*.10,rx:.02},
      {len:.31,w:.13,color:0xffe0b2,x:-s*.03,y:.27,z:.06,rz:-s*.04,rx:0},
      {len:.24,w:.10,color:0xfff9ef,x:-s*.08,y:.23,z:.095,rz:-s*.16,rx:.03}
    ]
    for(const b of blades){
      const f=featherMesh(w,b.color,b.len,b.w,.055)
      f.position.set(b.x,b.y,b.z)
      f.rotation.set(b.rx,0,PI+b.rz)
      f.name='owl-wing-feather'
      wingFeathers.push(f)
    }
    wings.push(w)
  }
  // small dark bank bow tie at the collar: two soft indigo wings, a deep teal
  // knot and a tiny gold star button. It sits right under the beak, a little
  // above the star badge, so both read clearly and never cover each other.
  const bowtie=group(torso,0,.42,.68)
  for(const s of [-1,1]){
    ball(bowtie,0x2b3358,s*.155,0,0,.17,.085,.06,14).rotation.z=s*.26
    ball(bowtie,0x3d4a76,s*.15,.014,.032,.10,.032,.035,10).rotation.z=s*.26
    box(bowtie,0x1d2543,s*.075,-.07,-.005,.085,.125,.035,.022).rotation.z=s*.34
  }
  ball(bowtie,0x1f5a57,0,0,.052,.062,.082,.065,12)
  const bowStar=starMesh(bowtie,0xffd766,0,0,.115,.056,.016,0)
  ball(bowtie,0xfff2c0,0,.03,.132,.016,.016,.012,8)

  // golden star badge pinned on the chest below the bow tie (slightly smaller
  // ring so the bow tie + badge both fit comfortably above the counter edge).
  ring(torso,0xfff0b0,0,0,.65,.145,.030,22)
  starMesh(torso,gold,0,0,.655,.125,.042)
  ball(torso,0xfff3b4,0,.068,.705,.04,.04,.03,9)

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

  root.userData.owl={torso,head,faceMask,eyes,eyelids,arcs,rims,globes,earTufts,wings,wingFeathers,bowtie,bowStar,beak,lowerBeak,sheen}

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

// ---------------- the fourth indoor room: vintage time-bank archive ----------------
// No interior window any more: the back wall is a dark walnut archive cabinet
// wall with a faintly glowing spacetime portal arch at its centre, round wall
// clocks above, a light checkered tile floor, a centred light-beige curved
// counter carrying the eight ordered items, and two small floor hourglasses in
// the front corners. Lighting stays exactly the store's STORE_DAY_LIGHT (handled
// by home.js) — the dark cabinets are kept mid-walnut so the room stays bright.

const DIGIT_SEGS=['0','1','2','3','4','5','6','7','8','9']
const DIGIT_ON={
  '0':[1,1,1,1,1,1,0],'1':[0,1,1,0,0,0,0],'2':[1,1,0,1,1,0,1],'3':[1,1,1,1,0,0,1],
  '4':[0,1,1,0,0,1,1],'5':[1,0,1,1,0,1,1],'6':[1,0,1,1,1,1,1],'7':[1,1,1,0,0,0,0],
  '8':[1,1,1,1,1,1,1],'9':[1,1,1,1,0,1,1]
}

// Seven-segment geometric digits (brass on a dark number plate). `s` is the
// digit height; the two-digit plate stays readable from the room camera.
function segNumber(parent,str,x,y,z,s,color=0xffe3a2,depth=.014){
  const segs=[[0,.42,.62,.15],[.42,.21,.15,.36],[.42,-.21,.15,.36],[0,-.42,.62,.15],[-.42,-.21,.15,.36],[-.42,.21,.15,.36],[0,0,.62,.15]]
  const step=s*.72
  for(let i=0;i<str.length;i++){
    const on=DIGIT_ON[str[i]]||[]
    const cx=x+(i-(str.length-1)/2)*step
    for(let j=0;j<7;j++)if(on[j])box(parent,color,cx+segs[j][0]*s,y+segs[j][1]*s,z,segs[j][2]*s,segs[j][3]*s,depth,.004)
  }
}

export function buildStarBankInterior(scene,opts={}){
  const g=group(),rng=randomSequence(914)
  const sysReduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
  const reduced=opts.reducedMotion===undefined?sysReduced:!!opts.reducedMotion
  const L=bankLayout
  const PI=Math.PI,sin=Math.sin,cos=Math.cos

  // ---- light checkered tile floor (replaces the honey planks) ----
  box(g,0xc9bda2,0,-.012,-.05,13.2,.04,9.0)
  {
    const F=L.floor,t=F.tile
    const x0=-(F.cols*t)/2,z0=-4.5
    const even=[0xfbf4e3,0xf8efdb,0xfdf8ec],odd=[0xeef7f3,0xe4efeb,0xeef7f3]
    for(let r=0;r<F.rows;r++)for(let c=0;c<F.cols;c++){
      const pal=(r+c)%2===0?even:odd
      box(g,pal[(r*3+c*5)%3],x0+(c+.5)*t,.012,z0+(r+.5)*t,t-.024,.03,t-.024,.012)
    }
    // a round "time-bank compass" medallion inlaid in the entrance hall
    const M=F.medallion
    cyl(g,0x2c7f7a,M.x,.034,M.z,M.r,M.r,.02,44)
    cyl(g,0xe6c67e,M.x,.041,M.z,M.r-.07,M.r-.07,.02,44)
    cyl(g,0xfdf5e3,M.x,.047,M.z,M.r-.14,M.r-.14,.02,44)
    cyl(g,0xd9ebe4,M.x,.053,M.z,M.r-.3,M.r-.3,.012,40)
    for(let i=0;i<12;i++){const a=i*PI/6;ball(g,0xd8ad58,M.x+sin(a)*(M.r-.42),.064,M.z+cos(a)*(M.r-.42),.055,.03,.055,8)}
    for(let i=0;i<8;i++){const a=i*PI/4+PI/8;starMesh(g,0xe4b45a,M.x+sin(a)*.92,.069,M.z+cos(a)*.92,.115,.012,0).rotation.x=-PI/2}
    starMesh(g,gold,M.x,.079,M.z,.52,.014,0).rotation.x=-PI/2
    ring(g,0xd8ad58,M.x,.064,M.z,.34,.032,24).rotation.x=PI/2
  }

  // ---- walls: warm plaster above a dark walnut wainscot (no stripes) ----
  const plaster=0xfcf5e8
  box(g,plaster,0,2.35,-4.64,13.1,4.7,.18,.06)
  for(const s of [-1,1])box(g,plaster,s*6.56,2.35,-.15,.18,4.7,8.85,.06)
  box(g,0x8f6d52,0,.58,-4.52,12.95,1.05,.09,.035)
  for(const s of [-1,1])box(g,0x8f6d52,s*6.44,.58,-.15,.09,1.05,8.6,.035)
  box(g,0xd7b372,0,1.115,-4.5,13.0,.075,.12,.03)
  for(const s of [-1,1])box(g,0xd7b372,s*6.42,1.115,-.15,.12,.075,8.65,.03)
  box(g,0x6d5140,0,.16,-4.49,13.02,.18,.12,.03)
  for(const s of [-1,1])box(g,0x6d5140,s*6.41,.16,-.15,.12,.18,8.65,.03)
  for(let x=-5.52;x<=5.55;x+=.92)box(g,0xab8969,x,.6,-4.46,.055,.82,.045,.02)
  box(g,0x856450,0,4.6,-4.49,12.98,.2,.2,.045)
  box(g,0xd6bd93,0,4.49,-4.505,13.0,.055,.14,.03)
  for(const s of [-1,1])box(g,0x856450,s*6.42,4.6,-.15,.16,.2,8.8,.04)
  for(const s of [-1,1])for(const z of [-4.52,4.30])box(g,0x856450,s*6.46,2.35,z,.17,4.62,.17,.04)
  for(const s of [-1,1])box(g,0x856450,s*6.46,2.35,-.12,.16,4.62,.15,.04)

  // ---- the tall dark archive cabinets (left and right of the portal) ----
  const CAB=L.archive
  const boxTones=[0xc47a5f,0x4e9790,0x5b7fa8,0xb99755,0xad798e,0x85a489,0xd3a063,0x658da4,0xe4cea5,0xcaa980]
  const boxLight=[0xe8ce9e,0x93d3c9,0xa5bcdc,0xd8bd7c,0xd0a7b6,0xaac6a7,0xe6bd87,0xa9c2ce,0xf1e1bc,0xddc49e]
  function archiveBox(x,y,num){
    const w=.92,h=.44,d=.26,i=num%boxTones.length
    box(g,boxTones[i],x,y,-4.14,w,h,d,.035)
    box(g,boxLight[i],x,y+.155,-4.0,w-.06,.055,.028,.01)
    // brass label holder + dark inset + geometric two-digit number
    box(g,0xe1b768,x,y+.01,-3.995,.46,.28,.032,.024)
    box(g,0x2b241f,x,y+.01,-3.976,.385,.21,.02,.014)
    segNumber(g,String(num).padStart(2,'0'),x,y+.01,-3.96,.21,0xffe9b0,.018)
    // metal pull + corner studs
    box(g,0xb29461,x,y-.11,-3.994,.17,.032,.03,.012)
    for(const sx of [-1,1])ball(g,0xe1b768,x+sx*(w/2-.07),y+.16,-4.0,.024,.024,.02,8)
  }
  function timeCapsule(x,y,num){
    const shell=[0x2f6f6d,0x9a6b3f,0x475b7c,0x7c5a3c][num%4]
    cyl(g,shell,x,y-.02,-4.14,.13,.13,.38,18)
    cyl(g,0xe1b768,x,y+.185,-4.14,.15,.135,.07,18)
    cyl(g,0xb98b42,x,y-.19,-4.14,.145,.15,.055,18)
    ball(g,0xf1cd7c,x,y+.235,-4.14,.05,.045,.05,10)
    // little arched glass window with a rolled parchment visible inside
    box(g,0xfff1c8,x,y+.035,-4.006,.135,.18,.028,.035)
    box(g,0x6b4a2d,x,y+.125,-4.004,.16,.025,.03,.008)
    box(g,0x6b4a2d,x,y-.05,-4.004,.16,.025,.03,.008)
    starMesh(g,0xffd86a,x,y-.105,-4.0,.05,.012,0)
    // small dark number plate with brass digits just below the star
    box(g,0x2a221c,x,y-.155,-4.0,.28,.12,.02,.012)
    segNumber(g,String(num).padStart(2,'0'),x,y-.155,-3.986,.10,0xffe9b0,.014)
    // brass shoulder ring
    ring(g,0xe1b768,x,y+.15,-4.14,.142,.018,18)
  }
  let num=1
  for(const cab of CAB.cabinets){
    const cx=(cab.x1+cab.x2)/2,w=cab.x2-cab.x1,top=cab.top
    box(g,0x5d4435,cx,(top+.2)/2,-4.42,w-.2,top-.1,.07,.02)
    box(g,0x573f30,cx,.22,-4.17,w,.38,.44,.03)
    box(g,0xc79b5c,cx,.405,-3.945,w-.06,.035,.035,.008)
    for(const sx of [cab.x1+.11,cab.x2-.11])box(g,0x8d684e,sx,top/2+.12,-4.24,.2,top-.1,.45,.035)
    box(g,0x8d684e,cx,top+.02,-4.24,w+.06,.16,.5,.04)
    box(g,0xc7a256,cx,top-.075,-3.985,w-.12,.032,.05,.01)
    for(const y of CAB.shelfY)box(g,0xa8856b,cx,y,-4.24,w-.28,.075,.42,.02)
    box(g,0xa8856b,cx,top-.115,-4.24,w-.28,.075,.42,.02)
    // centre mullion + brass corner studs
    box(g,0x775845,cx,top/2+.1,-4.14,.09,top-.5,.06,.015)
    for(const sx of [cab.x1+.03,cab.x2-.03])for(const y of [.45,top-.15])ball(g,0xe1b768,sx,y,-4.0,.03,.03,.025,8)
    for(const ty of [...CAB.tierY].reverse()){
      const xs=[-1.55,-.52,.52,1.55]
      for(const dx of xs){
        if(ty===CAB.tierY[3])timeCapsule(cx+dx,ty,num)
        else archiveBox(cx+dx,ty,num)
        num++
      }
    }
  }

  // ---- centre: the glowing spacetime portal arch (decorative, not a doorway) ----
  const P=L.portal
  archFrame(g,0xf2e6cc,P.x,P.outerHalf,P.glowOuter+.02,P.bottom,P.spring,-4.52,.14)
  archFrame(g,0xd8b266,P.x,P.glowOuter+.02,P.glowInner-.015,P.bottom,P.spring,-4.37,.085)
  {
    // nested tunnel arches, dark navy at the rim to pale teal in the centre
    const fills=[[.96,0x1f2e4f,-4.44],[.80,0x253b63,-4.43],[.64,0x30547e,-4.42],[.48,0x3f7199,-4.41],[.33,0x5c99ba,-4.40],[.19,0x8ac7dc,-4.39]]
    for(const [hw,c,z] of fills){
      const geo=new T.ShapeGeometry(archPath(P.x,hw,P.bottom+.02,P.spring),20)
      mesh(g,geo,c,0,0,z)
    }
    // a soft "distant hourglass" of light inside the tunnel: arcs + little stars
    const cx=0,cy=1.62
    for(const [r,t,c,arc,rz] of [[.30,.035,0x9fe4f2,PI*1.3,.3],[.48,.03,0x74bcd8,PI*1.1,1.3],[.66,.028,0x4d94b8,PI*1.25,2.4],[.84,.025,0x3a7399,PI*.9,.5]]){
      const t2=mesh(g,new T.TorusGeometry(r,t,6,26,arc),c,cx,cy,-4.375);t2.rotation.z=rz
    }
    for(const [x,y,s,c] of [[-.42,1.15,.06,0xffe39a],[.38,1.05,.05,0xbdf3ff],[.05,2.28,.07,0xffe39a],[-.52,2.05,.045,0xbdf3ff],[.56,1.92,.05,0xffe39a],[.0,1.28,.035,0xffffff],[-.22,1.78,.035,0xffe39a],[.28,2.42,.04,0xbdf3ff],[-.62,1.55,.035,0xffe39a],[.62,1.38,.03,0xbdf3ff]]){
      if(c===0xffffff)ball(g,c,x,y,-4.37,s*.5,s*.5,.02,8)
      else starMesh(g,c,x,y,-4.37,s,.014,0)
    }
    // brass keystone star on the arch crown + side studs
    starMesh(g,0xffd76a,0,3.98,-4.27,.105,.032,0)
    for(const s of [-1,1])ball(g,0xe1b768,s*1.19,2.0,-4.30,.05,.05,.04,9)
  }

  // ---- round wall clocks above the cabinets (static hands, varied sizes) ----
  const clockTimes=[[10,10],[2,35],[7,50],[4,40],[9,15],[1,25]]
  L.clocks.forEach((c,i)=>{
    const zc=-4.50
    ring(g,0x4a3427,c.x,c.y,zc,c.r+.03,.05,30)
    ring(g,0xd0a555,c.x,c.y,zc+.03,c.r-.01,.038,30)
    disc(g,0xfff6df,c.x,c.y,zc+.01,c.r-.045,.05,32)
    disc(g,0xf1e3c2,c.x,c.y,zc+.035,c.r*.66,.014,24)
    for(let k=0;k<12;k++){
      const tg=group(g,c.x,c.y,zc+.055);tg.rotation.z=k*PI/6
      box(tg,0x4a382c,0,c.r*.79,0,k%3===0?.05:.028,k%3===0?.16:.09,.02,.008)
    }
    const [hh,mm]=clockTimes[i%clockTimes.length]
    const hg=group(g,c.x,c.y,zc+.07);hg.rotation.z=-(hh%12)*PI/6-mm*PI/360
    box(hg,0x3d2e24,0,c.r*.25,0,.06,c.r*.52,.022,.012)
    const mg=group(g,c.x,c.y,zc+.08);mg.rotation.z=-mm*PI/30
    box(mg,0x3d2e24,0,c.r*.36,0,.036,c.r*.74,.02,.01)
    ball(g,0xd6a548,c.x,c.y,zc+.09,.045,.045,.025,10)
    ball(g,0xfff0c0,c.x-.02,c.y+.02,zc+.105,.014,.014,.012,7)
  })

  // ---- the centred light-beige wood-grain curved counter ----
  const C=L.counter
  const arcShapeOf=(r1,r2,a0=-C.angle,a1=C.angle)=>arcShape(C.x,C.z,r1,r2,a0,a1,30)
  arcSlab(g,0x8f6d52,arcShapeOf(C.innerRadius+.04,C.outerRadius+.06),.12,.085,.035)
  arcSlab(g,0xefdfbe,arcShapeOf(C.innerRadius,C.outerRadius-.015),.82,.93,.05)
  // darker inlaid front bands to read as wood grain / panel lines
  arcSlab(g,0xe2cda2,arcShapeOf(C.outerRadius-.045,C.outerRadius-.012),.62,.88,.012)
  arcSlab(g,0xcba76a,arcShapeOf(C.outerRadius-.075,C.outerRadius-.055),.52,.86,.008)
  arcSlab(g,0xf0dfbc,arcShapeOf(C.innerRadius+.02,C.outerRadius-.10),.06,.955,.02)
  // top slab: cream wood with subtle grain rings + brass edge
  arcSlab(g,0xfbf3dc,arcShapeOf(C.innerRadius-.05,C.outerRadius+.035),.085,1.0,.03)
  arcSlab(g,0xf1e3c6,arcShapeOf(C.innerRadius+.22,C.innerRadius+.30),.022,.998,.006)
  arcSlab(g,0xf1e3c6,arcShapeOf(C.innerRadius+.62,C.innerRadius+.70),.022,.998,.006)
  arcSlab(g,0xf1e3c6,arcShapeOf(C.outerRadius-.30,C.outerRadius-.22),.022,.998,.006)
  arcSlab(g,0xedd7a8,arcShapeOf(C.outerRadius+.03,C.outerRadius+.055),.04,.985,.012)
  // raised vertical front panels + a brass clock medallion on the counter front
  for(const a of [-.86,-.70,-.54,-.38,-.22,-.06,.10,.26,.42,.58,.74,.86]){
    const p=group(g,C.x+sin(a)*(C.outerRadius-.03),.55,C.z+cos(a)*(C.outerRadius-.03));p.rotation.y=a
    box(p,0xf6ebd0,0,0,0,.075,.5,.045,.022)
  }
  for(const a of [-.74,-.44,.44,.74]){
    const p=group(g,C.x+sin(a)*(C.outerRadius-.01),.63,C.z+cos(a)*(C.outerRadius-.01));p.rotation.y=a
    starMesh(p,0xf4cf7c,0,0,.03,.085,.024,0)
  }
  {
    const p=group(g,C.x,.52,C.z+C.outerRadius-.005)
    disc(p,0xe8c273,0,0,.04,.245,.06,28)
    disc(p,0xfff3d6,0,0,.075,.195,.04,28)
    ring(p,0xdbb069,0,0,.095,.15,.02,24)
    const hg=group(p,0,0,.105);hg.rotation.z=-PI*.22
    box(hg,0x4a382c,0,.06,0,.032,.14,.02,.008)
    const mg=group(p,0,0,.11);mg.rotation.z=PI*.32
    box(mg,0x4a382c,0,.095,0,.022,.2,.016,.008)
    ball(p,0xd6a548,0,0,.125,.035,.035,.02,10)
    for(const s of [-1,1])ball(p,0xf0c979,s*.285,.02,.02,.035,.035,.025,8)
  }

  // ---- the eight counter items, strictly left → right ----
  const top=1.0
  // ① big transparent glass hourglass with thin golden sand
  const hgItem=L.counterItems[0]
  {
    const x=hgItem.x,z=hgItem.z
    // wooden/brass stand: round plinth + cap, four slim posts
    cyl(g,0x8f6d52,x,top+.035,z,.27,.29,.07,20)
    cyl(g,0xe1b768,x,top+.08,z,.24,.25,.028,20)
    cyl(g,0x8f6d52,x,top+.955,z,.22,.24,.06,20)
    cyl(g,0xe1b768,x,top+.985,z,.19,.22,.03,20)
    ball(g,0xe1b768,x,top+1.025,z,.05,.045,.05,10)
    for(const [dx,dz] of [[-.235,-.035],[.235,-.035],[-.16,.19],[.16,.19]]){
      box(g,0xdbb069,x+dx,top+.52,z+dz,.04,.86,.04,.016)
    }
    // static sand: a funnel in the top bulb, a mound + a thin stream in the lower one
    cyl(g,0xf1c86a,x,top+.80,z,.095,.015,.12,14)
    cyl(g,0xf1c86a,x,top+.30,z,.018,.115,.11,14)
    ball(g,0xf1c86a,x,top+.245,z,.10,.06,.10,12)
    // (the glass shell, stream and falling motes are added as dynamic meshes below)
  }
  // ② small brass desk clock with twin bells
  const dkItem=L.counterItems[1]
  {
    const x=dkItem.x,z=dkItem.z
    box(g,0xb98a43,x,top+.04,z,.4,.08,.26,.035)
    for(const s of [-1,1])ball(g,0xd8ae55,x+s*.16,top+.02,z+.09,.055,.04,.055,9)
    const p=group(g,x,top+.28,z+.0)
    disc(p,0xd6a84c,0,0,0,.255,.085,28)
    ring(p,0xf0cf7e,0,0,.05,.235,.028,28)
    disc(p,0xfff5d8,0,0,.05,.195,.03,28)
    for(let k=0;k<12;k++){const tg=group(p,0,0,.07);tg.rotation.z=k*PI/6;box(tg,0x4a382c,0,.155,0,k%3===0?.035:.02,k%3===0?.08:.045,.012,.006)}
    const hg=group(p,0,0,.085);hg.rotation.z=-PI*.55
    box(hg,0x3d2e24,0,.05,0,.035,.12,.02,.008)
    const mg=group(p,0,0,.095);mg.rotation.z=PI*.35
    box(mg,0x3d2e24,0,.08,0,.025,.17,.018,.008)
    ball(p,0xd6a84c,0,0,.11,.03,.03,.02,9)
    for(const s of [-1,1]){ball(p,0xe6b956,s*.21,.28,.0,.075,.07,.06,12);ball(p,0xb98b42,s*.21,.345,.0,.03,.025,.03,8)}
    box(p,0xdbb069,0,.245,0,.16,.035,.04,.015)
  }
  // ③ rolled old parchment time-contract scroll with ribbon + wax seal
  {
    const x=L.counterItems[2].x,z=L.counterItems[2].z
    const p=group(g,x,top+.14,z);p.rotation.y=.22
    const roll=mesh(p,new T.CylinderGeometry(.105,.105,.62,18),0xf0e0b8,0,0,0);roll.rotation.z=PI/2
    for(const sx of [-1,1]){
      const cap=disc(p,0xe4d2a8,sx*.315,0,.0,.105,.03,18);cap.rotation.y=PI/2
      const core=disc(p,0xcdb88a,sx*.333,0,.0,.05,.02,14);core.rotation.y=PI/2
    }
    // peeking parchment flap with a few ink dashes
    box(p,0xf6e9c8,0,.09,.045,.46,.05,.21,.02).rotation.x=-.25
    for(let i=0;i<3;i++)box(p,0x8a6a45,-.1+i*.07,.118,.09,.1-i*.015,.012,.055,.008).rotation.x=-.25
    starMesh(p,0xdbb069,.13,.12,.085,.045,.012,0).rotation.x=-PI/2
    // teal ribbon tie + red wax seal
    box(p,0x1f6f6a,0,0,.108,.08,.155,.02,.012)
    ring(p,0x1f6f6a,0,0,.125,.105,.025,18)
    ball(p,0xb54a3d,.13,-.055,.12,.062,.062,.03,12)
    starMesh(p,0xffd76a,.13,-.055,.148,.03,.008,0)
    // two loose parchment curls at the ends
    ball(p,0xf6e9c8,-.33,-.02,.02,.05,.075,.075,10)
    ball(p,0xf6e9c8,.33,-.03,.03,.045,.07,.07,10)
  }
  // ④ daily-task stand (interactive): tiny easel with checkbox / dash / dot placeholders
  {
    const x=L.counterItems[3].x,z=L.counterItems[3].z
    box(g,0x8f6d52,x,top+.045,z,.66,.065,.34,.025)
    box(g,0xe1b768,x,top+.085,z,.61,.028,.3,.012)
    const p=group(g,x,top+.32,z-.01);p.rotation.x=-.13
    // wooden frame + cream paper
    box(p,0xb98b42,0,0,0,.69,.52,.075,.03)
    box(p,0xfdf6e0,0,0,.04,.6,.43,.03,.018)
    // teal header strip with a star and three dots
    box(p,0x2b7f7a,0,.155,.058,.5,.062,.02,.012)
    starMesh(p,0xffd76a,-.185,.155,.066,.045,.012,0)
    for(let i=0;i<3;i++)ball(p,0xfff2c0,-.06+i*.07,.155,.066,.02,.02,.014,8)
    // three placeholder rows: checkbox + dash + dot
    for(let i=0;i<3;i++){
      const yy=.065-i*.115
      box(p,0xdbb877,-.205,yy,.058,.07,.07,.022,.012)
      box(p,0x2b7f7a,-.205,yy,.071,.042,.042,.012,.008)
      box(p,0x8a7a5c,-.02,yy,.058,.24,.032,.018,.008)
      ball(p,0xdbb069,.2,yy,.06,.027,.027,.014,8)
    }
    // little brass easel legs behind
    for(const s of [-1,1])stick(g,0x9f7a3e,[x+s*.24,top+.03,z-.14],[x+s*.25,top+.43,z-.12],.028,.028,8)
    box(g,0xe1b768,x,top+.09,z+.14,.3,.035,.035,.01)
  }
  // ⑤ achievement-record book group between brass bookends (interactive)
  {
    const x=L.counterItems[4].x,z=L.counterItems[4].z
    const p=group(g,x,top,z)
    p.rotation.y=-.1
    box(p,0x8f6d52,0,.03,0,.8,.06,.34,.02)
    // five books, varying height / thickness / colour, spines toward the door
    const books=[
      {w:.115,h:.43,d:.26,c:0x256e6a,dx:-.26},
      {w:.095,h:.50,d:.27,c:0xb0563f,dx:-.14},
      {w:.135,h:.39,d:.25,c:0x3a4f73,dx:-.015},
      {w:.105,h:.47,d:.26,c:0xd2a13c,dx:.115},
      {w:.125,h:.41,d:.25,c:0x7a4d62,dx:.235}
    ]
    for(const [i,b] of books.entries()){
      const bx=b.dx
      box(p,b.c,bx,.06+b.h/2,0,b.w,b.h,b.d,.014)
      // spine bands + star
      for(const yy of [.06+b.h*.22,.06+b.h*.82])box(p,0xf3d68a,bx,yy,b.d/2+.006,b.w*.82,.028,.014,.005)
      starMesh(p,i%2?0xfff0b8:0xffd76a,bx,.06+b.h*.52,b.d/2+.012,.048,.014,0)
      box(p,i%2?0xfff0b8:0xffd76a,bx,.06+b.h*.66,b.d/2+.006,b.w*.45,.025,.012,.004)
    }
    // brass bookends on both ends: L plate + a little round knob
    for(const s of [-1,1]){
      box(p,0xe1b768,s*.345,.16,0,.045,.32,.27,.02)
      box(p,0xe1b768,s*.345,.04,.12,.13,.045,.28,.015)
      ball(p,0xf0cf7e,s*.345,.35,-.02,.055,.055,.045,10)
      ring(p,0xb9863b,s*.345,.16,.132,.13,.018,20)
    }
    // a tiny open ledger card leaning in front (records feel)
    box(p,0xfff3d0,.0,.075,.205,.34,.1,.02,.012).rotation.x=.25
    for(let i=0;i<2;i++)box(p,0xb39a6a,-.06+i*.12,.098,.222,.08,.012,.014,.005).rotation.x=.25
  }
  // ⑥ silver feather quill in a small inkwell
  {
    const x=L.counterItems[5].x,z=L.counterItems[5].z
    cyl(g,0x2a3550,x,top+.09,z,.105,.085,.18,16)
    cyl(g,0xe1b768,x,top+.185,z,.075,.095,.04,16)
    cyl(g,0x1b2440,x,top+.213,z,.062,.062,.012,14)
    ball(g,0xf2f6f8,x-.02,top+.22,z+.02,.04,.02,.04,10)
    const q=group(g,x,top+.2,z);q.rotation.z=-.22;q.rotation.x=-.12
    stick(q,0xe9eef2,[0,0,0],[.06,.62,.04],.026,.034,8)
    const f=featherMesh(q,0xd5dee7,.34,.18,.055);f.position.set(.032,.34,.02);f.rotation.z=-.26;f.rotation.x=.04
    const f2=featherMesh(q,0xf3f8fb,.24,.115,.045);f2.position.set(.048,.3,.045);f2.rotation.z=-.32;f2.rotation.x=.04
    for(let i=0;i<4;i++)ball(q,0xb5c1cd,.035+i*.014,.3+i*.075,.05,.016,.03,.012,8)
    // small silver nib
    ball(q,0x9aa9b8,.0,-.02,.0,.03,.07,.03,10)
  }
  // ⑦ tiny brass seal stamp + its little ink pad
  {
    const x=L.counterItems[6].x,z=L.counterItems[6].z
    box(g,0x8a4a44,x-.16,top+.035,z+.03,.24,.065,.22,.035)
    box(g,0xe1b768,x-.16,top+.072,z+.03,.18,.02,.16,.012)
    starMesh(g,0xffd76a,x-.16,top+.09,z+.03,.05,.012,0).rotation.x=-PI/2
    cyl(g,0xb98b42,x+.07,top+.035,z,.11,.12,.06,18)
    ring(g,0xf0cf7e,x+.07,top+.07,z,.09,.022,18)
    cyl(g,0xe1b768,x+.07,top+.11,z,.065,.08,.09,14)
    ball(g,0xe9c46c,x+.07,top+.19,z,.085,.09,.085,14)
    box(g,0xdbb069,x+.07,top+.29,z,.045,.055,.045,.02)
    ball(g,0xf1d78b,x+.07,top+.335,z,.035,.03,.035,10)
    // a little red wax star beside the stamp
    ball(g,0xa94b3e,x+.24,top+.025,z-.02,.07,.03,.07,12)
    starMesh(g,0xffd76a,x+.24,top+.058,z-.02,.04,.01,0).rotation.x=-PI/2
  }
  // ⑧ glass jar filled with starlight dust
  {
    const x=L.counterItems[7].x,z=L.counterItems[7].z
    cyl(g,0xe1b768,x,top+.035,z,.225,.24,.07,22)
    cyl(g,0x8f6d52,x,top+.085,z,.205,.215,.035,22)
    cyl(g,0xb98b42,x,top+.7,z,.13,.14,.07,18)
    ball(g,0xf0cf7e,x,top+.75,z,.06,.05,.06,10)
    // a satin ribbon around the neck
    ring(g,0x2f6f6d,x,top+.655,z,.14,.028,20)
    ball(g,0x2f6f6d,x+.19,top+.58,z+.02,.065,.05,.05,10)
    // starlight contents: tiny gold / pale dots and stars (drawn inside the glass)
    const pts=[[0,.24,.0],[.07,.31,.02],[-.06,.36,.03],[.09,.45,.01],[-.08,.5,.02],[.02,.56,.03],[-.1,.6,.0],[.07,.62,.03],[.0,.42,.05],[-.03,.3,.05]]
    for(const [dx,dy,dz] of pts){ if((Math.round(dy*100))%3===0)starMesh(g,0xffe38a,x+dx,top+dy,z+dz,.045,.014,0); else ball(g,0xffe38a,x+dx,top+dy,z+dz,.024,.024,.02,8) }
    for(const [dx,dy] of [[.05,.26],[-.04,.47],[.03,.52]])ball(g,0xffffff,x+dx,top+dy,z+.02,.015,.015,.012,7)
    // decorative star tag hanging from the lid
    starMesh(g,0xffd76a,x+.2,top+.33,z+.03,.055,.016,0)
  }

  // ---- two small floor hourglasses in the front corners ----
  for(const [x,z] of L.cornerHourglasses){
    cyl(g,0x8d684e,x,.06,z,.29,.32,.12,20)
    cyl(g,0xe1b768,x,.135,z,.255,.26,.035,20)
    cyl(g,0x8d684e,x,1.0,z,.24,.26,.1,20)
    ball(g,0xe1b768,x,1.08,z,.075,.055,.075,10)
    for(let i=0;i<3;i++){const a=i*TAU/3+.5;box(g,0xdbb069,x+sin(a)*.22,.57,z+cos(a)*.22,.05,.84,.05,.022)}
    ball(g,0xcdeee8,x,.79,z,.155,.2,.155,16)
    ball(g,0xcdeee8,x,.375,z,.155,.2,.155,16)
    cyl(g,0xf0c462,x,.82,z,.10,.015,.085,14)
    cyl(g,0xf0c462,x,.32,z,.015,.115,.075,14)
    ball(g,0xf0c462,x,.265,z,.10,.05,.10,12)
    ring(g,0xe1b768,x,.585,z,.078,.028,16)
    ball(g,0xffffff,x-.055,.84,z+.095,.03,.045,.02,8)
    starMesh(g,0xffd76a,x,.0,z+.31,.07,.02,0).rotation.x=-PI/2
  }

  // ---- owl behind the counter, facing the door ----
  const owl=buildOwl({zzz:true})
  owl.group.position.set(L.owl.x,L.owl.y,L.owl.z)
  owl.group.scale.setScalar(L.owl.scale)
  const room=batch(g)
  room.name='star-bank'
  room.userData.bankLayout=bankLayout
  scene.add(room,owl.group)

  // ---- dynamic pieces: hourglass glass + falling sand, portal glow + beads ----
  // All of these are pre-built; update() only moves existing objects / edits
  // existing material opacities, so no geometry or material is allocated per frame.
  const hg0=L.counterItems[0]
  const hgGlassMat=new T.MeshStandardMaterial({color:0xd6f6ff,transparent:true,opacity:.4,roughness:.12,metalness:0,depthWrite:false,side:T.DoubleSide})
  const hgProfile=[[.035,0],[.10,.05],[.165,.14],[.19,.25],[.165,.36],[.10,.47],[.045,.52],[.04,.55],[.045,.58],[.10,.63],[.165,.74],[.19,.85],[.165,.96],[.10,1.05],[.035,1.10]]
  const hgGlass=new T.Mesh(new T.LatheGeometry(hgProfile.map(p=>new T.Vector2(p[0],p[1])),22),hgGlassMat)
  hgGlass.position.set(hg0.x,top+.095,hg0.z);hgGlass.scale.set(.80,.74,.80)
  hgGlass.name='archive-hourglass-glass';hgGlass.renderOrder=2
  scene.add(hgGlass)
  // starlight jar: a clear glass sleeve around the batched stars + a faint warm glow
  const jar0=L.counterItems[7]
  const jarGlassMat=new T.MeshStandardMaterial({color:0xe8fbff,transparent:true,opacity:.28,roughness:.12,metalness:0,depthWrite:false,side:T.DoubleSide})
  const jarGlass=new T.Mesh(new T.CylinderGeometry(.205,.185,.53,22,1,true),jarGlassMat)
  jarGlass.position.set(jar0.x,top+.385,jar0.z);jarGlass.name='archive-starlight-glass';jarGlass.renderOrder=2;scene.add(jarGlass)
  const jarGlowMat=new T.MeshBasicMaterial({color:0xffe9a0,transparent:true,opacity:.13,blending:T.AdditiveBlending,depthWrite:false})
  const jarGlow=new T.Mesh(new T.SphereGeometry(1,12,10),jarGlowMat)
  jarGlow.position.set(jar0.x,top+.4,jar0.z);jarGlow.scale.set(.13,.2,.13);jarGlow.name='archive-starlight-glow';jarGlow.renderOrder=3;scene.add(jarGlow)
  const streamMat=new T.MeshBasicMaterial({color:0xffdd85,transparent:true,opacity:.85})
  const stream=new T.Mesh(new T.CylinderGeometry(.011,.008,.22,8),streamMat)
  stream.position.set(hg0.x,1.385,hg0.z);stream.name='archive-hourglass-stream'
  scene.add(stream)
  const moteGeo=new T.SphereGeometry(1,8,6)
  const motes=[]
  for(let i=0;i<7;i++){
    const mm=new T.MeshBasicMaterial({color:i%2?0xffe69c:0xffd46e,transparent:true,opacity:.8})
    const m=new T.Mesh(moteGeo,mm);m.name='archive-hourglass-mote'
    scene.add(m);motes.push(m)
  }
  // portal: a slowly drifting pale-blue glow ring + soft inner haze + 12 light beads
  const glowRingMat=new T.MeshBasicMaterial({color:0xa9ecff,transparent:true,opacity:.34,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  const glowRing=new T.Mesh(new T.ShapeGeometry(archRingPath(0,P.glowOuter,P.glowInner,P.bottom,P.spring),26),glowRingMat)
  glowRing.position.z=-4.272;glowRing.name='archive-portal-glow';glowRing.renderOrder=3;scene.add(glowRing)
  const hazeMat=new T.MeshBasicMaterial({color:0x79d6ff,transparent:true,opacity:.085,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
  const haze=new T.Mesh(new T.ShapeGeometry(archPath(0,.93,P.bottom+.03,P.spring),22),hazeMat)
  haze.position.z=-4.382;haze.name='archive-portal-haze';haze.renderOrder=2;scene.add(haze)
  const beadGeo=new T.SphereGeometry(1,10,8)
  const beads=[]
  for(let i=0;i<P.beads;i++){
    const bm=new T.MeshBasicMaterial({color:i%3===0?0xfff2c0:0xc9f5ff,transparent:true,opacity:.7,blending:T.AdditiveBlending,depthWrite:false})
    const b=new T.Mesh(beadGeo,bm);b.name='archive-portal-bead';b.scale.setScalar(.04);scene.add(b);beads.push(b)
  }
  const beadR=(P.glowInner+P.glowOuter)/2
  function placeBead(b,s){
    const jamb=P.spring-.5,arcLen=PI*beadR,total=2*jamb+arcLen,d=s*total
    let x,y
    if(d<jamb){x=-beadR;y=.5+d}
    else if(d<jamb+arcLen){const a=PI-(d-jamb)/beadR;x=sin(a)*beadR;y=P.spring+cos(a)*beadR}
    else{x=beadR;y=P.spring-(d-jamb-arcLen)}
    b.position.set(x,y,-4.258)
  }

  let last=0,darkNow=0
  function update(t,happy=false,open=false,night=false){
    const dt=Math.min(.08,Math.max(0,t-last))||.016
    last=t
    const target=night?1:0
    darkNow+=(target-darkNow)*Math.min(1,dt*3.6)
    if(Math.abs(target-darkNow)<.002)darkNow=target
    owl.update(t,night,dt)
    const tt=reduced?0:t
    // portal rim + haze breathe slowly; beads drift up the left jamb, over the
    // arch and down the right jamb in a quiet 19 s loop (no hard flashing).
    glowRingMat.opacity=.30+.16*Math.sin(tt*.9)
    hazeMat.opacity=.07+.05*Math.sin(tt*.72+.8)+.035*darkNow
    for(let i=0;i<beads.length;i++){
      const b=beads[i]
      const s=reduced?(i/beads.length+.04)%1:(t*P.beadSpeed+i/beads.length)%1
      placeBead(b,s)
      const f=Math.sin(PI*(reduced?.5:s))
      b.material.opacity=reduced?.55:.15+.75*Math.pow(Math.max(0,Math.sin(PI*s)),1.4)
      b.scale.setScalar(reduced?.04:.028+.022*Math.max(0,f))
    }
    // hourglass: thin stream + a few tiny motes falling from the neck into the mound
    streamMat.opacity=reduced?.8:.58+.28*Math.sin(tt*2.1)
    stream.scale.y=reduced?1:.9+.12*Math.sin(tt*1.7)
    for(let i=0;i<motes.length;i++){
      const m=motes[i]
      if(reduced){
        m.position.set(hg0.x+.012*Math.sin(i*1.9),1.46-i*.028,hg0.z+.012*Math.cos(i*1.7))
        m.scale.setScalar(.011+.003*Math.sin(i*1.3));m.material.opacity=.55
      } else {
        const f=(tt*.42+i/motes.length)%1
        m.position.set(hg0.x+.014*Math.sin(tt*1.3+i*1.9),1.47-f*.215,hg0.z+.012*Math.cos(tt*1.1+i*1.7))
        m.scale.setScalar(.008+.008*Math.max(0,Math.sin(PI*f)))
        m.material.opacity=.12+.8*Math.max(0,Math.sin(PI*f))
      }
    }
  }
  update.dark=()=>darkNow
  update.wakeOwl=()=>owl.wake()
  update.reduced=reduced
  return update
}
