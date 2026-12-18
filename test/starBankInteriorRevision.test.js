import test from 'node:test'
import assert from 'node:assert/strict'
import Module from 'node:module'
import * as T from 'three'
import {
  buildOwl, buildStarBankInterior, bankView, bankSpots, bankLayout, bankHotspots
} from '../src/starBankInterior.js'
import {indoorFloor, indoorPath, roomTilt} from '../src/indoorWalk.js'

// home.js imports its stylesheet with Vite in the app; load it CSS-less here so
// the pure bank lighting recipe can be checked in Node.
function cssless(url,context,next){
  return url.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:next(url,context)
}
const hook=Module.registerHooks?.({load:cssless})
if(!hook)Module.register('data:text/javascript,'+encodeURIComponent('export '+cssless))
const {interiorLighting}=await import('../src/home.js')
hook?.deregister?.()

const sin=Math.sin(roomTilt),cos=Math.cos(roomTilt)
const unit=(w,h)=>Math.min(w/17.4,h/11.6)
const screen=(x,y,z,w,h)=>({x:w/2+x*unit(w,h),y:h/2+(z*sin-(y-1.55)*cos)*unit(w,h)})
const luminance=([r,g,b])=>0.2126*r+0.7152*g+0.0722*b
const close=(a,b,t=1e-6)=>Math.abs(a-b)<=t

function spots(html){
  const out={}
  for(const m of html.matchAll(/style="--x:([-\d.]+);--y:([-\d.]+);--w:([-\d.]+);--h:([-\d.]+)"><button[^>]*data-act="([^"]+)"/g)){
    out[m[5]]={x:+m[1],y:+m[2],w:+m[3],h:+m[4]}
  }
  return out
}
function bbox(obj){
  obj.updateWorldMatrix(true,true)
  return new T.Box3().setFromObject(obj)
}
function vec(obj){
  obj.updateWorldMatrix(true,true)
  return obj.getWorldPosition(new T.Vector3())
}
// Count vertices whose colour has the same chroma as `hex` (batch() only
// multiplies every base colour by a grey shade, so the hue ratios survive).
function chromaCount(room,hex,tol=.008){
  const attr=room.geometry.attributes.color
  const c=new T.Color(hex),n=c.r+c.g+c.b,nb=[c.r/n,c.g/n,c.b/n]
  let count=0
  for(let i=0;i<attr.count;i++){
    const r=attr.getX(i),g=attr.getY(i),b=attr.getZ(i),s=r+g+b
    if(s<=0)continue
    if(Math.abs(r/s-nb[0])+Math.abs(g/s-nb[1])+Math.abs(b/s-nb[2])<tol)count++
  }
  return count
}
const dozeOwl=(owl,n=24,dt=.05)=>{for(let i=0;i<n;i++)owl.update(i*dt,false,dt)}

