import test from 'node:test'
import assert from 'node:assert/strict'
import {places, mathChest, region, pathTo, walkable} from '../src/journey.js'
import {trailStops} from '../src/starlight.js'
import {floorAt, shore, spring, center, captainSite, starPad, starBank, starPadSign, onPad, starPathSamples} from '../src/terrain.js'

const destinations = Object.entries(places)

// The avatar walks continuously between waypoints. A route with only valid
// corners can still clip a tree, a wall or the inside of a bend along the coast.
function checkRoute(start, route, label) {
  assert.ok(route.length, label + ' has no route')
  let [x, z] = start
  for (const [u, v] of route) {
    assert.ok(Number.isFinite(u) && Number.isFinite(v), label + ' has a non-finite waypoint')
    assert.ok(walkable(u, v), label + ' has a blocked waypoint at ' + [u, v])
    const steps = Math.ceil(Math.hypot(u-x, v-z) / .025)
    for (let j = 1; j < steps; j++) {
      const px = x + (u-x)*j/steps, pz = z + (v-z)*j/steps
      if (!walkable(px, pz)) {
        assert.fail(label + ' crosses an obstacle at ' + [px.toFixed(3), pz.toFixed(3)] +
          ' on the segment from ' + [x,z] + ' to ' + [u,v])
      }
    }
    x = u
    z = v
  }
}

test('each map destination has a walkable landing in its own region', () => {
  for (const id of ['plaza','fountain','woods','garden','harbor','shipyard','pool','beach','bank','mist']) {
    assert.ok(places[id], 'missing destination ' + id)
  }
  for (const [id, {land}] of destinations) {
    assert.ok(walkable(...land), id + ' has a blocked landing')
    assert.equal(region(...land), id)
  }
})

for (const [from, {land:start}] of destinations) {
  for (const [to, {land:end}] of destinations) {
    if (from === to) continue
    const label = from + ' → ' + to
    test('walk ' + label, () => {
      const route = pathTo(...start, ...end)
      assert.deepEqual(route.at(-1), end, label + ' must reach the exact landing')
      checkRoute(start, route, label)
    })
  }
}

test('the former plots by the house are open for walking while the main garden still has three beds', () => {
  for (const x of [3.47, 4.56, 5.65]) {
    const point = [x, 2.59]
    assert.equal(region(...point), 'plaza')
    assert.ok(walkable(...point))
    const route = pathTo(...places.plaza.land, ...point)
    assert.deepEqual(route.at(-1), point)
    checkRoute(places.plaza.land, route, 'former plot at ' + point)
  }
  for (const x of [12, 14, 16]) {
    assert.equal(region(x, -6.6), 'garden')
    assert.equal(walkable(x, -6.6), false)
  }
})

test('the mist bridge heads due west and stops all travel at the fog', () => {
  const z = center
  assert.equal(places.mist.icon,'lock')
  assert.ok(places.mist.land[0] < -29 && Math.abs(places.mist.land[1]-z) < .2)
  for (let x = -23; x >= -30; x -= .25) {
    assert.equal(region(x,z),'mist')
    assert.ok(walkable(x,z), 'bridge blocked too early at ' + x)
    assert.ok(floorAt(x,z) > 0, 'expected a raised deck')
  }
  for (const offset of [-1.5,1.5]) assert.equal(walkable(-30,z+offset), false)
  for (const x of [-30.5,-32,-34,-37]) {
    assert.ok(floorAt(x,z) > 0, 'the deck should continue visibly into the fog')
    assert.equal(walkable(x,z), false, 'must not walk into the fog')
    const start = places.plaza.land
    const route = pathTo(...start, x, z)
    checkRoute(start, route, 'bridge approach')
    const [u,v] = route.at(-1)
    assert.ok(Math.abs(v-z) < 1.2 && u <= -29.5 && u >= -30.25, 'stop at the west end of the open bridge')
  }
})

test('the shipyard replaces the old south bridge and keeps the fishing pier separate', () => {
  const [x,z]=places.shipyard.land
  assert.ok(Math.abs(places.shipyard.point[0]-places.harbor.point[0])>8)
  for(const point of [[-16.8,0],[-16.8,2],[-16.8,6],[x,z],[x+1.59,z+.192],[-19.85,5],[-15.13,5.5]]) {
    assert.equal(region(...point),'shipyard')
    assert.ok(floorAt(...point)>0)
    assert.ok(walkable(...point))
    const route=pathTo(...places.harbor.land,...point)
    assert.deepEqual(route.at(-1),point)
    checkRoute(places.harbor.land,route,'shipyard ' + point)
  }
  assert.equal(region(...captainSite),'shipyard')
  assert.equal(walkable(...captainSite),false)
  for(const water of [[-16.8,7.5],[-16.8,12],[-23.45,5.3],[-13.6,5.5]]) {
    assert.equal(walkable(...water),false)
    assert.ok(floorAt(...water)<0)
  }
  const route=pathTo(x,z,-23.45,5.3)
  checkRoute([x,z],route,'moored ship')
  assert.ok(route.at(-1)[0]<-19)
})

