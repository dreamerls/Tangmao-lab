import test from 'node:test'
import assert from 'node:assert/strict'
import Module from 'node:module'
import * as T from 'three'
import * as Bank from '../src/starBankInterior.js'
import {
  buildOwl, buildStarBankInterior, bankView, bankSpots, bankLayout, bankHotspots, bankCounterItems
} from '../src/starBankInterior.js'
import {indoorFloor, roomTilt} from '../src/indoorWalk.js'

// home.js imports its stylesheet with Vite in the app; load it CSS-less here so
// the pure lighting recipe can be checked in Node.
function cssless(url,context,next){
  return url.endsWith('.css')?{format:'module',source:'',shortCircuit:true}:next(url,context)
}
const hook=Module.registerHooks?.({load:cssless})
if(!hook)Module.register('data:text/javascript,'+encodeURIComponent('export '+cssless))
const {interiorLighting,STORE_DAY_LIGHT,interiorHasLamp}=await import('../src/home.js')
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
// An optional [x0,x1,y0,y1,z0,z1] box restricts the count to a region.
function chromaCount(room,hex,tol=.008,box=null){
  const attr=room.geometry.attributes.color
  const p=room.geometry.attributes.position
  const c=new T.Color(hex),n=c.r+c.g+c.b,nb=[c.r/n,c.g/n,c.b/n]
  let count=0
  for(let i=0;i<attr.count;i++){
    if(box){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(x<box[0]||x>box[1]||y<box[2]||y>box[3]||z<box[4]||z>box[5])continue}
    const r=attr.getX(i),g=attr.getY(i),b=attr.getZ(i),s=r+g+b
    if(s<=0)continue
    if(Math.abs(r/s-nb[0])+Math.abs(g/s-nb[1])+Math.abs(b/s-nb[2])<tol)count++
  }
  return count
}
// Vertices of the single batched room mesh inside an axis-aligned box.
function vertsIn(room,x0,x1,y0,y1,z0,z1){
  const p=room.geometry.attributes.position
  const out=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(x>=x0&&x<=x1&&y>=y0&&y<=y1&&z>=z0&&z<=z1)out.push([x,y,z])
  }
  return out
}
const dozeOwl=(owl,n=24,dt=.05)=>{for(let i=0;i<n;i++)owl.update(i*dt,false,dt)}
const rectAt=(st,vW,vH)=>{
  const u=unit(vW,vH),cx=vW/2+st.x*u,cy=vH/2+st.y*u
  const w=Math.max(44,st.w*u),h=Math.max(44,st.h*u)
  return {l:cx-w/2,r:cx+w/2,t:cy-h/2,b:cy+h/2}
}
const overlapRect=(p,q)=>p.l<q.r&&q.l<p.r&&p.t<q.b&&q.t<p.b
const containsRect=(a,b,tol=1)=>a.l<=b.l+tol&&a.r>=b.r-tol&&a.t<=b.t+tol&&a.b>=b.b-tol

test('the archive room has no interior window, no old striped wall / gallery / jar shelf / task board / pendant',()=>{
  for(const k of ['window','stripes','shelf','achievementWall','wallStars','wallDots','medals'])assert.equal(k in bankLayout,false,'old layout block "'+k+'" is gone')
  assert.equal(bankLayout.pendant,false,'the pendant flag stays off')
  assert.equal(bankSpots.piggy,undefined,'the old piggy/shelf spot is gone')
  const scene=new T.Scene()
  buildStarBankInterior(scene,{reducedMotion:true})
  const room=scene.getObjectByName('star-bank')
  assert.ok(room?.isMesh,'the batched star-bank room mesh exists')
  assert.equal(room.userData.bankLayout,bankLayout)
  for(const n of ['star-bank-sky','star-bank-window-glass','star-bank-window-light','star-bank-window-sun','star-bank-window-halo','star-bank-window-night'])assert.equal(scene.getObjectByName(n),undefined,'old window object '+n+' is gone')
  scene.traverse(o=>{if(o.name)assert.ok(!/window|sky/i.test(o.name),'no window/sky object remains: '+o.name)})
  // every old window / stripe / gallery / jar / honey-plank palette token is gone from the batch
  for(const c of [0x78caf5,0x1a214d,0xd9f0fb,0xfffcf2,0xcdebe6,0xf0b878,0xf7c58a,0xf2b97c])assert.equal(chromaCount(room,c),0,'old token '+c.toString(16)+' no longer exists')
  // the old pendant cord/shade zone above the aisle is empty
  assert.equal(vertsIn(room,.05,.9,3.6,5.1,.05,1.2).length,0,'old pendant zone is empty')
  let lights=0,points=0
  scene.traverse(o=>{if(o.isLight)lights++;if(o.isPointLight)points++})
  assert.equal(lights,0,'buildStarBankInterior adds no lights of its own')
  assert.equal(points,0,'no bank point light')
})

test('the light-beige curved counter is centred, 5.2–5.6 wide, and the owl stands behind its middle',()=>{
  const C=bankLayout.counter
  assert.equal(C.x,0,'counter is centred on x=0')
  assert.ok(C.width>=5.2&&C.width<=5.6,'counter width is 5.2–5.6 (got '+C.width+')')
  assert.ok(close(C.width,2*C.outerRadius*Math.sin(C.angle),1e-3),'width matches the arc geometry')
  assert.ok(C.innerRadius<C.outerRadius&&C.depth>0,'curved counter has a real top surface')
  assert.equal(C.top,1.0)
  assert.equal(bankSpots.owl[0],0,'the owl is at x=0')
  assert.ok(bankSpots.owl[1]<C.z+C.innerRadius,'the owl stands behind the counter opening')
  assert.equal(bankLayout.owl.x,0)
  // the arc geometry is present and balanced about x=0
  const scene=new T.Scene()
  buildStarBankInterior(scene,{reducedMotion:true})
  const room=scene.getObjectByName('star-bank')
  assert.ok(vertsIn(room,-2.8,2.8,.9,1.02,-1.06,1.8).length>1000,'curved counter top geometry exists')
  const left=vertsIn(room,-2.8,-.4,.2,1.01,-1.6,1.8).length
  const right=vertsIn(room,.4,2.8,.2,1.01,-1.6,1.8).length
  assert.ok(left>500&&right>500,'both halves of the curved counter are built')
  assert.ok(Math.abs(left-right)/Math.max(left,right)<.12,'counter geometry is centred (left '+left+' / right '+right+')')
  // the counter body uses the light beige wood palette, no old honey planks
  assert.ok(chromaCount(room,0xefdfbe)>500,'light-beige counter body colour present')
  // walkable floor: the arc itself is solid, the two side wings stay free
  assert.equal(indoorFloor('bank',0,1.4),false,'counter front centre is solid')
  assert.equal(indoorFloor('bank',bankSpots.left[0],bankSpots.left[1]),true,'left wing stays walkable')
  assert.equal(indoorFloor('bank',bankSpots.right[0],bankSpots.right[1]),true,'right wing stays walkable')
  assert.ok(bankSpots.girl[1]>C.z+C.outerRadius,'the girl stands in front of the counter')
  assert.ok(bankSpots.pet[1]>C.z+C.outerRadius,'the pet stands in front of the counter')
})

