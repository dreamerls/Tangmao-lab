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
  tasks:[-4.95,-2.75],
  achievements:[4.95,-2.75],
  piggy:[1.25,-4.18],
  left:[-3.3,-1.2],
  right:[4.4,-1.2]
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
  return '<div class="home-world">'+
    spot('starBank:owl','owl','猫头鹰管理员','和猫头鹰管理员办理星光银行',bankSpots.owl[0],1.72,bankSpots.owl[1],2.05,2.5)+
    spot('starBank:tasks','star','今日任务','查看今日星光任务',bankSpots.tasks[0],2.05,bankSpots.tasks[1],2.4,2.4)+
    spot('starBank:achievements','star','星光成就墙','查看星光成就',bankSpots.achievements[0],2.05,bankSpots.achievements[1],2.5,2.4)+
    '</div>'+
    '<div class="home-sign">'+icon('bank')+'<b>星光银行</b></div>'+
    '<div class="home-exit">'+big('outside','outside','出门')+'</div>'
}

const cream=0xfff2cf, milk=0xfffdf6, honey=0xffb15a, honeyDeep=0xd9863f, honeyWood=0xe2a054
const wood=0xb96d3b, bark=0x7a432b, teal=0x167c70, pine=0x1b877b, mint=0x68dbbf, mintLight=0x9cebd4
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

