import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildStarBank, STAR_BANK_ART, starPad, starBank} from '../src/starBankScene.js'
import {buildOwl, buildStarBankInterior, bankView, bankSpots} from '../src/starBankInterior.js'
import {floatingControls, atlas, alignDoors, alignLand} from '../src/atlas.js'
import {places} from '../src/journey.js'
import {newGame} from '../src/game.js'
import {closedForNight} from '../src/daylight.js'

const has=(html,act)=>html.includes('data-act="'+act+'"')

test('the roof and owl follow the confirmed low-saturation star-bank palette',()=>{
  assert.equal(STAR_BANK_ART.roof,0x4a4697)
  assert.equal(STAR_BANK_ART.roofDark,0x322e6c)
  assert.equal(STAR_BANK_ART.roofLight,0x8781d6)
  assert.equal(STAR_BANK_ART.cream,0xfff2cf)
  assert.equal(STAR_BANK_ART.honey,0xf6ac5d)
  assert.equal(STAR_BANK_ART.teal,0x167c70)
  assert.equal(STAR_BANK_ART.gold,0xffbb21)
  assert.equal(STAR_BANK_ART.coral,0xff6b52)
  // owl eyes: amber-gold iris, dark pupil, two white highlights
  assert.deepEqual(STAR_BANK_ART.owlEyes,[0xffb42b,0xffd052,0x2a1815,0xffffff])
  assert.equal(starBank.w,4.2)
  assert.equal(starBank.d,3.0)
  assert.equal(starPad.w,9.0)
  assert.equal(starPad.d,6.6)
})

test('the star bank stays open at night and is not in the closed-for-night list',()=>{
  assert.equal(closedForNight('bank',true),'')
  assert.equal(closedForNight('bank',false),'')
  assert.ok(closedForNight('library',true),'sanity: the library still closes at night')
  assert.ok(closedForNight('store',true),'sanity: the shop still closes at night')
})

test('the bank has a front-door control, map pin and bank-area entry using existing actions',()=>{
  const s=newGame()
  const controls=floatingControls(s)
  assert.equal((controls.match(/data-act="door:bank"/g)||[]).length,1)
  assert.equal((controls.match(/front-door/g)||[]).length,4,'four front doors: home, store, library, bank')
  assert.ok(has(controls,'door:home')&&has(controls,'door:store')&&has(controls,'door:library'))
  assert.ok(controls.includes('i-bank'),'the bank door uses the registered bank icon')
  const map=atlas(s)
  assert.ok(has(map,'go:bank'))
  assert.ok(map.includes('at-bank'))
  assert.ok(map.includes('星光银行'))
  assert.ok(map.includes('i-bank'),'the map pin uses the bank icon')
  assert.equal(places.bank.icon,'bank')
  // the in-bank room uses exactly the three agreed starBank actions + exit
  assert.deepEqual([...bankView().matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]),
    ['starBank:owl','starBank:tasks','starBank:achievements','outside'])
  const html=bankView()
  assert.ok(html.includes('猫头鹰管理员'))
  assert.ok(html.includes('今日任务'))
  assert.ok(html.includes('星光成就墙'))
  assert.ok(html.includes('星光银行'))
  assert.ok(html.includes('aria-label="和猫头鹰管理员办理星光银行"'))
  assert.ok(html.includes('aria-label="查看今日星光任务"'))
  assert.ok(html.includes('aria-label="查看星光成就"'))
  // bank spots used by the overlay are all on the indoor floor or beside it
  assert.deepEqual(bankSpots.girl,[.15,3.5])
})

test('the fourth room can be reached from the bank map stop and the door is aligned in its own region',()=>{
  const s=newGame()
  const region=places.bank.land
  const host={dataset:{},style:{setProperty(){}},innerHTML:'',querySelectorAll:()=>[]}
  alignLand(host,{x:region[0],z:region[1]},s,false,false)
  assert.ok(host.innerHTML.includes('data-act="door:bank"'),'bank area offers the entry action')
  assert.ok(host.innerHTML.includes('进入星光银行'))
  assert.equal(host.hidden,false)
  // outside the bank area the action disappears again
  alignLand(host,{x:-.66,z:1.94},s,false,false)
  assert.ok(!host.innerHTML.includes('door:bank'))

  // the fourth door is the bank's, and only the matching destination beckons
  const project=(x,y,z)=>[x*10,y*10,z]
  for(const [j,dest] of ['home','store','library','bank'].entries()){
    const nodes=[0,1,2,3,4,5].map(()=>({classList:{on:false,toggle(c,v){if(c==='beckon')this.on=v}},style:{}}))
    alignDoors(nodes,project,dest)
    for(let k=0;k<4;k++)assert.equal(nodes[k+2].classList.on,k===j,dest+' door beckon '+k)
    for(let k=0;k<4;k++){
      assert.match(nodes[k+2].style.cssText,/left:-?\d/)
      assert.match(nodes[k+2].style.cssText,/width:\d/)
      assert.match(nodes[k+2].style.cssText,/height:\d/)
    }
  }
})

