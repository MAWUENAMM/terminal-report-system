import test from "node:test";
import assert from "node:assert/strict";
import { historyForPath, refreshQueue, saveAndRefresh } from "../src/lib/workspace-refresh";

test("committed write and rejected write remain distinguishable after a refresh failure",async()=>{
  let writes=0, reads=0;
  const read=async()=>{reads++; if(reads===1)throw Error("offline")};
  assert.equal(await saveAndRefresh(async()=>writes++,read),"saved");
  await read();
  assert.equal(writes,1);
  await assert.rejects(saveAndRefresh(async()=>{throw Error("rejected")},read),/rejected/);
  assert.equal(reads,2);
});

test("overlapping reads coalesce and the after-save read starts after the first completes",async()=>{
  let loads=0;
  const queue=refreshQueue();
  const load=async()=>{loads++;if(loads===1)throw Error("network")};
  const schedule=(force=false)=>queue(load,force);
  const first=schedule();
  const group=Array.from({length:100},()=>schedule());
  assert.ok(group.every(p=>p===first));
  const post=schedule(true);
  assert.equal(post,schedule(true));
  assert.equal(loads,1);
  await assert.rejects(first,/network/);
  await post;
  assert.equal(loads,2);
});

test("skip unrelated historical pages for a school with 30,000 archived reports",()=>{
  const requests=(path:string)=>Number(historyForPath(path).archives)*(1+Math.floor(30000/1000));
  for(const page of ["students","classes","reports"])assert.equal(requests("/dashboard/"+page),31);
  for(const page of ["scores","finance","settings"])assert.equal(requests("/dashboard/"+page),0);
  assert.equal(historyForPath("/dashboard").events,true);
  assert.equal(historyForPath("/dashboard/terms").events,true);
});