// One procedural white owl, reused at full size behind the counter and (scaled
// down) peeking through the owl window. Geometry and materials are created
// once; the per-frame update only moves existing parts / changes colours.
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
  // golden star badge pinned on the chest
  ring(torso,0xfff0b0,0,.22,.545,.155,.032,20)
  starMesh(torso,gold,0,.22,.55,.135,.045)
  ball(torso,0xfff3b4,0,.29,.60,.045,.045,.035,9)
  // little bow tails under the badge
  for(const s of [-1,1])box(torso,coral,s*.065,.045,.555,.085,.14,.03,.022).rotation.z=s*.42

  const head=group(torso,0,.87,.06)
  ball(head,0xfffcf5,0,0,0,.74,.64,.62,22)
  // soft face mask and forehead tufts
  ball(head,0xfff5df,0,-.02,.36,.56,.48,.26,16)
  for(const [x,y,w] of [[-.14,.46,.105],[.03,.51,.12],[.19,.46,.10]])ball(head,0xfff5df,x,y,.22,w,w*1.1,.12,10)
  // ear tufts
  for(const s of [-1,1]){
    const tuft=group(head,s*.48,.44,.01)
    tuft.rotation.z=-s*.42
    ball(tuft,0xfff3d8,0,.16,0,.18,.30,.17,12)
    ball(tuft,0xffe4b6,0,.37,-.01,.10,.18,.10,10)
  }
  const eyelids=[]
  const arcs=[]
  for(const s of [-1,1]){
    const eye=group(head,s*.29,.02,.49)
    disc(eye,0x4a2b22,0,0,0,.262,.055,28)
    disc(eye,0xffb42b,0,0,.025,.218,.045,28)
    disc(eye,0xffd052,0,0,.043,.172,.028,24)
    disc(eye,0x2a1815,0,0,.056,.122,.03,24)
    ball(eye,0xffffff,-.075,.083,.075,.055,.061,.024,10)
    ball(eye,0xffffff,.078,-.063,.072,.027,.031,.017,9)
    const lid=ball(eye,0xfff6e2,0,0,.078,.262,.25,.036,18)
    lid.visible=false
    const arc=mesh(eye,new T.TorusGeometry(.115,.023,6,14,PI),0x6b3a27,0,.02,.12)
    arc.rotation.z=PI;arc.visible=false
    eyelids.push(lid);arcs.push(arc)
  }
  // honey beak, slightly pointing down
  const beak=mesh(head,new T.ConeGeometry(.135,.24,8),0xf3a23c,0,-.11,.585)
  beak.rotation.z=PI;beak.rotation.x=-.12
  ball(head,0xffd37a,0,-.06,.61,.065,.05,.035,9)
  // coral blush
  for(const s of [-1,1])ball(head,0xffb19f,s*.58,-.20,.35,.145,.088,.06,12)
  // tiny freckle dots on the cheeks
  for(const s of [-1,1])for(const j of [-1,1])ball(head,0xff8e7e,s*(.50+.06*j),-.13+.05*j,.42,.022,.022,.018,7)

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

  const state={open:0,wokeUntil:-1,phase:.7,now:0}
  function update(t,night,dt=.016){
    state.now=t
    const awake=!!night||t<state.wokeUntil
    // A sleepy owl blinks slowly; the awake one blinks every few seconds.
    const cycle=(t+.9)%(awake?4.6:5.8)
    let target=awake?1:0
    if(awake&&cycle<.13)target=.05
    if(!awake&&cycle<.09)target=.62
    state.open+=(target-state.open)*Math.min(1,dt*(awake?11:5.5))
    const open=state.open
    const cover=Math.max(0,Math.min(1,1-open))
    for(const lid of eyelids){
      lid.visible=cover>.025
      if(lid.visible){
        lid.scale.y=cover
        lid.position.y=-.25+.25*cover
      }
    }
    const sleeping=!awake||open<.5
    for(const arc of arcs)arc.visible=sleeping&&cover>.45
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

// ---------------- the fourth indoor room ----------------
export function buildStarBankInterior(scene){
  const g=group(),rng=randomSequence(712),fixed=group()
  // honey plank floor with darker seams
  box(g,0xbb7a42,0,-.012,-.05,13.2,.04,9.0)
  const planks=[0xe8a45a,0xf0b267,0xe9a154,0xf4bc73,0xe39a50,0xedaa5c]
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

  // walls, wainscot and beams
  box(g,cream,0,2.35,-4.64,13.1,4.7,.18,.06)
  for(const s of [-1,1])box(g,cream,s*6.56,2.35,-.15,.18,4.7,8.85,.06)
  // honey wainscot on the back and side walls
  box(g,honeyWood,0,.58,-4.52,12.95,1.05,.09,.035)
  for(const s of [-1,1])box(g,honeyWood,s*6.44,.58,-.15,.09,1.05,8.6,.035)
  box(g,0xffdf9a,0,1.115,-4.50,13.0,.09,.12,.03)
  for(const s of [-1,1])box(g,0xffdf9a,s*6.42,1.115,-.15,.12,.09,8.65,.03)
  for(const y of [.16]){box(g,bark,0,y,-4.49,13.02,.18,.12,.03);for(const s of [-1,1])box(g,bark,s*6.41,y,-.15,.12,.18,8.65,.03)}
  // corner and bay beams
  for(const s of [-1,1])for(const z of [-4.55,4.32])box(g,honeyWood,s*6.48,2.35,z,.17,4.62,.17,.04)
  for(const s of [-1,1])box(g,honeyWood,s*6.48,2.35,-.12,.16,4.62,.15,.04)
  for(const x of [-3.35,3.35])box(g,honeyWood,x,3.7,-4.52,.14,1.9,.09,.03)
  // little gold stars scattered high on the cream wall
  for(const [x,y,s] of [[-4.25,3.55,.13],[-5.55,4.2,.09],[-2.6,4.25,.08],[3.1,4.28,.09],[5.5,4.15,.11],[-5.35,2.35,.075],[5.3,2.4,.075]]){
    starMesh(g,gold,x,y,-4.52,s,.03,0).rotation.x=-PI/2
  }
  for(const [x,y] of [[-5.9,3.3],[-4.8,4.1],[4.1,3.95],[5.6,3.1]])ball(g,0xffd35c,x,y,-4.51,.045,.045,.025,8)

  // ---- back wall honey shelf with star savings jars ----
  {
    const s=group(g,bankSpots.piggy[0],0,-4.32)
    box(s,0xffe4a6,0,3.55,-.20,3.85,1.62,.07,.025)
    for(const sd of [-1,1])box(s,honeyWood,sd*1.98,3.55,.02,.17,1.78,.5,.045)
    for(const y of [2.95,3.66,4.34]){box(s,honeyWood,0,y,.02,4.1,.12,.55,.04);box(s,0xffdf9e,0,y+.065,.04,4.02,.045,.5,.02)}
    for(const x of [-.98,0,.98])box(s,honeyWood,x,3.64,.02,.11,1.42,.46,.03)
    // 4 large jars on the bottom tier, 4 small ones on top
    const jars=[
      [-1.47,3.02,.92,0xfff5dc],[-.49,3.02,.92,0xffe9b3],[.49,3.02,.92,0xdff7ec],[1.47,3.02,.92,0xffe8d2],
      [-1.46,3.74,.66,0xfff2cf],[-.49,3.74,.66,0xffe9b3],[.49,3.74,.66,0xdff7ec],[1.46,3.74,.66,0xffe8d2]
    ]
    for(const [x,y,z,c] of jars)piggy(s,x,y,.12,z,c)
    // a little tray of star coins tucked in front
    for(let i=0;i<4;i++)disc(s,gold,-.32+i*.18,3.075,.40,.075,.025,14).rotation.x=PI/2
    for(let i=0;i<3;i++)disc(s,0xffd45a,.42+i*.16,3.075,.40,.06,.025,14).rotation.x=PI/2
  }

  // ---- left: task notice board on wooden posts ----
  {
    const b=group(g,bankSpots.tasks[0],0,bankSpots.tasks[1])
    b.rotation.y=.5
    for(const sd of [-1,1]){box(b,wood,sd*1.08,1.55,0,.14,3.1,.16,.04);ball(b,goldLight,sd*1.08,3.17,.02,.1,.1,.09,10)}
    box(b,0xb96d3b,0,2.06,.02,2.4,2.05,.15,.07)
    box(b,0xffe2a1,0,2.06,.105,2.2,1.84,.08,.05)
    box(b,0xd18e48,0,1.10,.14,2.36,.13,.19,.045)
    starMesh(b,gold,0,3.04,.02,.24,.07)
    // pinned paper cards, each with drawn "lines" instead of 3D text
    const papers=[[-.55,2.43,.11,.86,1.0,-.05],[.58,2.47,.11,.84,.94,.06],[-.04,1.66,.13,.94,.74,.015]]
    for(const [x,y,z,w,h,rot] of papers){
      const p=group(b,x,y,z);p.rotation.z=rot
      box(p,0xfffdf4,0,0,0,w,h,.028,.025)
      box(p,0x8b5a35,0,h*.28,0,w*.42,.055,.026,.012)
      for(let j=0;j<3;j++)box(p,0xc49a68,-w*.05,-h*.12-j*.15,0,w*.52,.028,.02,.008)
      if(x<0)ball(p,0xff7a66,-w*.34,h*.38,.03,.04,.04,.03,8)
      else starMesh(p,gold,-w*.34,h*.38,.03,.075,.02)
    }
    for(const [x,y] of [[-.92,1.2],[.94,1.2]])ball(b,0xfff2bd,x,y,.16,.06,.06,.04,8)
  }

  // ---- right: achievement medal wall ----
  {
    const a=group(g,bankSpots.achievements[0],0,bankSpots.achievements[1])
    a.rotation.y=-.5
    box(a,0xb96d3b,0,2.06,.02,2.5,2.55,.15,.07)
    box(a,mint,0,2.06,.105,2.3,2.34,.09,.05)
    box(a,cream,0,2.06,.16,2.1,2.14,.045,.04)
    // little crown of stars at the top
    for(const x of [-.4,0,.4])starMesh(a,gold,x,3.02,.08,.15,.04)
    const colors=[[0xffc52f,0xffe07a],[0xe9e4c8,0xfff8dd],[0xffb38c,0xffd2b4]]
    for(let r=0;r<3;r++)for(let c=0;c<3;c++){
      const x=(c-1)*.62,y=2.58-r*.59,z=.19
      const earned=!(r===2&&c===2)
      const [base,light]=earned?colors[(r+c)%3]:[0xe8d8bc,0xfff2d6]
      // ribbon tails
      for(const sd of [-1,1])box(a,earned?(r+c)%2?coral:teal:0xd8c9af,x+sd*.07,y-.23,z,.11,.24,.025,.018).rotation.z=sd*.25
      disc(a,base,x,y,z,.205,.06,22)
      ring(a,light,x,y,z+.04,.205,.032,22)
      starMesh(a,earned?0xfff5c2:0xf5e8cd,x,y,z+.075,.105,.026)
      for(const sd of [-1,1])ball(a,light,x+sd*.265,y+.03,z+.01,.035,.035,.028,7)
    }
    for(const [x,y] of [[-1.02,3.03],[1.02,3.03]])starMesh(a,goldLight,x,y,.12,.11,.035)
  }

  // ---- curved honey counter with mint top ----
  const C={x:1.25,z:-1.35}
  arcSlab(g,wood,arcShape(C.x,C.z,1.98,2.64,-.95,.95),.07,.085,.02)
  arcSlab(g,0xd9974a,arcShape(C.x,C.z,2.0,2.58,-.95,.95),.78,.84,.05)
  arcSlab(g,0xffcd73,arcShape(C.x,C.z,2.54,2.68,-.95,.95),.08,.92,.02)
  arcSlab(g,goldLight,arcShape(C.x,C.z,2.42,2.69,-.95,.95),.08,.92,.03)
  arcSlab(g,0x8fe9cf,arcShape(C.x,C.z,1.92,2.73,-.95,.95),.1,.96,.035)
  arcSlab(g,mint,arcShape(C.x,C.z,1.99,2.68,-.95,.95),.03,.975,.012)
  // vertical raised panels + gold stars along the curved front
  for(const a of [-.82,-.62,-.42,-.22,-.02,.18,.38,.58,.78]){
    const p=group(g,C.x+sin(a)*2.585,.46,C.z+cos(a)*2.585);p.rotation.y=a
    box(p,0xefb46b,0,0,0,.11,.58,.05,.025)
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

  // ---- pendant lamp, cord and little star charm ----
  cyl(g,0x9a6634,.45,4.86,.55,.022,.022,1.35,6)
  cyl(g,0xffd07a,.45,4.2,.55,.11,.42,.32,20)
  ball(g,0xfff1a8,.45,4.02,.55,.085,.07,.085,10)
  ring(g,honey,.45,3.98,.55,.11,.028,18)
  for(const [dx,dz] of [[-.24,0],[.24,0],[0,.2],[0,-.2]])ball(g,gold,.45+dx,3.86+Math.abs(dx)*.24,.55+dz,.035,.035,.035,7)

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
  owl.group.position.set(1.25,.03,-.42)
  owl.group.scale.setScalar(.93)
  const room=batch(g)
  room.name='star-bank'
  scene.add(room,owl.group)

  let last=0,woke=0
  function update(t,happy=false,open=false,night=false){
    const dt=Math.min(.08,Math.max(0,t-last))||.016
    last=t
    owl.update(t,night,dt)
  }
  update.wakeOwl=()=>owl.wake()
  return update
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