test('the counter carries eight items in the exact left → right order, with the task stand left of the owl and the books right',()=>{
  const ids=['hourglass','deskClock','scroll','tasks','books','quill','seal','starJar']
  assert.deepEqual(bankCounterItems.map(i=>i.id),ids,'eight items in the confirmed order')
  assert.equal(bankLayout.counterItems,bankCounterItems)
  const it=bankLayout.counterItems,C=bankLayout.counter
  for(let i=1;i<it.length;i++)assert.ok(it[i].x>it[i-1].x,'item '+it[i].id+' sits right of '+it[i-1].id)
  for(const o of it){
    assert.ok(Math.abs(o.x)<C.outerRadius,'item '+o.id+' stays on the counter top')
    const r=Math.hypot(o.x,o.z-C.z)
    assert.ok(r>C.innerRadius+.05&&r<C.outerRadius-.02,'item '+o.id+' sits on the curved top band (r='+r.toFixed(2)+')')
  }
  const tasks=it[3],books=it[4],owl=bankLayout.owl
  assert.ok(tasks.x<owl.x-1&&tasks.x>owl.x-1.9,'task stand is near the owl\'s left side')
  assert.ok(books.x>owl.x+1&&books.x<owl.x+1.9,'achievement books are near the owl\'s right side')
  assert.ok(close(tasks.x,-books.x)&&tasks.z===books.z,'tasks and books mirror each other around the owl')
  assert.equal(tasks.z,1.32,'both interactive stands sit at the same front depth')
  assert.deepEqual(bankSpots.tasks,[tasks.x,tasks.z],'task spot follows the counter stand')
  assert.deepEqual(bankSpots.achievements,[books.x,books.z],'achievement spot follows the book group')
  assert.equal(indoorFloor('bank',...bankSpots.tasks),false,'countertop task stand is not walkable floor')
  assert.equal(indoorFloor('bank',...bankSpots.achievements),false,'countertop book stand is not walkable floor')
  // screen-space left → right at both target viewports
  for(const [W,H] of [[1280,800],[390,844]]){
    const xs=it.map(o=>screen(o.x,1.3,o.z,W,H).x)
    for(let i=1;i<xs.length;i++)assert.ok(xs[i]>xs[i-1]+2,'screen order left → right at '+W+'×'+H)
    assert.ok(screen(tasks.x,1.3,tasks.z,W,H).x<W/2&&screen(books.x,1.3,books.z,W,H).x>W/2)
  }
  const scene=new T.Scene()
  buildStarBankInterior(scene,{reducedMotion:true})
  const room=scene.getObjectByName('star-bank')
  // dynamic glass pieces: hourglass shell + stream + 7 falling motes; starlight jar shell + glow
  const hgGlass=scene.getObjectByName('archive-hourglass-glass')
  const hgStream=scene.getObjectByName('archive-hourglass-stream')
  assert.ok(hgGlass?.isMesh&&hgGlass.material.transparent&&hgGlass.material.opacity<.6,'transparent glass hourglass shell exists')
  assert.ok(Math.abs(hgGlass.position.x-it[0].x)<.01,'glass hourglass sits at the far-left item')
  assert.ok(hgStream?.isMesh&&hgStream.material.transparent,'thin golden sand stream exists')
  const motes=scene.children.filter(o=>o.name==='archive-hourglass-mote')
  assert.equal(motes.length,7,'seven fine sand motes')
  const jarGlass=scene.getObjectByName('archive-starlight-glass')
  assert.ok(jarGlass?.isMesh&&jarGlass.material.transparent,'starlight jar has a glass sleeve')
  assert.ok(Math.abs(jarGlass.position.x-it[7].x)<.01,'starlight jar sits at the far-right item')
  assert.ok(scene.getObjectByName('archive-starlight-glow'),'starlight dust has a soft inner glow')
  // palette evidence for the individual items
  for(const c of [0x2b7f7a,0xd3a654,0xfff1c8,0xb0563f,0x256e6a,0x3a4f73,0xd2a13c,0x7a4d62])assert.ok(chromaCount(room,c)>40,'item colour token '+c.toString(16)+' present')
  // five books are visible in the achievement group
  for(const c of [0x256e6a,0xb0563f,0x3a4f73,0xd2a13c,0x7a4d62])assert.ok(chromaCount(room,c)>120,'book spine colour '+c.toString(16)+' present')
})