test('the right-rear achievement board became an arched window flanked by 4+4 spare medals',()=>{
  const W=bankLayout.window,M=bankLayout.medals
  const scene=new T.Scene()
  const tick=buildStarBankInterior(scene)
  assert.equal(typeof tick,'function')

  // the window is a tall round-arched pane on the right rear wall, above the wainscot
  const sky=scene.getObjectByName('star-bank-sky')
  assert.ok(sky&&sky.isMesh,'the window sky is a real backdrop mesh')
  assert.ok(sky.material.isMeshBasicMaterial)
  assert.ok(W.x>3.5&&W.x<bankLayout.wall.side-.6,'window sits on the right rear wall')
  assert.ok(W.bottom>bankLayout.wall.wainscotTop+.2,'window clears the honey wainscot')
  assert.ok(W.top<bankLayout.wall.top-.3,'window fits below the ceiling trim')
  assert.ok(sky.position.z<-4.4&&sky.position.z>-4.6,'sky plane sits in the rear wall, not in the middle of the room')
  const pos=sky.geometry.attributes.position
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
  }
  assert.ok(close((minX+maxX)/2,W.x,.02),'sky is centred on the window axis')
  assert.ok(close(maxX-minX,W.halfWidth*2,.02))
  assert.ok(close(maxY-minY,(W.spring-W.bottom)+W.halfWidth,.03),'arch = jambs + semicircle')
  assert.ok(maxY-minY>(maxX-minX)*1.55,'the window is a tall round arch, not a square')
  // the topmost vertices converge at the centre -> rounded arch (a rectangle would stay full width)
  const tops=[]
  for(let i=0;i<pos.count;i++)if(pos.getY(i)>maxY-.03)tops.push(pos.getX(i))
  assert.ok(tops.length>0)
  assert.ok(tops.every(x=>Math.abs(x-W.x)<.2),'top of the pane narrows to a semicircle')
  // everything above the spring line stays inside the arch radius
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)
    if(y>W.spring+.001)assert.ok(Math.hypot(x-W.x,y-W.spring)<=W.halfWidth+.001)
  }
  assert.ok(close(W.spring+W.halfWidth,maxY,.03),'pane arch top = spring + half width')
  assert.ok(W.top>=W.spring+W.halfWidth,'outer frame reaches above the pane arch')

  // exactly four medals on each side, hanging on the striped wall beside the frame
  assert.equal(M.leftY.length,4)
  assert.equal(M.rightY.length,4)
  assert.equal(M.leftX<W.x,true)
  assert.equal(M.rightX>W.x,true)
  for(const y of [...M.leftY,...M.rightY]){
    assert.ok(y>bankLayout.wall.wainscotTop+.3&&y<bankLayout.wall.top-.2,'medal inside the upper wall band')
  }
  for(const x of [M.leftX,M.rightX]){
    assert.ok(Math.abs(x-W.x)-M.radius>W.outerHalfWidth,'medals clear the window frame')
  }
  assert.ok(M.leftX-M.radius>3.175,'left medal column stays clear of the savings-jar shelf')
  assert.ok(M.rightX+M.radius<bankLayout.wall.side-.05,'right medal column stays inside the room corner')
  assert.ok(M.leftY.every((y,i)=>i===0||M.leftY[i-1]-y>=.45),'left medals are sparse')
  assert.ok(M.rightY.every((y,i)=>i===0||M.rightY[i-1]-y>=.45),'right medals are sparse')
  assert.equal(new Set([...M.leftY,...M.rightY]).size,8,'staggered sparse layout, not a full grid')
  // the old 3×3 wall of medals is gone: only two columns exist now
  assert.equal(new Set([M.leftX,M.rightX]).size,2)
  assert.equal(M.leftY.length+M.rightY.length,8)
  // the achievement spot now lives on the window wall and is solid
  assert.ok(Math.abs(bankSpots.achievements[0]-W.x)<.05)
  assert.ok(bankSpots.achievements[1]<-4,'achievement hit spot moved back to the window wall')
  assert.equal(indoorFloor('bank',...bankSpots.achievements),false)
  // the savings-jar shelf stays on the back wall between window and counter
  assert.deepEqual(bankSpots.piggy,[1.25,-4.18])
  assert.equal(indoorFloor('bank',...bankSpots.piggy),false)
})

