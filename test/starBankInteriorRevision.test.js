import test from 'node:test'
import assert from 'node:assert/strict'
import Module from 'node:module'
import * as T from 'three'
import * as Bank from '../src/starBankInterior.js'
import {
  buildOwl, buildStarBankInterior, bankView, bankSpots, bankLayout, bankHotspots
} from '../src/starBankInterior.js'
import {indoorFloor, indoorPath, roomTilt} from '../src/indoorWalk.js'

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
  const w=Math.max(48,st.w*u),h=Math.max(48,st.h*u)
  return {l:cx-w/2,r:cx+w/2,t:cy-h/2,b:cy+h/2}
}

test('the back wall centre holds one big round-arch window, wider than the counter, with no medals beside it',()=>{
  const W=bankLayout.window,wall=bankLayout.wall
  const scene=new T.Scene()
  const tick=buildStarBankInterior(scene)
  assert.equal(typeof tick,'function')
  // confirmed sizes: total frame 5.0–5.2 wide, clear opening 4.6–4.8, centred on x=0
  assert.equal(W.x,0,'the window is centred on the back wall axis x=0')
  assert.ok(W.outerHalfWidth*2>=5&&W.outerHalfWidth*2<=5.2,'total window width 5.0–5.2 (got '+(W.outerHalfWidth*2).toFixed(2)+')')
  assert.ok(W.halfWidth*2>=4.6&&W.halfWidth*2<=4.8,'clear opening width 4.6–4.8 (got '+(W.halfWidth*2).toFixed(2)+')')
  assert.ok(W.halfWidth*2>=bankLayout.counter.outerWidth+.2,'opening is wider than the curved counter outer edge')
  assert.ok(W.halfWidth*2>=4.44,'opening safely exceeds the confirmed ~4.44 counter width')

  const sky=scene.getObjectByName('star-bank-sky')
  assert.ok(sky&&sky.isMesh&&sky.material.isMeshBasicMaterial,'the big window sky is a real backdrop mesh')
  assert.equal(scene.children.filter(o=>o.name==='star-bank-sky').length,1,'only one window remains')
  assert.ok(sky.position.z<-4.4&&sky.position.z>-4.6,'sky plane sits inside the rear wall')
  const pos=sky.geometry.attributes.position
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)
  }
  assert.ok(close((minX+maxX)/2,W.x,.02),'pane is centred on x=0')
  assert.ok(close(maxX-minX,W.halfWidth*2,.03),'pane spans the full 4.64 opening')
  assert.ok(maxX-minX>4.5,'the single pane is much wider than the old 1.08 window')
  assert.ok(close(maxY-minY,(W.spring-W.bottom)+W.halfWidth,.04),'arch = jambs + semicircle')
  assert.ok(close(W.spring+W.halfWidth,maxY,.03),'pane arch top = spring + half width')
  assert.ok(W.bottom>wall.wainscotTop+.2,'window clears the honey wainscot')
  assert.ok(W.top<wall.top-.1,'outer frame fits under the crown moulding')
  // the topmost vertices converge at the centre -> round arch (a rectangle would stay full width)
  const tops=[]
  for(let i=0;i<pos.count;i++)if(pos.getY(i)>maxY-.03)tops.push(pos.getX(i))
  assert.ok(tops.length>0)
  assert.ok(tops.every(x=>Math.abs(x-W.x)<.45),'top of the pane narrows to a semicircle')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i)
    if(y>W.spring+.001)assert.ok(Math.hypot(x-W.x,y-W.spring)<=W.halfWidth+.001,'pane stays inside the arch radius')
  }

  // no medals hang beside the window any more: the old `medals` field is gone
  // and every hang position belongs to the right-hand gallery wall, right of the frame.
  assert.equal('medals' in bankLayout,false,'the old window-side medal list is gone')
  const A=bankLayout.achievementWall
  assert.ok(A.x1>=W.x+W.outerHalfWidth,'gallery wall starts at/after the window outer edge')
  for(const s of A.slots){
    assert.ok(s.x>W.x+W.outerHalfWidth+.2,'slot '+s.col+','+s.row+' is clear of the window frame')
    assert.ok(s.x<wall.side-.2)
  }
  // wall stars live only on the striped wall left of the window (or above it)
  for(const [x,y,s] of bankLayout.wallStars){
    assert.ok(x<W.x-W.outerHalfWidth-.02||y>W.top+.02,'star at '+x+','+y+' never sits on the window')
  }
  for(const [x,y] of bankLayout.wallDots){
    assert.ok(x<W.x-W.outerHalfWidth-.02||y>W.top+.02,'sparkle dot at '+x+','+y+' never sits on the window')
  }
})

