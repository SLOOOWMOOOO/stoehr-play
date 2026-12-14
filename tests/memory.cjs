const assert=require('node:assert/strict');
const fs=require('node:fs');
global.window={};
require('../memory.js');
const game=window.PicturePairs;
const newLevel=i=>game.create(i,()=>{});
const tick=s=>game.step(s,1/120);
function settle(s){
  for(let n=0;n<600;n++){
    if(s.phase==='play')return;
    const result=tick(s);
    if(result)return result;
  }
  assert.fail('Card animation did not finish');
}
assert.equal(game.levels.length,100);
assert.equal(game.chapters.length,5);
const motifs=new Set();
for(const world of game.chapters){
  assert.ok(fs.existsSync(__dirname+'/../art/'+world.atlas+'.jpg'));
  for(let n=0;n<16;n++)motifs.add(game.motifs(world,n));
}
assert.equal(motifs.size,80);
assert.equal(game.unlocked(0),8);
assert.equal(game.unlocked(20),16);
for(let i=0;i<100;i++){
  const s=newLevel(i);
  assert.equal(s.number,i%20+1);
  assert.equal(s.chapter.index,Math.floor(i/20));
  assert.equal(new Set(s.deck).size,s.groups);
  assert.equal(Math.max(...s.deck),game.unlocked(s.number-1)-1);
  assert.deepEqual(game.create(i,()=>{},0,s.ids).ids,s.ids);
  for(const [w,h] of [[360,563],[844,233],[1280,637]]){
    const {cols,gap,size}=game.grid(s.deck.length,w,h);
    assert.ok(size>=44);
    assert.ok(cols*(size+gap)-gap<=w);
    assert.ok(Math.ceil(s.deck.length/cols)*(size+gap)-gap<=h);
  }
  game.select(s,0);
  assert.equal(s.open.length,0);
  settle(s);
  for(const id of s.ids){
    const cards=s.deck.map((item,k)=>item===id?k:-1).filter(k=>k!==-1);
    assert.equal(cards.length,s.copies);
    for(const n of cards){
      game.select(s,n);
      game.select(s,n); // double tap
      tick(s);
    }
  }
  assert.deepEqual(settle(s),{stars:3,score:s.groups});
}
function miss(s){
  const first=s.deck[0],other=s.deck.findIndex(n=>n!==first);
  game.select(s,0);game.select(s,other);
  assert.equal(s.phase,'miss');
  return settle(s);
}
const swap=newLevel(5);
settle(swap);
const old=[...swap.deck];
miss(swap);assert.deepEqual(swap.deck,old);
miss(swap);assert.notDeepEqual(swap.deck,old);
const limit=newLevel(2);
settle(limit);
for(let n=0;n<limit.limit-1;n++)assert.equal(miss(limit),undefined);
assert.equal(miss(limit).stars,0);
const lastMove=newLevel(2);
settle(lastMove);
lastMove.moves=lastMove.limit-1;
lastMove.deck.forEach((value,i)=>{if(value===lastMove.ids[0])game.select(lastMove,i)});
assert.equal(settle(lastMove).stars,0);
const clock=newLevel(3);
settle(clock);
clock.elapsed=clock.seconds-.001;
assert.equal(tick(clock).stars,0);
const target=newLevel(6);
settle(target);
target.deck.forEach((value,i)=>{if(value===target.ids[1])game.select(target,i)});
assert.equal(target.phase,'miss');
assert.equal(target.found.size,0);
console.log('All 100 Memory levels, 80 motifs, touch sizes, swaps, targets and loss conditions passed.');