test('the dark archive cabinets hold 32 numbered boxes / 8 time capsules, with six round wall clocks above',()=>{
  const A=bankLayout.archive
  assert.equal(A.cabinets.length,2,'two tall archive cabinets flank the portal')
  assert.ok(close(A.cabinets[0].x1,-A.cabinets[1].x2)&&close(A.cabinets[0].x2,-A.cabinets[1].x1),'cabinets mirror each other')
  assert.ok(A.cabinets[0].x2<-1.2&&A.cabinets[1].x1>1.2,'a central gap is left for the portal arch')
  assert.equal(A.tiers,4)
  assert.equal(A.itemsPerTier,4)
  assert.equal(A.boxes,24,'24 metal-numbered archive boxes')
  assert.equal(A.capsules,8,'8 time capsules')
  assert.equal(A.lastNumber-A.firstNumber+1,32,'numbers run 01–32')
  assert.equal(A.tierY.length,4)
  assert.ok(A.tierY[3]>3,'the capsule tier is the top shelf')
  const scene=new T.Scene()
  buildStarBankInterior(scene,{reducedMotion:true})
  const room=scene.getObjectByName('star-bank')
  assert.ok(vertsIn(room,-6.05,-1.42,.4,3.7,-4.6,-3.9).length>30000,'left cabinet geometry is substantial')
  assert.ok(vertsIn(room,1.42,6.05,.4,3.7,-4.6,-3.9).length>30000,'right cabinet geometry is substantial')
  // every one of the 32 boxes / capsules carries a front plate with a two-digit number
  let labels=0,digitPlates=0
  for(const cab of A.cabinets){
    const cx=(cab.x1+cab.x2)/2
    for(const ty of A.tierY)for(const dx of [-1.55,-.52,.52,1.55]){
      const x=cx+dx
      assert.ok(vertsIn(room,x-.24,x+.24,ty-.13,ty+.16,-4.02,-3.92).length>400,'numbered front plate at '+x.toFixed(2)+', y '+ty)
      const digits=chromaCount(room,0xffe9b0,.006,[x-.22,x+.22,ty-.11,ty+.15,-4.02,-3.92])
      if(digits>30)digitPlates++
      labels++
    }
  }
  assert.equal(labels,32,'all 32 cabinet items are present')
  assert.ok(digitPlates>=28,'most items show geometric brass digits (got '+digitPlates+'/32)')
  // capsules use their glass-window cream and brass end caps in the top tier
  assert.ok(chromaCount(room,0xfff1c8,.008,[-6.05,6.05,2.95,3.45,-4.3,-3.92])>300,'capsule windows are visible on the top tier')
  // round clocks: six clocks, three different sizes
  const cl=bankLayout.clocks
  assert.equal(cl.length,6,'six round wall clocks')
  assert.ok(new Set(cl.map(c=>c.r)).size>=3,'clocks come in different sizes')
  assert.ok(cl.every(c=>c.y>3.7&&c.y<4.5),'clocks hang on the wall above the cabinets')
  assert.ok(cl.some(c=>c.x<0)&&cl.some(c=>c.x>0),'clocks on both sides')
  for(const c of cl){
    const n=vertsIn(room,c.x-c.r-.07,c.x+c.r+.07,c.y-c.r-.07,c.y+c.r+.07,-4.56,-4.28).length
    assert.ok(n>2000,'clock face/hands geometry at '+c.x+', '+c.y)
  }
  assert.ok(chromaCount(room,0xfff6df)>1000,'clock faces use the cream dial colour')
})

test('the centre back wall holds a glowing decorative portal arch; the floor is light checked tile with two corner hourglasses',()=>{
  const P=bankLayout.portal
  assert.equal(P.x,0,'portal is centred')
  assert.ok(P.outerHalf>1.1&&P.outerHalf<1.5,'portal is a wide arch')
  assert.ok(P.spring>2&&P.spring<3,'spring sits well above the cabinet shelves')
  assert.ok(close(P.spring+P.outerHalf,P.top,1e-6),'arch top matches spring + half width')
  assert.ok(P.glowInner<P.glowOuter&&P.glowOuter<1.1)
  assert.equal(P.beads,12)
  const scene=new T.Scene()
  buildStarBankInterior(scene,{reducedMotion:true})
  const room=scene.getObjectByName('star-bank')
  assert.ok(vertsIn(room,-1.45,1.45,.2,4.12,-4.6,-4.15).length>3000,'portal frame + deep tunnel geometry exists')
  const glow=scene.getObjectByName('archive-portal-glow')
  const haze=scene.getObjectByName('archive-portal-haze')
  assert.ok(glow?.isMesh&&glow.material.transparent&&glow.material.blending===T.AdditiveBlending,'portal rim glow is a soft additive mesh')
  assert.ok(glow.material.opacity>=.1&&glow.material.opacity<=.6,'portal glow is restrained')
  assert.ok(haze?.isMesh&&haze.material.transparent&&haze.material.blending===T.AdditiveBlending,'portal inner haze exists')
  assert.ok(haze.material.opacity<.2,'inner haze stays subtle')
  const beads=scene.children.filter(o=>o.name==='archive-portal-bead')
  assert.equal(beads.length,12,'twelve drifting light beads on the rim')
  const F=bankLayout.floor
  assert.equal(F.cols*F.tile*1,19*.68)
  assert.equal(F.rows,13)
  const tileVerts=vertsIn(room,-6.5,6.5,-.05,.06,-4.55,4.35).length
  assert.ok(tileVerts>30000,'light tile floor covers the whole room (got '+tileVerts+' verts)')
  assert.ok(chromaCount(room,F.colors[0])>5000,'warm ivory tile colour present')
  assert.ok(chromaCount(room,F.colors[1])>2000,'pale sage tile colour present')
  assert.ok(chromaCount(room,0xf0b878)===0,'old honey plank floor is gone')
  const M=F.medallion
  assert.ok(vertsIn(room,M.x-M.r,M.x+M.r,-.05,.1,M.z-M.r,M.z+M.r).length>5000,'round entrance medallion exists')
  const corners=bankLayout.cornerHourglasses
  assert.equal(corners.length,2,'two corner floor hourglasses')
  assert.ok(close(corners[0][0],-corners[1][0])&&close(corners[0][1],corners[1][1]),'corner hourglasses mirror each other')
  for(const [x,z] of corners)assert.ok(vertsIn(room,x-.42,x+.42,0,1.2,z-.45,z+.45).length>1500,'floor hourglass geometry at corner '+x)
})