test('upper walls are pale-blue / milk vertical stripes with a few gold stars, over the honey wainscot',()=>{
  const S=bankLayout.stripes,W=bankLayout.wall
  const blue=new T.Color(S.paleBlue),milk=new T.Color(S.milk)
  assert.ok(blue.b>blue.g&&blue.g>blue.r,'pale blue stripe colour')
  assert.ok(milk.r>=milk.g&&milk.g>milk.b,'milk / warm cream stripe colour')
  assert.ok(blue.b-blue.r>.08,'the blue stripe is visibly bluer than the milk stripe')
  assert.ok(milk.r-milk.b>.02)
  assert.ok(S.backCount*S.width>=12.9,'stripes cover the whole back wall')
  assert.ok(S.sideCount*S.width>=8.5,'stripes wrap onto both side walls')
  assert.equal(S.bottom,W.wainscotTop)
  assert.ok(S.top<=W.top)
  // the stripes are real batched geometry, not just palette fields
  const scene=new T.Scene()
  buildStarBankInterior(scene)
  const room=scene.getObjectByName('star-bank')
  assert.ok(room?.isMesh&&room.isMesh,'the room stays a single static batch')
  assert.ok(chromaCount(room,S.paleBlue)>=300,'pale-blue stripe geometry is batched into the room')
  assert.ok(chromaCount(room,S.milk)>=300,'milk stripe geometry is batched into the room')
  assert.ok(chromaCount(room,0xe2a054)>=1000,'honey wood wainscot / beams are preserved')
  assert.ok(chromaCount(room,0xfff2cf)>=500,'cream wall backing remains')
  assert.ok(chromaCount(room,0xffbb21)>=300,'gold star accents are present')
  // a small, deliberate constellation of wall stars, never over the window frame
  const Wn=bankLayout.window
  assert.ok(bankLayout.wallStars.length>=5&&bankLayout.wallStars.length<=9,'only a few wall stars')
  for(const [x,y,s] of bankLayout.wallStars){
    assert.ok(y>S.bottom&&y<W.top-.05,'wall star on the striped upper wall')
    assert.ok(x>-6.5&&x<6.5)
    assert.ok(!(x>Wn.x-Wn.outerHalfWidth-s&&x<Wn.x+Wn.outerHalfWidth+s&&y>Wn.bottom-s&&y<Wn.top+s),'no wall star on the window frame')
  }
  assert.ok(bankLayout.wallDots.length<=6,'only a few sparkle dots')
})

test('the task board is a small placeholder-only sign beside the counter left end, facing the entrance',()=>{
  const Tb=bankLayout.tasks,C=bankLayout.counter
  const dist=Math.hypot(Tb.x-C.x,Tb.z-C.z)
  assert.ok(dist>2.7&&dist<3.7,'board sits just outside the curved counter, at its left end')
  assert.ok(Tb.x<C.x-2,'board is on the left side of the counter')
  assert.ok(Tb.z>C.z-.5&&Tb.z<1.2,'board is near the counter, not out on the far left wing')
  // it faces the entrance (door area at x≈.15, z≈4.3)
  const nx=Math.sin(Tb.rotY),nz=Math.cos(Tb.rotY)
  const dx=.15-Tb.x,dz=4.3-Tb.z,dl=Math.hypot(dx,dz)
  assert.ok((nx*dx+nz*dz)/dl>.94,'board normal points at the entrance')
  // much smaller than the old 2.4×2.05 wall board
  assert.ok(Tb.width<1.6,'board was shrunk')
  assert.ok(Tb.top<1.9,'board was shrunk')
  assert.deepEqual(bankSpots.tasks,[Tb.x,Tb.z])
  // only checkbox / dash / dot placeholders are declared; no task text or digits
  assert.deepEqual(Tb.placeholders,['checkbox','dash','dot'])
  assert.ok(!/[\u4e00-\u9fff0-9]/.test(JSON.stringify(Tb.placeholders)),'placeholders are non-verbal marks')
  assert.equal('label' in Tb||'text' in Tb||'tasks' in Tb,false,'the board layout carries no task copy')

  // walk access: the board spot is solid, the wing beside it and the lane in front stay walkable
  assert.equal(indoorFloor('bank',...bankSpots.tasks),false)
  const beside=[Tb.x-1.2,Tb.z]
  assert.equal(indoorFloor('bank',...beside),true,'there is walkable floor right beside the board')
  assert.equal(indoorFloor('bank',Tb.x,1.8),true,'the lane in front of the counter is not blocked')
  assert.equal(indoorFloor('bank',...bankSpots.girl),true)
  for(const goal of [{x:beside[0],z:beside[1]},{x:4.82,z:-1.5},{x:4.4,z:-1.2},{x:bankSpots.left[0],z:bankSpots.left[1]}]){
    const path=indoorPath('bank',{x:bankSpots.girl[0],z:bankSpots.girl[1]},goal)
    assert.ok(path.length>0,'bank route reaches '+JSON.stringify(goal))
    let a={x:bankSpots.girl[0],z:bankSpots.girl[1]}
    for(const b of path){
      for(let k=0;k<=20;k++)assert.ok(indoorFloor('bank',a.x+(b.x-a.x)*k/20,a.z+(b.z-a.z)*k/20),'route stays walkable')
      a=b
    }
  }

  // hotspots follow the new layout while keeping the exact agreed action order + aria-labels
  const html=bankView()
  assert.deepEqual([...html.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]),
    ['starBank:owl','starBank:tasks','starBank:achievements','outside'])
  for(const aria of ['aria-label="和猫头鹰管理员办理星光银行"','aria-label="查看今日星光任务"','aria-label="查看星光成就"']){
    assert.ok(html.includes(aria),'aria-label preserved: '+aria)
  }
  for(const label of ['猫头鹰管理员','今日任务','星光成就墙','星光银行'])assert.ok(html.includes(label))
  const s=spots(html)
  assert.deepEqual(Object.keys(s),['starBank:owl','starBank:tasks','starBank:achievements'])
  const hs=s['starBank:tasks']
  assert.ok(Math.abs(hs.x-Tb.x)<.35,'task hotspot anchor stays under the moved board')
  assert.ok(hs.w<2.2&&hs.h<2.1,'task hotspot shrank with the board')
  assert.ok(hs.x-hs.w/2<=Tb.x-Tb.width/2+.001,'task hotspot covers the board left edge')
  assert.ok(hs.x+hs.w/2>=Tb.x+Tb.width/2-.001,'task hotspot covers the board right edge')
  // convert the anchor's --y back into a world y at the board's z; the box must cover the board height
  const anchorY=1.55+(Tb.z*sin-hs.y)/cos
  assert.ok(anchorY-hs.h/2<=.2,'task hotspot reaches the board feet')
  assert.ok(anchorY+hs.h/2>=Tb.top-.02,'task hotspot reaches the board top')
  for(const [W,H] of [[1280,800],[390,844]]){
    const u=unit(W,H)
    const p=screen(hs.x,anchorY,Tb.z,W,H)
    assert.ok(p.x>W*.08&&p.x<W*.92,'task hotspot stays inside the viewport at '+W+'×'+H)
    assert.ok(p.y>H*.38&&p.y<H*.62,'task hotspot stays in the room band at '+W+'×'+H)
  }
})