test('the whole right rear wall is a full-height achievement gallery: 15 hang spots, frame, rails, shelves, lit + waiting',()=>{
  const A=bankLayout.achievementWall,W=bankLayout.window,wall=bankLayout.wall
  const scene=new T.Scene()
  buildStarBankInterior(scene)
  const room=scene.getObjectByName('star-bank')
  assert.ok(room?.isMesh,'room stays one static batch')

  // full-wall span: from the window's right edge to the room corner, wainscot to top line
  assert.ok(A.x1>=W.x+W.outerHalfWidth-.02,'gallery starts right at the window edge')
  assert.ok(A.x2>=wall.side-.2,'gallery runs all the way to the right wall')
  assert.ok(A.x2-A.x1>=3.4,'gallery is a whole continuous wall, not a few medals')
  assert.equal(A.bottom,wall.wainscotTop)
  assert.ok(A.top>=4.4&&A.top<=wall.top-.05,'top line sits below the crown')
  assert.ok(A.top-A.bottom>=3.2,'panel spans the full height from dado to top line')

  // 12–15 hang positions: 5 columns x 3 shelf rows = 15, some lit and some blank
  assert.equal(A.cols.length,5)
  assert.equal(A.rows.length,3)
  assert.equal(A.positions,15)
  assert.ok(A.positions>=12&&A.positions<=15,'12–15 hang positions')
  assert.equal(A.slots.length,A.positions)
  assert.equal(A.lit+A.blank,A.positions)
  assert.ok(A.lit>=8,'enough lit medals to read as an achievement wall')
  assert.ok(A.blank>=3,'some waiting / blank slots remain')
  assert.equal(A.lit,A.slots.filter(s=>s.earned).length)
  assert.equal(A.blank,A.slots.filter(s=>!s.earned).length)
  assert.equal(new Set(A.slots.map(s=>s.x+','+s.y)).size,A.positions,'every hang position is unique')
  for(const s of A.slots){
    assert.ok(s.x>A.x1+.3&&s.x<A.x2-.3,'slot inside the gallery frame')
    assert.ok(s.y>A.bottom+.5&&s.y<A.top-.2,'slot between dado and top rail')
  }
  for(const r of A.rows)assert.equal(A.slots.filter(s=>s.y===r).length,5,'each shelf row carries five hang positions')
  assert.ok(A.slots.some(s=>s.earned&&s.row===0)&&A.slots.some(s=>!s.earned&&s.row===0),'bottom row mixes lit and waiting slots')
  assert.ok(A.slots.some(s=>s.earned&&s.row===2)&&A.slots.some(s=>!s.earned&&s.row===2),'top row mixes lit and waiting slots')
  // three display shelves, each below its row of medals and above the dado
  assert.equal(A.shelves.length,3)
  assert.ok(A.shelves.every((y,i)=>y<A.rows[i]&&y>A.bottom+.3),'each horizontal display shelf sits below its row')
  assert.ok(A.shelves.every((y,i)=>i===0||y>A.shelves[i-1]+.5),'shelves are layered with clear spacing')
  assert.ok(A.shelves[2]<A.top-.5)

  // real geometry: the mint panel + frame + shelves fill that whole wall slice of the batch
  const wallVerts=vertsIn(room,A.x1-.08,A.x2+.08,A.bottom-.08,A.top+.12,-4.62,-4.15)
  assert.ok(wallVerts.length>8000,'thousands of wall/gallery vertices are baked into the room batch')
  const wxs=wallVerts.map(v=>v[0]),wys=wallVerts.map(v=>v[1])
  assert.ok(Math.min(...wxs)<=A.x1+.15&&Math.max(...wxs)>=A.x2-.05,'gallery geometry fills the wall from window to corner')
  assert.ok(Math.min(...wys)<=A.bottom+.15&&Math.max(...wys)>=A.top-.15,'gallery geometry spans dado to top line')
  // every one of the 15 hang positions has actual built geometry around it
  for(const s of A.slots){
    const near=vertsIn(room,s.x-.3,s.x+.3,s.y-.35,s.y+.35,-4.62,-4.2)
    assert.ok(near.length>=100,'hang slot '+s.col+','+s.row+' has real medal/shelf geometry')
  }
  // mint painted panel + honey timber frame colours are in the batch
  assert.ok(chromaCount(room,0xdcf3ee)>=300,'mint painted panel is batched into the gallery')
  assert.ok(chromaCount(room,0xcdebe6)>=300,'mint outer panel is batched into the gallery')
  assert.ok(chromaCount(room,0xf1b771)>=1500,'honey timber frame / shelves are present')
  assert.ok(chromaCount(room,0xffbb21)>=500,'gold star decorations are present')
  // the gallery returns around the right corner (a slim painted return + trim on the side wall)
  const cornerVerts=vertsIn(room,6.44,6.47,2.2,3.6,-4.5,-3.3)
  assert.ok(cornerVerts.length>0,'gallery panel continues around the right corner')
  // achievement spot sits on the gallery wall and is solid
  assert.ok(bankSpots.achievements[0]>A.x1&&bankSpots.achievements[0]<A.x2)
  assert.ok(bankSpots.achievements[1]<-4,'achievement hit spot lives on the rear gallery wall')
  assert.equal(indoorFloor('bank',...bankSpots.achievements),false)
})