test('the archive motion is gentle, allocation-free and completely static under reduced motion',()=>{
  const scene=new T.Scene()
  const tick=buildStarBankInterior(scene,{reducedMotion:false})
  assert.equal(tick.reduced,false)
  assert.equal(typeof tick.dark,'function')
  assert.equal(typeof tick.wakeOwl,'function')
  const beads=scene.children.filter(o=>o.name==='archive-portal-bead')
  const motes=scene.children.filter(o=>o.name==='archive-hourglass-mote')
  const glow=scene.getObjectByName('archive-portal-glow'),haze=scene.getObjectByName('archive-portal-haze')
  const stream=scene.getObjectByName('archive-hourglass-stream')
  const snap=()=>({b:beads.map(b=>[b.position.x,b.position.y,b.position.z,b.material.opacity]),
    m:motes.map(m=>[m.position.x,m.position.y,m.position.z,m.material.opacity]),
    g:glow.material.opacity,h:haze.material.opacity,s:stream.material.opacity,sy:stream.scale.y})
  tick(1,false,false,false);const a=snap()
  tick(2.1,false,false,false);const b=snap()
  assert.notDeepEqual(a.b,b.b,'portal beads drift over time')
  assert.notDeepEqual(a.m,b.m,'sand motes fall over time')
  assert.notEqual(a.g,b.g,'portal rim glow breathes slowly')
  assert.notEqual(a.s,b.s,'the hourglass stream is gently animated')
  // restrained ranges: small beads on the arch, small opacity swings, no hard flashing
  for(const p of a.b){
    assert.ok(Math.abs(p[0])<1.15&&p[1]>.45&&p[1]<PspringTop(),'beads travel along the portal rim')
    assert.ok(p[3]>=.1&&p[3]<=.95,'bead opacity stays gentle')
  }
  function PspringTop(){return bankLayout.portal.top}
  const geoSet=()=>{const s=new Set();scene.traverse(o=>{if(o.isMesh)s.add(o.geometry.uuid)});return s}
  const matSet=()=>{const s=new Set();scene.traverse(o=>{if(o.isMesh&&o.material)s.add(o.material.uuid)});return s}
  const g0=geoSet().size,m0=matSet().size,obj0=scene.children.length
  for(let i=0;i<48;i++)tick(3+i*.07,false,false,i%2===0)
  assert.equal(geoSet().size,g0,'no geometry is created per frame')
  assert.equal(matSet().size,m0,'no material is created per frame')
  assert.equal(scene.children.length,obj0,'no scene objects are created per frame')
  // the night flag still drives the dark token (and makes the portal haze glow a little more)
  for(let i=0;i<60;i++)tick(8+i*.06,false,false,true)
  assert.ok(tick.dark()>.99,'night reaches the dark token even without a window')
  const nightHaze=haze.material.opacity
  for(let i=0;i<60;i++)tick(13+i*.06,false,false,false)
  assert.ok(tick.dark()<.01,'day clears the dark token again')
  assert.ok(nightHaze>haze.material.opacity,'night adds a faint lift to the portal haze')

  // ---- prefers-reduced-motion: freeze every animated value ----
  const rscene=new T.Scene()
  const rtick=buildStarBankInterior(rscene,{reducedMotion:true})
  assert.equal(rtick.reduced,true)
  const rbeads=rscene.children.filter(o=>o.name==='archive-portal-bead')
  const rmotes=rscene.children.filter(o=>o.name==='archive-hourglass-mote')
  const rglow=rscene.getObjectByName('archive-portal-glow'),rhaze=rscene.getObjectByName('archive-portal-haze')
  const rstream=rscene.getObjectByName('archive-hourglass-stream')
  const rsnap=()=>({b:rbeads.map(b=>[b.position.x,b.position.y,b.position.z,b.material.opacity]),
    m:rmotes.map(m=>[m.position.x,m.position.y,m.position.z,m.material.opacity]),
    g:rglow.material.opacity,h:rhaze.material.opacity,s:rstream.material.opacity,sy:rstream.scale.y})
  rtick(.5,false,false,false);const r0=rsnap()
  rtick(2.3,false,false,false);const r1=rsnap()
  rtick(6.1,false,false,true);const r2=rsnap()
  assert.deepEqual(r0,r1,'reduced motion: every portal / sand value is frozen')
  for(const k of ['b','m','g','s','sy'])assert.deepEqual(r0[k],r2[k],'reduced motion: the night tick keeps '+k+' frozen')
  assert.ok(r2.h>=r0.h,'night may only lift the static portal haze (a state change, not motion)')
  const rg=geoSet(),rm=matSet()
  assert.equal(rg.size,g0,'reduced scene builds the same geometry count')
  assert.equal(rm.size,m0,'reduced scene builds the same material count')
})