test('the achievement hotspot covers the arched window and all eight medals, and the three mobile boxes stay separate',()=>{
  const html=bankView(),s=spots(html),W=bankLayout.window,M=bankLayout.medals
  const a=s['starBank:achievements'],o=s['starBank:owl'],t=s['starBank:tasks']
  assert.ok(Math.abs(a.x-W.x)<.01,'achievement hotspot is centred on the window')
  assert.ok(a.x-a.w/2<=W.x-W.outerHalfWidth+.001)
  assert.ok(a.x+a.w/2>=W.x+W.outerHalfWidth-.001)
  assert.ok(a.x-a.w/2<=M.leftX-M.radius+.001,'hotspot includes the left medal column')
  assert.ok(a.x+a.w/2>=M.rightX+M.radius-.001,'hotspot includes the right medal column')
  const owlBox=bbox(buildOwl().group),ol=bankLayout.owl
  const owlL=ol.x+owlBox.min.x*ol.scale,owlR=ol.x+owlBox.max.x*ol.scale
  assert.ok(o.x-o.w/2<=owlL+.05&&o.x+o.w/2>=owlR-.05,'owl hotspot covers the seated owl')
  assert.ok(o.x+o.w/2<a.x-a.w/2,'owl and achievement hotspots do not overlap')
  // project the three at-home boxes at both target viewports, including the 48px CSS floor
  for(const [vW,vH] of [[1280,800],[390,844]]){
    const u=unit(vW,vH)
    const rect=st=>{
      const cx=vW/2+st.x*u,cy=vH/2+st.y*u
      const w=Math.max(48,st.w*u),h=Math.max(48,st.h*u)
      return {l:cx-w/2,r:cx+w/2,t:cy-h/2,b:cy+h/2}
    }
    const R=[rect(o),rect(t),rect(a)]
    for(const r of R)assert.ok(r.l>=0&&r.r<=vW&&r.t>=0&&r.b<=vH,'hotspot inside '+vW+'×'+vH)
    const overlap=(p,q)=>p.l<q.r&&q.l<p.r&&p.t<q.b&&q.t<p.b
    for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)assert.ok(!overlap(R[i],R[j]),'hotspots stay separate at '+vW+'×'+vH)
    // achievement anchor lands on the window pane in screen space
    const winTL=screen(W.x-W.outerHalfWidth,W.top,-4.46,vW,vH)
    const winBR=screen(W.x+W.outerHalfWidth,W.bottom,-4.46,vW,vH)
    const ax=vW/2+a.x*u,ay=vH/2+a.y*u
    assert.ok(ax>winTL.x&&ax<winBR.x,'achievement hotspot anchor inside pane x at '+vW+'×'+vH)
    assert.ok(ay>winTL.y-.2*W.outerHalfWidth&&ay<winBR.y+.2*W.outerHalfWidth,'achievement hotspot anchor inside pane y at '+vW+'×'+vH)
  }
})

