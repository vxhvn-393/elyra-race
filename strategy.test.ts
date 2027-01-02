import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, targetForDecision, type Decision } from "./racer.js";
import { sizeAndStops } from "./risk.js";

const candles = Array.from({length:60},(_,i)=>({
  t:i*14_400_000,o:100+i,h:102+i,l:99+i,c:101+i,v:1
}));
const snap = {asset:"BTC",interval:"4h",candles};
const flat: Decision={action:"flat",size:0,stop:null,take:null,reason:"test"};

for(const interval of ["1m","5m"]) {
  test(`reject ${interval}`,async()=>{await assert.rejects(decide({...snap,interval}));});
}
test("short history holds",async()=>assert.equal(targetForDecision(await decide({...snap,candles:candles.slice(0,10)})),null));
test("invalid data rejects",async()=>{await assert.rejects(decide({...snap,candles:[{...candles[0],c:NaN}]}));});
test("trend long",async()=>assert.equal((await decide(snap)).action,"long"));
test("risk cap",()=>assert.ok(sizeAndStops(snap,{bias:"long",reason:"test"}).size<=1));
test("no sizing floor",()=>assert.ok(sizeAndStops({...snap,asset:"SOL",candles:candles.map(c=>({...c,h:c.h*2,l:c.l/2}))},{bias:"long",reason:"test"}).size<.1));
test("neutral closes; hold does not submit",()=>{
  assert.equal(targetForDecision(flat),0);
  assert.equal(targetForDecision({...flat,hold:true}),null);
});
test("range without setup closes",async()=>{
  const s={...snap,candles:candles.map(c=>({...c,o:100,h:101,l:99,c:100}))};
  assert.equal(targetForDecision(await decide(s)),0);
});
test("signed targets, cap, invalid size",()=>{
  assert.equal(targetForDecision({...flat,action:"long",size:.07}),.07);
  assert.equal(targetForDecision({...flat,action:"short",size:2}),-1);
  assert.equal(targetForDecision({...flat,action:"long",size:NaN}),null);
});