test('the bank map pin stays readable and clear of the garden and beach pins',()=>{
  const sin=Math.sin(.634),cos=Math.cos(.634)
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  for(const [W,H] of [[1280,800],[1024,768],[768,1024],[390,844]]){
    const aspect=W/H,ww=Math.max(61,aspect*40),hh=ww/aspect
    const pin=point=>{
      const p=[(point[0]/ww+.5)*W,(.5+((point[2]+11.87)*sin-point[1]*cos)/hh)*H]
      p[0]=Math.min(W-46,Math.max(46,p[0]))
      p[1]=Math.max(101,Math.min(H-36,p[1]))
      return p
    }
    const b=pin(places.bank.point),g=pin(places.garden.point),s=pin(places.beach.point)
    assert.ok(dist(b,g)>=48,'bank/garden pins overlap at '+W+'×'+H+' ('+dist(b,g).toFixed(1)+'px)')
    assert.ok(dist(b,s)>=48,'bank/beach pins overlap at '+W+'×'+H+' ('+dist(b,s).toFixed(1)+'px)')
    assert.ok(b[0]<W-46,'bank pin should not need edge clamping at '+W+'×'+H)
    assert.ok(b[1]>101&&b[1]<H-36,'bank pin is inside the map safe area at '+W+'×'+H)
    assert.ok(b[0]>g[0]&&b[1]>g[1],'bank sits east/above the garden pin')
  }
})

test('the owl is a white, amber-eyed star-bank administrator with sleeping and waking states',()=>{
  const owl=buildOwl({zzz:false})
  owl.group.updateMatrixWorld(true)
  const box=new T.Box3().setFromObject(owl.group)
  assert.ok(box.max.y-box.min.y>2.4&&box.max.y-box.min.y<3.2,'plump owl silhouette')
  assert.ok(box.max.x-box.min.x>1.5,'two ear tufts / short wings give it width')
  const colors={}
  let meshes=0
  owl.group.traverse(o=>{if(o.isMesh){meshes++;const k=o.material.color.getHexString();colors[k]=(colors[k]||0)+1}})
  for(const c of ['ffb42b','ffd052','2a1815','ffffff','f3a23c','ffb19f','ffbb21']){
    assert.ok(colors[c]>0,'owl is missing the confirmed colour '+c)
  }
  assert.equal(colors.ffb42b,2,'two amber-gold irises')
  assert.equal(colors.ffffff,4,'two white highlights per eye')
  assert.equal(colors.ffb19f,2,'two coral blush cheeks')
  assert.equal(colors.f3a23c,1,'one honey beak')
  assert.equal(colors.ffbb21,1,'one gold star badge')
  assert.ok(meshes>40)

  // daylight → eyelids come down, then the lids hide the eyes
  const lid=()=>{let n=0;owl.group.traverse(o=>{if(o.isMesh&&o.material.color.getHexString()==='fff6e2'&&o.visible)n++});return n}
  const after=(t,night,steps=24,dt=.05)=>{for(let i=0;i<steps;i++)owl.update(t+i*dt,night,dt)}
  after(0,false)
  assert.ok(owl.state.open<.08,'daytime owl should doze')
  assert.equal(lid(),2,'both eyelids closed while dozing')
  // a click wakes the owl for a moment even in daylight
  owl.update(10,false,.016)
  owl.wake()
  after(10.1,false,20,.05)
  assert.ok(owl.state.open>.8,'wake() opens the eyes for a moment')
  assert.equal(lid(),0)
  // night → awake, blinking, then stable after a few frames
  after(20,true,30,.05)
  assert.ok(owl.state.open>.9,'night owl stays awake')
  assert.equal(lid(),0)
  // the animation only mutates existing parts/materials
  const before={m:meshes,g:new Set(),mat:new Set()}
  owl.group.traverse(o=>{if(o.isMesh){before.g.add(o.geometry.uuid);before.mat.add(o.material.uuid)}})
  after(30,true,60,.04)
  let m2=0;const g2=new Set(),mat2=new Set()
  owl.group.traverse(o=>{if(o.isMesh){m2++;g2.add(o.geometry.uuid);mat2.add(o.material.uuid)}})
  assert.equal(m2,before.m)
  assert.equal(g2.size,before.g.size)
  assert.equal(mat2.size,before.mat.size)
})

