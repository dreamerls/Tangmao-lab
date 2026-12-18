import * as T from 'three'
import {group, mesh, ball, box, cyl, stick, batch, TAU, randomSequence} from './shapes.js'
import {starPad, starBank, starPadTop, starPadSign, onPad, floorAt, islandLawnMap, starPathSamples} from './terrain.js'
import {buildOwl} from './starBankInterior.js'

export {starPad, starBank}

// The low-saturation star roof and the cream / honey / teal house palette
// confirmed in REQ-20261217-star-bank.md §3.13.
export const STAR_BANK_ART={
  roof:0x4a4697, roofDark:0x322e6c, roofLight:0x8781d6,
  cream:0xfff2cf, milk:0xfffdf6, honey:0xf6ac5d, teal:0x167c70,
  mint:0x68dbbf, gold:0xffbb21, coral:0xff6b52, brown:0x663a24,
  owlEyes:[0xffb42b,0xffd052,0x2a1815,0xffffff]
}

const {sin,cos,PI}=Math
const cream=0xfff2cf, milk=0xfffdf6, honey=0xf6ac5d, honeyDeep=0xd9883f, honeyWood=0xe2a054
const wood=0xb96d3b, bark=0x7a432b, teal=0x167c70, pine=0x1b877b, mint=0x68dbbf, mintLight=0xa9efda
const gold=0xffbb21, goldLight=0xffdc62, coral=0xff6b52
const roof=0x4a4697, roofDark=0x322e6c, roofLight=0x8781d6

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
function disc(parent,color,x,y,z,r,depth=.05,n=28){
  const m=mesh(parent,new T.CylinderGeometry(r,r,depth,n),color,x,y,z)
  m.rotation.x=PI/2
  return m
}
function ring(parent,color,x,y,z,r,tube,n=28){
  return mesh(parent,new T.TorusGeometry(r,tube,7,n),color,x,y,z)
}
// A soft radial alpha falloff for the night window bloom. A DataTexture is
// procedural (no DOM/canvas needed) and can also be built in the node tests.
let glowTex
function softGlow(){
  if(glowTex)return glowTex
  const n=64,data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(x+.5)/n*2-1,dy=(y+.5)/n*2-1,d=Math.min(1,Math.hypot(dx,dy))
    const a=1-d,s=a*a*(3-2*a),k=(y*n+x)*4
    data[k]=255;data[k+1]=255;data[k+2]=255;data[k+3]=Math.round(255*s)
  }
  glowTex=new T.DataTexture(data,n,n,T.RGBAFormat)
  glowTex.magFilter=T.LinearFilter;glowTex.minFilter=T.LinearFilter;glowTex.needsUpdate=true
  return glowTex
}

// -------- star shelf --------
// A rounded rectangle outline in x/z, centred on the origin. Returns [x,z] pairs.
function roundedOutline(w,d,r,seg=8){
  const hw=w/2,hd=d/2,out=[]
  const corners=[[hw-r,hd-r,0],[-(hw-r),hd-r,PI/2],[-(hw-r),-(hd-r),PI],[hw-r,-(hd-r),3*PI/2]]
  for(const [cx,cz,a0] of corners)for(let i=0;i<=seg;i++){
    const a=a0+i/seg*PI/2
    out.push([cx+cos(a)*r,cz+sin(a)*r])
  }
  return out
}

