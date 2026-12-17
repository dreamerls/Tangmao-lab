import test from 'node:test'
import assert from 'node:assert/strict'
import {nextQuestion, valueOf, isText} from '../src/gradeMath.js'
import {newGame,validate,question,answer,answerFishing,fishingLeft,today,dailyStatus,addXp,gradeLevels,key,gradeModSaveKey} from '../src/game.js'
import {makePanel} from '../src/views.js'

const clone=x=>JSON.parse(JSON.stringify(x))
const seed=n=>()=> (n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296

test('all twelve grade banks offer arithmetic and word problems with distinct options',()=>{
  assert.equal(Object.keys(gradeLevels).length,12)
  for (const [i,level] of Object.keys(gradeLevels).entries()){
    const rng=seed(i+7238); let prior=null, words=0, math=0
    for(let j=0;j<2000;j++){
      const q=nextQuestion(level,prior,rng)
      assert.equal(q.options.length,3)
      assert.equal(new Set(q.options.map(String)).size,3)
      assert.ok(q.options.includes(q.answer))
      if(isText(q)){words++; assert.equal(typeof q.answer,'string');assert.ok(q.prompt.trim())}
      else {math++; assert.ok(Number.isFinite(q.answer)); assert.equal(q.answer,valueOf(q))}
      prior=q
    }
    assert.ok(words>0&&math>0,level)
  }
})

test('grade questions survive saving, while legacy difficulty remains selectable',()=>{
  const prior=newGame();prior.level='plus';prior.rangeVersion=2
  assert.equal(validate(clone(prior)).level,'plus')
  assert.notEqual(key,gradeModSaveKey)
  for(const level of Object.keys(gradeLevels)){
    const s=newGame();s.level=level
    for(let i=0;i<30;i++){
      const q=question(s)
      answer(s,q,q.answer)
      assert.deepEqual(validate(clone(s)),s,level)
    }
  }
})

test('grade mode preserves the original reward, XP and fishing caps',()=>{
  const s=newGame();s.level='g6b'
  for(let i=0;i<15;i++){const q=question(s);answer(s,q,q.answer)}
  assert.equal(s.coins,50)
  assert.equal(dailyStatus(s).left,0)
  assert.equal(s.xp,75)
  addXp(s,200);assert.equal(s.xp,100)
  for(let i=0;i<5;i++){const q=question(s);assert.ok(answerFishing(s,q,q.answer))}
  const q=question(s)
  assert.equal(answerFishing(s,q,q.answer),null)
  assert.equal(fishingLeft(s),0)
  assert.equal(s.fishingDay.date,today())
  assert.equal(s.coins,50)
})

test('word questions and imported practice history render punctuation as literal text',()=>{
  const s=newGame();s.total=1;s.first=1
  s.recent=[{prompt:'比较 2 < 3 & 4 > 1',answer:'A & B',ok:true}]
  const history=makePanel(validate(clone(s)),'recent').html
  assert.ok(history.includes('比较 2 &lt; 3 &amp; 4 &gt; 1'))
  assert.ok(history.includes('A &amp; B'))
  const q={prompt:'哪个选项有 & 符号？',answer:'A & B',options:['A & B','0','1:2'],tried:[],hint:null,done:false}
  const html=makePanel(s,'math','',q).html
  assert.ok(html.includes('有 &amp; 符号'))
  assert.ok(html.includes('data-act="answer:A%20%26%20B"'))
  assert.ok(html.includes('data-act="answer:1%3A2"'))
  assert.ok(html.includes('data-act="answer:0"'))
})