test('the star-bank interior builds as a static batched fourth room with an interactive owl',()=>{
  const scene=new T.Scene()
  const tick=buildStarBankInterior(scene)
  assert.equal(typeof tick,'function')
  assert.equal(typeof tick.wakeOwl,'function')
  const room=scene.getObjectByName('star-bank')
  assert.ok(room&&room.isMesh,'room interior is one batched mesh')
  let count=0
  scene.traverse(o=>{if(o.isMesh)count++})
  assert.ok(count>40,'interior geometry present')
  // tick with day/night and a click; nothing throws and nothing new is allocated
  tick(0,false,false,false)
  tick(1,false,false,true)
  tick.wakeOwl()
  tick(2,false,false,false)
  const geo=new Set(),mats=new Set()
  scene.traverse(o=>{if(o.isMesh){geo.add(o.geometry.uuid);if(o.material)mats.add(o.material.uuid)}})
  for(let i=0;i<40;i++)tick(3+i*.05,false,false,i%2===0)
  const geo2=new Set(),mats2=new Set()
  scene.traverse(o=>{if(o.isMesh){geo2.add(o.geometry.uuid);if(o.material)mats2.add(o.material.uuid)}})
  assert.equal(geo2.size,geo.size,'no geometry may be created per frame')
  assert.equal(mats2.size,mats.size,'no material may be created per frame')
})

test('the exterior builds the shelf, roof stars, glowing windows and an owl window from shared geometry',()=>{
  const scene=new T.Scene()
  // map:null skips the DOM canvas; the production path reuses islandLawnMap().
  const bank=buildStarBank(scene,{map:null})
  assert.equal(typeof bank.update,'function')
  assert.equal(typeof bank.wakeOwl,'function')
  const building=scene.getObjectByName('star-bank-building')
  assert.ok(building&&building.isMesh,'static masonry is batched in one mesh')
  building.geometry.computeBoundingBox()
  const bb=building.geometry.boundingBox
  assert.ok(Math.abs(bb.min.x+2.1)<.02&&Math.abs(bb.max.x-2.1)<.02,'wings stay inside the 4.2-wide footprint')
  assert.ok(bb.min.z>=-1.51,'back of roof stays at z -1.5')
  assert.ok(bb.max.y>4.5,'star finial rises above the roof')
  const stars=scene.getObjectByName('star-bank-roof-stars')
  assert.ok(stars?.isInstancedMesh,'roof stars are instanced')
  assert.ok(stars.count>=20,'enough static gold stars on the roof')
  assert.ok(scene.getObjectByName('star-shelf-top'))
  assert.ok(scene.getObjectByName('star-shelf-rim'))

  const basics=[]
  scene.traverse(o=>{if(o.isMesh&&o.material?.isMeshBasicMaterial)basics.push(o.material)})
  bank.update(1,0)
  const day=basics.map(m=>m.color.getHexString())
  const dayOpacity=basics.map(m=>m.opacity)
  const glow=basics.filter(m=>m.color.getHexString()==='ffd27a')
  assert.equal(glow.length,2,'one warm halo per round window')
  assert.ok(glow.every(m=>m.opacity===0),'halo is invisible in daylight')
  const geos=new Set(),mats=new Set()
  scene.traverse(o=>{if(o.isMesh){geos.add(o.geometry.uuid);if(o.material)mats.add(o.material.uuid)}})
  bank.update(2,.5)
  bank.update(3,1)
  const night=basics.map(m=>m.color.getHexString())
  const nightOpacity=basics.map(m=>m.opacity)
  assert.notDeepEqual(day,night,'window glass, backing and roof stars warm up at night')
  for(const warm of ['ffb95f','ffe3a0','fff0a4'])assert.ok(night.includes(warm),'night window should contain '+warm)
  assert.ok(glow.every(m=>m.opacity>.25),'night adds a warm window halo')
  assert.ok(dayOpacity.some(o=>Math.abs(o-.12)<1e-6)&&nightOpacity.some(o=>Math.abs(o-.25)<1e-6),'window glass gets brighter and warmer')
  // steady state: no geometry or material is created while the clock moves
  for(let i=0;i<30;i++)bank.update(4+i*.1,i%2)
  const geos2=new Set(),mats2=new Set()
  scene.traverse(o=>{if(o.isMesh){geos2.add(o.geometry.uuid);if(o.material)mats2.add(o.material.uuid)}})
  assert.equal(geos2.size,geos.size,'exterior update must not allocate geometry')
  assert.equal(mats2.size,mats.size,'exterior update must not allocate materials')
})