test('the eight star-savings jars moved intact to a shelf on the left rear wall',()=>{
  const S=bankLayout.shelf,W=bankLayout.window
  const scene=new T.Scene()
  buildStarBankInterior(scene)
  const room=scene.getObjectByName('star-bank')
  assert.equal(S.jars,8,'all eight jars are kept')
  assert.ok(S.x<W.x-W.outerHalfWidth-1,'shelf sits in the left rear wall zone, clear of the window')
  assert.ok(S.x-S.width/2>-6.47&&S.x+S.width/2<W.x-W.outerHalfWidth,'scaled shelf fits the visible left wall band')
  assert.ok(S.top<bankLayout.wall.top&&S.bottom>bankLayout.wall.wainscotTop,'shelf hangs on the upper striped wall')
  assert.equal(S.top-S.bottom,1.42)
  assert.deepEqual(bankSpots.piggy,[S.x,-4.18],'piggy spot follows the shelf to the left wall')
  assert.equal(indoorFloor('bank',...bankSpots.piggy),false,'the left shelf is solid')
  // the shelf unit + jars are real geometry in the left zone
  const leftZone=vertsIn(room,S.x-S.width/2-.25,S.x+S.width/2+.25,S.bottom-.25,S.top+.3,-4.62,-4.2)
  assert.ok(leftZone.length>2500,'the relocated shelf and its eight jars are baked into the batch')
  // jar glass tints from the piggy builders are still there
  for(const hex of [0xfff5dc,0xffe9b3,0xdff7ec,0xffe8d2]){
    assert.ok(chromaCount(room,hex)>0,'jar glass colour '+hex.toString(16)+' still present')
  }
  // the shelf-back cream panel reads behind the jars
  const shelfBack=vertsIn(room,S.x-1.3,S.x+1.3,S.bottom+.3,S.top-.3,-4.6,-4.35)
  assert.ok(shelfBack.length>100,'jar/shelf back geometry fills the left shelf bay')
  // walkable left wing stays open beside the shelf; the board and owl paths are unchanged
  for(const p of [bankSpots.left,bankSpots.girl,bankSpots.pet,[-3.3,-1.2],[.15,2.5]]){
    assert.ok(indoorFloor('bank',...p),'walkable bank point '+p)
  }
})