function buildPad(scene,lawn){
  const cx=starPad.x,cz=starPad.z,top=starPadTop
  const seg=10,total=4*(seg+1)
  // 1) grassy top, UVs are the island's world-space lawn mapping so the turf
  //    matches the rest of the island (including the painted connector path).
  {
    const ol=roundedOutline(starPad.w,starPad.d,starPad.r,seg)
    const pos=[cx,top,cz],uv=[(cx+32)/64,(cz+46)/64],idx=[]
    for(const [ox,oz] of ol){
      pos.push(cx+ox,top,cz+oz)
      uv.push((cx+ox+32)/64,(cz+oz+46)/64)
    }
    for(let i=0;i<ol.length;i++)idx.push(0,(i+1)%ol.length+1,i+1)
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(idx);geo.computeVertexNormals()
    const mat=new T.MeshStandardMaterial({map:lawn===undefined?islandLawnMap():lawn,roughness:1,side:T.DoubleSide})
    const m=mesh(scene,geo,mat);m.receiveShadow=true;m.name='star-shelf-top'
  }
  // 2) soft rim: grass lip → cream earth → sandy skirt under the waterline
  const rows=[
    [0,top,0xa6d95c],[.06,-.012,0xb8de72],[.13,-.09,0xe4d28a],
    [.24,-.25,0xf4d190],[.38,-.47,0xe7b46e]
  ]
  {
    const pos=[],col=[],idx=[],N=total
    for(const [t,y,c] of rows){
      const ol=roundedOutline(starPad.w+2*t,starPad.d+2*t,starPad.r+t,seg)
      const cc=new T.Color(c)
      for(const [ox,oz] of ol){pos.push(cx+ox,y,cz+oz);col.push(cc.r,cc.g,cc.b)}
    }
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<N;i++){
      const a=j*N+i,b=j*N+(i+1)%N,c=(j+1)*N+i,d=(j+1)*N+(i+1)%N
      idx.push(a,b,c,b,d,c)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    const m=mesh(scene,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}))
    m.receiveShadow=true;m.name='star-shelf-rim'
  }
  // 3) local shallows / foam just above the old sea surface. The global ocean
  //    shader and coast formulas stay untouched; this is only an overlay.
  function band(a,b,y,ca,cb,opacity){
    const pos=[],col=[],idx=[],N=total
    const oa=roundedOutline(starPad.w+2*a,starPad.d+2*a,starPad.r+a,seg)
    const ob=roundedOutline(starPad.w+2*b,starPad.d+2*b,starPad.r+b,seg)
    const A=new T.Color(ca),B=new T.Color(cb)
    for(let i=0;i<N;i++){pos.push(cx+oa[i][0],y,cz+oa[i][1]);col.push(A.r,A.g,A.b)}
    for(let i=0;i<N;i++){pos.push(cx+ob[i][0],y,cz+ob[i][1]);col.push(B.r,B.g,B.b)}
    for(let i=0;i<N;i++){
      const a0=i,b0=(i+1)%N,c0=N+i,d0=N+(i+1)%N
      idx.push(a0,b0,c0,b0,d0,c0)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    const mat=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity,depthWrite:false,roughness:1,side:T.DoubleSide})
    const m=mesh(scene,geo,mat);m.renderOrder=1;m.name='star-shelf-shallows'
    return m
  }
  band(.03,1.05,-.298,0xa8f5df,0x41c9ce,.42)
  band(.015,.14,-.292,0xfffff4,0xe8fff2,.78)

  // 4) little star flowers / grass tufts only on the non-walkable rim corners
  const decor=group()
  const rng=randomSequence(335)
  function tuft(x,z,s=1){
    const c=rng()>.5?0x6dc447:0x55b23c
    for(let j=-1;j<=1;j++)ball(decor,c,x+j*.06*s,.02+.12*s,z+(j? .04:0),.035*s,.14*s,.035*s,6).rotation.z=j*.36
    for(let j=0;j<3;j++){
      const a=j*2.1+.4,px=x+.18*s*cos(a),pz=z+.15*s*sin(a)
      cyl(decor,0x4a9f3d,px,.045*s,pz,.012*s,.016*s,.18*s,5)
      for(let k=0;k<5;k++){
        const f=k*TAU/5
        ball(decor,j%2?0xfff4c8:0xffd35a,px+.055*s*sin(f),.14*s+.02*s*cos(f),pz+.055*s*cos(f),.052*s,.036*s,.05*s,6)
      }
      ball(decor,0xffa51f,px,.145*s,pz,.038*s,.038*s,.038*s,7)
    }
  }
  function bush(x,z,s=1){
    for(let j=0;j<5;j++){
      const a=j*1.7
      const c=j%2?0x61bd45:0x4ba93a
      ball(decor,c,x+.16*s*cos(a),.13*s+(j===4?.16*s:0),z+.14*s*sin(a),(j===4?.25:.21)*s,(j===4?.22:.18)*s,.2*s,9)
    }
    for(const [dx,dz,c] of [[-.12,0,0xfff1b0],[.08,.08,0xffd35a],[.02,-.13,0xffb7a0]])ball(decor,c,x+dx*s,.31*s,z+dz*s,.045*s,.045*s,.04*s,7)
    starMesh(decor,gold,x,.37*s,z,.1*s,.026*s,0)
  }
  for(const [x,z,s] of [[18.08,3.58,1.05],[25.62,3.4,.95],[25.68,-2.04,1.0],[18.02,-2.25,.95],[17.78,3.32,.82],[25.95,.15,.8]]){
    tuft(x,z,s)
  }
  bush(18.72,-2.24,.84);bush(25.34,-1.92,.78)
  // a little star-topped waymarker beside the path entrance (outside the lane)
  {
    const p=group(decor,17.86,top,3.38)
    cyl(p,honeyWood,0,.46,0,.055,.07,.9,8)
    ring(p,wood,0,.86,0,.16,.05,18)
    starMesh(p,cream,0,.93,0,.14,.05)
    starMesh(p,gold,0,.93,.035,.095,.04)
    ball(p,goldLight,0,1.05,0,.045,.045,.045,8)
  }
  const merged=batch(decor);merged.castShadow=false;merged.receiveShadow=true
  scene.add(merged)
}