test('bankView keeps the agreed action order and aria labels, exposes the record book stand as 成就记录, and its three hotspots never overlap or miss their prop at either viewport',()=>{
  const html=bankView()
  assert.deepEqual([...html.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]),
    ['starBank:owl','starBank:tasks','starBank:achievements','outside'],'the three agreed actions + exit, in order')
  const visible=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<style>[\s\S]*?<\/style>/g,'')
  assert.ok(visible.includes('猫头鹰管理员'))
  assert.ok(visible.includes('今日任务'),'the daily-task label stays recognisable')
  assert.ok(visible.includes('成就记录'),'the achievement label is now a record book stand')
  assert.ok(!visible.includes('成就墙'),'the old "achievement wall" name is gone from the UI')
  assert.ok(visible.includes('aria-label="和猫头鹰管理员办理星光银行"'))
  assert.ok(visible.includes('aria-label="查看今日星光任务"'))
  assert.ok(visible.includes('aria-label="查看星光成就"'))
  assert.ok(html.includes('spot-owl')&&html.includes('spot-tasks')&&html.includes('spot-ach'),'label-placement helper classes exist')
  const s=spots(html)
  assert.equal(Object.keys(s).length,3,'three hotspot anchors in the html')
  for(const [act,st] of Object.entries({owl:bankHotspots.owl,tasks:bankHotspots.tasks,achievements:bankHotspots.achievements})){
    const el=s['starBank:'+act]
    assert.ok(el,'anchor for '+act)
    assert.ok(close(el.x,st.x,1e-4),act+' anchor x matches bankHotspots.x')
    assert.ok(close(el.y,st.z*sin-(st.y-1.55)*cos,1e-4),act+' anchor y is derived from y/z')
    assert.ok(close(el.w,st.w,1e-4)&&close(el.h,st.h,1e-4),act+' box size matches bankHotspots')
  }
  const owlBox=bbox(buildOwl().group),ol=bankLayout.owl
  const it=bankLayout.counterItems
  const owlWorld={x0:ol.x+owlBox.min.x*ol.scale,x1:ol.x+owlBox.max.x*ol.scale,
    y0:ol.y+owlBox.min.y*ol.scale,y1:ol.y+owlBox.max.y*ol.scale,z0:ol.z+owlBox.min.z*ol.scale,z1:ol.z+owlBox.max.z*ol.scale}
  const items={
    tasks:{x0:it[3].x-.37,x1:it[3].x+.37,z0:it[3].z-.19,z1:it[3].z+.19,yTop:1.61,yBase:1.0},
    achievements:{x0:it[4].x-.42,x1:it[4].x+.42,z0:it[4].z-.19,z1:it[4].z+.19,yTop:1.57,yBase:1.0}
  }
  for(const [vW,vH] of [[1280,800],[390,844]]){
    const u=unit(vW,vH)
    const R={owl:rectAt(s['starBank:owl'],vW,vH),tasks:rectAt(s['starBank:tasks'],vW,vH),achievements:rectAt(s['starBank:achievements'],vW,vH)}
    for(const [k,r] of Object.entries(R)){assert.ok(r.l>=0&&r.r<=vW&&r.t>=0&&r.b<=vH,k+' hotspot inside '+vW+'×'+vH);assert.ok(r.r-r.l>=44&&r.b-r.t>=44,k+' touch target is at least 44px at '+vW+'×'+vH)}
    for(const [a,b] of [['owl','tasks'],['owl','achievements'],['tasks','achievements']])assert.ok(!overlapRect(R[a],R[b]),a+' and '+b+' hotspots stay separate at '+vW+'×'+vH)
    // the owl box covers the owl head + chest (the face and the badge); the whole
    // visible owl is wider than the box only at its hidden lower corners.
    const face=owlWorld.x0+.04,faceR=owlWorld.x1-.04
    assert.ok(R.owl.l<=screen(face,1.5,-.3,vW,vH).x+1,'owl box reaches the left side of the owl')
    assert.ok(R.owl.r>=screen(faceR,1.5,-.3,vW,vH).x-1,'owl box reaches the right side of the owl')
    const faceTop=screen(0,owlWorld.y1-.02,-.3,vW,vH).y
    const chestBot=screen(0,.62,.12,vW,vH).y   // badge bottom ≈ y .82 (world) at z ≈ .15
    assert.ok(R.owl.t<=faceTop+2,'owl box starts at the ear-tuft line at '+vW+'×'+vH)
    assert.ok(R.owl.b>=chestBot-10,'owl box reaches down to the star badge at '+vW+'×'+vH)
    // each counter stand's screen rect is inside its hotspot
    for(const k of ['tasks','achievements']){
      const I=items[k], zz=it[k==='tasks'?3:4].z
      const xs=[I.x0,I.x1].map(x=>screen(x,1.3,zz,vW,vH).x)
      const ys=[screen(I.x0,I.yTop,zz,vW,vH).y,screen(I.x0,I.yBase,zz,vW,vH).y]
      const rr={l:Math.min(...xs),r:Math.max(...xs),t:Math.min(...ys),b:Math.max(...ys)}
      assert.ok(containsRect(R[k],rr,2.5),k+' hotspot covers its stand at '+vW+'×'+vH+' ('+JSON.stringify(rr)+' vs '+JSON.stringify(R[k])+')')
    }
    // anchor of each hotspot is close to its prop (labels sit by the stand / owl)
    const ax=vW/2+bankHotspots.tasks.x*u
    assert.ok(Math.abs(ax-screen(it[3].x,1.3,it[3].z,vW,vH).x)<18,'task label anchor stays near the task stand')
    const bx=vW/2+bankHotspots.achievements.x*u
    assert.ok(Math.abs(bx-screen(it[4].x,1.3,it[4].z,vW,vH).x)<18,'achievement label anchor stays near the book group')
  }
})

test('the bank stays lamp-free on the store-level daylight recipe day and night; night now only wakes the owl and lifts the portal haze',()=>{
  const store={sun:2.176,sunColor:0xfff0d1,hemi:1.516,hemiSky:0xfffbf5,hemiGround:null,rim:null,rimColor:null,lamp:0,background:0xf5c692}
  assert.deepEqual(STORE_DAY_LIGHT,store)
  assert.deepEqual(interiorLighting('store',false),store)
  assert.deepEqual(interiorLighting('bank',false),store,'bank daytime = store recipe')
  assert.deepEqual(interiorLighting('bank',true),store,'bank night lighting is still the same bright store recipe')
  assert.deepEqual(interiorLighting('store',true),store,'store stays on its daylight recipe too')
  assert.equal('bankLighting' in Bank,false,'the custom bankLighting overrides were removed')
  assert.equal(interiorHasLamp('bank'),false,'no bank pendant point light')
  assert.equal(interiorHasLamp('store'),true,'store keeps its (zero-intensity) lamp object as before')
  assert.equal(interiorHasLamp('home'),true,'home keeps its warm lamp')
  assert.equal(interiorHasLamp('library'),true,'library keeps its warm lamp')
  assert.deepEqual(interiorLighting('home',false),store)
  assert.deepEqual(interiorLighting('home',true),{sun:.58,sunColor:0xb2ceff,hemi:.69,hemiSky:0x809dfc,hemiGround:null,rim:null,rimColor:null,lamp:6,background:0x454466})
  assert.equal(interiorLighting('library',false).background,0xb7d989)
  assert.equal(interiorLighting('library',true).background,0xb7d989,'library still closes at night')

  const scene=new T.Scene()
  const tick=buildStarBankInterior(scene)
  assert.equal(bankLayout.pendant,false)
  let lights=0,points=0
  scene.traverse(o=>{if(o.isLight)lights++;if(o.isPointLight)points++})
  assert.equal(lights,0,'buildStarBankInterior adds no lights of its own')
  assert.equal(points,0,'the bank has no pendant point light')
  const room=scene.getObjectByName('star-bank')
  assert.equal(vertsIn(room,.05,.9,3.6,5.1,.05,1.2).length,0,'no cord / shade / bulb hangs over the aisle')
  const owlGroup=scene.children.find(o=>o.userData?.owl)
  assert.ok(owlGroup,'the seated owl is in the interior scene')
  const ud=owlGroup.userData.owl

  for(let i=0;i<30;i++)tick(i*.05,false,false,false)
  assert.equal(tick.dark(),0,'daytime dark token is 0')
  assert.ok(ud.eyelids.every(l=>l.visible),'daytime owl dozes with its eyelids down')
  assert.equal(ud.globes.filter(g=>g.visible).length,0,'daytime iris stack tucked behind the lids')
  const hazeMesh=scene.getObjectByName('archive-portal-haze')
  const hazeBase=t=>.07+.05*Math.sin(t*.72+.8)

  for(let i=0;i<50;i++)tick(1.5+i*.05,false,false,true)
  assert.equal(tick.dark(),1,'night dark token reaches 1 (no window, still the night state)')
  assert.equal(ud.eyelids.filter(l=>l.visible).length,0,'night owl is awake (lids up) though the room stays bright')
  assert.ok(ud.rims.every(r=>r.visible),'night owl eyes are open')
  const tNight=1.5+49*.05
  assert.ok(hazeMesh.material.opacity-hazeBase(tNight)>.025,'night adds a faint lift to the portal haze (residual '+(hazeMesh.material.opacity-hazeBase(tNight)).toFixed(3)+')')
  const geoSet=()=>{const s=new Set();scene.traverse(o=>{if(o.isMesh)s.add(o.geometry.uuid)});return s}
  const matSet=()=>{const s=new Set();scene.traverse(o=>{if(o.isMesh&&o.material)s.add(o.material.uuid)});return s}
  const g0=geoSet().size,m0=matSet().size
  for(let i=0;i<70;i++)tick(4+i*.05,false,false,false)
  assert.equal(tick.dark(),0,'day clears the dark token')
  assert.ok(Math.abs(hazeMesh.material.opacity-hazeBase(4+69*.05))<.012,'day removes the night haze lift again')
  assert.equal(ud.eyelids.filter(l=>l.visible).length,2,'daytime owl dozes again')
  assert.equal(geoSet().size,g0,'no geometry created per frame by day/night')
  assert.equal(matSet().size,m0,'no material created per frame by day/night')
})