test('upper walls keep pale-blue / milk stripes + gold stars over the honey wainscot; the task board stays by the counter',()=>{
  const S=bankLayout.stripes,wall=bankLayout.wall,W=bankLayout.window
  const blue=new T.Color(S.paleBlue),milk=new T.Color(S.milk)
  assert.ok(blue.b>blue.g&&blue.g>blue.r,'pale blue stripe colour')
  assert.ok(milk.r>=milk.g&&milk.g>milk.b,'milk / warm cream stripe colour')
  assert.ok(blue.b-blue.r>.08,'the blue stripe is visibly bluer than the milk stripe')
  assert.ok(milk.r-milk.b>.02)
  assert.ok(S.backCount*S.width>=12.9,'stripes cover the whole back wall')
  assert.ok(S.sideCount*S.width>=8.5,'stripes wrap onto both side walls')
  assert.equal(S.bottom,wall.wainscotTop)
  assert.ok(S.top<=wall.top)
  const scene=new T.Scene()
  buildStarBankInterior(scene)
  const room=scene.getObjectByName('star-bank')
  assert.ok(room?.isMesh&&room.isMesh,'the room stays a single static batch')
  assert.ok(chromaCount(room,S.paleBlue)>=300,'pale-blue stripe geometry is batched into the room')
  assert.ok(chromaCount(room,S.milk)>=300,'milk stripe geometry is batched into the room')
  assert.ok(chromaCount(room,0xf1b771)>=1500,'light honey wainscot / beams are preserved')
  assert.ok(chromaCount(room,0xfff5dc)>=500,'cream wall backing remains')
  assert.ok(chromaCount(room,0xffbb21)>=500,'gold star accents are present')
  assert.ok(bankLayout.wallStars.length>=4&&bankLayout.wallStars.length<=8,'only a few wall stars')
  assert.ok(bankLayout.wallDots.length<=6,'only a few sparkle dots')
  for(const [x,y,s] of bankLayout.wallStars){
    assert.ok(y>S.bottom&&y<wall.top-.05,'wall star on the striped upper wall')
  }

  // ---- task board stays right where it was: beside the counter left end ----
  const Tb=bankLayout.tasks,C=bankLayout.counter
  const dist=Math.hypot(Tb.x-C.x,Tb.z-C.z)
  assert.ok(dist>2.7&&dist<3.7,'board sits just outside the curved counter, at its left end')
  assert.ok(Tb.x<C.x-2,'board is on the left side of the counter')
  assert.ok(Tb.z>C.z-.5&&Tb.z<1.2,'board is near the counter, not out on the far left wing')
  const nx=Math.sin(Tb.rotY),nz=Math.cos(Tb.rotY)
  const dx=.15-Tb.x,dz=4.3-Tb.z,dl=Math.hypot(dx,dz)
  assert.ok((nx*dx+nz*dz)/dl>.94,'board normal points at the entrance')
  assert.ok(Tb.width<1.6&&Tb.top<1.9,'board remains the small first-round board')
  assert.deepEqual(bankSpots.tasks,[Tb.x,Tb.z],'task spot unchanged')
  assert.deepEqual(Tb.placeholders,['checkbox','dash','dot'])
  assert.equal('label' in Tb||'text' in Tb||'tasks' in Tb,false,'the board layout carries no task copy')
  assert.equal(indoorFloor('bank',...bankSpots.tasks),false)
  const beside=[Tb.x-1.2,Tb.z]
  assert.equal(indoorFloor('bank',...beside),true,'there is walkable floor right beside the board')
  assert.equal(indoorFloor('bank',Tb.x,1.8),true,'the lane in front of the counter is not blocked')
  for(const goal of [{x:beside[0],z:beside[1]},{x:4.56,z:-1.5},{x:4.4,z:-1.2},{x:bankSpots.left[0],z:bankSpots.left[1]}]){
    const path=indoorPath('bank',{x:bankSpots.girl[0],z:bankSpots.girl[1]},goal)
    assert.ok(path.length>0,'bank route reaches '+JSON.stringify(goal))
    let a={x:bankSpots.girl[0],z:bankSpots.girl[1]}
    for(const b of path){
      for(let k=0;k<=20;k++)assert.ok(indoorFloor('bank',a.x+(b.x-a.x)*k/20,a.z+(b.z-a.z)*k/20),'route stays walkable')
      a=b
    }
  }
})