// The visible 1.4-wide dirt connector: it leaves the existing east loop at
// (11.95, 2.85), crosses the old sand, climbs the shelf's west lip and ends at
// the front yard. Only this ribbon is added; the painted old trail is intact.
function buildFrontPath(scene){
  const pts=starPathSamples(96),n=pts.length
  const cols=[[-1,0xbfd56d],[-.9,0xd8d27d],[-.72,0xeacc79],[-.32,0xf5d48a],[0,0xf8da94],[.32,0xf5d48a],[.72,0xeacc79],[.9,0xd8d27d],[1,0xbfd56d]]
  function height(x,z){
    const sd=starPadSign(x,z),base=floorAt(x,z)+.015
    if(sd<=0)return .036
    if(sd>=.42)return base
    const k=1-sd/.42,s=k*k*(3-2*k)
    return base+(.036-base)*s
  }
  const pos=[],col=[],idx=[]
  for(let i=0;i<n;i++){
    const [x,z]=pts[i],a=pts[Math.max(0,i-1)],b=pts[Math.min(n-1,i+1)]
    let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l
    const nx=tz,nz=-tx,half=.7*Math.min(1,Math.sqrt(Math.min(1,(i+1)/3,(n-i)/3)))
    for(const [u,c] of cols){
      const px=x+nx*u*half,pz=z+nz*u*half
      pos.push(px,height(px,pz),pz)
      const cc=new T.Color(c);col.push(cc.r,cc.g,cc.b)
    }
  }
  const m=cols.length
  for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){
    const a=i*m+j,b=a+1,c=a+m,d=c+1
    idx.push(a,b,c,b,d,c)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide})
  const ribbon=mesh(scene,geo,mat);ribbon.receiveShadow=true;ribbon.name='star-bank-front-path'
  // a handful of pebbles along the ribbon, batched into one draw call
  const rng=randomSequence(441),decor=group()
  for(let k=0;k<24;k++){
    const i=4+Math.floor(rng()*(n-8)),[x,z]=pts[i],a=pts[i-1],b=pts[i+1]
    let tx=b[0]-a[0],tz=b[1]-a[1];const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l
    const side=rng()<.5?-1:1,off=.3+rng()*.33
    const px=x+tz*side*off,pz=z-tx*side*off
    const peb=ball(decor,rng()<.5?0xffe7aa:0xe9c17a,px,height(px,pz)+.012,pz,.032+rng()*.03,.018,.026+rng()*.02,7)
    peb.rotation.y=rng()*TAU
  }
  const pebbles=batch(decor);pebbles.castShadow=false;pebbles.receiveShadow=true;scene.add(pebbles)
  return ribbon
}