test('the beak is a bigger, sharper, forward-hooked bird bill with a soft upper highlight; eyes, lids and tufts stay put',()=>{
  const owl=buildOwl({zzz:false})
  assert.equal(owl.group?.isGroup,true)
  assert.equal(typeof owl.update,'function')
  assert.equal(typeof owl.wake,'function')
  assert.equal(typeof owl.state.open,'number')
  assert.ok(owl.state.open>=0&&owl.state.open<=1,'state.open is kept as the 0..1 openness token')
  const ud=owl.group.userData.owl
  assert.ok(ud&&ud.eyes.length===2&&ud.eyelids.length===2&&ud.arcs.length===2&&ud.earTufts.length===2,'owl part refs exposed for geometry checks')

  dozeOwl(owl)
  const whole=bbox(owl.group)
  assert.ok(whole.max.y-whole.min.y>2.4&&whole.max.y-whole.min.y<3.2,'owl keeps its ~2.7-tall silhouette')
  assert.ok(whole.max.x-whole.min.x>1.5,'owl keeps its two-tuft / wing width')
  const colors={}
  let meshes=0
  owl.group.traverse(o=>{if(o.isMesh){meshes++;const k=o.material.color.getHexString();colors[k]=(colors[k]||0)+1}})
  for(const c of ['ffb42b','ffd052','2a1815','ffffff','f3a23c','ffb19f','ffbb21','fff6e2'])assert.ok(colors[c]>0,'missing owl colour token '+c)
  assert.equal(colors.ffb42b,2,'two amber-gold irises')
  assert.equal(colors.ffd052,2,'two golden iris rings')
  assert.equal(colors.ffffff,4,'two white highlights per eye')
  assert.equal(colors.ffb19f,2,'two coral blush cheeks')
  assert.equal(colors.f3a23c,1,'exactly one honey upper-beak mesh is kept')
  assert.equal(colors.ffbb21,1,'one gold star badge')
  assert.equal(colors.fff6e2,2,'only the two eyelids use the lid cream')
  assert.ok(meshes>60)

  // anchor-friendly proportions for the exterior round-window owl at .46 scale
  const headPos=vec(ud.head),eyePos=vec(ud.eyes[0])
  assert.ok(Math.abs(headPos.y-1.85)<.02,'head centre stays at y≈1.85 for the window anchor')
  assert.ok(Math.abs(eyePos.y-1.885)<.03,'eye line stays at y≈1.885 for the window anchor')

  // ---- dark bank bow tie + gold star badge coexist without covering each other ----
  assert.ok(ud.bowtie?.isGroup,'a dark bank bow tie group exists')
  assert.ok(ud.bowStar?.isMesh,'the bow tie carries its tiny gold star button')
  const bowColors={}
  ud.bowtie.traverse(o=>{if(o.isMesh){const k=o.material.color.getHexString();bowColors[k]=(bowColors[k]||0)+1}})
  assert.ok(bowColors['2b3358']>=2,'two deep-indigo bow tie wings')
  assert.ok(bowColors['1f5a57']>=1,'a deep-teal knot')
  assert.ok(bowColors['1d2543']>=2,'two darker ribbon tails')
  assert.equal(bowColors['ffd766'],1,'exactly one small gold star button on the bow tie (its own gold, not the badge token)')
  for(const c of ['ffbb21','fff6e2','f3a23c','ffffff','ffb42b','ffd052','2a1815','ffb19f'])assert.ok(!bowColors[c],'bow tie never uses the protected eye / beak / badge / lid token '+c)
  const bowBox=bbox(ud.bowtie)
  assert.ok(bowBox.min.y>1.2&&bowBox.max.y<1.6,'bow tie sits at the collar, below the beak')
  assert.ok(bowBox.max.x-bowBox.min.x>.45&&bowBox.max.x-bowBox.min.x<.95,'bow tie is small and neat')
  assert.ok(bowBox.min.z>.55,'bow tie sits in front of the chest')
  const badgeBox=new T.Box3()
  ud.torso.traverse(o=>{if(o.isMesh&&['ffbb21','fff0b0','fff3b4'].includes(o.material.color.getHexString()))badgeBox.expandByObject(o)})
  ud.torso.updateMatrixWorld(true)
  assert.ok(badgeBox.max.y<=bowBox.min.y+.02,'the gold star badge stays fully below the bow tie (badge top '+badgeBox.max.y.toFixed(3)+' ≤ bow bottom '+bowBox.min.y.toFixed(3)+')')
  assert.equal(badgeBox.intersectsBox(bowBox),false,'bow tie and star badge do not overlap in 3D')
  assert.ok(badgeBox.min.y>.6&&badgeBox.max.y<1.2,'star badge remains pinned on the chest')
  // ---- layered wing plumage: 3–4 staggered feather blades per wing, subtle cream-to-cream tones ----
  assert.ok(Array.isArray(ud.wingFeathers)&&ud.wingFeathers.length>=6,'layered wing feathers are exposed (got '+ud.wingFeathers.length+')')
  assert.equal(ud.wingFeathers.length,8,'four feather blades per wing')
  const featherColors=[...new Set(ud.wingFeathers.map(f=>f.material.color.getHexString()))]
  assert.ok(featherColors.length>=3,'at least three cream tones give subtle light/dark layering')
  const fl=featherColors.map(h=>luminance(new T.Color('#'+h).toArray())).sort((a,b)=>a-b)
  assert.ok(fl[fl.length-1]-fl[0]>.015,'feather layers differ subtly in brightness')
  for(const f of ud.wingFeathers){
    assert.equal(f.geometry.type,'ExtrudeGeometry','wing feather is a shaped blade')
    assert.equal(f.name,'owl-wing-feather')
    assert.ok(!['f3a23c','ffbb21','ffffff','fff6e2','ffb42b','ffd052','2a1815','ffb19f'].includes(f.material.color.getHexString()),'wing feathers use their own cream tones, not a protected eye/bow/badge token')
  }
  for(const [i,w] of ud.wings.entries()){
    const f=w.children.filter(c=>c.isMesh&&c.name==='owl-wing-feather')
    assert.ok(f.length>=3,'wing '+i+' has at least three feather blades (got '+f.length+')')
    const lengths=f.map(c=>{c.geometry.computeBoundingBox();const b=c.geometry.boundingBox;return b.max.y-b.min.y}).sort((a,b)=>a-b)
    assert.ok(lengths[lengths.length-1]>lengths[0]*1.4,'feather blades are staggered in length')
    const wb=bbox(w)
    assert.ok(wb.max.y-wb.min.y>.45,'wing keeps a real shoulder-to-tip height')
    assert.ok(new Set(f.map(c=>c.material.color.getHexString())).size>=3,'each wing mixes at least three tones')
  }

  // ---- the new beak: larger than the old cone (0.29 wide x 0.25 long), pointed, hooked ----
  const beak=ud.beak
  assert.ok(beak&&beak.isMesh,'the upper bill mesh is exposed')
  assert.equal(beak.material.color.getHexString(),'f3a23c','the main bill stays honey orange #f3a23c')
  assert.equal(beak.geometry.type,'BirdBeakGeometry','the bill is a sculpted geometry, not a plain cone')
  const bg=beak.geometry
  bg.computeBoundingBox()
  const bb=bg.boundingBox
  const size=bb.getSize(new T.Vector3())
  const OLD={width:.29,length:.25}
  assert.ok(size.x>=OLD.width*1.12,'bill is clearly wider than the old cone (+12%+)')
  assert.ok(size.y>=OLD.length*1.12,'bill is clearly longer than the old cone (+12%+)')
  assert.ok(size.x>=.32&&size.x<=.4,'bill only grows modestly in width (measured '+size.x.toFixed(3)+')')
  assert.ok(size.y>=.28&&size.y<=.36,'bill only grows modestly in length (measured '+size.y.toFixed(3)+')')
  assert.ok(size.z>=.24,'bill keeps real depth (3D, not a flat cut-out)')
  // sample the bill rings: root-side third widest -> sharp point -> tip swept forward and down
  const p=bg.attributes.position,h=bb.max.y-bb.min.y
  let rootHalf=0,midHalf=0,tipHalf=0,maxHalf=0,maxU=0,bottomY=Infinity,bottomZ=0,rootZSum=0,rootN=0
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=(bb.max.y-y)/h
    if(u<.15)rootHalf=Math.max(rootHalf,Math.abs(x))
    if(u>.45&&u<.6)midHalf=Math.max(midHalf,Math.abs(x))
    if(u>.9)tipHalf=Math.max(tipHalf,Math.abs(x))
    if(Math.abs(x)>maxHalf){maxHalf=Math.abs(x);maxU=u}
    if(y<bottomY){bottomY=y;bottomZ=z}
    if(u<.06){rootZSum+=z;rootN++}
  }
  assert.ok(rootHalf>=.10,'bill has a broad root side (half width '+rootHalf.toFixed(3)+')')
  assert.ok(maxHalf>=.155,'bill is wide enough to read as a beak ('+(maxHalf*2).toFixed(3)+' max width)')
  assert.ok(maxU>=.15&&maxU<=.45,'widest part of the bill sits in the root-side third (u='+maxU.toFixed(2)+')')
  assert.ok(midHalf<maxHalf,'bill pinches inward below the widest ring')
  assert.ok(tipHalf<=.02,'the tip is a sharp point (max half width '+tipHalf.toFixed(3)+')')
  assert.ok(bottomY<=-.28,'bill reaches clearly below the face')
  assert.ok(bottomZ-rootZSum/rootN>=.1,'the tip sweeps forward of the root ('+(bottomZ-rootZSum/rootN).toFixed(3)+')')
  assert.ok(beak.position.y<-.05&&beak.position.z>.55,'bill sits on the lower face')
  // soft upper-ridge highlight + small lower mandible (extra beak pieces use their own honey tints)
  assert.ok(ud.sheen&&ud.sheen.isMesh,'upper-ridge sheen exists')
  assert.equal(ud.sheen.material.color.getHexString(),'ffd37a')
  assert.ok(luminance(ud.sheen.material.color.toArray())>luminance(beak.material.color.toArray()),'the sheen is lighter than the bill')
  assert.ok(ud.lowerBeak&&ud.lowerBeak.isMesh,'a small lower mandible / throat shadow adds 3D depth')
  assert.ok(!['f3a23c','ffbb21','ffffff','fff6e2'].includes(ud.lowerBeak.material.color.getHexString()),'lower mandible uses its own honey tint so old token counts hold')
  const nares=[]
  owl.group.traverse(o=>{if(o.isMesh&&o.material.color.getHexString()==='c27c38')nares.push(o)})
  assert.equal(nares.length,2,'two tiny nares sit on the bill root')

  // ---- eyes / eyelids / lash arcs: same geometry + behaviour as the first-round revision ----
  const faceBox=bbox(ud.faceMask)
  const optics=new T.Box3()
  ud.eyes[0].traverse(o=>{if(o.isMesh&&['ffb42b','ffd052','2a1815','ffffff'].includes(o.material.color.getHexString()))optics.expandByObject(o)})
  assert.ok(optics.max.z>faceBox.max.z+.06,'iris/pupil/highlights project in front of the face mask')
  assert.ok(optics.min.z>faceBox.max.z-.07,'the iris stack is not half buried in the face')
  assert.ok(eyePos.z-headPos.z>.6,'eye groups stay well forward on the face')
  assert.ok(owl.state.open<.08,'daytime owl dozes with eyes nearly closed')
  assert.equal(ud.eyelids.filter(l=>l.visible).length,2,'both eyelids are down while dozing')
  assert.equal(ud.rims.filter(r=>r.visible).length,0,'dark rims hide under closed lids')
  assert.equal(ud.globes.filter(g=>g.visible).length,0,'iris/pupil/highlight stack tucks behind the closed lids')
  assert.equal(ud.arcs.filter(a=>a.visible).length,2,'both closed-eye lash arcs show while dozing')
  const lidBox=bbox(ud.eyelids[0]),rimBox=bbox(ud.rims[0]),arcBox=bbox(ud.arcs[0])
  assert.ok(lidBox.max.x-lidBox.min.x<=(rimBox.max.x-rimBox.min.x)*1.04,'upper lid fits the eye socket width')
  assert.ok(lidBox.max.y-lidBox.min.y<=(rimBox.max.y-rimBox.min.y)*1.07,'upper lid fits the eye socket height')
  const lidAspect=(lidBox.max.x-lidBox.min.x)/(lidBox.max.y-lidBox.min.y)
  assert.ok(lidAspect>.85&&lidAspect<1.2,'lid is a fitted oval, not a stretched long ellipse')
  assert.ok(lidBox.max.z>optics.max.z+.02,'closed lid is in front of the iris stack')
  const arcGeo=ud.arcs[0].geometry
  assert.equal(arcGeo.type,'TorusGeometry')
  assert.ok(close(arcGeo.parameters.arc,Math.PI,.001),'lash arc is a half-arc')
  assert.ok(arcBox.max.x-arcBox.min.x>=(rimBox.max.x-rimBox.min.x)*.75,'closed-eye arc spans the socket')
  assert.ok(arcBox.max.y-arcBox.min.y<=(arcBox.max.x-arcBox.min.x)*.65,'lash arc is a shallow curve, not an oval')

  // wake() during the day opens the eyes; night stays awake and blinks
  owl.update(10,false,.016)
  owl.wake()
  for(let i=0;i<20;i++)owl.update(10.1+i*.05,false,.05)
  assert.ok(owl.state.open>.8,'wake() opens the eyes during daytime')
  assert.equal(ud.eyelids.filter(l=>l.visible).length,0,'lids lift when awake')
  assert.equal(ud.rims.filter(r=>r.visible).length,2,'eyes/rims show when awake')
  assert.equal(ud.globes.filter(g=>g.visible).length,2,'optical stack returns with the open eyes')
  assert.equal(ud.arcs.filter(a=>a.visible).length,0)
  for(let i=0;i<30;i++)owl.update(20+i*.05,true,.05)
  assert.ok(owl.state.open>.9,'night owl stays awake')
  assert.equal(ud.eyelids.filter(l=>l.visible).length,0)
  let minOpen=1,lidFrames=0,arcFrames=0,rimHiddenFrames=0
  for(let i=0;i<320;i++){
    owl.update(25+i*.016,true,.016)
    minOpen=Math.min(minOpen,owl.state.open)
    if(ud.eyelids[0].visible&&ud.eyelids[1].visible)lidFrames++
    if(ud.arcs[0].visible&&ud.arcs[1].visible)arcFrames++
    if(!ud.rims[0].visible)rimHiddenFrames++
  }
  assert.ok(minOpen<.15,'night owl blinks its eyes nearly shut')
  assert.ok(lidFrames>=3&&arcFrames>=2&&rimHiddenFrames>=2,'the blink uses the fitted lids + lash arcs')
  assert.ok(owl.state.open>.9,'eyes open again after the blink')

  // ---- ear tufts: unchanged short swept-back feather clusters ----
  const headTop=headPos.y+.64
  for(const [i,tuft] of ud.earTufts.entries()){
    const tb=bbox(tuft)
    const feathers=tuft.children.filter(c=>c.isMesh&&c.geometry.type==='ExtrudeGeometry')
    assert.ok(feathers.length>=3,'each ear is a cluster of '+feathers.length+' feathers')
    assert.equal(tuft.children.some(c=>c.isMesh&&/Cone/i.test(c.geometry.type)),false,'ear tufts are not cones')
    assert.ok(tb.max.y-headTop>.12&&tb.max.y-headTop<.3,'tuft is short: '+(tb.max.y-headTop).toFixed(3)+' above the head')
    assert.ok(tb.max.y-tb.min.y<.6,'tuft stays short (not a tall cone)')
    let topY=-Infinity,topZ=0,topX=0
    tuft.traverse(o=>{
      if(!o.isMesh)return
      const pp=o.geometry.attributes.position
      for(let k=0;k<pp.count;k++){
        const v=new T.Vector3().fromBufferAttribute(pp,k).applyMatrix4(o.matrixWorld)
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