test('bankView hotspots move to the gallery wall/window while keeping the agreed action order and aria-labels',()=>{
  const html=bankView(),s=spots(html),W=bankLayout.window,A=bankLayout.achievementWall,Tb=bankLayout.tasks
  assert.deepEqual([...html.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]),
    ['starBank:owl','starBank:tasks','starBank:achievements','outside'],'action order unchanged')
  for(const aria of ['aria-label="和猫头鹰管理员办理星光银行"','aria-label="查看今日星光任务"','aria-label="查看星光成就"']){
    assert.ok(html.includes(aria),'aria-label preserved: '+aria)
  }
  for(const label of ['猫头鹰管理员','今日任务','星光成就墙','星光银行'])assert.ok(html.includes(label))
  assert.deepEqual(Object.keys(s),['starBank:owl','starBank:tasks','starBank:achievements'])

  // the achievement hotspot is anchored on the right-hand wall, not on the window
  const a=s['starBank:achievements'],o=s['starBank:owl'],t=s['starBank:tasks']
  assert.ok(a.x>W.x+W.outerHalfWidth&&a.x<bankLayout.wall.side,'achievement anchor centre is on the right wall band')
  assert.ok(a.x-a.w/2>=W.x+W.outerHalfWidth-.02,'achievement hotspot does not creep over the window')
  assert.ok(a.x-a.w/2<=A.x1+.01,'achievement hotspot starts at the gallery frame')
  assert.ok(a.x+a.w/2>=A.x2-.01,'achievement hotspot reaches the right wall corner')
  assert.ok(a.w>=3.6&&a.h>=2.5,'achievement hotspot covers the whole continuous gallery')

  // task board & owl hotspots still cover their targets
  const hs=s['starBank:tasks']
  assert.ok(Math.abs(hs.x-Tb.x)<.35,'task hotspot anchor stays under the moved board')
  assert.ok(hs.w<2.2&&hs.h<2.1,'task hotspot shrank with the board')
  assert.ok(hs.x-hs.w/2<=Tb.x-Tb.width/2+.001&&hs.x+hs.w/2>=Tb.x+Tb.width/2-.001,'task hotspot covers the board width')
  const anchorY=1.55+(Tb.z*sin-hs.y)/cos
  assert.ok(anchorY-hs.h/2<=.2&&anchorY+hs.h/2>=Tb.top-.02,'task hotspot covers the board height')
  for(const [vW,vH] of [[1280,800],[390,844]]){
    const u=unit(vW,vH)
    const p=screen(hs.x,anchorY,Tb.z,vW,vH)
    assert.ok(p.x>vW*.08&&p.x<vW*.92,'task hotspot stays inside the viewport at '+vW+'×'+vH)
    assert.ok(p.y>vH*.38&&p.y<vH*.62,'task hotspot stays in the room band at '+vW+'×'+vH)
  }
  const owlBox=bbox(buildOwl().group),ol=bankLayout.owl
  const owlL=ol.x+owlBox.min.x*ol.scale,owlR=ol.x+owlBox.max.x*ol.scale
  assert.ok(o.x-o.w/2<=owlL+.05&&o.x+o.w/2>=owlR-.05,'owl hotspot covers the seated owl')

  // project the three at-home boxes at both target viewports, including the 48px CSS floor
  for(const [vW,vH] of [[1280,800],[390,844]]){
    const u=unit(vW,vH)
    const R=[rectAt(o,vW,vH),rectAt(t,vW,vH),rectAt(a,vW,vH)]
    for(const r of R)assert.ok(r.l>=0&&r.r<=vW&&r.t>=0&&r.b<=vH,'hotspot inside '+vW+'×'+vH)
    const overlap=(p,q)=>p.l<q.r&&q.l<p.r&&p.t<q.b&&q.t<p.b
    for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)assert.ok(!overlap(R[i],R[j]),'hotspots stay separate at '+vW+'×'+vH)
    // achievement box covers the entire gallery wall in screen space
    const wallTL=screen(A.x1,A.top,-4.5,vW,vH),wallBR=screen(A.x2,A.bottom,-4.5,vW,vH)
    assert.ok(R[2].l<=wallTL.x+.6,'gallery hotspot covers wall left edge at '+vW+'×'+vH)
    assert.ok(R[2].r>=wallBR.x-.6,'gallery hotspot covers wall right edge at '+vW+'×'+vH)
    assert.ok(R[2].t<=wallTL.y+.6,'gallery hotspot covers wall top at '+vW+'×'+vH)
    assert.ok(R[2].b>=wallBR.y-.6,'gallery hotspot covers wall bottom at '+vW+'×'+vH)
    // and its label anchor lands on the gallery wall
    const ax=vW/2+a.x*u,ay=vH/2+a.y*u
    assert.ok(ax>wallTL.x&&ax<wallBR.x,'achievement anchor x inside gallery wall at '+vW+'×'+vH)
    assert.ok(ay>wallTL.y&&ay<wallBR.y,'achievement anchor y inside gallery wall at '+vW+'×'+vH)
  }
})