test('the bank interior brightens daytime light and keeps a layered, non-flat night',()=>{
  const day=interiorLighting('bank',false),night=interiorLighting('bank',true)
  const oldDayBg=luminance([0xff,0xec,0xc2].map(v=>v/255))
  const bgLum=hex=>luminance([(hex>>16)&255,(hex>>8)&255,hex&255].map(v=>v/255))
  // brighter bank daylight: existing sun/hemi/rim get stronger and the backdrop turns pale sky
  assert.ok(day.sun>2.176*1.2,'bank day sun is clearly stronger than the old room default')
  assert.ok(day.hemi>1.516*1.2,'bank day hemi fill is higher')
  assert.ok(day.rim>.88,'bank day uses a stronger cool rim fill')
  assert.ok(day.lamp>0,'a little warm lamp fill in daytime')
  assert.ok(bgLum(day.background)>oldDayBg,'day backdrop is lighter than the old #ffecc2')
  assert.ok(((day.background>>16)&255)<((day.background)&255),'day backdrop is a cool pale sky, not more orange')
  // night: remains dimmer than day but keeps warm lamp + cool sky window contrast
  assert.ok(night.sun<day.sun*.4,'night sun drops')
  assert.ok(night.hemi<day.hemi*.65,'night hemi drops')
  assert.ok(night.lamp>=6,'night keeps a strong warm pendant lamp')
  assert.ok(bgLum(night.background)<bgLum(day.background)*.45,'night backdrop stays deep')
  assert.ok(night.sun>0&&night.hemi>0,'night still has gentle fill so the room is not a black hole')
  // other rooms are untouched by the bank tuning
  assert.deepEqual(interiorLighting('home',false),{sun:2.176,sunColor:0xfff0d1,hemi:1.516,hemiSky:0xfffbf5,hemiGround:null,rim:null,rimColor:null,lamp:0,background:0xf5c692})
  assert.deepEqual(interiorLighting('home',true),{sun:.58,sunColor:0xb2ceff,hemi:.69,hemiSky:0x809dfc,hemiGround:null,rim:null,rimColor:null,lamp:6,background:0x454466})
  assert.equal(interiorLighting('library',false).background,0xb7d989)
  assert.equal(interiorLighting('library',true).background,0xb7d989,'library still closes at night (never uses a night recipe)')

  // the window actually reads as outdoor sky and shifts with day/night
  const scene=new T.Scene()
  const tick=buildStarBankInterior(scene)
  const sky=scene.getObjectByName('star-bank-sky')
  const glass=scene.getObjectByName('star-bank-window-glass')
  const pool=scene.getObjectByName('star-bank-window-light')
  const sun=scene.getObjectByName('star-bank-window-sun')
  const halo=scene.getObjectByName('star-bank-window-halo')
  const nightSky=scene.getObjectByName('star-bank-window-night')
  assert.ok(sky&&glass&&pool&&sun&&halo&&nightSky,'window sky/glass/sun/moon/light-spill objects exist')
  const skyMean=()=>{
    const a=sky.geometry.attributes.color.array
    let r=0,g=0,b=0
    for(let i=0;i<a.length;i+=3){r+=a[i];g+=a[i+1];b+=a[i+2]}
    const n=a.length/3
    return luminance([r/n,g/n,b/n])
  }
  for(let i=0;i<24;i++)tick(i*.05,false,false,false)
  const daySky=skyMean(),dayGlass=glass.material.color.clone(),dayPool=pool.material.color.clone()
  assert.equal(tick.dark(),0)
  assert.ok(daySky>.35,'daytime window sky is bright')
  assert.ok(sun.visible&&halo.visible,'the sun is visible by day')
  assert.equal(nightSky.visible,false,'stars and moon stay off by day')
  assert.ok(!glass.material.color.equals(pool.material.color))

  // no geometry/material is allocated while ticking (static batch + reused window parts)
  const geoSet=()=>{const s=new Set();scene.traverse(o=>{if(o.isMesh)s.add(o.geometry.uuid)});return s}
  const matSet=()=>{const s=new Set();scene.traverse(o=>{if(o.isMesh&&o.material)s.add(o.material.uuid)});return s}
  const g0=geoSet(),m0=matSet()
  for(let i=0;i<50;i++)tick(1.2+i*.05,false,false,true)
  const nightSkyLum=skyMean()
  assert.equal(tick.dark(),1)
  assert.ok(nightSkyLum<daySky*.35,'night window sky goes deep indigo')
  assert.ok(nightSky.visible,'moon + stars come out at night')
  assert.equal(sun.visible,false)
  assert.equal(halo.visible,false)
  assert.notEqual(glass.material.color.getHexString(),dayGlass.getHexString(),'glass tint shifts at night')
  assert.ok(glass.material.opacity<.16)
  assert.ok(dayGlass.getHexString()!==pool.material.color.getHexString())
  assert.notEqual(pool.material.color.getHexString(),dayPool.getHexString(),'floor light spill shifts at night')
  assert.ok(pool.material.opacity<.2,'the window spill dims at night')
  assert.equal(geoSet().size,g0.size,'no geometry created per frame by the window update')
  assert.equal(matSet().size,m0.size,'no material created per frame by the window update')
  // back to day: the window wakes the sky up again and the sun returns
  for(let i=0;i<70;i++)tick(4+i*.05,false,false,false)
  assert.equal(tick.dark(),0)
  assert.ok(sun.visible&&!nightSky.visible)
  assert.ok(Math.abs(skyMean()-daySky)<1e-4)
})