test('the two fishing piers remain open beyond the natural shoreline', () => {
  for (const end of [[-11,7.9],[-3.72,7.9]]) {
    assert.ok(shore(...end) > 0)
    assert.ok(floorAt(...end) > 0)
    const route = pathTo(...places.plaza.land,...end)
    assert.deepEqual(route.at(-1), end)
    checkRoute(places.plaza.land,route,'pier at ' + end)
  }
})

test('tapping a blocked landmark stops outside its footprint', () => {
  for (const target of [[-4.5,-3.3],mathChest,[14,-6.6],[-12.4,-20.25]]) {
    assert.equal(walkable(...target),false)
    const route=pathTo(...places.plaza.land,...target)
    checkRoute(places.plaza.land,route,'landmark at ' + target)
    const [x,z]=route.at(-1)
    assert.ok(Math.hypot(target[0]-x,target[1]-z) < 4, 'should approach the landmark')
  }
})

test('the expanded pool blocks walking through the water but has a reachable southern edge',()=>{
  for(const point of [[5,-21],[15,-21],[10,-24.9],[10,-17]])assert.equal(walkable(...point),false)
  const route=pathTo(...places.plaza.land,10,-20)
  checkRoute(places.plaza.land,route,'pool edge')
  const [x,z]=route.at(-1)
  assert.equal(x,10)
  assert.ok(z>=-16.36&&z< -15.86)
})

test('the expanded meadow covers at least seven times the original area', () => {
  // Measure the actual rippled coastline, independent of the camera zoom.
  const oldArea = Math.PI * 9.45 * 7.45
  const step = .25
  let grass = 0, accessible = 0
  for (let z = -39; z < 12; z += step) {
    for (let x = -30; x < 30; x += step) {
      if (shore(x,z) < 0) grass++
      if (walkable(x,z)) accessible++
    }
  }
  assert.ok( grass * step**2 >= 7 * oldArea, 'too little land')
  assert.ok( accessible * step**2 >= 7 * oldArea, 'too little accessible ground')
})

test('the fountain blocks the water but permits the walk from prayer to the hidden chest',()=>{
  assert.equal(walkable(...spring),false)
  let start=places.fountain.land
  for(const [j,[x,z]] of trailStops.entries()){
    const end=j===trailStops.length-1?[x+1.59,z+.55]:[x,z]
    const route=pathTo(...start,...end)
    assert.deepEqual(route.at(-1),end)
    checkRoute(start,route,'star butterfly '+j)
    start=end
  }
})

test('the star shelf is a local 9 × 6.6 walkable overlay on the north-east beach',()=>{
  assert.equal(starPad.w,9)
  assert.equal(starPad.d,6.6)
  assert.ok(Math.abs(starPad.x-21.8)<.01&&Math.abs(starPad.z-.6)<.01)
  // bounding box extremes, checked on the mid-edges of the rounded rectangle
  for(const [x,z] of [[17.3,.6],[26.3,.6],[21.8,-2.7],[21.8,3.9]])assert.ok(onPad(x,z),'shelf edge at '+[x,z])
  assert.ok(!onPad(17.29,.6)&&!onPad(26.31,.6)&&!onPad(21.8,-2.71)&&!onPad(21.8,3.91))
  // a 90° corner is cut away by the rounded rim (not a raw rectangle)
  assert.equal(onPad(17.35,3.85),false)
  // shelf top is raised grass: floorAt is positive and the old shore below is water
  for(const [x,z] of [[18.4,.6],[24.4,.6],[21.8,-1.9],[21.8,3.1]]){
    assert.equal(region(x,z),'bank','shelf region at '+[x,z])
    assert.ok(walkable(x,z),'shelf walkable at '+[x,z])
    assert.ok(floorAt(x,z)>0,'shelf is raised at '+[x,z])
  }
  // the shelf rim itself is not walkable, and the bank footprint is solid
  assert.equal(walkable(17.32,.6),false,'outer rim is not walkable')
  assert.equal(walkable(26.28,.6),false,'outer rim is not walkable')
  assert.equal(walkable(21.0,1.0),false,'bank footprint is blocked')
  assert.equal(walkable(19.2,2.2),false,'bank footprint is blocked')
  assert.equal(walkable(19.0,-.2),false,'bank footprint is blocked')
  // the global coast formula is not modified: the shelf simply overlays old sea
  assert.ok(shore(22,.6)>2,'old shore still runs through the shelf footprint')
  assert.ok(shore(26.3,.6)>5.5,'old sea still lies beyond the shelf')
  assert.ok(shore(17.3,.6)>.05,'old surf still exists just west of the shelf')
  // walking off the east/south shelf edge is still blocked where it is not land
  assert.equal(walkable(26,.5),false)
  assert.equal(walkable(24.5,-2.6),false)
})