test('the bank is lamp-free, uses the pet-shop light recipe day and night, and still keeps its night sky + awake owl',()=>{
  // pure recipes: bank === store (the normal shop daytime recipe), both day and night
  const store={sun:2.176,sunColor:0xfff0d1,hemi:1.516,hemiSky:0xfffbf5,hemiGround:null,rim:null,rimColor:null,lamp:0,background:0xf5c692}
  assert.deepEqual(STORE_DAY_LIGHT,store)
  assert.deepEqual(interiorLighting('store',false),store)
  assert.deepEqual(interiorLighting('bank',false),store,'bank daytime = store recipe')
  assert.deepEqual(interiorLighting('bank',true),store,'bank night lighting is still the same bright store recipe')
  assert.deepEqual(interiorLighting('store',true),store,'store stays on its daylight recipe too')
  // no custom bank lighting export is left behind
  assert.equal('bankLighting' in Bank,false,'the custom bankLighting overrides were removed')
  // the bank is the only room that gets no point lamp from makeHome
  assert.equal(interiorHasLamp('bank'),false,'no bank pendant point light')
  assert.equal(interiorHasLamp('store'),true,'store keeps its (zero-intensity) lamp object as before')
  assert.equal(interiorHasLamp('home'),true,'home keeps its warm lamp')
  assert.equal(interiorHasLamp('library'),true,'library keeps its warm lamp')
  // other rooms are untouched
  assert.deepEqual(interiorLighting('home',false),{sun:2.176,sunColor:0xfff0d1,hemi:1.516,hemiSky:0xfffbf5,hemiGround:null,rim:null,rimColor:null,lamp:0,background:0xf5c692})
  assert.deepEqual(interiorLighting('home',true),{sun:.58,sunColor:0xb2ceff,hemi:.69,hemiSky:0x809dfc,hemiGround:null,rim:null,rimColor:null,lamp:6,background:0x454466})
  assert.equal(interiorLighting('library',false).background,0xb7d989)
  assert.equal(interiorLighting('library',true).background,0xb7d989,'library still closes at night')

  // no pendant, no bank point light, no extra lights at all in the interior scene
  const scene=new T.Scene()
  const tick=buildStarBankInterior(scene)
  assert.equal(bankLayout.pendant,false,'the pendant flag is off')
  let lights=0,points=0
  scene.traverse(o=>{if(o.isLight)lights++;if(o.isPointLight)points++})
  assert.equal(lights,0,'buildStarBankInterior adds no lights of its own')
  assert.equal(points,0,'the bank has no pendant point light')
  const room=scene.getObjectByName('star-bank')
  // the old cord/shade zone in mid-air is empty…
  assert.equal(vertsIn(room,.05,.9,3.6,5.1,.05,1.2).length,0,'no cord / shade / bulb / star charm hangs in the old pendant zone')
  // …and there is no geometry dangling in the free air above the room (only low furniture + back wall)
  assert.equal(vertsIn(room,-6.2,6.2,2.6,4.9,-3,3.2).length,0,'nothing hangs over the room now that the pendant is gone')

  const sky=scene.getObjectByName('star-bank-sky')
  const glass=scene.getObjectByName('star-bank-window-glass')
  const pool=scene.getObjectByName('star-bank-window-light')
  const sun=scene.getObjectByName('star-bank-window-sun')
  const halo=scene.getObjectByName('star-bank-window-halo')
  const nightSky=scene.getObjectByName('star-bank-window-night')
  assert.ok(sky&&glass&&pool&&sun&&halo&&nightSky,'big-window sky/glass/sun/moon/light-spill objects exist')
  const owlGroup=scene.children.find(o=>o.userData?.owl)
  assert.ok(owlGroup,'the seated owl is in the interior scene')
  const owlState=owlGroup.userData.owl
  const skyMean=()=>{
    const arr=sky.geometry.attributes.color.array
    let r=0,g=0,b=0
    for(let i=0;i<arr.length;i+=3){r+=arr[i];g+=arr[i+1];b+=arr[i+2]}
    const n=arr.length/3
    return luminance([r/n,g/n,b/n])
  }
  // ---- daytime: bright sky, sun out, owl dozing ----
  for(let i=0;i<24;i++)tick(i*.05,false,false,false)
  const daySky=skyMean(),dayGlass=glass.material.color.clone(),dayPool=pool.material.color.clone()
  assert.equal(tick.dark(),0)
  assert.ok(daySky>.5,'daytime big-window sky is bright')
  assert.ok(sun.visible&&halo.visible,'the sun is visible by day')
  assert.equal(nightSky.visible,false,'stars and moon stay off by day')
  assert.ok(owlState.eyelids.every(l=>l.visible),'daytime owl dozes with its eyelids down')
  // ---- night: room lighting unchanged, window turns to a starry night, owl stays awake ----
  for(let i=0;i<50;i++)tick(1.2+i*.05,false,false,true)
  const nightSkyLum=skyMean()
  assert.equal(tick.dark(),1,'night dark state reaches 1 for the window')
  assert.ok(nightSkyLum<daySky*.3,'night window sky goes deep indigo')
  assert.ok(nightSky.visible,'moon + stars come out at night')
  assert.equal(sun.visible,false)
  assert.equal(halo.visible,false)
  assert.notEqual(glass.material.color.getHexString(),dayGlass.getHexString(),'glass tint shifts at night')
  assert.ok(glass.material.opacity<.16)
  assert.notEqual(pool.material.color.getHexString(),dayPool.getHexString(),'floor light spill shifts at night')
  assert.ok(pool.material.opacity<.24)
  assert.equal(owlState.eyelids.filter(l=>l.visible).length,0,'night owl is awake (lids up) even though the room stays bright')
  assert.ok(owlState.rims.every(r=>r.visible),'night owl eyes are open')
  // tick never creates geometry/material while switching day/night
  const geoSet=()=>{const s=new Set();scene.traverse(o=>{if(o.isMesh)s.add(o.geometry.uuid)});return s}
  const matSet=()=>{const s=new Set();scene.traverse(o=>{if(o.isMesh&&o.material)s.add(o.material.uuid)});return s}
  const g0=geoSet(),m0=matSet()
  // back to day: sky wakes up again, sun returns, owl dozes again
  for(let i=0;i<70;i++)tick(4+i*.05,false,false,false)
  assert.equal(tick.dark(),0)
  assert.ok(sun.visible&&!nightSky.visible)
  assert.ok(Math.abs(skyMean()-daySky)<1e-4)
  assert.equal(owlState.eyelids.filter(l=>l.visible).length,2,'daytime owl dozes again')
  assert.equal(geoSet().size,g0.size,'no geometry created per frame by the window update')
  assert.equal(matSet().size,m0.size,'no material created per frame by the window update')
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
