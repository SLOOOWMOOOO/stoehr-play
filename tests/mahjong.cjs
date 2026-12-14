// Run with node tests/mahjong.cjs
const assert=require('node:assert/strict');
global.window={arcadeArt:{}};
require('../mahjong.js');
const game=window.JadeMahjong;
const noop=()=>{};
const gradient={addColorStop:noop};
const ctx=new Proxy({canvas:{width:390},createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},
  {get:(target,key)=>target[key]??noop});
function tap(s,t){
  for(const type of ['down','up'])game.input(s,type,t.left+s.size*.5,t.top+s.size*.55,390,740);
}
function solve(s){
  for(const [a,b] of s.path){
    game.draw(ctx,s,390,740);
    assert.ok(s.open.includes(a)&&s.open.includes(b));
    assert.equal(a.face,b.face);
    const count=s.tiles.length;
    tap(s,a);tap(s,b);
    assert.equal(s.tiles.length,count-2);
    game.step(s,.3);
  }
  assert.equal(s.tiles.length,0);
  assert.ok(game.step(s,.01).stars>0);
}
assert.equal(game.levels.length,60);
for(let i=0;i<60;i++){
  const s=game.create(i,noop);
  assert.equal(s.chapter,game.chapters[Math.floor(i/12)]);
  const faces=()=>s.tiles.map(t=>t.face).sort();
  const original=faces();
  assert.deepEqual(original,game.create(i,noop).tiles.map(t=>t.face).sort());
  game.draw(ctx,s,390,740);
  game.action(s,'hint');
  assert.equal(s.hint.length,2);
  s.hint.forEach(t=>tap(s,t));
  assert.equal(s.tiles.length,original.length-2);
  game.action(s,'undo');
  assert.deepEqual(original,faces());
  game.action(s,'shuffle');
  assert.deepEqual(original,faces());
  solve(s);
  solve(game.create(i,noop));
}
console.log('Mahjong: all 60 original and shuffled boards solved via pointer input.');