test('the owl has proud eyes in a fitted upper-lid/arc design and short swept-back feather tufts',()=>{
  const owl=buildOwl({zzz:false})
  assert.equal(owl.group?.isGroup,true)
  assert.equal(typeof owl.update,'function')
  assert.equal(typeof owl.wake,'function')
  assert.equal(typeof owl.state.open,'number')
  assert.ok(owl.state.open>=0&&owl.state.open<=1,'state.open is kept as the 0..1 openness token')
  const ud=owl.group.userData.owl
  assert.ok(ud&&ud.eyes.length===2&&ud.eyelids.length===2&&ud.arcs.length===2&&ud.earTufts.length===2,'owl part refs exposed for geometry checks')

  // silhouette + palette tokens kept compatible with the old owl tests
  dozeOwl(owl)
  const whole=bbox(owl.group)
  assert.ok(whole.max.y-whole.min.y>2.4&&whole.max.y-whole.min.y<3.2,'owl keeps its ~2.7-tall silhouette')
  assert.ok(whole.max.x-whole.min.x>1.5,'owl keeps its two-tuft / wing width')
  const colors={}
  let meshes=0
  owl.group.traverse(o=>{if(o.isMesh){meshes++;const k=o.material.color.getHexString();colors[k]=(colors[k]||0)+1}})
  for(const c of ['ffb42b','ffd052','2a1815','ffffff','f3a23c','ffb19f','ffbb21','fff6e2'])assert.ok(colors[c]>0,'missing owl colour token '+c)
  assert.equal(colors.ffb42b,2,'two amber-gold irises')
  assert.equal(colors.ffffff,4,'two white highlights per eye')
  assert.equal(colors.ffb19f,2,'two coral blush cheeks')
  assert.equal(colors.f3a23c,1,'one honey beak')
  assert.equal(colors.ffbb21,1,'one gold star badge')
  assert.ok(meshes>40)

  // anchor-friendly proportions for the exterior round-window owl at .46 scale:
  // the head centre stays at local y≈1.85, so starBankScene's `wy - 1.85*.46` still lines up.
  const headPos=vec(ud.head)
  const eyePos=vec(ud.eyes[0])
  assert.ok(Math.abs(headPos.y-1.85)<.02,'head centre stays at y≈1.85 for the window anchor')
  assert.ok(Math.abs(eyePos.y-1.885)<.03,'eye line stays at y≈1.885 for the window anchor')

  // eyes sit proud of the face instead of being half sunk into the head
  const faceBox=bbox(ud.faceMask)
  const optics=new T.Box3()
  ud.eyes[0].traverse(o=>{if(o.isMesh&&['ffb42b','ffd052','2a1815','ffffff'].includes(o.material.color.getHexString()))optics.expandByObject(o)})
  assert.ok(optics.max.z>faceBox.max.z+.06,'iris/pupil/highlights project in front of the face mask')
  assert.ok(optics.min.z>faceBox.max.z-.07,'the iris stack is not half buried in the face')
  assert.ok(eyePos.z-headPos.z>.6,'eye groups moved well forward on the face')

  // daytime doze: lids dropped (2 visible 0xfff6e2 lids), rims tucked away, both lash arcs showing
  assert.ok(owl.state.open<.08,'daytime owl dozes with eyes nearly closed')
  assert.equal(ud.eyelids.filter(l=>l.visible).length,2,'both eyelids are down while dozing')
  assert.equal(ud.rims.filter(r=>r.visible).length,0,'eye-socket rims hide under closed lids (no spectacle look)')
  assert.equal(ud.arcs.filter(a=>a.visible).length,2,'both closed-eye lash arcs show while dozing')
  assert.equal(ud.globes.filter(g=>g.visible).length,0,'iris/pupil/highlight stack tucks behind the closed lids (no amber sliver peeking)')
  const lidBox=bbox(ud.eyelids[0]),rimBox=bbox(ud.rims[0]),arcBox=bbox(ud.arcs[0])
  assert.ok(lidBox.max.x-lidBox.min.x<=(rimBox.max.x-rimBox.min.x)*1.04,'upper lid fits the eye socket width')
  assert.ok(lidBox.max.y-lidBox.min.y<=(rimBox.max.y-rimBox.min.y)*1.07,'upper lid fits the eye socket height')
  const lidAspect=(lidBox.max.x-lidBox.min.x)/(lidBox.max.y-lidBox.min.y)
  assert.ok(lidAspect>.85&&lidAspect<1.2,'lid is a fitted oval, not a stretched long ellipse')
  assert.ok(lidBox.max.z>optics.max.z+.02,'closed lid is in front of the iris stack')
  // closed eyes are drawn with a lash arc spanning most of the socket, not a tiny dot
  const arcGeo=ud.arcs[0].geometry
  assert.equal(arcGeo.type,'TorusGeometry')
  assert.ok(close(arcGeo.parameters.arc,Math.PI,.001),'lash arc is a half-arc')
  assert.ok(arcBox.max.x-arcBox.min.x>=(rimBox.max.x-rimBox.min.x)*.75,'closed-eye arc spans the socket')
  assert.ok(arcBox.max.y-arcBox.min.y<=(arcBox.max.x-arcBox.min.x)*.65,'lash arc is a shallow curve, not an oval')

  // wake(): during the day the lids lift and the rims/eyes return
  owl.update(10,false,.016)
  owl.wake()
  for(let i=0;i<20;i++)owl.update(10.1+i*.05,false,.05)
  assert.ok(owl.state.open>.8,'wake() opens the eyes during daytime')
  assert.equal(ud.eyelids.filter(l=>l.visible).length,0,'lids lift when awake')
  assert.equal(ud.rims.filter(r=>r.visible).length,2,'eyes/rims show when awake')
  assert.equal(ud.arcs.filter(a=>a.visible).length,0)
  assert.equal(ud.globes.filter(g=>g.visible).length,2,'optical stack returns with the open eyes')

  // night: awake, then a real blink (lids drop for a few frames, lash arcs appear, then open again)
  for(let i=0;i<30;i++)owl.update(20+i*.05,true,.05)
  assert.ok(owl.state.open>.9,'night owl stays awake')
  assert.equal(ud.eyelids.filter(l=>l.visible).length,0)
  assert.equal(ud.rims.filter(r=>r.visible).length,2)
  let minOpen=1,lidFrames=0,arcFrames=0,rimHiddenFrames=0,globeHiddenFrames=0
  for(let i=0;i<320;i++){
    owl.update(25+i*.016,true,.016)
    minOpen=Math.min(minOpen,owl.state.open)
    if(ud.eyelids[0].visible&&ud.eyelids[1].visible)lidFrames++
    if(ud.arcs[0].visible&&ud.arcs[1].visible)arcFrames++
    if(!ud.rims[0].visible)rimHiddenFrames++
    if(!ud.globes[0].visible)globeHiddenFrames++
  }
  assert.ok(minOpen<.15,'night owl blinks its eyes nearly shut')
  assert.ok(lidFrames>=3,'blink uses the fitted lids')
  assert.ok(arcFrames>=2,'blink briefly shows the closed lash arcs')
  assert.ok(rimHiddenFrames>=2,'rims tuck away during the blink')
  assert.ok(globeHiddenFrames>=2,'iris stack hides behind the lids during the blink')
  assert.ok(owl.state.open>.9,'eyes open again after the blink')

  // ear tufts: short rounded-pointed feather clusters, swept up and back (not cones)
  const headTop=headPos.y+.64
  for(const [i,tuft] of ud.earTufts.entries()){
    const tb=bbox(tuft)
    const feathers=tuft.children.filter(c=>c.isMesh&&c.geometry.type==='ExtrudeGeometry')
    assert.ok(feathers.length>=3,'each ear is a cluster of '+feathers.length+' feathers')
    assert.equal(tuft.children.some(c=>c.isMesh&&/Cone/i.test(c.geometry.type)),false,'ear tufts are not cones')
    assert.ok(tb.max.y-headTop>.12&&tb.max.y-headTop<.3,'tuft is short: '+(tb.max.y-headTop).toFixed(3)+' above the head')
    assert.ok(tb.max.y-tb.min.y<.6,'tuft stays short (not a tall cone)')
    // the topmost feather vertex is swept behind the head centre (negative z is backwards for the owl)
    let topY=-Infinity,topZ=0,topX=0
    tuft.traverse(o=>{
      if(!o.isMesh)return
      const p=o.geometry.attributes.position
      for(let k=0;k<p.count;k++){
        const v=new T.Vector3().fromBufferAttribute(p,k).applyMatrix4(o.matrixWorld)
        if(v.y>topY){topY=v.y;topZ=v.z;topX=v.x}
      }
    })
    assert.ok(topY>headTop+.12,'feather tip rises above the head')
    assert.ok(topZ<headPos.z-.03,'feather tip sweeps backwards (tip z '+topZ.toFixed(3)+')')
    assert.ok(Math.abs(topX)>.45,'tuft fans outward on its own side')
  }

  // per-frame update only mutates existing parts/materials
  const beforeM=meshes,gs=new Set(),ms=new Set()
  owl.group.traverse(o=>{if(o.isMesh){gs.add(o.geometry.uuid);ms.add(o.material.uuid)}})
  for(let i=0;i<80;i++)owl.update(40+i*.03,true,.03)
  let afterM=0
  const gs2=new Set(),ms2=new Set()
  owl.group.traverse(o=>{if(o.isMesh){afterM++;gs2.add(o.geometry.uuid);ms2.add(o.material.uuid)}})
  assert.equal(afterM,beforeM)
  assert.equal(gs2.size,gs.size,'no geometry created per frame on the owl')
  assert.equal(ms2.size,ms.size,'no material created per frame on the owl')
})