// -------- star bank building --------
function buildBuilding(scene){
  const root=group(scene,starBank.x,starPadTop,starBank.z)
  const staticRoot=group(root)
  const g=staticRoot
  const W=1.94,front=1.30,back=-1.38,y0=.18,y1=2.36
  const wx=1.27,wy=1.58,wr=.50

  // plinth, wall panels and honey timber frame
  box(g,wood,0,.11,0,4.06,.22,2.88,.08)
  box(g,0xffe2ac,0,.235,0,4.02,.07,2.84,.035)
  // front wall with two real round window openings
  {
    const sh=new T.Shape()
    sh.moveTo(-W,y0);sh.lineTo(W,y0);sh.lineTo(W,y1);sh.lineTo(-W,y1);sh.closePath()
    for(const sx of [-1,1]){
      const hole=new T.Path()
      hole.absarc(sx*wx,wy,wr,0,TAU,true)
      sh.holes.push(hole)
    }
    const geo=new T.ExtrudeGeometry(sh,{depth:.16,bevelEnabled:false,curveSegments:16})
    mesh(g,geo,cream,0,0,front-.16)
  }
  for(const s of [-1,1])box(g,cream,s*(W-.09),1.27,-.04,.18,2.18,2.68,.05)
  box(g,cream,0,1.27,back+.09,3.5,2.18,.18,.05)
  // corner posts, base boards, frieze
  for(const s of [-1,1]){
    box(g,honeyWood,s*(W-.07),1.25,front+.01,.25,2.2,.27,.07)
    box(g,honeyWood,s*(W-.08),1.25,back+.02,.24,2.2,.24,.07)
  }
  box(g,honeyWood,0,.32,front+.02,3.86,.24,.12,.04)
  box(g,0xffdc96,0,2.22,front+.025,4.0,.15,.11,.04)
  box(g,honeyWood,0,2.34,front+.03,4.12,.14,.17,.05)
  // little vertical timber pins
  for(const s of [-1,1])for(const y of [.62,1.48])ball(g,0xffe7a9,s*(W-.15),y,front+.085,.058,.058,.035,8)
  // plaster patch line around the middle (a soft storybook seam)
  box(g,0xffe7b1,0,1.12,front+.015,3.7,.07,.05,.025)

  // round windows: deep teal backing, jar / owl inside, glass & chunky frames
  const glassMats=[],backMats=[],glowMats=[]
  const windowState=[]
  for(const sx of [-1,1]){
    const x=sx*wx
    // the frame rings sit in front of the wall opening
    ring(g,cream,x,wy,front+.02,.605,.085,30)
    ring(g,honey,x,wy,front+.055,.54,.065,30)
    ring(g,goldLight,x,wy,front+.09,.495,.026,30)
    for(let k=0;k<8;k++){
      const a=k*TAU/8+PI/8
      ball(g,k%2?goldLight:cream,x+cos(a)*.605,wy+sin(a)*.605,front+.065,.045,.045,.035,8)
    }
    // sill and its little brackets
    box(g,honeyWood,x,wy-wr-.16,front+.14,1.2,.085,.26,.035)
    box(g,0xffe2a0,x,wy-wr-.12,front+.22,1.06,.04,.17,.02)
    // little star crest above the window
    starMesh(g,gold,x,wy+wr+.19,front+.055,.085,.03)
    // backing disc, glow and glass (dynamic materials)
    const backMat=new T.MeshBasicMaterial({color:0x2e365f})
    const back=mesh(root,new T.CylinderGeometry(.56,.56,.035,30),backMat,x,wy,.66)
    back.rotation.x=PI/2
    backMats.push(backMat)
    const glassMat=new T.MeshBasicMaterial({color:0xcdeef4,transparent:true,opacity:.14,depthWrite:false})
    const glass=mesh(root,new T.CylinderGeometry(.515,.515,.02,30),glassMat,x,wy,front-.035)
    glass.rotation.x=PI/2;glass.renderOrder=2
    glassMats.push(glassMat)
    // warm halo (only visible at night)
    const glowMat=new T.MeshBasicMaterial({map:softGlow(),color:0xffd27a,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending})
    const glow=mesh(root,new T.PlaneGeometry(2,2),glowMat,x,wy,front+.145)
    glow.scale.set(1.02,.82,1);glow.renderOrder=4
    glowMats.push(glowMat)
    windowState.push({x,backMat,glassMat,glowMat})
  }
  // left window: a little star jar on a shelf, drawn inside the round pane
  {
    const x=-wx,lx=x
    box(g,honeyWood,lx,1.26,1.02,.76,.07,.22,.025)
    const jar=group(g,lx,1.33,1.02);jar.scale.setScalar(.58)
    ball(jar,0xfff5dc,0,.2,0,.29,.27,.25,16)
    cyl(jar,0xffe9b3,0,.43,0,.155,.215,.12,14)
    cyl(jar,honey,0,.505,0,.19,.2,.07,14)
    ball(jar,goldLight,0,.55,0,.05,.045,.05,9)
    starMesh(jar,gold,0,.23,.242,.11,.028)
    for(const [dx,dy,s] of [[-.28,.3,.055],[.3,.34,.04],[.25,.58,.05],[-.3,.6,.04]])ball(g,goldLight,lx+dx,1.33+dy*1.3,1.05,s,s,s*.7,7)
  }
  // right window: the full owl peeks through the round pane
  const windowOwl=buildOwl({zzz:false})
  windowOwl.group.scale.setScalar(.46)
  windowOwl.group.position.set(wx,wy-1.85*.46,.965)
  root.add(windowOwl.group)

  // ---- arched honey door with a golden star-coin medallion ----
  {
    const arch=(color,r,z,depth)=>{
      const s=new T.Shape()
      s.moveTo(-r,.2);s.lineTo(-r,1.32);s.absarc(0,1.32,r,PI,0,true);s.lineTo(r,.2);s.closePath()
      const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.03,bevelThickness:.025,bevelSegments:2,curveSegments:14})
      return mesh(g,geo,color,0,0,z)
    }
    arch(honeyDeep,.67,front-.01,.12)
    arch(cream,.60,front+.03,.11)
    arch(teal,.53,front+.07,.09)
    arch(pine,.46,front+.105,.045)
    // door planks
    for(let i=-2;i<=2;i++)box(g,0x0f6d64,i*.155,.9,front+.156,.026,1.25,.018,.01)
    // round star-coin badge on the door
    disc(g,gold,0,1.37,front+.185,.27,.07,28)
    ring(g,0xfff0a4,0,1.37,front+.205,.25,.035,28)
    starMesh(g,cream,0,1.37,front+.24,.18,.045)
    ball(g,goldLight,0,1.37,front+.29,.04,.04,.03,8)
    for(let k=0;k<8;k++){const a=k*TAU/8;ball(g,0xffe98a,cos(a)*.34,1.37+sin(a)*.34,front+.19,.032,.032,.025,7)}
    // knob
    disc(g,honeyDeep,.345,.93,front+.185,.095,.06,20)
    ball(g,goldLight,.345,.93,front+.225,.075,.075,.06,11)
    // tiny star sill above the arch
    starMesh(g,gold,0,2.16,front+.075,.115,.045)
    for(const s of [-1,1])ball(g,cream,s*.23,2.12,front+.06,.06,.085,.045,9).rotation.z=s*.5
  }
  // low honey steps at the door (within the 4.2 × 3.0 footprint)
  box(g,honeyWood,0,.075,1.44,2.05,.15,.25,.055)
  box(g,0xffdc9a,0,.082,1.44,1.95,.07,.22,.03)
  box(g,honeyWood,0,.04,1.54,1.62,.08,.13,.03)
  // the golden star doormat in the front yard
  starMesh(g,0xfff0b0,0,.022,1.94,.62,.02).rotation.x=-PI/2
  starMesh(g,gold,0,.032,1.94,.49,.02).rotation.x=-PI/2
  starMesh(g,0xfff4c8,0,.043,1.94,.27,.018).rotation.x=-PI/2

  // ---- rounded starry dome roof ----
  {
    const rx=2.1,rz=1.5,baseY=2.36,rh=1.55,rows=12,cols=44
    const cMain=new T.Color(roof),cDark=new T.Color(roofDark),cLight=new T.Color(roofLight)
    const pos=[],col=[],idx=[]
    for(let j=0;j<=rows;j++){
      const v=j/rows,phi=v*PI/2,rho=cos(phi),lift=sin(phi),y=baseY+rh*lift
      for(let i=0;i<=cols;i++){
        const th=i/cols*TAU-PI
        const x=rx*rho*sin(th),z=rz*rho*cos(th)
        pos.push(x,y,z)
        let c=cDark.clone().lerp(cMain,Math.min(1,Math.max(0,(lift-.03)/.42)))
        c.lerp(cLight,Math.max(0,Math.min(1,(lift-.3)/.7))*.55)
        // sun from the front-left catches the dome
        const lit=Math.max(0,-sin(th)*.52+cos(th)*.72)
        c.lerp(cLight,Math.min(.38,lit*lift*.42))
        // subtle overlapping tile bands
        c.multiplyScalar(.95+.05*Math.abs(sin(v*rows*PI)))
        col.push(c.r,c.g,c.b)
      }
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const a=j*(cols+1)+i,b=a+1,c=a+cols+1,d=c+1
      idx.push(a,b,c,b,d,c)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
    geo.setIndex(idx);geo.computeVertexNormals()
    const dome=mesh(g,geo,0xffffff);dome.name='star-bank-roof'
    // seam hoops
    for(const phi of [.34,.64,1.0]){
      const rho=cos(phi),y=baseY+rh*sin(phi)
      const t=mesh(g,new T.TorusGeometry(rx*rho,.038,6,46),roofDark,0,y,0)
      t.rotation.x=PI/2;t.scale.y=rz/rx
    }
    // eave rings and scalloped cream valance
    let t=mesh(g,new T.TorusGeometry(rx-.1,.095,8,48),honey,0,baseY-.045,0);t.rotation.x=PI/2;t.scale.y=rz/rx
    t=mesh(g,new T.TorusGeometry(rx-.07,.05,8,48),cream,0,baseY+.02,0);t.rotation.x=PI/2;t.scale.y=rz/rx
    t=mesh(g,new T.TorusGeometry(rx-.1,.045,6,48),roofLight,0,baseY+.12,0);t.rotation.x=PI/2;t.scale.y=rz/rx
    for(let i=0;i<=14;i++){
      const th=-1.95+i*(3.9/14)
      const x=(rx-.06)*sin(th),z=(rz-.04)*cos(th),y=baseY-.16
      const sc=ball(g,i%2?cream:0xfff0b8,x,y,z,.155,.105,.075,10)
      sc.rotation.y=th
    }
    // chimney with a starry puff (kept tiny and plump)
    const ch=group(g,-1.24,3.5,-.3)
    box(ch,0xd58a45,0,0,0,.42,.8,.42,.06)
    box(ch,cream,0,.42,0,.55,.16,.55,.05)
    box(ch,roofDark,0,.58,0,.6,.12,.6,.06)
    for(const [dx,dy,s] of [[0,.92,.13],[-.15,1.12,.17],[.08,1.34,.12]])ball(ch,0xfff8e8,dx,dy,.02,s,s*.94,s,11)
    // finial: gold star on a little pole
    cyl(g,honeyDeep,0,baseY+rh+.14,0,.05,.085,.36,10)
    ball(g,gold,0,baseY+rh+.32,0,.15,.15,.14,14)
    ring(g,goldLight,0,baseY+rh+.32,0,.19,.045,22)
    starMesh(g,gold,0,baseY+rh+.53,0,.33,.09)
    starMesh(g,0xfff2b0,0,baseY+rh+.53,.07,.17,.035)
  }
  // roof stars are instanced, luminous and never rebuilt per frame
  let roofStarMat,roofStars
  {
    const rng=randomSequence(912)
    const items=[]
    for(let i=0;i<18;i++){
      const th=(rng()*2-1)*1.5,phi=.32+rng()*1.05
      items.push([th,phi,.1+rng()*.15])
    }
    for(let i=0;i<8;i++)items.push([(rng()*2-1)*1.75,.3+rng()*.95,.04+rng()*.045])
    const rx=2.1,rz=1.5,baseY=2.36,rh=1.55
    const geo=new T.ShapeGeometry(starShape(1,.47),1)
    roofStarMat=new T.MeshBasicMaterial({color:0xffd15a})
    roofStars=new T.InstancedMesh(geo,roofStarMat,items.length)
    const m=new T.Matrix4(),q=new T.Quaternion(),p=new T.Vector3(),n=new T.Vector3(),zAxis=new T.Vector3(0,0,1)
    const spin=new T.Quaternion(),k=new T.Vector3()
    items.forEach(([th,phi,s],i)=>{
      const rho=cos(phi),x=rx*rho*sin(th),zz=rz*rho*cos(th),y=baseY+rh*sin(phi)
      n.set(x/(rx*rx),(y-baseY)/(rh*rh),zz/(rz*rz)).normalize()
      p.set(x,y,zz).addScaledVector(n,.055)
      q.setFromUnitVectors(zAxis,n)
      spin.setFromAxisAngle(zAxis,(i%2?-1:1)*(.2+.4*((i*7)%5)/5))
      q.multiply(spin)
      m.compose(p,q,k.set(s,s,s))
      roofStars.setMatrixAt(i,m)
    })
    roofStars.instanceMatrix.needsUpdate=true
    roofStars.frustumCulled=false
    roofStars.name='star-bank-roof-stars'
    root.add(roofStars)
  }

  // batch all static masonry into one mesh for a single draw call
  const merged=batch(staticRoot)
  merged.name='star-bank-building'
  root.add(merged)
  // The batch copies the origin transform; staticRoot stays empty at root origin.
  root.remove(staticRoot)

  const dayBack=new T.Color(0x30396a),nightBack=new T.Color(0xffb95f)
  const dayGlass=new T.Color(0xcdeef4),nightGlass=new T.Color(0xffe3a0)
  const dayStar=new T.Color(0xffd15a),nightStar=new T.Color(0xfff0a4)
  let last=0
  function update(t,dark=0){
    const dt=Math.min(.08,Math.max(0,t-last))||.016
    last=t
    const night=dark>.5
    for(const {backMat,glassMat,glowMat} of windowState){
      backMat.color.copy(dayBack).lerp(nightBack,dark)
      glassMat.color.copy(dayGlass).lerp(nightGlass,dark)
      glassMat.opacity=.12+.13*dark
      glowMat.opacity=.46*dark
    }
    roofStarMat.color.copy(dayStar).lerp(nightStar,dark)
    windowOwl.update(t,night,dt)
  }
  return {root,update,wakeOwl:()=>windowOwl.wake()}
}

export function buildStarBank(scene,{map}={}){
  buildPad(scene,map)
  buildFrontPath(scene)
  const bank=buildBuilding(scene)
  return {root:bank.root,update:bank.update,wakeOwl:bank.wakeOwl}
}