test('the star-bank landing, map stop and path are in sync',()=>{
  assert.ok(places.bank)
  assert.equal(places.bank.name,'星光银行')
  assert.equal(places.bank.icon,'bank')
  assert.equal(region(...places.bank.land),'bank')
  assert.ok(walkable(...places.bank.land))
  assert.ok(onPad(...places.bank.land,.42),'landing is inside the walkable shelf')
  assert.equal(places.bank.land[1]>starBank.front,true)
  // every map stop can walk to the bank through the front-yard path
  for(const [id,{land}] of destinations){
    if(id==='bank')continue
    const route=pathTo(...land,...places.bank.land)
    assert.deepEqual(route.at(-1),places.bank.land,id+' must reach the bank landing')
    checkRoute(land,route,id+' → bank')
    // the whole walk enters the shelf through the western front-yard gate
    let entered=false,[px,pz]=land
    for(const [u,v] of route){
      const n=Math.ceil(Math.hypot(u-px,v-pz)/.05)
      for(let j=0;j<=n;j++){
        const x=px+(u-px)*j/n,z=pz+(v-pz)*j/n
        if(x>16.2&&x<19.4&&z>1.7&&z<3.0)entered=true
      }
      px=u;pz=v
    }
    assert.ok(entered,id+' should approach through the front-yard path')
  }
  // the painted connector's centre line is walkable from the east loop to the yard
  const samples=starPathSamples(70)
  for(const [x,z] of samples)assert.ok(walkable(x,z),'connector path sample blocked at '+[x,z])
  assert.equal(region(...samples[0]),'beach')
  assert.equal(region(...samples.at(-1)),'bank')
  assert.ok(samples.some(([x,z])=>x<17.3&&x>15),'connector starts on the old beach')
  assert.ok(samples.some(([x,z])=>x>18.5&&x<20.3&&z>2.5),'connector reaches the front yard')
})

test('the star bank keeps clear of the garden, the old path, the shelf edge and the new shore',()=>{
  const left=starBank.x-starBank.w/2,right=starBank.x+starBank.w/2
  const back=starBank.z-starBank.d/2,front=starBank.z+starBank.d/2
  assert.deepEqual([left,right,back,front],[18.9,23.1,-.6,2.4])
  const rectDist=(ax1,ax2,az1,az2,bx1,bx2,bz1,bz2)=>Math.hypot(Math.max(0,ax1-bx2,bx1-ax2),Math.max(0,az1-bz2,bz1-az2))
  // nearest garden bed (west of the bank) — edge-to-edge
  const garden=rectDist(left,right,back,front,10.75,17.24,-8.58,-4.63)
  assert.ok(garden>=3.6,'garden clearance too small: '+garden.toFixed(2))
  // existing east loop: cubic from (20,-10) through (20,-5),(18,-2) to (13,-2)
  let loop=Infinity
  for(let i=0;i<=400;i++){
    const t=i/400,u=1-t
    const x=u*u*u*20+3*u*u*t*20+3*u*t*t*18+t*t*t*13
    const z=u*u*u*-10+3*u*u*t*-5+3*u*t*t*-2+t*t*t*-2
    loop=Math.min(loop,rectDist(left,right,back,front,x,x,z,z))
  }
  assert.ok(loop>2.85&&loop<3.35,'clearance to the existing east loop: '+loop.toFixed(2))
  // front yard: bank south edge to the shelf's south edge
  assert.ok(Math.abs(-starPadSign(starBank.x,front)-1.5)<.02,'front yard depth')
  // east side: bank edge to the new shoreline (the shelf's east edge at z .6)
  assert.ok(Math.abs(-starPadSign(right,starPad.z)-3.2)<.02,'bank to new shore')
  // the shelf is the new shoreline: old sea sits immediately beyond it
  assert.ok(onPad(26.3,.6)&&!onPad(26.31,.6))
  // the connector skirts the fixed starfish instead of moving it
  const fish=[16.477,2.953],palm=[16.16,.64]
  let nearFish=Infinity,nearPalm=Infinity
  for(const [x,z] of starPathSamples(90)){
    nearFish=Math.min(nearFish,Math.hypot(x-fish[0],z-fish[1]))
    nearPalm=Math.min(nearPalm,Math.hypot(x-palm[0],z-palm[1]))
  }
  assert.ok(nearFish>.72,'connector should not run over the fixed starfish')
  assert.ok(nearPalm>1.3,'connector should stay west/clear of the beach palm')
  // the old loop where it passes the bank stays walkable (not swallowed by the shelf)
  for(const [x,z] of [[17.2,-3.05],[16.6,-2.85],[15.6,-2.34],[14.8,-2.15]])assert.ok(walkable(x,z),'old east loop blocked at '+[x,z])
})
